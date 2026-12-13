"""PostGIS spatial impact analysis, GeoJSON layer builder, and nearest safe evacuation finder."""

import json
from typing import Any, Optional

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


async def get_affected_villages_for_level(
    session: AsyncSession,
    effective_level: int,
    target_village_bps: Optional[str] = None,
) -> list[dict[str, Any]]:
    """Find villages intersecting hazard zones active at effective_level using PostGIS ST_Intersects."""
    sql = text(
        """
        SELECT
            v.id::text AS id,
            v.bps_code,
            v.name,
            v.district,
            v.regency,
            v.province,
            v.population_est,
            COALESCE(MAX(
                CASE hz.zone_code
                    WHEN 'KRB-III' THEN 3
                    WHEN 'KRB-II' THEN 2
                    WHEN 'KRB-I' THEN 1
                    ELSE 0
                END
            ), 0) AS highest_krb_tier,
            COALESCE(STRING_AGG(DISTINCT hz.zone_code, ', ' ORDER BY hz.zone_code), 'AMAN') AS intersecting_zones,
            ST_Y(ST_Centroid(v.geom)) AS center_lat,
            ST_X(ST_Centroid(v.geom)) AS center_lng
        FROM villages v
        LEFT JOIN hazard_zones hz
            ON hz.min_alert_level <= :effective_level
           AND ST_Intersects(v.geom, hz.geom)
        GROUP BY v.id, v.bps_code, v.name, v.district, v.regency, v.province, v.population_est, v.geom
        ORDER BY highest_krb_tier DESC, v.regency, v.name
        """
    )
    rows = (await session.execute(sql, {"effective_level": effective_level})).mappings().all()
    results = []
    for row in rows:
        item = dict(row)
        is_target = target_village_bps is not None and item["bps_code"] == target_village_bps
        item["is_affected"] = item["highest_krb_tier"] > 0 or is_target
        results.append(item)
    return results


async def get_map_layers_geojson(
    session: AsyncSession,
    effective_level: int,
    target_village_bps: Optional[str] = None,
) -> dict[str, Any]:
    """Build GeoJSON FeatureCollections for hazard zones, villages, facilities, routes, and IoT nodes."""
    # 1. Hazard Zones
    hz_sql = text(
        """
        SELECT id::text, zone_code, min_alert_level, description, source_type,
               ST_AsGeoJSON(geom)::json AS geometry
        FROM hazard_zones
        ORDER BY min_alert_level ASC
        """
    )
    hz_rows = (await session.execute(hz_sql)).mappings().all()
    hazard_fc = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "geometry": r["geometry"],
                "properties": {
                    "id": r["id"],
                    "zone_code": r["zone_code"],
                    "min_alert_level": r["min_alert_level"],
                    "is_active": r["min_alert_level"] <= effective_level,
                    "description": r["description"],
                    "source_type": r["source_type"],
                },
            }
            for r in hz_rows
        ],
    }

    # 2. Villages with spatial impact status
    v_sql = text(
        """
        SELECT
            v.id::text AS id,
            v.bps_code,
            v.name,
            v.district,
            v.regency,
            v.province,
            v.population_est,
            COALESCE(MAX(
                CASE hz.zone_code
                    WHEN 'KRB-III' THEN 3
                    WHEN 'KRB-II' THEN 2
                    WHEN 'KRB-I' THEN 1
                    ELSE 0
                END
            ), 0) AS risk_tier,
            COALESCE(STRING_AGG(DISTINCT hz.zone_code, ', ' ORDER BY hz.zone_code), 'AMAN') AS active_zones,
            ST_AsGeoJSON(v.geom)::json AS geometry,
            ST_Y(ST_Centroid(v.geom)) AS center_lat,
            ST_X(ST_Centroid(v.geom)) AS center_lng
        FROM villages v
        LEFT JOIN hazard_zones hz
            ON hz.min_alert_level <= :effective_level
           AND ST_Intersects(v.geom, hz.geom)
        GROUP BY v.id, v.bps_code, v.name, v.district, v.regency, v.province, v.population_est, v.geom
        ORDER BY v.regency, v.name
        """
    )
    v_rows = (await session.execute(v_sql, {"effective_level": effective_level})).mappings().all()
    villages_fc = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "geometry": r["geometry"],
                "properties": {
                    "id": r["id"],
                    "bps_code": r["bps_code"],
                    "name": r["name"],
                    "district": r["district"],
                    "regency": r["regency"],
                    "province": r["province"],
                    "population_est": r["population_est"],
                    "risk_tier": max(
                        r["risk_tier"],
                        2 if (target_village_bps and r["bps_code"] == target_village_bps and effective_level >= 2) else 0,
                    ),
                    "active_zones": r["active_zones"],
                    "center_lat": r["center_lat"],
                    "center_lng": r["center_lng"],
                },
            }
            for r in v_rows
        ],
    }

    # 3. Assembly Points & Facilities (dynamically flag TIDAK AMAN if inside active hazard zone!)
    fac_sql = text(
        """
        SELECT
            f.id::text AS id,
            f.name,
            f.type,
            f.regency,
            f.capacity,
            f.is_safe_zone,
            COALESCE(BOOL_OR(hz.id IS NOT NULL), FALSE) AS in_active_hazard,
            COALESCE(STRING_AGG(DISTINCT hz.zone_code, ', '), '') AS hazard_zone_code,
            ST_AsGeoJSON(f.geom)::json AS geometry,
            ST_Y(f.geom) AS lat,
            ST_X(f.geom) AS lng
        FROM assembly_and_facilities f
        LEFT JOIN hazard_zones hz
            ON hz.min_alert_level <= :effective_level
           AND ST_Intersects(f.geom, hz.geom)
        GROUP BY f.id, f.name, f.type, f.regency, f.capacity, f.is_safe_zone, f.geom
        ORDER BY f.type, f.name
        """
    )
    fac_rows = (await session.execute(fac_sql, {"effective_level": effective_level})).mappings().all()
    facilities_fc = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "geometry": r["geometry"],
                "properties": {
                    "id": r["id"],
                    "name": r["name"],
                    "type": r["type"],
                    "regency": r["regency"],
                    "capacity": r["capacity"],
                    "is_safe_at_level": bool(r["is_safe_zone"]) and not bool(r["in_active_hazard"]),
                    "safety_label": (
                        "TIDAK AMAN (Masuk Zona Bahaya)"
                        if r["in_active_hazard"]
                        else "AMAN"
                    ),
                    "hazard_zone_code": r["hazard_zone_code"] or None,
                    "lat": r["lat"],
                    "lng": r["lng"],
                },
            }
            for r in fac_rows
        ],
    }

    # 4. Evacuation Routes
    rt_sql = text(
        """
        SELECT
            r.id::text AS id,
            r.route_name,
            r.safe_for_level,
            r.distance_km,
            v.name AS village_name,
            v.regency AS regency,
            f.name AS destination_name,
            ST_AsGeoJSON(r.geom)::json AS geometry
        FROM evacuation_routes r
        JOIN villages v ON v.id = r.village_id
        JOIN assembly_and_facilities f ON f.id = r.facility_id
        ORDER BY r.route_name
        """
    )
    rt_rows = (await session.execute(rt_sql)).mappings().all()
    routes_fc = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "geometry": r["geometry"],
                "properties": {
                    "id": r["id"],
                    "route_name": r["route_name"],
                    "safe_for_level": r["safe_for_level"],
                    "is_recommended": r["safe_for_level"] >= effective_level,
                    "distance_km": r["distance_km"],
                    "village_name": r["village_name"],
                    "regency": r["regency"],
                    "destination_name": r["destination_name"],
                },
            }
            for r in rt_rows
        ],
    }

    # 5. IoT Devices
    iot_sql = text(
        """
        SELECT
            d.id::text AS id,
            d.device_uid,
            d.label,
            d.status,
            d.last_seen,
            v.bps_code AS village_bps,
            v.name AS village_name,
            v.regency AS regency,
            ST_AsGeoJSON(d.location)::json AS geometry,
            ST_Y(d.location) AS lat,
            ST_X(d.location) AS lng
        FROM iot_devices d
        JOIN villages v ON v.id = d.village_id
        ORDER BY d.device_uid
        """
    )
    iot_rows = (await session.execute(iot_sql)).mappings().all()
    iot_fc = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "geometry": r["geometry"],
                "properties": {
                    "id": r["id"],
                    "device_uid": r["device_uid"],
                    "label": r["label"],
                    "status": r["status"],
                    "last_seen": r["last_seen"].isoformat() if r["last_seen"] else None,
                    "village_bps": r["village_bps"],
                    "village_name": r["village_name"],
                    "regency": r["regency"],
                    "lat": r["lat"],
                    "lng": r["lng"],
                },
            }
            for r in iot_rows
        ],
    }

    return {
        "effective_level": effective_level,
        "hazard_zones": hazard_fc,
        "villages": villages_fc,
        "assembly_and_facilities": facilities_fc,
        "evacuation_routes": routes_fc,
        "iot_devices": iot_fc,
    }


async def find_nearest_safe_evacuation(
    session: AsyncSession,
    lat: float,
    lng: float,
    effective_level: int,
) -> dict[str, Any]:
    """Compute nearest safe assembly point and nearest hospital/puskesmas from (lat, lng)."""
    assembly_sql = text(
        """
        SELECT
            f.id::text AS id,
            f.name,
            f.type,
            f.regency,
            f.capacity,
            ST_Y(f.geom) AS lat,
            ST_X(f.geom) AS lng,
            ROUND((ST_DistanceSphere(f.geom, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)) / 1000.0)::numeric, 2) AS distance_km
        FROM assembly_and_facilities f
        WHERE f.type = 'TITIK_KUMPUL'
          AND f.is_safe_zone = TRUE
          AND NOT EXISTS (
              SELECT 1 FROM hazard_zones hz
              WHERE hz.min_alert_level <= :effective_level
                AND ST_Intersects(f.geom, hz.geom)
          )
        ORDER BY ST_DistanceSphere(f.geom, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)) ASC
        LIMIT 3
        """
    )
    medical_sql = text(
        """
        SELECT
            f.id::text AS id,
            f.name,
            f.type,
            f.regency,
            f.capacity,
            ST_Y(f.geom) AS lat,
            ST_X(f.geom) AS lng,
            ROUND((ST_DistanceSphere(f.geom, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)) / 1000.0)::numeric, 2) AS distance_km
        FROM assembly_and_facilities f
        WHERE f.type IN ('RSUD', 'PUSKESMAS')
          AND NOT EXISTS (
              SELECT 1 FROM hazard_zones hz
              WHERE hz.min_alert_level <= :effective_level
                AND ST_Intersects(f.geom, hz.geom)
          )
        ORDER BY ST_DistanceSphere(f.geom, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)) ASC
        LIMIT 2
        """
    )
    village_sql = text(
        """
        SELECT v.bps_code, v.name, v.district, v.regency,
               COALESCE(STRING_AGG(DISTINCT hz.zone_code, ', '), 'Di Luar KRB Aktif') AS hazard_status
        FROM villages v
        LEFT JOIN hazard_zones hz
            ON hz.min_alert_level <= :effective_level
           AND ST_Intersects(ST_SetSRID(ST_MakePoint(:lng, :lat), 4326), hz.geom)
        WHERE ST_Intersects(v.geom, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326))
        GROUP BY v.bps_code, v.name, v.district, v.regency
        LIMIT 1
        """
    )

    params = {"lat": lat, "lng": lng, "effective_level": effective_level}
    assemblies = [dict(r) for r in (await session.execute(assembly_sql, params)).mappings().all()]
    medicals = [dict(r) for r in (await session.execute(medical_sql, params)).mappings().all()]
    user_village = (await session.execute(village_sql, params)).mappings().first()

    for item in assemblies + medicals:
        item["distance_km"] = float(item["distance_km"])
        item["google_maps_url"] = (
            f"https://www.google.com/maps/dir/?api=1&origin={lat},{lng}&destination={item['lat']},{item['lng']}"
        )
        item["osm_url"] = (
            f"https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route={lat}%2C{lng}%3B{item['lat']}%2C{item['lng']}"
        )

    return {
        "origin": {"lat": lat, "lng": lng},
        "effective_level": effective_level,
        "detected_village": dict(user_village) if user_village else None,
        "nearest_assembly_points": assemblies,
        "nearest_medical_facilities": medicals,
    }

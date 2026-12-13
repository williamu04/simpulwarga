"""Isolated Official vs Simulation alert orchestrator and WebSocket broadcaster."""

import asyncio
import json
import logging
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import WebSocket
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.redis_client import OFFICIAL_STATE_KEY, SIMULATION_STATE_KEY, cache_get_json, cache_set_json, get_redis
from app.db.models import AlertEvent, DispatchLog, VolcanoStatus
from app.services.mqtt_service import LEVEL_IOT_PROFILE, build_iot_payload, publish_alert_mqtt
from app.services.notifier import dispatch_to_affected_subscribers
from app.services.spatial_service import find_nearest_safe_evacuation, get_affected_villages_for_level

logger = logging.getLogger(__name__)


class WebSocketManager:
    def __init__(self) -> None:
        self.connections: list[WebSocket] = []

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.connections.append(ws)

    def disconnect(self, ws: WebSocket) -> None:
        if ws in self.connections:
            self.connections.remove(ws)

    async def broadcast(self, event_type: str, payload: dict[str, Any]) -> None:
        message = json.dumps({"type": event_type, "data": payload}, default=str)
        stale: list[WebSocket] = []
        for conn in self.connections:
            try:
                await conn.send_text(message)
            except Exception:
                stale.append(conn)
        for conn in stale:
            self.disconnect(conn)


ws_manager = WebSocketManager()


async def get_effective_state() -> dict[str, Any]:
    """Return official state and any active isolated simulation state."""
    official = await cache_get_json(OFFICIAL_STATE_KEY) or {
        "volcano_code": "LAW",
        "volcano_name": "Gunung Lawu",
        "activity_level": 1,
        "status_label": "Level I (Normal)",
        "is_simulation": False,
    }
    sim = await cache_get_json(SIMULATION_STATE_KEY)
    is_sim_active = bool(sim and sim.get("active"))
    effective_level = int(sim["activity_level"]) if is_sim_active else int(official.get("activity_level", 1))
    return {
        "official": official,
        "simulation": sim,
        "is_simulation_active": is_sim_active,
        "effective_level": effective_level,
    }


async def trigger_simulation(
    session: AsyncSession,
    level: int,
    scenario_title: str,
    admin_user_id: Optional[str],
    target_village_bps: Optional[str] = None,
    recommendation_override: Optional[str] = None,
) -> dict[str, Any]:
    """Activate isolated simulation mode without altering official MAGMA data."""
    prev_state = await get_effective_state()
    prev_level = prev_state["effective_level"]
    profile = LEVEL_IOT_PROFILE.get(level, LEVEL_IOT_PROFILE[2])

    sim_recommendation = recommendation_override or (
        f"[SIMULASI LATIHAN] Skenario {profile['status']} aktif. "
        "Ikuti arahan petugas posko desa/sekolah menuju Titik Kumpul aman di luar zona bahaya."
    )

    # Record isolated simulation status row (is_simulation=True)
    status_row = VolcanoStatus(
        volcano_code="LAW",
        volcano_name="Gunung Lawu",
        activity_level=level,
        status_label=f"SIMULASI: {profile['status']}",
        visual_summary=f"Skenario latihan: {scenario_title}",
        seismic_summary="Data seismik simulasi latihan (tidak memengaruhi data resmi MAGMA).",
        recommendation=sim_recommendation,
        is_simulation=True,
        source_updated_at=datetime.now(timezone.utc),
    )
    session.add(status_row)
    await session.flush()

    event_row = AlertEvent(
        volcano_status_id=status_row.id,
        trigger_type="SIM",
        prev_level=prev_level,
        new_level=level,
        scenario_title=scenario_title,
        target_village_bps=target_village_bps,
    )
    session.add(event_row)
    await session.flush()

    affected = await get_affected_villages_for_level(session, level, target_village_bps=target_village_bps)

    # Find nearest safe assembly point per regency
    karanganyar_evac = await find_nearest_safe_evacuation(session, -7.659, 111.162, level)
    magetan_evac = await find_nearest_safe_evacuation(session, -7.675, 111.217, level)
    nearest_by_regency = {
        "Karanganyar": (karanganyar_evac["nearest_assembly_points"] or [{}])[0],
        "Magetan": (magetan_evac["nearest_assembly_points"] or [{}])[0],
    }

    # Publish MQTT broadcast & per-village topics
    mqtt_payload = build_iot_payload(
        event_id=str(event_row.id),
        mode="SIMULATION",
        level=level,
        target_regencies=["Karanganyar", "Magetan"],
        scenario_title=scenario_title,
    )
    mqtt_ok = await asyncio.to_thread(publish_alert_mqtt, "alert/broadcast", mqtt_payload)

    affected_bps = [v["bps_code"] for v in affected if v.get("is_affected")]
    for bps in affected_bps:
        await asyncio.to_thread(publish_alert_mqtt, f"desa/{bps}/alert", mqtt_payload)

    session.add(
        DispatchLog(
            alert_event_id=event_row.id,
            channel="MQTT",
            target_identifier=f"siagalawu/alert/broadcast ({len(affected_bps)} desa)",
            payload_sent=json.dumps(mqtt_payload),
            delivery_status="DELIVERED" if mqtt_ok else "FAILED",
        )
    )

    bot_logs = await dispatch_to_affected_subscribers(
        session=session,
        alert_event_id=event_row.id,
        mode="SIMULATION",
        level=level,
        status_label=profile["status"],
        recommendation=sim_recommendation,
        affected_villages=affected,
        nearest_assembly_by_regency=nearest_by_regency,
    )

    sim_state = {
        "active": True,
        "event_id": str(event_row.id),
        "activity_level": level,
        "status_label": profile["status"],
        "scenario_title": scenario_title,
        "target_village_bps": target_village_bps,
        "recommendation": sim_recommendation,
        "triggered_by": admin_user_id,
        "triggered_at": datetime.now(timezone.utc).isoformat(),
        "affected_village_count": len(affected_bps),
        "latest_mqtt_payload": mqtt_payload,
    }
    await cache_set_json(SIMULATION_STATE_KEY, sim_state)
    await session.commit()

    await ws_manager.broadcast("SIMULATION_TRIGGERED", sim_state)
    return {
        "simulation": sim_state,
        "affected_villages": [v for v in affected if v.get("is_affected")],
        "mqtt_published": mqtt_ok,
        "dispatch_count": 1 + len(bot_logs),
        "dispatches": bot_logs,
    }


async def reset_simulation(session: AsyncSession, admin_user_id: Optional[str]) -> dict[str, Any]:
    """Exit isolated simulation mode and return IoT/UI back to official MAGMA state."""
    await get_redis().delete(SIMULATION_STATE_KEY)
    official = await cache_get_json(OFFICIAL_STATE_KEY) or {"activity_level": 1, "status_label": "Level I (Normal)"}
    lvl = int(official.get("activity_level", 1))
    mqtt_payload = build_iot_payload(
        event_id="reset-to-official",
        mode="OFFICIAL",
        level=lvl,
        target_regencies=["Karanganyar", "Magetan"],
        scenario_title="Kembali ke Data Resmi MAGMA",
    )
    mqtt_ok = await asyncio.to_thread(publish_alert_mqtt, "alert/broadcast", mqtt_payload)

    event_row = AlertEvent(
        trigger_type="SIM",
        prev_level=lvl,
        new_level=lvl,
        scenario_title="Reset Simulasi ke Kondisi Resmi MAGMA",
    )
    session.add(event_row)
    await session.flush()
    session.add(
        DispatchLog(
            alert_event_id=event_row.id,
            channel="MQTT",
            target_identifier="siagalawu/alert/broadcast",
            payload_sent=json.dumps(mqtt_payload),
            delivery_status="DELIVERED" if mqtt_ok else "FAILED",
        )
    )
    await session.commit()

    await ws_manager.broadcast("SIMULATION_RESET", {"official": official, "latest_mqtt_payload": mqtt_payload})
    return {"active": False, "official": official, "mqtt_published": mqtt_ok}

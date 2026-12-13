import React, { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  GeoJSON,
  CircleMarker,
  Marker,
  Popup,
  WMSTileLayer,
  useMapEvents,
  Polyline,
} from "react-leaflet";
import {
  Navigation,
  MapPin,
  ShieldCheck,
  ShieldAlert,
  Layers,
  ExternalLink,
  Activity,
  Clock,
  FileText,
} from "lucide-react";
import { apiFetch, formatWibTime, LEVEL_BADGES } from "../api";

const LAWU_CENTER = [-7.625, 111.192];

function createAssemblyPinIcon(isSafe) {
  const fill = isSafe ? "#D95D39" : "#6B7280";
  const ring = isSafe ? "#FFFFFF" : "#9B2226";
  const cross = !isSafe
    ? `<line x1="8" y1="8" x2="24" y2="24" stroke="#9B2226" stroke-width="3" stroke-linecap="round"/>`
    : `<circle cx="16" cy="14" r="4.5" fill="#FFFFFF"/>`;

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40" fill="none">
      <path d="M16 2C8.82 2 3 7.82 3 15C3 24.5 16 38 16 38C16 38 29 24.5 29 15C29 7.82 23.18 2 16 2Z"
        fill="${fill}" stroke="${ring}" stroke-width="2.2"/>
      ${cross}
    </svg>`;

  return L.divIcon({
    html: svg,
    className: isSafe ? "" : "opacity-80",
    iconSize: [32, 40],
    iconAnchor: [16, 38],
    popupAnchor: [0, -34],
  });
}

function MapClickFinder({ onPickPoint }) {
  useMapEvents({
    click(e) {
      onPickPoint(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export default function MapView({ statusData }) {
  const [layers, setLayers] = useState(null);
  const [showWms, setShowWms] = useState(false);
  const [showKrb, setShowKrb] = useState(true);
  const [showVillages, setShowVillages] = useState(true);
  const [showRoutes, setShowRoutes] = useState(true);
  const [showIot, setShowIot] = useState(true);

  const [pickedPoint, setPickedPoint] = useState(null);
  const [evacResult, setEvacResult] = useState(null);
  const [geohazardPoint, setGeohazardPoint] = useState(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const effectiveLevel = statusData?.effective_level || 1;
  const official = statusData?.official || {};
  const isSim = Boolean(statusData?.is_simulation_active);

  const safePinIcon = useMemo(() => createAssemblyPinIcon(true), []);
  const unsafePinIcon = useMemo(() => createAssemblyPinIcon(false), []);

  const loadLayers = async () => {
    try {
      const data = await apiFetch("/api/map/layers");
      setLayers(data);
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  useEffect(() => {
    loadLayers();
  }, [effectiveLevel, statusData?.simulation?.event_id]);

  const handleAnalyzePoint = async (lat, lng) => {
    setPickedPoint({ lat, lng });
    setLoadingRoute(true);
    setErrorMsg("");
    try {
      const res = await apiFetch(`/api/geohazard/check?lat=${lat}&lng=${lng}`);
      setEvacResult(res.lawu_evacuation);
      setGeohazardPoint(res.magma_geohazard?.data?.data || res.magma_geohazard?.data || null);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoadingRoute(false);
    }
  };

  const handleUseBrowserGps = () => {
    if (!navigator.geolocation) {
      handleAnalyzePoint(-7.659, 111.162);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => handleAnalyzePoint(pos.coords.latitude, pos.coords.longitude),
      () => {
        handleAnalyzePoint(-7.659, 111.162);
      }
    );
  };

  const krbStyle = (feature) => {
    const code = feature.properties.zone_code;
    const active = feature.properties.is_active;
    const colors = {
      "KRB-III": "#9B2226",
      "KRB-II": "#E85D04",
      "KRB-I": "#E9A825",
    };
    return {
      color: colors[code] || "#525B65",
      weight: active ? 2.5 : 1.2,
      dashArray: active ? null : "5 5",
      fillColor: colors[code] || "#525B65",
      fillOpacity: active ? 0.24 : 0.06,
    };
  };

  const villageStyle = (feature) => {
    const tier = feature.properties.risk_tier || 0;
    const palette = {
      0: { color: "#2D6A4F", fill: "#2D6A4F", op: 0.1 },
      1: { color: "#E9A825", fill: "#E9A825", op: 0.24 },
      2: { color: "#E85D04", fill: "#E85D04", op: 0.34 },
      3: { color: "#9B2226", fill: "#9B2226", op: 0.42 },
    };
    const c = palette[tier] || palette[0];
    return {
      color: c.color,
      weight: 1.8,
      fillColor: c.fill,
      fillOpacity: c.op,
    };
  };

  const badge = LEVEL_BADGES[effectiveLevel] || LEVEL_BADGES[1];
  const officialBadge = LEVEL_BADGES[official.activity_level || 1] || LEVEL_BADGES[1];
  const topAssembly = evacResult?.nearest_assembly_points?.[0];
  const estMinutes = topAssembly ? Math.max(3, Math.round((topAssembly.distance_km / 25) * 60)) : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Sidebar: Official Status, Route Finder CTA, Map Controls */}
      <div className="lg:col-span-4 space-y-4">
        {/* Status Card */}
        <div className="civic-card p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#525B65]">
                GUNUNG API • 3.265 MDPL
              </p>
              <h2 className="font-heading text-lg font-bold text-[#1B4332]">
                {official.volcano_name || "Gunung Lawu"}
              </h2>
              <p className="text-xs text-[#525B65]">
                Kab. Karanganyar (Jateng) & Kab. Magetan (Jatim)
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-heading text-[11px] font-bold ${
                isSim
                  ? "bg-[#3A86FF] text-white border-[#1D4ED8]"
                  : officialBadge.bg
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isSim ? "bg-white animate-pulse" : officialBadge.dot
                }`}
              />
              {isSim ? `SIMULASI Lv.${effectiveLevel}` : badge.label}
            </span>
          </div>

          <div className="rounded-xl bg-[#F7F5F0] border border-[#E2DDD3] p-3 text-xs space-y-2">
            <div>
              <div className="font-heading font-semibold text-[#1B4332]">
                Status Resmi MAGMA Indonesia:
              </div>
              <p className="text-[#1E242B] font-medium mt-0.5">
                {official.status_label || "Memuat status resmi..."}
              </p>
            </div>

            <div className="border-t border-[#E2DDD3] pt-2">
              <div className="flex items-center gap-1.5 font-heading font-semibold text-[#1B4332]">
                <FileText className="h-3.5 w-3.5" />
                Rekomendasi Resmi PVMBG (Teks Asli):
              </div>
              <p className="text-[#1E242B] leading-relaxed whitespace-pre-line mt-1">
                {official.recommendation}
              </p>
            </div>

            <div className="border-t border-[#E2DDD3] pt-1.5 font-mono text-[11px] text-[#525B65]">
              MAGMA Indonesia, PVMBG • {formatWibTime(official.fetched_at)}
            </div>
          </div>
        </div>

        {/* Route Finder CTA Card */}
        <div className="civic-card p-4 space-y-3">
          <div className="space-y-1">
            <h3 className="font-heading text-sm font-bold text-[#1B4332] flex items-center gap-2">
              <Navigation className="h-4 w-4 text-[#D95D39]" />
              Pencari Rute Evakuasi Spasial
            </h3>
            <p className="text-xs text-[#525B65]">
              Klik titik pada peta lereng Lawu atau gunakan GPS untuk menghitung jarak ke Titik Kumpul Aman terdekat.
            </p>
          </div>

          <button
            onClick={handleUseBrowserGps}
            className="w-full inline-flex items-center justify-center gap-2 rounded-[12px] bg-[#D95D39] px-4 py-2.5 font-heading text-xs sm:text-sm font-bold text-white hover:bg-[#c24d2b] transition shadow-sm"
          >
            <Navigation className="h-4 w-4" />
            Cari Rute Evakuasi Terdekat
          </button>

          {errorMsg && (
            <div className="rounded-lg bg-[#FEF2F2] border border-[#9B2226]/30 p-2.5 text-xs text-[#9B2226]">
              {errorMsg}
            </div>
          )}
          {loadingRoute && (
            <div className="text-xs font-mono text-[#1B4332]">
              Menghitung rute aman PostGIS & geohazard MAGMA...
            </div>
          )}

          {evacResult && !loadingRoute && (
            <div className="space-y-2.5 text-xs">
              <div className="rounded-xl bg-[#F7F5F0] border border-[#E2DDD3] p-3 space-y-1">
                <div className="font-mono text-[11px] text-[#525B65]">
                  KOORDINAT:{" "}
                  <span className="text-[#1E242B] font-medium">
                    {evacResult.origin.lat.toFixed(4)}, {evacResult.origin.lng.toFixed(4)}
                  </span>
                </div>
                {evacResult.detected_village ? (
                  <div className="font-heading font-bold text-[#1B4332]">
                    Desa {evacResult.detected_village.name}, Kec. {evacResult.detected_village.district}, Kab.{" "}
                    {evacResult.detected_village.regency}
                  </div>
                ) : (
                  <div className="text-[#525B65]">Lokasi di luar batas poligon desa lereng inti.</div>
                )}
                {geohazardPoint && (
                  <div className="mt-1.5 pt-1.5 border-t border-[#E2DDD3] text-[11px] text-[#1E242B] space-y-0.5">
                    <div className="font-heading font-semibold text-[#1B4332]">
                      Geohazard MAGMA (/my-location):
                    </div>
                    <div>• Gerakan Tanah: {geohazardPoint.ground_movement?.unsur || "Tidak terpetakan"}</div>
                    <div>• Gempa Bumi: {geohazardPoint.earthquake?.kelas || "Tidak terpetakan"}</div>
                    {geohazardPoint.volcano_advisory?.remark && (
                      <div className="text-[#9A3412]">• Advisory: {geohazardPoint.volcano_advisory.remark}</div>
                    )}
                  </div>
                )}
              </div>

              {topAssembly && (
                <div className="rounded-xl bg-[#ECFDF5] border border-[#2D6A4F]/40 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading font-bold text-[#2D6A4F] flex items-center gap-1">
                      <ShieldCheck className="h-4 w-4" /> Titik Kumpul Aman
                    </span>
                    <span className="font-mono text-xs font-bold text-[#1B4332] bg-white px-2 py-0.5 rounded border border-[#2D6A4F]/30">
                      {topAssembly.distance_km} km • ~{estMinutes} mnt
                    </span>
                  </div>
                  <div className="font-heading text-sm font-bold text-[#1E242B]">{topAssembly.name}</div>
                  <div className="font-mono text-[11px] text-[#525B65]">
                    Kab. {topAssembly.regency} • Kapasitas ±{topAssembly.capacity} jiwa
                  </div>
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    <a
                      href={topAssembly.google_maps_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#D95D39] px-3 py-1.5 font-heading text-[11px] font-bold text-white hover:bg-[#c24d2b]"
                    >
                      Buka Google Maps <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href={topAssembly.osm_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#1E242B] px-3 py-1.5 font-heading text-[11px] font-semibold text-[#1E242B] hover:bg-[#F7F5F0]"
                    >
                      Rute OSM <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              )}

              {evacResult.nearest_medical_facilities?.[0] && (
                <div className="rounded-xl bg-white border border-[#E2DDD3] p-2.5">
                  <div className="font-heading text-[11px] font-semibold text-[#525B65]">
                    Faskes Rujukan Aman Terdekat
                  </div>
                  <div className="font-heading text-xs font-bold text-[#1E242B]">
                    {evacResult.nearest_medical_facilities[0].name}{" "}
                    <span className="font-mono text-[#2D6A4F]">
                      ({evacResult.nearest_medical_facilities[0].distance_km} km)
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* High-Contrast Map Layer Controls */}
        <div className="rounded-[12px] bg-white border-2 border-[#1E242B] p-4 space-y-2 text-xs shadow-sm">
          <div className="font-heading font-bold text-[#1E242B] flex items-center gap-2 mb-1">
            <Layers className="h-4 w-4 text-[#1B4332]" /> Kontrol Layer Peta GIS
          </div>
          {[
            ["Zona KRB Lawu (KRB I / II / III)", showKrb, setShowKrb],
            ["Batas Desa Karanganyar & Magetan", showVillages, setShowVillages],
            ["Jalur Evakuasi Prioritas (#2D6A4F)", showRoutes, setShowRoutes],
            ["Node IoT EWS Desa & Sekolah", showIot, setShowIot],
            ["Overlay WMS PVMBG (GeoServer)", showWms, setShowWms],
          ].map(([label, val, setter]) => (
            <label
              key={label}
              className="flex items-center justify-between cursor-pointer py-1.5 border-b border-[#E2DDD3] last:border-b-0"
            >
              <span className="text-[#1E242B] font-medium">{label}</span>
              <input
                type="checkbox"
                checked={val}
                onChange={(e) => setter(e.target.checked)}
                className="h-4 w-4 accent-[#1B4332]"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Right Column: Interactive Leaflet Map & Spatial Table */}
      <div className="lg:col-span-8 space-y-4">
        <div className="rounded-[12px] border-2 border-[#1E242B] overflow-hidden bg-white shadow-sm h-[580px] sm:h-[620px] relative">
          <MapContainer center={LAWU_CENTER} zoom={11} className="h-full w-full">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapClickFinder onPickPoint={handleAnalyzePoint} />

            {showWms && layers?.wms_config && (
              <WMSTileLayer
                url={layers.wms_config.url}
                layers={layers.wms_config.default_layer}
                format="image/png"
                transparent={true}
                version="1.1.1"
                tiled={true}
                opacity={0.55}
              />
            )}

            {showKrb && layers?.hazard_zones && (
              <GeoJSON
                key={`krb-${effectiveLevel}`}
                data={layers.hazard_zones}
                style={krbStyle}
                onEachFeature={(f, l) => {
                  l.bindPopup(
                    `<div style="font-family: Inter, sans-serif; color: #1E242B;">
                      <strong>${f.properties.zone_code}</strong><br/>
                      Status: <b>${f.properties.is_active ? "AKTIF pada level ini" : "Siaga Lanjut"}</b><br/>
                      ${f.properties.description}
                    </div>`
                  );
                }}
              />
            )}

            {showVillages && layers?.villages && (
              <GeoJSON
                key={`vil-${effectiveLevel}-${statusData?.simulation?.event_id || "off"}`}
                data={layers.villages}
                style={villageStyle}
                onEachFeature={(f, l) => {
                  const p = f.properties;
                  l.bindPopup(
                    `<div style="font-family: Inter, sans-serif; color: #1E242B;">
                      <strong>Desa ${p.name}</strong><br/>
                      Kec. ${p.district}, Kab. ${p.regency}<br/>
                      Kode BPS: <code style="font-family: JetBrains Mono, monospace;">${p.bps_code}</code><br/>
                      Penduduk: ±${p.population_est.toLocaleString("id-ID")} jiwa<br/>
                      Zona Aktif: <b>${p.active_zones}</b>
                    </div>`
                  );
                }}
              />
            )}

            {showRoutes && layers?.evacuation_routes && (
              <GeoJSON
                key={`rt-${effectiveLevel}`}
                data={layers.evacuation_routes}
                style={(f) => ({
                  color: f.properties.is_recommended ? "#2D6A4F" : "#6B7280",
                  weight: f.properties.is_recommended ? 3.5 : 2,
                  dashArray: "8 6",
                  className: f.properties.is_recommended ? "evac-route-animated" : "",
                })}
                onEachFeature={(f, l) => {
                  const p = f.properties;
                  l.bindPopup(
                    `<strong>${p.route_name}</strong><br/>Tujuan: ${p.destination_name}<br/>Jarak: <b>${p.distance_km} km</b>`
                  );
                }}
              />
            )}

            {/* Gunung Lawu Summit */}
            <CircleMarker
              center={LAWU_CENTER}
              radius={9}
              pathOptions={{ color: "#FFFFFF", fillColor: "#9B2226", fillOpacity: 0.95, weight: 2.5 }}
            >
              <Popup>
                <strong>Puncak Gunung Lawu (Hargo Dumilah)</strong>
                <br />
                3.265 mdpl • Perbatasan Karanganyar & Magetan
              </Popup>
            </CircleMarker>

            {/* Assembly Points (Custom SVG Pins) & Critical Facilities */}
            {layers?.assembly_and_facilities?.features?.map((f) => {
              const p = f.properties;
              const isSafe = p.is_safe_at_level;

              if (p.type === "TITIK_KUMPUL") {
                return (
                  <Marker
                    key={p.id}
                    position={[p.lat, p.lng]}
                    icon={isSafe ? safePinIcon : unsafePinIcon}
                  >
                    <Popup>
                      <div className="text-xs space-y-1">
                        <div className="font-bold text-[#1E242B]">{p.name}</div>
                        <div className="text-[#525B65]">
                          Titik Kumpul • Kab. {p.regency} • ±{p.capacity} jiwa
                        </div>
                        {isSafe ? (
                          <span className="inline-block rounded bg-[#ECFDF5] px-2 py-0.5 font-bold text-[#2D6A4F]">
                            AMAN UNTUK EVAKUASI
                          </span>
                        ) : (
                          <span className="inline-block rounded bg-[#FEF2F2] px-2 py-0.5 font-bold text-[#9B2226]">
                            ZONA TIDAK AMAN ({p.hazard_zone_code || "KRB AKTIF"})
                          </span>
                        )}
                      </div>
                    </Popup>
                  </Marker>
                );
              }

              const fillColor = !isSafe
                ? "#9B2226"
                : p.type === "RSUD" || p.type === "PUSKESMAS"
                ? "#1B4332"
                : "#3A86FF";
              return (
                <CircleMarker
                  key={p.id}
                  center={[p.lat, p.lng]}
                  radius={7}
                  pathOptions={{
                    color: "#FFFFFF",
                    fillColor,
                    fillOpacity: isSafe ? 0.95 : 0.45,
                    weight: 2,
                  }}
                >
                  <Popup>
                    <div className="text-xs space-y-1">
                      <div className="font-bold text-[#1E242B]">{p.name}</div>
                      <div className="text-[#525B65]">
                        {p.type} • Kab. {p.regency}
                      </div>
                      <div className={isSafe ? "text-[#2D6A4F] font-bold" : "text-[#9B2226] font-bold"}>
                        {isSafe ? "STATUS: AMAN" : "ZONA TIDAK AMAN"}
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}

            {/* IoT Nodes */}
            {showIot &&
              layers?.iot_devices?.features?.map((f) => {
                const p = f.properties;
                return (
                  <CircleMarker
                    key={p.id}
                    center={[p.lat, p.lng]}
                    radius={5}
                    pathOptions={{ color: "#1E242B", fillColor: "#E9A825", fillOpacity: 0.95, weight: 1.5 }}
                  >
                    <Popup>
                      <div className="text-xs">
                        <strong>{p.label}</strong>
                        <br />
                        <span className="font-mono">{p.device_uid}</span> • {p.status}
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}

            {pickedPoint && (
              <CircleMarker
                center={[pickedPoint.lat, pickedPoint.lng]}
                radius={8}
                pathOptions={{ color: "#FFFFFF", fillColor: "#3A86FF", fillOpacity: 1, weight: 2.5 }}
              >
                <Popup>Titik Lokasi Anda</Popup>
              </CircleMarker>
            )}
            {pickedPoint && topAssembly && (
              <Polyline
                positions={[
                  [pickedPoint.lat, pickedPoint.lng],
                  [topAssembly.lat, topAssembly.lng],
                ]}
                pathOptions={{ color: "#D95D39", weight: 4, dashArray: "6 4" }}
              />
            )}
          </MapContainer>

          {/* High-Contrast Map Legend */}
          <div className="absolute bottom-3 left-3 right-3 sm:right-auto z-[400] rounded-[12px] bg-[#F7F5F0]/95 border-2 border-[#1E242B] px-3 py-2 text-[11px] text-[#1E242B] flex flex-wrap gap-3 shadow-md">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="h-3 w-3 rounded-full bg-[#D95D39] border border-white" /> Titik Kumpul Aman
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <span className="h-3 w-3 rounded-full bg-gray-500 border border-[#9B2226]" /> ZONA TIDAK AMAN
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <span className="h-1 w-4 bg-[#2D6A4F]" /> Jalur Evakuasi
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <span className="h-3 w-3 rounded-full bg-[#1B4332]" /> Puskesmas / RSUD
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <span className="h-3 w-3 rounded-full bg-[#E9A825] border border-[#1E242B]" /> Node IoT EWS
            </span>
          </div>
        </div>

        {/* Affected Villages Spatial Matrix */}
        <div className="civic-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="font-heading text-sm font-bold text-[#1B4332] flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#D95D39]" />
              Pemetaan Dampak Spasial Desa (Karanganyar & Magetan — Level {effectiveLevel})
            </h3>
            <span className="font-mono text-xs text-[#525B65]">
              {statusData?.affected_villages?.length || 0} / {statusData?.all_villages?.length || 14} desa terdampak zona aktif
            </span>
          </div>
          <div className="overflow-x-auto max-h-60">
            <table className="w-full text-left text-xs">
              <thead className="text-[#525B65] border-b border-[#E2DDD3] bg-[#F7F5F0]">
                <tr>
                  <th className="py-2 px-2.5 font-heading">Desa</th>
                  <th className="py-2 px-2.5 font-heading">Kode BPS</th>
                  <th className="py-2 px-2.5 font-heading">Kecamatan / Kab.</th>
                  <th className="py-2 px-2.5 font-heading">Penduduk</th>
                  <th className="py-2 px-2.5 font-heading">Status Zona Spasial</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2DDD3]">
                {(statusData?.all_villages || []).map((v) => (
                  <tr key={v.bps_code} className={v.is_affected ? "bg-[#FFF7ED]" : "hover:bg-[#F7F5F0]/60"}>
                    <td className="py-2 px-2.5 font-heading font-semibold text-[#1E242B]">{v.name}</td>
                    <td className="py-2 px-2.5 font-mono text-[11px] text-[#525B65]">{v.bps_code}</td>
                    <td className="py-2 px-2.5 text-[#525B65]">Kec. {v.district}, {v.regency}</td>
                    <td className="py-2 px-2.5 font-mono text-[#1E242B]">{v.population_est.toLocaleString("id-ID")}</td>
                    <td className="py-2 px-2.5">
                      {v.is_affected ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] border border-[#9B2226]/30 px-2.5 py-0.5 font-heading text-[11px] font-bold text-[#9B2226]">
                          <ShieldAlert className="h-3 w-3" /> {v.intersecting_zones}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#2D6A4F]/30 px-2.5 py-0.5 font-heading text-[11px] font-semibold text-[#2D6A4F]">
                          <MapPin className="h-3 w-3" /> Aman
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from "react";
import { MapContainer, TileLayer, GeoJSON, CircleMarker, Popup, WMSTileLayer, useMapEvents, Polyline } from "react-leaflet";
import { Navigation, MapPin, ShieldCheck, ShieldAlert, Layers, ExternalLink, Activity } from "lucide-react";
import { apiFetch, formatWibTime, LEVEL_BADGES } from "../api";

const LAWU_CENTER = [-7.625, 111.192];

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
      setErrorMsg("Browser tidak mendukung Geolocation. Klik langsung pada peta untuk menentukan lokasi.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => handleAnalyzePoint(pos.coords.latitude, pos.coords.longitude),
      () => {
        // Fallback demo point in Gondosuli, Tawangmangu if GPS permission denied
        handleAnalyzePoint(-7.659, 111.162);
      }
    );
  };

  const krbStyle = (feature) => {
    const code = feature.properties.zone_code;
    const active = feature.properties.is_active;
    const colors = {
      "KRB-III": "#ef4444",
      "KRB-II": "#f97316",
      "KRB-I": "#eab308",
    };
    return {
      color: colors[code] || "#94a3b8",
      weight: active ? 2.5 : 1,
      dashArray: active ? null : "4 4",
      fillColor: colors[code] || "#94a3b8",
      fillOpacity: active ? 0.25 : 0.06,
    };
  };

  const villageStyle = (feature) => {
    const tier = feature.properties.risk_tier || 0;
    const palette = {
      0: { color: "#10b981", fill: "#10b981", op: 0.14 },
      1: { color: "#eab308", fill: "#eab308", op: 0.28 },
      2: { color: "#f97316", fill: "#f97316", op: 0.38 },
      3: { color: "#ef4444", fill: "#ef4444", op: 0.48 },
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
  const topAssembly = evacResult?.nearest_assembly_points?.[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left Sidebar: Status & Route Finder */}
      <div className="lg:col-span-4 space-y-4">
        {/* Status Card */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Status Gunung Api</p>
              <h2 className="text-lg font-bold text-white">{official.volcano_name || "Gunung Lawu"}</h2>
              <p className="text-xs text-slate-400">Karanganyar (Jateng) & Magetan (Jatim) • 3.265 mdpl</p>
            </div>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${badge.bg}`}>
              <span className={`h-2 w-2 rounded-full ${badge.dot}`} />
              {isSim ? `SIMULASI Lv.${effectiveLevel}` : `Resmi Lv.${official.activity_level || 1}`}
            </span>
          </div>

          <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3 text-xs space-y-1.5">
            <div className="font-semibold text-sky-300">Status Resmi MAGMA Indonesia:</div>
            <p className="text-slate-200">{official.status_label || "Memuat..."}</p>
            <div className="font-semibold text-sky-300 pt-1">Rekomendasi PVMBG (Teks Asli):</div>
            <p className="text-slate-300 leading-relaxed whitespace-pre-line">{official.recommendation}</p>
            <div className="pt-1 text-[11px] text-slate-500">
              Sumber: MAGMA Indonesia, PVMBG • {formatWibTime(official.fetched_at)}
            </div>
          </div>
        </div>

        {/* Route Finder */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Navigation className="h-4 w-4 text-emerald-400" />
              Cari Rute Evakuasi Saya
            </h3>
            <button
              onClick={handleUseBrowserGps}
              className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition"
            >
              Gunakan GPS / Demo
            </button>
          </div>
          <p className="text-xs text-slate-400">
            Klik titik mana saja di peta lereng Lawu atau tekan tombol GPS untuk menghitung titik kumpul <strong>AMAN</strong> terdekat (PostGIS).
          </p>

          {errorMsg && <div className="rounded-lg bg-rose-500/20 p-2 text-xs text-rose-300">{errorMsg}</div>}
          {loadingRoute && <div className="text-xs text-sky-300">Menghitung jarak spasial & mengecek geohazard MAGMA...</div>}

          {evacResult && !loadingRoute && (
            <div className="space-y-2.5 text-xs">
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-2.5">
                <div className="text-slate-400">
                  Koordinat: <span className="text-slate-200">{evacResult.origin.lat.toFixed(4)}, {evacResult.origin.lng.toFixed(4)}</span>
                </div>
                {evacResult.detected_village ? (
                  <div className="text-emerald-300 font-semibold mt-0.5">
                    Wilayah: Desa {evacResult.detected_village.name}, Kec. {evacResult.detected_village.district}, Kab. {evacResult.detected_village.regency}
                  </div>
                ) : (
                  <div className="text-slate-400 mt-0.5">Lokasi di luar poligon desa lereng inti.</div>
                )}
                {geohazardPoint && (
                  <div className="mt-1.5 pt-1.5 border-t border-slate-800 text-[11px] text-slate-300 space-y-0.5">
                    <div className="font-semibold text-sky-300">Cek Geohazard MAGMA (/my-location):</div>
                    <div>• Gerakan Tanah: {geohazardPoint.ground_movement?.unsur || "Tidak terpetakan"}</div>
                    <div>• Gempa Bumi: {geohazardPoint.earthquake?.kelas || "Tidak terpetakan"}</div>
                    {geohazardPoint.volcano_advisory?.remark && (
                      <div className="text-amber-300">• Advisory: {geohazardPoint.volcano_advisory.remark}</div>
                    )}
                  </div>
                )}
              </div>

              {topAssembly && (
                <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/40 p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-300 flex items-center gap-1">
                      <ShieldCheck className="h-4 w-4" /> Titik Kumpul Aman Terdekat
                    </span>
                    <span className="font-bold text-white">{topAssembly.distance_km} km</span>
                  </div>
                  <div className="text-sm font-bold text-white">{topAssembly.name}</div>
                  <div className="text-slate-300">Kab. {topAssembly.regency} • Kapasitas ±{topAssembly.capacity} jiwa</div>
                  <div className="flex gap-2 pt-1">
                    <a
                      href={topAssembly.google_maps_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      Google Maps <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href={topAssembly.osm_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
                    >
                      OSM Rute <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              )}

              {evacResult.nearest_medical_facilities?.[0] && (
                <div className="rounded-lg bg-sky-500/10 border border-sky-500/30 p-2.5">
                  <div className="font-semibold text-sky-300">Faskes Rujukan Terdekat:</div>
                  <div className="text-white font-semibold">
                    {evacResult.nearest_medical_facilities[0].name} ({evacResult.nearest_medical_facilities[0].distance_km} km)
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Layer Controls */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-2 text-xs">
          <div className="font-bold text-white flex items-center gap-2 mb-1">
            <Layers className="h-4 w-4 text-sky-400" /> Kontrol Layer Peta GIS
          </div>
          {[
            ["Zona KRB Lawu (I/II/III)", showKrb, setShowKrb],
            ["Batas Desa Karanganyar & Magetan", showVillages, setShowVillages],
            ["Jalur Evakuasi Prioritas", showRoutes, setShowRoutes],
            ["Node IoT EWS Desa & Sekolah", showIot, setShowIot],
            ["Overlay WMS PVMBG (GeoServer Proxy)", showWms, setShowWms],
          ].map(([label, val, setter]) => (
            <label key={label} className="flex items-center justify-between cursor-pointer py-1">
              <span className="text-slate-300">{label}</span>
              <input
                type="checkbox"
                checked={val}
                onChange={(e) => setter(e.target.checked)}
                className="h-4 w-4 accent-sky-500"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Right Column: Interactive Leaflet Map */}
      <div className="lg:col-span-8 space-y-3">
        <div className="rounded-2xl border border-slate-800 overflow-hidden bg-slate-900 shadow-xl h-[620px] relative">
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
                    `<strong>${f.properties.zone_code}</strong><br/>Status: ${
                      f.properties.is_active ? "AKTIF pada level ini" : "Siaga Lanjut"
                    }<br/>${f.properties.description}`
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
                    `<strong>Desa ${p.name}</strong><br/>Kec. ${p.district}, Kab. ${p.regency}<br/>Penduduk: ±${p.population_est.toLocaleString("id-ID")} jiwa<br/>Zona Aktif: <b>${p.active_zones}</b>`
                  );
                }}
              />
            )}

            {showRoutes && layers?.evacuation_routes && (
              <GeoJSON
                key={`rt-${effectiveLevel}`}
                data={layers.evacuation_routes}
                style={(f) => ({
                  color: f.properties.is_recommended ? "#38bdf8" : "#64748b",
                  weight: 3,
                  dashArray: "6 4",
                })}
                onEachFeature={(f, l) => {
                  const p = f.properties;
                  l.bindPopup(`<strong>${p.route_name}</strong><br/>Tujuan: ${p.destination_name}<br/>Jarak: ${p.distance_km} km`);
                }}
              />
            )}

            {/* Gunung Lawu Summit */}
            <CircleMarker center={LAWU_CENTER} radius={9} pathOptions={{ color: "#fff", fillColor: "#dc2626", fillOpacity: 0.95, weight: 2 }}>
              <Popup>
                <strong>Puncak Gunung Lawu (Hargo Dumilah)</strong>
                <br />
                3.265 mdpl • Perbatasan Karanganyar & Magetan
              </Popup>
            </CircleMarker>

            {/* Facilities & Assembly Points */}
            {layers?.assembly_and_facilities?.features?.map((f) => {
              const p = f.properties;
              const isSafe = p.is_safe_at_level;
              const fillColor = !isSafe
                ? "#ef4444"
                : p.type === "TITIK_KUMPUL"
                ? "#10b981"
                : p.type === "RSUD" || p.type === "PUSKESMAS"
                ? "#3b82f6"
                : "#a855f7";
              return (
                <CircleMarker
                  key={p.id}
                  center={[p.lat, p.lng]}
                  radius={isSafe ? 7 : 8}
                  pathOptions={{ color: "#0f172a", fillColor, fillOpacity: 0.95, weight: 2 }}
                >
                  <Popup>
                    <div className="text-xs">
                      <div className="font-bold">{p.name}</div>
                      <div>Tipe: {p.type} • Kab. {p.regency}</div>
                      <div>Kapasitas: {p.capacity} jiwa</div>
                      <div className={isSafe ? "text-emerald-700 font-bold" : "text-red-700 font-bold"}>
                        Status: {p.safety_label}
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
                    pathOptions={{ color: "#fde047", fillColor: "#f59e0b", fillOpacity: 0.95, weight: 1.5 }}
                  >
                    <Popup>
                      <strong>{p.label}</strong>
                      <br />
                      UID: {p.device_uid} • Status: {p.status}
                    </Popup>
                  </CircleMarker>
                );
              })}

            {/* User picked location & line to nearest safe assembly */}
            {pickedPoint && (
              <CircleMarker center={[pickedPoint.lat, pickedPoint.lng]} radius={8} pathOptions={{ color: "#fff", fillColor: "#06b6d4", fillOpacity: 1, weight: 2 }}>
                <Popup>Lokasi Anda</Popup>
              </CircleMarker>
            )}
            {pickedPoint && topAssembly && (
              <Polyline
                positions={[
                  [pickedPoint.lat, pickedPoint.lng],
                  [topAssembly.lat, topAssembly.lng],
                ]}
                pathOptions={{ color: "#22d3ee", weight: 4 }}
              />
            )}
          </MapContainer>

          {/* Map Legend */}
          <div className="absolute bottom-3 left-3 z-[400] rounded-xl bg-slate-950/90 border border-slate-700 px-3 py-2 text-[11px] text-slate-200 flex flex-wrap gap-3">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Titik Kumpul Aman</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> TIDAK AMAN (Masuk KRB)</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-500" /> Puskesmas / RSUD</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Node IoT EWS</span>
          </div>
        </div>

        {/* Affected Villages Summary Table */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Activity className="h-4 w-4 text-sky-400" />
              Pemetaan Dampak Spasial Desa (Karanganyar & Magetan — Level {effectiveLevel})
            </h3>
            <span className="text-xs text-slate-400">
              {statusData?.affected_villages?.length || 0} dari {statusData?.all_villages?.length || 14} desa terdampak zona aktif
            </span>
          </div>
          <div className="overflow-x-auto max-h-56">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Desa</th>
                  <th className="py-2 pr-3">Kecamatan / Kab.</th>
                  <th className="py-2 pr-3">Penduduk</th>
                  <th className="py-2">Status Zona Spasial</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(statusData?.all_villages || []).map((v) => (
                  <tr key={v.bps_code} className={v.is_affected ? "bg-rose-500/10" : ""}>
                    <td className="py-2 pr-3 font-semibold text-white">{v.name}</td>
                    <td className="py-2 pr-3 text-slate-300">Kec. {v.district}, {v.regency}</td>
                    <td className="py-2 pr-3 text-slate-300">{v.population_est.toLocaleString("id-ID")}</td>
                    <td className="py-2">
                      {v.is_affected ? (
                        <span className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-300">
                          <ShieldAlert className="h-3 w-3" /> {v.intersecting_zones}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-300">
                          <MapPin className="h-3 w-3" /> Aman (Luar Zona Aktif)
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

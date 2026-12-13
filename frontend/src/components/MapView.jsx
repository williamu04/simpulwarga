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
  FileText,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Play,
  Cpu,
  Lock,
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

export default function MapView({
  statusData,
  user,
  onAuthSuccess,
  onStatusChanged,
  onOpenIotTab,
}) {
  const [layers, setLayers] = useState(null);
  const [showWms, setShowWms] = useState(false);
  const [showKrb, setShowKrb] = useState(true);
  const [showVillages, setShowVillages] = useState(true);
  const [showRoutes, setShowRoutes] = useState(true);
  const [showIot, setShowIot] = useState(true);
  const [showLayersDrawer, setShowLayersDrawer] = useState(false);

  const [showPvmbgDetail, setShowPvmbgDetail] = useState(false);
  const [showAllVillages, setShowAllVillages] = useState(false);

  const [selectedVillageBps, setSelectedVillageBps] = useState("");
  const [pickedPoint, setPickedPoint] = useState(null);
  const [evacResult, setEvacResult] = useState(null);
  const [geohazardPoint, setGeohazardPoint] = useState(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [drillLoading, setDrillLoading] = useState(false);
  const [showQuickAuth, setShowQuickAuth] = useState(false);
  const [loginUser, setLoginUser] = useState("bpbd_lawu");
  const [loginPass, setLoginPass] = useState("bpbdlawu2026");

  const effectiveLevel = statusData?.effective_level || 1;
  const official = statusData?.official || {};
  const isSim = Boolean(statusData?.is_simulation_active);
  const allVillages = statusData?.all_villages || [];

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

  const handleSelectVillage = (bps) => {
    setSelectedVillageBps(bps);
    const v = allVillages.find((item) => item.bps_code === bps);
    if (v) {
      handleAnalyzePoint(v.center_lat, v.center_lng);
    }
  };

  const handleResetMap = () => {
    setPickedPoint(null);
    setEvacResult(null);
    setGeohazardPoint(null);
    setSelectedVillageBps("");
    setErrorMsg("");
  };

  const handleQuickLogin = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    try {
      const res = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: loginUser, password: loginPass }),
      });
      localStorage.setItem("simpulwarga_jwt", res.access_token);
      localStorage.setItem("simpulwarga_user", JSON.stringify(res.user));
      onAuthSuccess(res.user);
      setShowQuickAuth(false);
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleQuickSim = async (lvl) => {
    if (!user) {
      setShowQuickAuth(true);
      return;
    }
    setDrillLoading(true);
    setErrorMsg("");
    try {
      if (lvl === 1 && isSim) {
        await apiFetch("/api/simulation/reset", { method: "POST" });
      } else {
        const titles = {
          2: "Simulasi Erupsi Freatik Level II (Waspada)",
          3: "Simulasi Peningkatan Aktivitas Level III (Siaga)",
        };
        await apiFetch("/api/simulation/trigger", {
          method: "POST",
          body: JSON.stringify({ level: lvl, scenario_title: titles[lvl] }),
        });
      }
      await onStatusChanged();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setDrillLoading(false);
    }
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

  const visibleVillages = showAllVillages ? allVillages : allVillages.slice(0, 6);
  const simPayload = statusData?.simulation?.latest_mqtt_payload;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
      {/* Left Sidebar: Status, 1-Tap Evacuation Router, Quick Mode Switcher & IoT Strip */}
      <div className="lg:col-span-5 xl:col-span-4 space-y-4 min-w-0">
        {/* 1. Mount Lawu Status Card */}
        <section className="civic-card p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#525B65] whitespace-nowrap">
                GUNUNG API • 3.265 MDPL
              </p>
              <h2 className="font-heading text-lg font-bold text-[#1B4332]">
                {official.volcano_name || "Gunung Lawu"}
              </h2>
              <p className="text-xs text-[#525B65]">Karanganyar (Jateng) & Magetan (Jatim)</p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-heading text-[11px] font-bold whitespace-nowrap shrink-0 ${
                isSim ? "bg-[#3A86FF] text-white border-[#1D4ED8]" : officialBadge.bg
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  isSim ? "bg-white animate-pulse" : officialBadge.dot
                }`}
              />
              {isSim ? `SIMULASI Lv.${effectiveLevel}` : badge.label}
            </span>
          </div>

          <div className="rounded-xl bg-[#F7F5F0] border border-[#E2DDD3] p-3 text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-heading font-semibold text-[#1B4332]">Status Resmi MAGMA:</span>
              <span className="font-mono text-[11px] text-[#525B65] whitespace-nowrap">
                {formatWibTime(official.fetched_at)}
              </span>
            </div>
            <p className="text-[#1E242B] font-medium leading-snug">
              {official.status_label || "Memuat status resmi..."}
            </p>

            {/* Progressive Disclosure for Full Verbatim PVMBG Recommendation */}
            <div className="border-t border-[#E2DDD3] pt-2">
              <button
                type="button"
                onClick={() => setShowPvmbgDetail((v) => !v)}
                aria-expanded={showPvmbgDetail}
                className="w-full min-h-[44px] flex items-center justify-between gap-2 text-left font-heading text-xs font-bold text-[#1B4332]"
              >
                <span className="flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  Detail Rekomendasi PVMBG
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#525B65] whitespace-nowrap shrink-0">
                  {showPvmbgDetail ? "Tutup" : "Buka"}
                  {showPvmbgDetail ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </span>
              </button>
              <p
                className={`text-[#1E242B] leading-relaxed whitespace-pre-line max-w-prose ${
                  showPvmbgDetail ? "mt-1" : "line-clamp-2"
                }`}
              >
                {official.recommendation}
              </p>
            </div>
          </div>
        </section>

        {/* 2. Zero-Friction 1-Tap Evacuation Router */}
        <section className="civic-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-sm font-bold text-[#1B4332] flex items-center gap-2">
              <Navigation className="h-4 w-4 text-[#D95D39] shrink-0" />
              Rute Evakuasi Terdekat
            </h3>
            {pickedPoint && (
              <button
                type="button"
                onClick={handleResetMap}
                className="min-h-[44px] inline-flex items-center gap-1 rounded-lg border border-[#1E242B] bg-white px-3 py-1.5 font-heading text-xs font-bold text-[#1E242B] hover:bg-[#F7F5F0] whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Peta
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            <button
              type="button"
              onClick={handleUseBrowserGps}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-[12px] bg-[#D95D39] px-4 py-2.5 font-heading text-xs sm:text-sm font-bold text-white hover:bg-[#c24d2b] transition shadow-sm"
            >
              <Navigation className="h-4 w-4 shrink-0" />
              <span>Cari Rute Evakuasi Terdekat</span>
            </button>

            <select
              aria-label="Pilih Desa Lereng Lawu"
              value={selectedVillageBps}
              onChange={(e) => handleSelectVillage(e.target.value)}
              className="w-full min-h-[44px] rounded-[12px] border border-[#E2DDD3] bg-[#F7F5F0] px-3 py-2 text-xs font-medium text-[#1E242B]"
            >
              <option value="">Atau Pilih Desa Langsung (14 Desa)...</option>
              {allVillages.map((v) => (
                <option key={v.bps_code} value={v.bps_code}>
                  Desa {v.name} — {v.regency}
                </option>
              ))}
            </select>
          </div>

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
                <div className="font-mono text-[11px] text-[#525B65] whitespace-nowrap overflow-x-auto">
                  GPS:{" "}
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
                  <div className="text-[#525B65]">Titik di luar poligon desa lereng inti.</div>
                )}
                {geohazardPoint && (
                  <div className="mt-1.5 pt-1.5 border-t border-[#E2DDD3] text-[11px] text-[#1E242B] space-y-0.5">
                    <div className="font-heading font-semibold text-[#1B4332]">
                      Geohazard MAGMA:
                    </div>
                    <div>• Gerakan Tanah: {geohazardPoint.ground_movement?.unsur || "Tidak terpetakan"}</div>
                    <div>• Gempa Bumi: {geohazardPoint.earthquake?.kelas || "Tidak terpetakan"}</div>
                  </div>
                )}
              </div>

              {topAssembly && (
                <div className="rounded-xl bg-[#ECFDF5] border border-[#2D6A4F]/40 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-heading font-bold text-[#2D6A4F] flex items-center gap-1 whitespace-nowrap">
                      <ShieldCheck className="h-4 w-4 shrink-0" /> Titik Kumpul Aman
                    </span>
                    <span className="font-mono text-xs font-bold text-[#1B4332] bg-white px-2.5 py-0.5 rounded border border-[#2D6A4F]/30 whitespace-nowrap shrink-0">
                      {topAssembly.distance_km} km • ~{estMinutes} mnt
                    </span>
                  </div>
                  <div className="font-heading text-sm font-bold text-[#1E242B]">{topAssembly.name}</div>
                  <div className="font-mono text-[11px] text-[#525B65]">
                    Kab. {topAssembly.regency} • ±{topAssembly.capacity} jiwa
                  </div>
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    <a
                      href={topAssembly.google_maps_url}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg bg-[#D95D39] px-3.5 py-2 font-heading text-xs font-bold text-white hover:bg-[#c24d2b] whitespace-nowrap"
                    >
                      Buka Google Maps <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <a
                      href={topAssembly.osm_url}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#1E242B] px-3.5 py-2 font-heading text-xs font-semibold text-[#1E242B] hover:bg-[#F7F5F0] whitespace-nowrap"
                    >
                      Rute OSM <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              )}

              {evacResult.nearest_medical_facilities?.[0] && (
                <div className="rounded-xl bg-white border border-[#E2DDD3] p-3">
                  <div className="font-heading text-[11px] font-semibold text-[#525B65]">
                    Faskes Rujukan Terdekat
                  </div>
                  <div className="font-heading text-xs font-bold text-[#1E242B]">
                    {evacResult.nearest_medical_facilities[0].name}{" "}
                    <span className="font-mono text-[#2D6A4F] whitespace-nowrap">
                      ({evacResult.nearest_medical_facilities[0].distance_km} km)
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 3. One-Click Live vs Drill Switcher + Live IoT Summary Strip */}
        <section className="civic-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-sm font-bold text-[#1B4332]">
              Kontrol Mode & IoT Desa
            </h3>
            <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#F7F5F0] border border-[#E2DDD3] text-[#1E242B] whitespace-nowrap shrink-0">
              {isSim ? "DRILL AKTIF" : "LIVE MAGMA"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={drillLoading}
              onClick={() => handleQuickSim(2)}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-[#3A86FF] px-3 py-2 font-heading text-xs font-bold text-white hover:bg-[#2563EB] disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 shrink-0" />
              Simulasi Lv.II
            </button>
            <button
              type="button"
              disabled={drillLoading}
              onClick={() => handleQuickSim(3)}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-[#3A86FF] px-3 py-2 font-heading text-xs font-bold text-white hover:bg-[#2563EB] disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 shrink-0" />
              Simulasi Lv.III
            </button>
          </div>

          {isSim && user && (
            <button
              type="button"
              disabled={drillLoading}
              onClick={() => handleQuickSim(1)}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-[#9B2226] bg-[#FEF2F2] px-3 py-2 font-heading text-xs font-bold text-[#9B2226] hover:bg-[#fee2e2]"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              Akhiri Simulasi
            </button>
          )}

          {showQuickAuth && !user && (
            <form onSubmit={handleQuickLogin} className="rounded-xl bg-[#F7F5F0] border border-[#E2DDD3] p-3 space-y-2 text-xs">
              <div className="flex items-center gap-1.5 font-heading font-bold text-[#1B4332]">
                <Lock className="h-3.5 w-3.5" /> Login Admin BPBD (Demo)
              </div>
              <input
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                aria-label="Username Admin"
                className="w-full min-h-[44px] rounded-lg border border-[#E2DDD3] bg-white px-3 py-1.5 font-mono text-xs"
              />
              <input
                type="password"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                aria-label="Password Admin"
                className="w-full min-h-[44px] rounded-lg border border-[#E2DDD3] bg-white px-3 py-1.5 font-mono text-xs"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-lg bg-[#1B4332] font-heading font-bold text-white"
              >
                Masuk & Aktifkan Drill
              </button>
            </form>
          )}

          {/* Compact Live IoT Readout synced automatically */}
          <button
            type="button"
            onClick={onOpenIotTab}
            className="w-full min-h-[44px] rounded-xl bg-[#1E242B] p-3 text-left text-white flex items-center justify-between gap-3 hover:bg-[#2a323b] transition"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#9CA3AF]">
                <Cpu className="h-3.5 w-3.5 text-[#D95D39] shrink-0" />
                <span>NODE IOT DESA</span>
              </div>
              <div className="font-mono text-xs text-[#A7F3D0] truncate mt-0.5">
                {simPayload?.lcd_line1 || (isSim ? "[SIM] SIAGA AKTIF" : "LAWU NORMAL LV.1")} •{" "}
                {simPayload?.siren_pattern || "SILENT"}
              </div>
            </div>
            <span
              className={`h-4 w-4 rounded-full border border-white/60 shrink-0 ${
                effectiveLevel >= 4
                  ? "bg-[#9B2226] animate-ping"
                  : effectiveLevel === 3
                  ? "bg-[#E85D04] animate-pulse"
                  : effectiveLevel === 2
                  ? "bg-[#E9A825] animate-pulse"
                  : "bg-[#2D6A4F]"
              }`}
            />
          </button>
        </section>

        {/* 4. Collapsible / High-Contrast Map Layer Controls */}
        <section className="rounded-[12px] bg-white border-2 border-[#1E242B] p-3.5 text-xs shadow-sm">
          <button
            type="button"
            onClick={() => setShowLayersDrawer((v) => !v)}
            aria-expanded={showLayersDrawer}
            className="w-full min-h-[44px] flex items-center justify-between gap-2 font-heading font-bold text-[#1E242B] lg:cursor-default"
          >
            <span className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#1B4332]" /> Layer Peta GIS
            </span>
            <span className="lg:hidden text-[11px] text-[#525B65]">
              {showLayersDrawer ? "Tutup" : "Atur Layer"}
            </span>
          </button>
          <div className={`${showLayersDrawer ? "block" : "hidden lg:block"} mt-1 divide-y divide-[#E2DDD3]`}>
            {[
              ["Zona KRB (I / II / III)", showKrb, setShowKrb],
              ["Batas 14 Desa Lereng", showVillages, setShowVillages],
              ["Jalur Evakuasi Aman", showRoutes, setShowRoutes],
              ["Node IoT Desa", showIot, setShowIot],
              ["Overlay WMS PVMBG", showWms, setShowWms],
            ].map(([label, val, setter]) => (
              <label
                key={label}
                className="min-h-[44px] flex items-center justify-between gap-3 cursor-pointer py-1.5"
              >
                <span className="text-[#1E242B] font-medium">{label}</span>
                <input
                  type="checkbox"
                  checked={val}
                  onChange={(e) => setter(e.target.checked)}
                  className="h-5 w-5 accent-[#1B4332] shrink-0"
                />
              </label>
            ))}
          </div>
        </section>
      </div>

      {/* Right Column: Interactive Leaflet Map & Responsive Village Matrix */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-4 min-w-0">
        <div className="rounded-[12px] border-2 border-[#1E242B] overflow-hidden bg-white shadow-sm">
          <div className="h-[55vh] min-h-[340px] sm:h-[580px] xl:h-[660px] relative">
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
                        BPS: <code style="font-family: JetBrains Mono, monospace;">${p.bps_code}</code><br/>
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

              {/* Assembly Points & Facilities */}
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
                      pathOptions={{
                        color: "#1E242B",
                        fillColor: "#E9A825",
                        fillOpacity: 0.95,
                        weight: 1.5,
                      }}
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

            {/* Desktop Floating Legend (hidden on small mobile so it never obscures map) */}
            <div className="hidden sm:flex absolute bottom-3 left-3 z-[400] rounded-[12px] bg-[#F7F5F0]/95 border-2 border-[#1E242B] px-3 py-2 text-[11px] text-[#1E242B] flex-wrap gap-3 shadow-md">
              <span className="flex items-center gap-1.5 font-medium whitespace-nowrap">
                <span className="h-3 w-3 rounded-full bg-[#D95D39] border border-white" /> Titik Kumpul Aman
              </span>
              <span className="flex items-center gap-1.5 font-medium whitespace-nowrap">
                <span className="h-3 w-3 rounded-full bg-gray-500 border border-[#9B2226]" /> ZONA TIDAK AMAN
              </span>
              <span className="flex items-center gap-1.5 font-medium whitespace-nowrap">
                <span className="h-1 w-4 bg-[#2D6A4F]" /> Jalur Evakuasi
              </span>
              <span className="flex items-center gap-1.5 font-medium whitespace-nowrap">
                <span className="h-3 w-3 rounded-full bg-[#1B4332]" /> Faskes
              </span>
              <span className="flex items-center gap-1.5 font-medium whitespace-nowrap">
                <span className="h-3 w-3 rounded-full bg-[#E9A825] border border-[#1E242B]" /> IoT EWS
              </span>
            </div>
          </div>

          {/* Mobile Non-Obscuring Legend Strip (<640px) */}
          <div className="sm:hidden border-t border-[#E2DDD3] bg-[#F7F5F0] px-3 py-2.5 text-[11px] text-[#1E242B] flex flex-wrap gap-x-3 gap-y-1.5">
            <span className="flex items-center gap-1 font-medium whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D95D39]" /> Titik Aman
            </span>
            <span className="flex items-center gap-1 font-medium whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-full bg-gray-500 border border-[#9B2226]" /> Tidak Aman
            </span>
            <span className="flex items-center gap-1 font-medium whitespace-nowrap">
              <span className="h-1 w-3 bg-[#2D6A4F]" /> Jalur Evakuasi
            </span>
            <span className="flex items-center gap-1 font-medium whitespace-nowrap">
              <span className="h-2.5 w-2.5 rounded-full bg-[#1B4332]" /> Faskes
            </span>
          </div>
        </div>

        {/* Affected Villages Spatial Matrix (Responsive Cards on Mobile + Table on >=640px) */}
        <section className="civic-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading text-sm font-bold text-[#1B4332] flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#D95D39] shrink-0" />
              Dampak Spasial Desa (Level {effectiveLevel})
            </h3>
            <span className="font-mono text-xs text-[#525B65] whitespace-nowrap">
              {statusData?.affected_villages?.length || 0} / {allVillages.length || 14} desa terdampak
            </span>
          </div>

          {/* Mobile Card List (<640px — zero horizontal scroll) */}
          <div className="sm:hidden space-y-2">
            {visibleVillages.map((v) => (
              <div
                key={v.bps_code}
                className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                  v.is_affected ? "border-[#E85D04]/40 bg-[#FFF7ED]" : "border-[#E2DDD3] bg-[#F7F5F0]/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-heading font-bold text-[#1E242B]">{v.name}</span>
                  {v.is_affected ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] border border-[#9B2226]/30 px-2 py-0.5 font-heading text-[10px] font-bold text-[#9B2226] whitespace-nowrap shrink-0">
                      <ShieldAlert className="h-3 w-3" /> {v.intersecting_zones}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#2D6A4F]/30 px-2 py-0.5 font-heading text-[10px] font-semibold text-[#2D6A4F] whitespace-nowrap shrink-0">
                      <MapPin className="h-3 w-3" /> Aman
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#525B65] flex flex-wrap items-center justify-between gap-2">
                  <span>Kec. {v.district}, {v.regency}</span>
                  <span className="font-mono">{v.bps_code}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop/Tablet Table (>=640px) */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[#525B65] border-b border-[#E2DDD3] bg-[#F7F5F0]">
                <tr>
                  <th className="py-2 px-2.5 font-heading">Desa</th>
                  <th className="py-2 px-2.5 font-heading">Kode BPS</th>
                  <th className="py-2 px-2.5 font-heading">Kecamatan / Kab.</th>
                  <th className="py-2 px-2.5 font-heading">Penduduk</th>
                  <th className="py-2 px-2.5 font-heading">Status Zona</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2DDD3]">
                {visibleVillages.map((v) => (
                  <tr key={v.bps_code} className={v.is_affected ? "bg-[#FFF7ED]" : "hover:bg-[#F7F5F0]/60"}>
                    <td className="py-2 px-2.5 font-heading font-semibold text-[#1E242B] whitespace-nowrap">
                      {v.name}
                    </td>
                    <td className="py-2 px-2.5 font-mono text-[11px] text-[#525B65] whitespace-nowrap">
                      {v.bps_code}
                    </td>
                    <td className="py-2 px-2.5 text-[#525B65]">
                      Kec. {v.district}, {v.regency}
                    </td>
                    <td className="py-2 px-2.5 font-mono text-[#1E242B] whitespace-nowrap">
                      {v.population_est.toLocaleString("id-ID")}
                    </td>
                    <td className="py-2 px-2.5">
                      {v.is_affected ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] border border-[#9B2226]/30 px-2.5 py-0.5 font-heading text-[11px] font-bold text-[#9B2226] whitespace-nowrap">
                          <ShieldAlert className="h-3 w-3 shrink-0" /> {v.intersecting_zones}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#2D6A4F]/30 px-2.5 py-0.5 font-heading text-[11px] font-semibold text-[#2D6A4F] whitespace-nowrap">
                          <MapPin className="h-3 w-3 shrink-0" /> Aman
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {allVillages.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAllVillages((v) => !v)}
              className="w-full min-h-[44px] rounded-[10px] border border-[#E2DDD3] bg-[#F7F5F0] py-2 font-heading text-xs font-bold text-[#1B4332] hover:bg-[#E2DDD3]/50 transition"
            >
              {showAllVillages ? "Ringkas Daftar Desa" : `Lihat Semua ${allVillages.length} Desa`}
            </button>
          )}
        </section>
      </div>
    </div>
  );
}

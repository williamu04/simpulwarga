import React, { useEffect, useState } from "react";
import { RefreshCw, Mountain, Camera, Activity, Flame, Plane, Compass } from "lucide-react";
import { apiFetch, formatWibTime, LEVEL_BADGES } from "../api";

export default function MagmaFeedView({ statusData }) {
  const [liveFeeds, setLiveFeeds] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadFeeds = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch("/api/status/magma-live");
      setLiveFeeds(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeeds();
  }, []);

  const official = statusData?.official || {};
  const regional = official.regional_volcanoes || [];
  const ven = liveFeeds?.ven_latest?.data?.data;
  const vona = liveFeeds?.vona_latest?.data?.data;
  const visuals = liveFeeds?.visual_latest?.data?.data?.data || [];
  const helicorders = liveFeeds?.helicorder_latest?.data?.data?.data || [];
  const eq = liveFeeds?.earthquake_latest?.data?.data;
  const gm = liveFeeds?.ground_movement_latest?.data?.data?.laporan;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Integrasi Data Resmi MAGMA Open API v2</h2>
          <p className="text-xs text-slate-400">
            Seluruh data di bawah diambil dari proxy backend ter-cache dan ditampilkan apa adanya dari PVMBG.
          </p>
        </div>
        <button
          onClick={loadFeeds}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Muat Ulang Cache MAGMA
        </button>
      </div>

      {error && <div className="rounded-xl bg-rose-500/20 border border-rose-500/40 p-3 text-xs text-rose-200">{error}</div>}

      {/* Gunung Api Aktif Regional Jawa Tengah & Jawa Timur */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Mountain className="h-4 w-4 text-amber-400" />
          Pemantauan Gunung Api Terdekat (Jawa Tengah, DIY & Jawa Timur — VAR Resmi PVMBG)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {regional.map((v) => {
            const b = LEVEL_BADGES[v.activity_level] || LEVEL_BADGES[1];
            return (
              <div key={v.code} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-white text-sm">{v.name} ({v.code})</div>
                    <div className="text-[11px] text-slate-400">{v.regency} • {v.province}</div>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${b.bg}`}>{b.label}</span>
                </div>
                {v.visual_summary && (
                  <p className="text-[11px] text-slate-300 line-clamp-3">{v.visual_summary}</p>
                )}
                {v.recommendation && (
                  <details className="text-[11px]">
                    <summary className="cursor-pointer text-sky-400 font-semibold">Lihat Rekomendasi Asli PVMBG</summary>
                    <p className="mt-1.5 text-slate-300 whitespace-pre-line">{v.recommendation}</p>
                  </details>
                )}
                <div className="text-[10px] text-slate-500">Notice: {v.noticenumber || "-"} • {v.report_date || "-"}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* VEN, VONA, EQ, Ground Movement */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ven && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Flame className="h-4 w-4 text-rose-400" /> Kejadian Letusan Terkini (VEN Latest)
            </h3>
            <div className="text-xs text-slate-300 space-y-1">
              <div className="font-bold text-white text-sm">G. {ven.nama_gunung_api} ({ven.code_ga}) — {ven.tingkat_aktivitas}</div>
              <div>Waktu: {ven.local_datetime} {ven.time_zone}</div>
              <p className="text-slate-400 whitespace-pre-line line-clamp-4">{ven.rekomendasi}</p>
              {ven.foto && <img src={ven.foto} alt={ven.nama_gunung_api} className="mt-2 rounded-lg max-h-44 w-full object-cover border border-slate-800" />}
            </div>
          </div>
        )}

        {vona && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Plane className="h-4 w-4 text-orange-400" /> Peringatan Abu Penerbangan (VONA Latest)
            </h3>
            <div className="text-xs text-slate-300 space-y-1">
              <div className="font-bold text-white text-sm">
                G. {vona.volcano} ({vona.code_id}) • Kode Warna: <span className="text-orange-300">{vona.cu_code}</span>
              </div>
              <div>Notice: {vona.noticenumber} • Diterbitkan: {vona.issued}</div>
              <p className="text-slate-400">{vona.description || vona.vas}</p>
            </div>
          </div>
        )}

        {eq && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Activity className="h-4 w-4 text-cyan-400" /> Analisis Geologi Gempa Bumi Terkini
            </h3>
            <div className="text-xs text-slate-300 space-y-1">
              <div className="font-semibold text-white">{eq.title || eq.area || "Gempa Bumi Indonesia"}</div>
              <div>Magnitudo: {eq.magnitude || "-"} • Kedalaman: {eq.depth || "-"}</div>
              <div className="text-slate-400">{eq.local_datetime || formatWibTime(liveFeeds?.earthquake_latest?.fetched_at)}</div>
            </div>
          </div>
        )}

        {gm && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Compass className="h-4 w-4 text-emerald-400" /> Tanggapan Gerakan Tanah Terkini
            </h3>
            <div className="text-xs text-slate-300 space-y-1">
              <div className="font-semibold text-white">{gm.judul}</div>
              <div>Pelapor: {gm.pelapor} • {gm.updated_at}</div>
            </div>
          </div>
        )}
      </div>

      {/* Visual CCTV & Helicorder */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Camera className="h-4 w-4 text-sky-400" /> Citra CCTV Gunung Api (MAGMA Visual)
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {visuals.slice(0, 4).map((item) => (
              <div key={item.id} className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden">
                {item.urls?.[0] && <img src={item.urls[0]} alt={item.volcano_name} className="h-28 w-full object-cover" />}
                <div className="p-2 text-[11px]">
                  <div className="font-bold text-white">{item.volcano_name}</div>
                  <div className="text-slate-400">{item.station} ({item.sensor})</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-400" /> Seismogram (MAGMA Helicorder)
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {helicorders.slice(0, 4).map((h) => (
              <div key={h.id} className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden">
                {h.preview?.url && <img src={h.preview.url} alt={h.scnl} className="h-28 w-full object-cover bg-white" />}
                <div className="p-2 text-[11px]">
                  <div className="font-bold text-white">{h.volcano_name}</div>
                  <div className="text-slate-400">{h.scnl}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

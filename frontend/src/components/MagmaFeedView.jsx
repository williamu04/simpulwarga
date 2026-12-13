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
    <div className="space-y-5">
      <div className="civic-card p-4 sm:p-5 topo-bg flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-prose min-w-0">
          <h2 className="font-heading text-base sm:text-lg font-bold text-[#1B4332]">
            Data Resmi MAGMA Open API v2
          </h2>
          <p className="text-xs text-[#525B65]">
            Status gunung api, VAR, VEN, VONA, dan analisis geohazard diambil via proxy server-side tanpa modifikasi.
          </p>
        </div>
        <button
          onClick={loadFeeds}
          disabled={loading}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-[12px] bg-[#1B4332] px-4 py-2 font-heading text-xs font-bold text-white hover:bg-[#143326] disabled:opacity-50 transition whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${loading ? "animate-spin" : ""}`} />
          <span>Segarkan Cache</span>
        </button>
      </div>

      {error && (
        <div className="rounded-[12px] bg-[#FEF2F2] border border-[#9B2226]/40 p-3 text-xs text-[#9B2226]">
          {error}
        </div>
      )}

      {/* Gunung Api Aktif Regional Jawa Tengah & Jawa Timur */}
      <div className="civic-card p-4 sm:p-5 space-y-4">
        <h3 className="font-heading text-sm font-bold text-[#1B4332] flex items-center gap-2">
          <Mountain className="h-4 w-4 text-[#D95D39] shrink-0" />
          Gunung Api Terdekat (Jawa Tengah, DIY & Jawa Timur)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {regional.map((v) => {
            const b = LEVEL_BADGES[v.activity_level] || LEVEL_BADGES[1];
            return (
              <div key={v.code} className="rounded-[12px] border border-[#E2DDD3] bg-[#F7F5F0]/60 p-3.5 flex flex-col justify-between gap-2.5 min-w-0">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-heading font-bold text-[#1E242B] text-sm truncate">
                        {v.name} <span className="font-mono text-xs text-[#525B65]">({v.code})</span>
                      </div>
                      <div className="text-[11px] text-[#525B65] truncate">
                        {v.regency} • {v.province}
                      </div>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-heading text-[10px] font-bold whitespace-nowrap shrink-0 ${b.bg}`}
                    >
                      {b.label}
                    </span>
                  </div>
                  {v.visual_summary && (
                    <p className="text-[11px] text-[#1E242B] line-clamp-2 leading-relaxed">
                      {v.visual_summary}
                    </p>
                  )}
                  {v.recommendation && (
                    <details className="text-[11px]">
                      <summary className="min-h-[44px] flex items-center cursor-pointer font-heading text-[#1B4332] font-semibold hover:underline">
                        Lihat Detail Rekomendasi PVMBG
                      </summary>
                      <p className="mt-1 rounded-lg bg-white border border-[#E2DDD3] p-2.5 text-[#1E242B] whitespace-pre-line leading-relaxed max-w-prose">
                        {v.recommendation}
                      </p>
                    </details>
                  )}
                </div>
                <div className="font-mono text-[10px] text-[#525B65] pt-2 border-t border-[#E2DDD3] whitespace-nowrap overflow-hidden text-ellipsis">
                  Notice: {v.noticenumber || "-"} • {v.report_date || "-"}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* VEN, VONA, EQ, Ground Movement */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ven && (
          <div className="civic-card p-4 space-y-2.5 min-w-0">
            <h3 className="font-heading text-sm font-bold text-[#1B4332] flex items-center gap-2">
              <Flame className="h-4 w-4 text-[#E85D04] shrink-0" /> Kejadian Letusan (VEN)
            </h3>
            <div className="text-xs text-[#1E242B] space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-heading font-bold text-sm">
                  G. {ven.nama_gunung_api} ({ven.code_ga})
                </span>
                <span className="rounded-full bg-[#FFF7ED] border border-[#E85D04]/40 px-2.5 py-0.5 font-heading text-[10px] font-bold text-[#9A3412] whitespace-nowrap shrink-0">
                  {ven.tingkat_aktivitas}
                </span>
              </div>
              <div className="font-mono text-[11px] text-[#525B65] whitespace-nowrap">
                {ven.local_datetime} {ven.time_zone}
              </div>
              <p className="text-[#525B65] whitespace-pre-line line-clamp-3 leading-relaxed max-w-prose">
                {ven.rekomendasi}
              </p>
              {ven.foto && (
                <img
                  src={ven.foto}
                  alt={ven.nama_gunung_api}
                  className="mt-2 rounded-lg max-h-44 w-full object-cover border border-[#E2DDD3]"
                />
              )}
            </div>
          </div>
        )}

        {vona && (
          <div className="civic-card p-4 space-y-2.5 min-w-0">
            <h3 className="font-heading text-sm font-bold text-[#1B4332] flex items-center gap-2">
              <Plane className="h-4 w-4 text-[#D95D39] shrink-0" /> Peringatan Abu (VONA)
            </h3>
            <div className="text-xs text-[#1E242B] space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-heading font-bold text-sm">
                  G. {vona.volcano} ({vona.code_id})
                </span>
                <span className="rounded-full bg-[#FFF7ED] border border-[#E85D04]/40 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#E85D04] whitespace-nowrap shrink-0">
                  {vona.cu_code}
                </span>
              </div>
              <div className="font-mono text-[11px] text-[#525B65] whitespace-nowrap">
                {vona.noticenumber} • {vona.issued}
              </div>
              <p className="text-[#525B65] line-clamp-3 leading-relaxed max-w-prose">
                {vona.description || vona.vas}
              </p>
            </div>
          </div>
        )}

        {eq && (
          <div className="civic-card p-4 space-y-2 min-w-0">
            <h3 className="font-heading text-sm font-bold text-[#1B4332] flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#2D6A4F] shrink-0" /> Gempa Bumi Terkini
            </h3>
            <div className="text-xs text-[#1E242B] space-y-1">
              <div className="font-heading font-semibold line-clamp-2 max-w-prose">
                {eq.judul || "Gempa Bumi Indonesia"}
              </div>
              <div className="font-mono text-[11px] text-[#1E242B]">
                M {eq.magnitude || "-"} • Kedalaman {eq.kedalaman || "-"} km
              </div>
              <div className="font-mono text-[11px] text-[#525B65] whitespace-nowrap">
                {eq.local_datetime || formatWibTime(liveFeeds?.earthquake_latest?.fetched_at)} {eq.time_zone || ""}
              </div>
            </div>
          </div>
        )}

        {gm && (
          <div className="civic-card p-4 space-y-2 min-w-0">
            <h3 className="font-heading text-sm font-bold text-[#1B4332] flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#2D6A4F] shrink-0" /> Gerakan Tanah Terkini
            </h3>
            <div className="text-xs text-[#1E242B] space-y-1">
              <div className="font-heading font-semibold line-clamp-2 max-w-prose">{gm.judul}</div>
              <div className="font-mono text-[11px] text-[#525B65]">
                Pelapor: {gm.pelapor}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Visual CCTV & Helicorder */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="civic-card p-4 space-y-3 min-w-0">
          <h3 className="font-heading text-sm font-bold text-[#1B4332] flex items-center gap-2">
            <Camera className="h-4 w-4 text-[#D95D39] shrink-0" /> Citra CCTV Gunung Api
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {visuals.slice(0, 4).map((item) => (
              <div key={item.id} className="rounded-xl border border-[#E2DDD3] bg-[#F7F5F0] overflow-hidden">
                {item.urls?.[0] && (
                  <img src={item.urls[0]} alt={item.volcano_name} className="h-28 w-full object-cover" />
                )}
                <div className="p-2 text-[11px]">
                  <div className="font-heading font-bold text-[#1E242B] truncate">{item.volcano_name}</div>
                  <div className="font-mono text-[#525B65] truncate">
                    {item.station} ({item.sensor})
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="civic-card p-4 space-y-3 min-w-0">
          <h3 className="font-heading text-sm font-bold text-[#1B4332] flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#2D6A4F] shrink-0" /> Seismogram Helicorder
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {helicorders.slice(0, 4).map((h) => (
              <div key={h.id} className="rounded-xl border border-[#E2DDD3] bg-[#F7F5F0] overflow-hidden">
                {h.preview?.url && (
                  <img src={h.preview.url} alt={h.scnl} className="h-28 w-full object-cover bg-white" />
                )}
                <div className="p-2 text-[11px]">
                  <div className="font-heading font-bold text-[#1E242B] truncate">{h.volcano_name}</div>
                  <div className="font-mono text-[#525B65] truncate">{h.scnl}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

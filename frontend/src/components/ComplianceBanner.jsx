import React from "react";
import { AlertTriangle, ShieldAlert, Clock, CheckCircle2, FileText } from "lucide-react";
import {
  formatWibTime,
  OFFICIAL_ATTRIBUTION_TEXT,
  OFFICIAL_DISCLAIMER_TEXT,
} from "../api";

export function SimulationOverrideBar({ statusData, onResetSimulation, hasAuth }) {
  if (!statusData?.is_simulation_active) return null;
  const simulation = statusData?.simulation;

  return (
    <div
      role="alert"
      className="w-full bg-[#3A86FF] text-white border-b-2 border-[#1D4ED8] shadow-md"
    >
      <div className="max-w-7xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/20 shrink-0">
            <AlertTriangle className="h-5 w-5 text-white animate-pulse" />
          </span>
          <div>
            <div className="font-heading text-xs sm:text-sm font-bold tracking-wide uppercase">
              MODE SIMULASI / LATIHAN AKTIF — BUKAN PERINGATAN RESMI PVMBG
            </div>
            <div className="text-[11px] sm:text-xs text-white/90">
              Skenario: <span className="font-semibold">{simulation?.scenario_title}</span> ({simulation?.status_label}) • Data resmi MAGMA Indonesia tetap terisolasi.
            </div>
          </div>
        </div>
        {hasAuth && (
          <button
            onClick={onResetSimulation}
            className="rounded-lg bg-white px-3.5 py-1.5 font-heading text-xs font-bold text-[#1E242B] hover:bg-[#F7F5F0] transition shadow-sm"
          >
            Akhiri Simulasi
          </button>
        )}
      </div>
    </div>
  );
}

export default function ComplianceBanner({ statusData, showRecommendation = false }) {
  const official = statusData?.official || {};
  const isStale = Boolean(official.stale);

  return (
    <section
      aria-label="Atribusi Resmi dan Kepatuhan Data PVMBG"
      className="civic-card p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B4332] px-3 py-1 font-heading font-semibold text-white">
            <ShieldAlert className="h-3.5 w-3.5 text-[#E9A825]" />
            {OFFICIAL_ATTRIBUTION_TEXT}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${
              isStale
                ? "bg-[#FEF2F2] text-[#9B2226] border-[#9B2226]/30"
                : "bg-[#ECFDF5] text-[#2D6A4F] border-[#2D6A4F]/30"
            }`}
          >
            <CheckCircle2 className="h-3 w-3" />
            {isStale ? "CACHE KEDALUWARSA" : "CACHE SEGAR"}
          </span>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#525B65]">
          <Clock className="h-3.5 w-3.5 text-[#1B4332]" />
          <span>Diperbarui: {formatWibTime(official.fetched_at)}</span>
        </div>
      </div>

      {showRecommendation && official.recommendation && (
        <div className="rounded-xl border border-[#E2DDD3] bg-[#F7F5F0] p-3 space-y-1">
          <div className="flex items-center gap-1.5 font-heading text-xs font-bold text-[#1B4332]">
            <FileText className="h-3.5 w-3.5" />
            Rekomendasi Resmi PVMBG (Teks Asli Tanpa Modifikasi)
          </div>
          <p className="text-xs text-[#1E242B] leading-relaxed whitespace-pre-line">
            {official.recommendation}
          </p>
        </div>
      )}

      <p className="text-[11px] text-[#525B65] border-t border-[#E2DDD3] pt-2">
        <strong className="text-[#1E242B]">Disclaimer:</strong> {OFFICIAL_DISCLAIMER_TEXT}
      </p>
    </section>
  );
}

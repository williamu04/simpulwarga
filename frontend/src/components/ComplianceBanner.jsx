import React, { useState } from "react";
import { AlertTriangle, ShieldAlert, Clock, CheckCircle2, FileText, ChevronDown, ChevronUp } from "lucide-react";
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
      <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/20 shrink-0">
            <AlertTriangle className="h-5 w-5 text-white animate-pulse" />
          </span>
          <div className="min-w-0">
            <div className="font-heading text-xs sm:text-sm font-bold tracking-wide uppercase">
              MODE SIMULASI / LATIHAN AKTIF — BUKAN PERINGATAN RESMI PVMBG
            </div>
            <div className="text-[11px] sm:text-xs text-white/95 truncate">
              Skenario: <span className="font-semibold">{simulation?.scenario_title}</span> ({simulation?.status_label})
            </div>
          </div>
        </div>
        {hasAuth && (
          <button
            onClick={onResetSimulation}
            className="min-h-[44px] shrink-0 whitespace-nowrap rounded-[10px] bg-white px-4 py-2 font-heading text-xs font-bold text-[#9B2226] border border-[#9B2226]/30 hover:bg-[#FEF2F2] transition shadow-sm"
          >
            Akhiri Simulasi
          </button>
        )}
      </div>
    </div>
  );
}

export default function ComplianceBanner({ statusData, showRecommendation = false }) {
  const [expanded, setExpanded] = useState(false);
  const official = statusData?.official || {};
  const isStale = Boolean(official.stale);

  return (
    <section
      aria-label="Atribusi Resmi dan Kepatuhan Data PVMBG"
      className="civic-card p-3.5 sm:p-4 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B4332] px-3 py-1 font-heading text-[11px] font-semibold text-white whitespace-nowrap shrink-0">
            <ShieldAlert className="h-3.5 w-3.5 text-[#E9A825] shrink-0" />
            <span>{OFFICIAL_ATTRIBUTION_TEXT}</span>
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium whitespace-nowrap shrink-0 ${
              isStale
                ? "bg-[#FEF2F2] text-[#9B2226] border-[#9B2226]/30"
                : "bg-[#ECFDF5] text-[#2D6A4F] border-[#2D6A4F]/30"
            }`}
          >
            <CheckCircle2 className="h-3 w-3 shrink-0" />
            {isStale ? "CACHE KEDALUWARSA" : "CACHE SEGAR"}
          </span>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#525B65] whitespace-nowrap shrink-0">
          <Clock className="h-3.5 w-3.5 text-[#1B4332] shrink-0" />
          <span>Diperbarui: {formatWibTime(official.fetched_at)}</span>
        </div>
      </div>

      {showRecommendation && official.recommendation && (
        <div className="rounded-xl border border-[#E2DDD3] bg-[#F7F5F0] p-3 space-y-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="w-full min-h-[44px] flex items-center justify-between gap-2 text-left font-heading text-xs font-bold text-[#1B4332]"
          >
            <span className="flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 shrink-0" />
              Rekomendasi Resmi PVMBG (Teks Asli)
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] whitespace-nowrap shrink-0 text-[#525B65]">
              {expanded ? "Ringkas" : "Baca Lengkap"}
              {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </span>
          </button>
          <p
            className={`text-xs text-[#1E242B] leading-relaxed whitespace-pre-line max-w-prose ${
              expanded ? "" : "line-clamp-2"
            }`}
          >
            {official.recommendation}
          </p>
        </div>
      )}

      <p className="text-[11px] text-[#525B65] border-t border-[#E2DDD3] pt-2 leading-relaxed">
        <strong className="text-[#1E242B]">Disclaimer:</strong> {OFFICIAL_DISCLAIMER_TEXT}
      </p>
    </section>
  );
}

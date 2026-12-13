import React from "react";
import { AlertTriangle, ShieldAlert, Clock, Info } from "lucide-react";
import { formatWibTime } from "../api";

export default function ComplianceBanner({ statusData, onResetSimulation, hasAuth }) {
  const official = statusData?.official || {};
  const simulation = statusData?.simulation;
  const isSim = Boolean(statusData?.is_simulation_active);

  return (
    <div className="space-y-2">
      {isSim && (
        <div className="rounded-xl border-2 border-amber-400 bg-amber-500/20 px-4 py-3 text-amber-100 shadow-lg flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-6 w-6 text-amber-300 shrink-0 animate-pulse" />
            <div>
              <div className="text-sm font-extrabold tracking-wide uppercase text-amber-200">
                MODE SIMULASI / LATIHAN AKTIF — {simulation?.status_label}
              </div>
              <div className="text-xs text-amber-100/90">
                Skenario: <span className="font-semibold">{simulation?.scenario_title}</span> | Data resmi MAGMA Indonesia tetap terisolasi dan tidak diubah.
              </div>
            </div>
          </div>
          {hasAuth && (
            <button
              onClick={onResetSimulation}
              className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 transition"
            >
              Hentikan Simulasi
            </button>
          )}
        </div>
      )}

      <div className="rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-2.5 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-sky-400 shrink-0" />
          <span>
            Sumber Data Resmi: <strong className="text-white">MAGMA Indonesia, PVMBG</strong> •{" "}
            <span className="text-amber-300 font-medium">
              Disclaimer: Aplikasi ini bukan kanal peringatan resmi PVMBG.
            </span>
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-slate-400">
          <Clock className="h-3.5 w-3.5" />
          <span>Pembaruan Terakhir: {formatWibTime(official.fetched_at)}</span>
          {official.stale && (
            <span className="ml-1 inline-flex items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-300">
              <Info className="h-3 w-3" /> Cache Lama
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

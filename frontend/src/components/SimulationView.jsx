import React, { useEffect, useState } from "react";
import { Play, RotateCcw, Lock, LogOut, Send, Radio, UserPlus, MessageSquare, QrCode, Zap } from "lucide-react";
import { apiFetch, formatWibTime } from "../api";
import BrandLogo from "./BrandLogo";

function CommunityBotQrSvg() {
  return (
    <svg
      viewBox="0 0 84 84"
      className="h-20 w-20 rounded-lg border border-[#E2DDD3] bg-white p-1.5 shrink-0"
      aria-label="QR Onboarding Bot SiagaLawu"
    >
      <rect x="4" y="4" width="22" height="22" rx="3" stroke="#1B4332" strokeWidth="4" fill="none" />
      <rect x="10" y="10" width="10" height="10" rx="1.5" fill="#1B4332" />
      <rect x="58" y="4" width="22" height="22" rx="3" stroke="#1B4332" strokeWidth="4" fill="none" />
      <rect x="64" y="10" width="10" height="10" rx="1.5" fill="#1B4332" />
      <rect x="4" y="58" width="22" height="22" rx="3" stroke="#1B4332" strokeWidth="4" fill="none" />
      <rect x="10" y="64" width="10" height="10" rx="1.5" fill="#1B4332" />
      <rect x="34" y="8" width="6" height="6" fill="#1B4332" />
      <rect x="44" y="14" width="6" height="6" fill="#D95D39" />
      <rect x="34" y="24" width="12" height="6" fill="#1B4332" />
      <rect x="8" y="34" width="12" height="6" fill="#1B4332" />
      <rect x="26" y="36" width="10" height="10" rx="2" fill="#D95D39" />
      <rect x="42" y="36" width="8" height="8" fill="#1B4332" />
      <rect x="56" y="34" width="10" height="6" fill="#1B4332" />
      <rect x="70" y="38" width="8" height="8" fill="#1B4332" />
      <rect x="34" y="52" width="10" height="6" fill="#1B4332" />
      <rect x="52" y="50" width="10" height="10" fill="#1B4332" />
      <rect x="68" y="54" width="10" height="10" fill="#D95D39" />
      <rect x="36" y="66" width="12" height="10" fill="#1B4332" />
      <rect x="56" y="68" width="12" height="8" fill="#1B4332" />
    </svg>
  );
}

export default function SimulationView({ statusData, user, onAuthSuccess, onLogout, onStatusChanged }) {
  const [username, setUsername] = useState("bpbd_lawu");
  const [password, setPassword] = useState("bpbdlawu2026");
  const [authError, setAuthError] = useState("");

  const [level, setLevel] = useState(3);
  const [scenarioTitle, setScenarioTitle] = useState("Simulasi Peningkatan Aktivitas Lawu Level III (Siaga)");
  const [targetVillageBps, setTargetVillageBps] = useState("");
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);

  const [logs, setLogs] = useState({ events: [], dispatches: [] });
  const [subName, setSubName] = useState("");
  const [subContact, setSubContact] = useState("");
  const [subPlatform, setSubPlatform] = useState("WA");
  const [subVillage, setSubVillage] = useState("3313072001");
  const [subNotice, setSubNotice] = useState("");
  const [botTestReply, setBotTestReply] = useState("");

  const loadLogs = async () => {
    try {
      const data = await apiFetch("/api/alerts/logs?limit=15");
      setLogs(data);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadLogs();
  }, [statusData?.simulation?.event_id]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError("");
    try {
      const res = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      localStorage.setItem("simpulwarga_jwt", res.access_token);
      localStorage.setItem("simpulwarga_user", JSON.stringify(res.user));
      onAuthSuccess(res.user);
    } catch (err) {
      setAuthError(err.message);
    }
  };

  const handleTriggerSim = async (e) => {
    e.preventDefault();
    setSimLoading(true);
    setSimResult(null);
    try {
      const res = await apiFetch("/api/simulation/trigger", {
        method: "POST",
        body: JSON.stringify({
          level: Number(level),
          scenario_title: scenarioTitle,
          target_village_bps: targetVillageBps || null,
        }),
      });
      setSimResult(res);
      await onStatusChanged();
      await loadLogs();
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setSimLoading(false);
    }
  };

  const handleReset = async () => {
    setSimLoading(true);
    try {
      await apiFetch("/api/simulation/reset", { method: "POST" });
      setSimResult(null);
      await onStatusChanged();
      await loadLogs();
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setSimLoading(false);
    }
  };

  const handleAddSubscriber = async (e) => {
    e.preventDefault();
    setSubNotice("");
    try {
      const res = await apiFetch("/api/subscribers", {
        method: "POST",
        body: JSON.stringify({
          village_bps: subVillage,
          platform: subPlatform,
          chat_id: subContact,
          full_name: subName,
        }),
      });
      setSubNotice(res.message);
      setSubName("");
      setSubContact("");
    } catch (err) {
      setSubNotice(`Gagal: ${err.message}`);
    }
  };

  const handleTestBotCommand = async (cmd) => {
    try {
      const res = await apiFetch("/api/webhooks/whatsapp", {
        method: "POST",
        body: JSON.stringify({ sender: "+6281200001001", message: cmd }),
      });
      setBotTestReply(res.reply);
    } catch (err) {
      setBotTestReply(`Error: ${err.message}`);
    }
  };

  const villages = statusData?.all_villages || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Admin Drill Control + Community Bot Preview */}
      <div className="lg:col-span-5 space-y-4 min-w-0">
        {!user ? (
          <form onSubmit={handleLogin} className="civic-card p-5 space-y-4">
            <div className="flex items-center gap-2 font-heading text-sm font-bold text-[#1B4332]">
              <Lock className="h-4 w-4 text-[#D95D39] shrink-0" />
              Login Admin Drill (JWT)
            </div>
            <p className="text-xs text-[#525B65]">
              Simulasi latihan dilindungi autentikasi JWT agar tidak disalahgunakan.
            </p>
            {authError && (
              <div className="rounded-lg bg-[#FEF2F2] border border-[#9B2226]/30 p-2.5 text-xs text-[#9B2226]">
                {authError}
              </div>
            )}
            <div className="space-y-2 text-xs">
              <label className="block font-heading font-semibold text-[#1E242B]">Username</label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full min-h-[44px] rounded-[12px] border border-[#E2DDD3] bg-[#F7F5F0] px-3 py-2 font-mono text-[#1E242B] focus:border-[#1B4332] focus:outline-none"
              />
              <label className="block font-heading font-semibold text-[#1E242B]">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] rounded-[12px] border border-[#E2DDD3] bg-[#F7F5F0] px-3 py-2 font-mono text-[#1E242B] focus:border-[#1B4332] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-[12px] bg-[#1B4332] py-2.5 font-heading text-xs font-bold text-white hover:bg-[#143326] transition"
            >
              Masuk Panel Simulasi
            </button>
            <div className="rounded-xl bg-[#F7F5F0] border border-[#E2DDD3] p-3 text-[11px] text-[#525B65] space-y-1">
              <div className="font-heading font-bold text-[#1B4332]">Akun Demo Pengujian Juri:</div>
              <div>
                • BPBD: <code className="font-mono text-[#1E242B]">bpbd_lawu</code> /{" "}
                <code className="font-mono text-[#1E242B]">bpbdlawu2026</code>
              </div>
              <div>
                • Pemdes: <code className="font-mono text-[#1E242B]">pemdes_gondosuli</code> /{" "}
                <code className="font-mono text-[#1E242B]">gondosuli2026</code>
              </div>
              <div>
                • Sekolah: <code className="font-mono text-[#1E242B]">sekolah_tawangmangu</code> /{" "}
                <code className="font-mono text-[#1E242B]">sman2026</code>
              </div>
            </div>
          </form>
        ) : (
          <form onSubmit={handleTriggerSim} className="civic-card border-2 border-[#3A86FF] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono text-[11px] text-[#3A86FF] font-bold uppercase whitespace-nowrap">
                  PANEL LATIHAN TERISOLASI
                </div>
                <div className="font-heading text-sm font-bold text-[#1E242B] truncate">
                  {user.display_name} ({user.role})
                </div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[44px] inline-flex items-center gap-1 rounded-lg bg-[#F7F5F0] border border-[#E2DDD3] px-3 py-1.5 text-xs font-semibold text-[#525B65] hover:text-[#1E242B] whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" /> Keluar
              </button>
            </div>

            {authError && (
              <div className="rounded-lg bg-[#FEF2F2] p-2 text-xs text-[#9B2226]">{authError}</div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-heading font-semibold text-[#1E242B] mb-1">
                  Level Simulasi
                </label>
                <select
                  value={level}
                  onChange={(e) => {
                    const lv = Number(e.target.value);
                    setLevel(lv);
                    const titles = {
                      1: "Latihan Kesiapsiagaan Level I (Normal)",
                      2: "Simulasi Erupsi Freatik Level II (Waspada)",
                      3: "Simulasi Peningkatan Aktivitas Level III (Siaga)",
                      4: "Simulasi Tanggap Darurat Level IV (Awas)",
                    };
                    setScenarioTitle(titles[lv]);
                  }}
                  className="w-full min-h-[44px] rounded-[12px] border border-[#E2DDD3] bg-[#F7F5F0] px-3 py-2 text-[#1E242B]"
                >
                  <option value={1}>Level I — Normal (Uji Sistem Hijau)</option>
                  <option value={2}>Level II — Waspada (KRB III + Sirine)</option>
                  <option value={3}>Level III — Siaga (KRB III/II + Evakuasi)</option>
                  <option value={4}>Level IV — Awas (Seluruh KRB + Evakuasi)</option>
                </select>
              </div>

              <div>
                <label className="block font-heading font-semibold text-[#1E242B] mb-1">
                  Judul Skenario
                </label>
                <input
                  value={scenarioTitle}
                  onChange={(e) => setScenarioTitle(e.target.value)}
                  className="w-full min-h-[44px] rounded-[12px] border border-[#E2DDD3] bg-[#F7F5F0] px-3 py-2 text-[#1E242B]"
                  required
                />
              </div>

              <div>
                <label className="block font-heading font-semibold text-[#1E242B] mb-1">
                  Fokus Desa (Opsional)
                </label>
                <select
                  value={targetVillageBps}
                  onChange={(e) => setTargetVillageBps(e.target.value)}
                  className="w-full min-h-[44px] rounded-[12px] border border-[#E2DDD3] bg-[#F7F5F0] px-3 py-2 text-[#1E242B]"
                >
                  <option value="">Otomatis berdasarkan Zona KRB PostGIS</option>
                  {villages.map((v) => (
                    <option key={v.bps_code} value={v.bps_code}>
                      Desa {v.name} — {v.regency}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={simLoading}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-[12px] bg-[#3A86FF] px-4 py-2.5 font-heading text-xs font-bold text-white hover:bg-[#2563EB] disabled:opacity-50 transition whitespace-nowrap"
              >
                <Play className="h-4 w-4 shrink-0" /> Mulai Simulasi
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={simLoading}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-[12px] border border-[#9B2226] bg-[#FEF2F2] px-4 py-2.5 font-heading text-xs font-bold text-[#9B2226] hover:bg-[#fee2e2] whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4 shrink-0" /> Akhiri Simulasi
              </button>
            </div>

            {simResult && (
              <div className="rounded-xl bg-[#ECFDF5] border border-[#2D6A4F]/40 p-3 text-xs text-[#1B4332] space-y-1">
                <div className="font-heading font-bold">Simulasi Terisolasi Aktif!</div>
                <div className="font-mono text-[11px]">
                  {simResult.affected_villages?.length || 0} desa • MQTT:{" "}
                  {simResult.mqtt_published ? "TERKIRIM" : "GAGAL"} • Log: {simResult.dispatch_count}
                </div>
              </div>
            )}
          </form>
        )}

        {/* Community Bot Preview & 1-Tap Command Tester */}
        <div className="civic-card overflow-hidden">
          <div className="bg-[#1B4332] px-4 py-3 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-heading text-sm font-bold">
              <MessageSquare className="h-4 w-4 text-[#E9A825] shrink-0" />
              Bot Warga (Telegram & WA)
            </div>
            <QrCode className="h-4 w-4 text-white/80 shrink-0" />
          </div>

          <div className="p-4 space-y-3">
            <div className="flex items-center gap-3.5">
              <CommunityBotQrSvg />
              <div className="text-xs space-y-1.5 min-w-0">
                <div className="font-heading font-bold text-[#1E242B]">Perintah Bot Warga:</div>
                <div className="space-y-1 font-mono text-[11px] text-[#1E242B]">
                  <div>
                    <span className="rounded bg-[#1B4332]/10 px-1.5 py-0.5 text-[#1B4332] font-bold">/daftar</span>{" "}
                    Pilih Desa
                  </div>
                  <div>
                    <span className="rounded bg-[#1B4332]/10 px-1.5 py-0.5 text-[#1B4332] font-bold">/status</span>{" "}
                    Status PVMBG
                  </div>
                  <div>
                    <span className="rounded bg-[#1B4332]/10 px-1.5 py-0.5 text-[#1B4332] font-bold">/rute</span>{" "}
                    Titik Kumpul
                  </div>
                </div>
              </div>
            </div>

            {/* 1-Tap Interactive Bot Adapter Tester */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleTestBotCommand("/status")}
                className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#F7F5F0] border border-[#1B4332]/30 px-3 py-1.5 font-mono text-[11px] font-bold text-[#1B4332] hover:bg-[#1B4332]/10 whitespace-nowrap"
              >
                <Zap className="h-3.5 w-3.5 text-[#D95D39]" /> Uji /status
              </button>
              <button
                type="button"
                onClick={() => handleTestBotCommand("/edukasi")}
                className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#F7F5F0] border border-[#1B4332]/30 px-3 py-1.5 font-mono text-[11px] font-bold text-[#1B4332] hover:bg-[#1B4332]/10 whitespace-nowrap"
              >
                <Zap className="h-3.5 w-3.5 text-[#D95D39]" /> Uji /edukasi
              </button>
            </div>

            <div className="rounded-xl bg-[#F7F5F0] border border-[#E2DDD3] p-3 space-y-2 text-[11px]">
              <div className="ml-auto max-w-[75%] rounded-xl rounded-tr-none bg-[#1B4332] px-3 py-1.5 text-white font-mono">
                /status
              </div>
              <div className="mr-auto max-w-[95%] rounded-xl rounded-tl-none bg-white border border-[#E2DDD3] px-3 py-2 text-[#1E242B] shadow-sm space-y-1">
                <div className="flex items-center gap-1.5 font-heading font-bold text-[#1B4332]">
                  <BrandLogo variant="only" className="h-4 w-4 rounded-none" />
                  SimpulWarga • SiagaLawu Bot
                </div>
                <div className="whitespace-pre-line break-words">
                  {botTestReply || "Desa Terdaftar: Gondosuli, Kab. Karanganyar\nSumber: MAGMA Indonesia, PVMBG (Bukan kanal resmi PVMBG)"}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Citizen Subscription Form */}
        <form onSubmit={handleAddSubscriber} className="civic-card p-4 space-y-3 text-xs">
          <div className="font-heading font-bold text-[#1B4332] text-sm flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[#D95D39] shrink-0" /> Daftar Penerima Peringatan
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              placeholder="Nama Warga / Posko"
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              required
              className="min-h-[44px] rounded-lg border border-[#E2DDD3] bg-[#F7F5F0] px-3 py-2 text-[#1E242B]"
            />
            <select
              value={subPlatform}
              onChange={(e) => setSubPlatform(e.target.value)}
              className="min-h-[44px] rounded-lg border border-[#E2DDD3] bg-[#F7F5F0] px-3 py-2 text-[#1E242B]"
            >
              <option value="WA">WhatsApp Adapter</option>
              <option value="TG">Telegram Bot</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              placeholder="No. WA / Chat ID"
              value={subContact}
              onChange={(e) => setSubContact(e.target.value)}
              required
              className="min-h-[44px] rounded-lg border border-[#E2DDD3] bg-[#F7F5F0] px-3 py-2 font-mono text-[#1E242B]"
            />
            <select
              value={subVillage}
              onChange={(e) => setSubVillage(e.target.value)}
              className="min-h-[44px] rounded-lg border border-[#E2DDD3] bg-[#F7F5F0] px-3 py-2 text-[#1E242B]"
            >
              {villages.map((v) => (
                <option key={v.bps_code} value={v.bps_code}>
                  {v.name} ({v.regency})
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-[12px] bg-[#D95D39] py-2 font-heading font-bold text-white hover:bg-[#c24d2b] transition"
          >
            Simpan Penerima
          </button>
          {subNotice && <div className="text-[#2D6A4F] font-semibold">{subNotice}</div>}
        </form>
      </div>

      {/* Right: Multi-Channel Dispatch Logs */}
      <div className="lg:col-span-7 civic-card p-4 sm:p-5 space-y-4 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DDD3] pb-3">
          <h3 className="font-heading text-sm font-bold text-[#1B4332] flex items-center gap-2">
            <Send className="h-4 w-4 text-[#D95D39] shrink-0" />
            Log Diseminasi Multi-Kanal
          </h3>
          <button
            onClick={loadLogs}
            className="min-h-[44px] px-3 rounded-lg bg-[#F7F5F0] border border-[#E2DDD3] font-heading text-xs font-semibold text-[#1B4332] hover:bg-[#E2DDD3]/60 whitespace-nowrap"
          >
            Segarkan Log
          </button>
        </div>

        <div className="space-y-3 max-h-[680px] overflow-y-auto pr-1">
          {logs.dispatches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E2DDD3] bg-[#F7F5F0] p-8 text-center text-xs text-[#525B65]">
              Belum ada log diseminasi. Login dan jalankan simulasi untuk menguji pengiriman serentak ke MQTT, Telegram, dan WhatsApp Adapter.
            </div>
          ) : (
            logs.dispatches.map((d) => (
              <div key={d.id} className="rounded-xl border border-[#E2DDD3] bg-[#F7F5F0]/70 p-3.5 text-xs space-y-2 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#1B4332] px-2.5 py-0.5 font-mono text-[10px] font-bold text-white whitespace-nowrap shrink-0">
                      <Radio className="h-3 w-3 shrink-0" /> {d.channel}
                    </span>
                    <span className="font-heading font-bold text-[#1E242B] break-words">
                      {d.target_identifier}
                    </span>
                  </div>
                  <span className="rounded-full bg-[#ECFDF5] border border-[#2D6A4F]/30 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#2D6A4F] whitespace-nowrap shrink-0">
                    {d.delivery_status}
                  </span>
                </div>
                <pre className="whitespace-pre-wrap break-all sm:break-words overflow-x-auto max-w-full font-mono text-[11px] text-[#1E242B] bg-white rounded-lg p-2.5 border border-[#E2DDD3]">
                  {d.payload_sent}
                </pre>
                <div className="font-mono text-[10px] text-[#525B65] whitespace-nowrap">
                  {formatWibTime(d.sent_at)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

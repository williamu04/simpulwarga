import React, { useEffect, useState } from "react";
import { Play, RotateCcw, Lock, LogOut, Send, Radio, UserPlus } from "lucide-react";
import { apiFetch, formatWibTime } from "../api";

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

  const villages = statusData?.all_villages || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Admin Login & Simulation Trigger */}
      <div className="lg:col-span-5 space-y-4">
        {!user ? (
          <form onSubmit={handleLogin} className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2 text-white font-bold">
              <Lock className="h-4 w-4 text-amber-400" />
              Login Admin Desa / Sekolah / BPBD (JWT)
            </div>
            <p className="text-xs text-slate-400">
              Sesuai ketentuan keamanan, pemicuan skenario simulasi dilindungi autentikasi JWT.
            </p>
            {authError && <div className="rounded-lg bg-rose-500/20 p-2 text-xs text-rose-300">{authError}</div>}
            <div className="space-y-2 text-xs">
              <label className="block text-slate-300">Username</label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
              <label className="block text-slate-300">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-sky-500 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
            >
              Masuk ke Panel Simulasi
            </button>
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-[11px] text-slate-400 space-y-1">
              <div className="font-semibold text-slate-200">Akun Demo Pengujian Juri:</div>
              <div>• BPBD: <code>bpbd_lawu</code> / <code>bpbdlawu2026</code></div>
              <div>• Pemdes Gondosuli: <code>pemdes_gondosuli</code> / <code>gondosuli2026</code></div>
              <div>• Sekolah: <code>sekolah_tawangmangu</code> / <code>sman2026</code></div>
            </div>
          </form>
        ) : (
          <form onSubmit={handleTriggerSim} className="rounded-2xl border border-amber-500/40 bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-amber-300 font-bold uppercase">Panel Latihan Terisolasi</div>
                <div className="text-sm font-bold text-white">{user.display_name} ({user.role})</div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" /> Keluar
              </button>
            </div>

            {authError && <div className="rounded-lg bg-rose-500/20 p-2 text-xs text-rose-300">{authError}</div>}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 mb-1">Level Skenario Simulasi</label>
                <select
                  value={level}
                  onChange={(e) => {
                    const lv = Number(e.target.value);
                    setLevel(lv);
                    const titles = {
                      1: "Latihan Rutin Kesiapsiagaan Level I (Normal)",
                      2: "Simulasi Erupsi Freatik & Hujan Abu Tipis Level II (Waspada)",
                      3: "Simulasi Peningkatan Aktivitas & Evakuasi Level III (Siaga)",
                      4: "Simulasi Tanggap Darurat Penuh Level IV (Awas)",
                    };
                    setScenarioTitle(titles[lv]);
                  }}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                >
                  <option value={1}>Level I — Normal (Uji Sistem Hijau)</option>
                  <option value={2}>Level II — Waspada (KRB III Aktif + Sirine Intermiten)</option>
                  <option value={3}>Level III — Siaga (KRB III & II + Evakuasi Posko)</option>
                  <option value={4}>Level IV — Awas (Seluruh KRB + Evakuasi Penuh)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 mb-1">Judul Skenario Latihan</label>
                <input
                  value={scenarioTitle}
                  onChange={(e) => setScenarioTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-300 mb-1">Target Fokus Desa (Opsional)</label>
                <select
                  value={targetVillageBps}
                  onChange={(e) => setTargetVillageBps(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                >
                  <option value="">Otomatis berdasarkan Zona KRB PostGIS</option>
                  {villages.map((v) => (
                    <option key={v.bps_code} value={v.bps_code}>
                      Desa {v.name} — Kec. {v.district} ({v.regency})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={simLoading}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                <Play className="h-4 w-4" /> Jalankan Simulasi
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={simLoading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" /> Reset
              </button>
            </div>

            {simResult && (
              <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 p-3 text-xs text-emerald-200 space-y-1">
                <div className="font-bold">Simulasi Berhasil Dipicu!</div>
                <div>Desa terdampak: {simResult.affected_villages?.length || 0} desa</div>
                <div>MQTT Broker Broadcast: {simResult.mqtt_published ? "TERKIRIM" : "GAGAL"}</div>
                <div>Total log diseminasi: {simResult.dispatch_count} pesan</div>
              </div>
            )}
          </form>
        )}

        {/* Citizen Subscription Registration */}
        <form onSubmit={handleAddSubscriber} className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3 text-xs">
          <div className="font-bold text-white text-sm flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-emerald-400" /> Pendaftaran Warga / Posko (Telegram & WA Adapter)
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="Nama Warga / Posko"
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              required
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
            />
            <select
              value={subPlatform}
              onChange={(e) => setSubPlatform(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
            >
              <option value="WA">WhatsApp Adapter</option>
              <option value="TG">Telegram Bot</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="No. WA (+628...) / Chat ID"
              value={subContact}
              onChange={(e) => setSubContact(e.target.value)}
              required
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
            />
            <select
              value={subVillage}
              onChange={(e) => setSubVillage(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
            >
              {villages.map((v) => (
                <option key={v.bps_code} value={v.bps_code}>
                  {v.name} ({v.regency})
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="w-full rounded-lg bg-emerald-500 py-2 font-bold text-slate-950 hover:bg-emerald-400">
            Daftarkan Penerima Peringatan
          </button>
          {subNotice && <div className="text-emerald-300">{subNotice}</div>}
        </form>
      </div>

      {/* Right: Live Multi-Channel Dispatch Logs */}
      <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Send className="h-4 w-4 text-sky-400" />
            Log Diseminasi Multi-Kanal (MQTT IoT, Telegram Bot, WhatsApp Adapter)
          </h3>
          <button onClick={loadLogs} className="text-xs text-sky-400 hover:underline">
            Segarkan Log
          </button>
        </div>

        <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
          {logs.dispatches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-xs text-slate-400">
              Belum ada log diseminasi. Login dan jalankan simulasi di sebelah kiri untuk menguji pengiriman MQTT, Telegram, dan WhatsApp Adapter secara serentak.
            </div>
          ) : (
            logs.dispatches.map((d) => (
              <div key={d.id} className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded bg-sky-500/20 px-2 py-0.5 font-bold text-sky-300">
                      <Radio className="h-3 w-3" /> {d.channel}
                    </span>
                    <span className="font-semibold text-white">{d.target_identifier}</span>
                  </div>
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    {d.delivery_status}
                  </span>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-[11px] text-slate-300 bg-slate-900/70 rounded-lg p-2 border border-slate-800/80">
                  {d.payload_sent}
                </pre>
                <div className="text-[10px] text-slate-500">{formatWibTime(d.sent_at)}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

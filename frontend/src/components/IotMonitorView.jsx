import React, { useEffect, useRef, useState } from "react";
import mqtt from "mqtt";
import { Radio, Volume2, VolumeX, Cpu, Wifi } from "lucide-react";
import { apiFetch, formatWibTime } from "../api";

export default function IotMonitorView({ statusData }) {
  const [devices, setDevices] = useState([]);
  const [mqttStatus, setMqttStatus] = useState("Menghubungkan...");
  const [latestPayload, setLatestPayload] = useState(null);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const audioTimerRef = useRef(null);

  useEffect(() => {
    apiFetch("/api/iot/devices")
      .then((res) => {
        setDevices(res.devices || []);
        if (res.latest_mqtt_payload) {
          setLatestPayload(res.latest_mqtt_payload);
        }
      })
      .catch(() => {});
  }, [statusData?.simulation?.event_id]);

  // Connect MQTT over WebSocket (/mqtt proxied to Mosquitto 9001)
  useEffect(() => {
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    const brokerUrl = `${proto}://${window.location.host}/mqtt`;
    const client = mqtt.connect(brokerUrl, { reconnectPeriod: 4000 });

    client.on("connect", () => {
      setMqttStatus("Terhubung (MQTT WebSocket)");
      client.subscribe("siagalawu/alert/broadcast");
    });

    client.on("message", (_topic, message) => {
      try {
        const parsed = JSON.parse(message.toString());
        setLatestPayload(parsed);
      } catch {
        // ignore invalid json
      }
    });

    client.on("error", () => {
      setMqttStatus("Mode Fallback REST (Broker WS offline)");
    });

    return () => {
      client.end(true);
    };
  }, []);

  // Synthesize audible ESP32 buzzer tone via Web Audio API when audioEnabled is toggled on
  useEffect(() => {
    if (audioTimerRef.current) {
      clearInterval(audioTimerRef.current);
      audioTimerRef.current = null;
    }
    const pattern = latestPayload?.siren_pattern || "SILENT";
    if (!audioEnabled || pattern === "SILENT") return;

    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const intervalMs = pattern === "EMERGENCY_RAPID" ? 250 : pattern === "CONTINUOUS_PULSE" ? 500 : 1100;
    const freq = pattern === "EMERGENCY_RAPID" ? 980 : pattern === "CONTINUOUS_PULSE" ? 780 : 580;

    const beep = () => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.value = freq;
      gain.gain.value = 0.06;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.14);
    };
    beep();
    audioTimerRef.current = setInterval(beep, intervalMs);

    return () => {
      if (audioTimerRef.current) clearInterval(audioTimerRef.current);
      ctx.close().catch(() => {});
    };
  }, [audioEnabled, latestPayload?.siren_pattern]);

  const effectiveLevel = latestPayload?.level || statusData?.effective_level || 1;
  const ledColor = latestPayload?.led_color || (effectiveLevel >= 4 ? "RED" : effectiveLevel === 3 ? "ORANGE" : effectiveLevel === 2 ? "YELLOW" : "GREEN");
  const lcd1 = latestPayload?.lcd_line1 || (statusData?.is_simulation_active ? "[SIM] LEVEL AKTIF" : "LAWU NORMAL LV.1");
  const lcd2 = latestPayload?.lcd_line2 || "PANTAU MAGMA";
  const sirenPattern = latestPayload?.siren_pattern || "SILENT";

  const ledStyles = {
    GREEN: "bg-emerald-400 shadow-[0_0_25px_#34d399]",
    YELLOW: "bg-amber-400 shadow-[0_0_25px_#fbbf24] animate-pulse",
    ORANGE: "bg-orange-500 shadow-[0_0_30px_#f97316] animate-pulse",
    RED: "bg-rose-500 shadow-[0_0_35px_#f43f5e] animate-ping",
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Virtual ESP32 Device Panel */}
      <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-white">
            <Cpu className="h-5 w-5 text-amber-400" />
            Simulator Perangkat IoT Virtual (ESP32)
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-1 text-[11px] text-emerald-300">
            <Wifi className="h-3 w-3" /> {mqttStatus}
          </span>
        </div>

        {/* Hardware Enclosure Mockup */}
        <div className="rounded-2xl border-2 border-slate-700 bg-slate-950 p-5 space-y-5 shadow-inner">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] text-slate-400 uppercase tracking-wider">Topik MQTT</div>
              <code className="text-xs text-sky-300">siagalawu/alert/broadcast</code>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400">Strobo LED:</span>
              <div className={`h-7 w-7 rounded-full border-2 border-white/40 ${ledStyles[ledColor] || ledStyles.GREEN}`} />
            </div>
          </div>

          {/* 16x2 Character LCD */}
          <div className="rounded-xl border-4 border-slate-800 bg-[#1a4d2e] p-4 font-mono text-lg tracking-widest text-[#b6ffce] shadow-inner">
            <div>{lcd1.padEnd(16, " ").slice(0, 16)}</div>
            <div>{lcd2.padEnd(16, " ").slice(0, 16)}</div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-300">
              Pola Sirine: <strong className="text-amber-300">{sirenPattern}</strong>
            </div>
            <button
              onClick={() => setAudioEnabled((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-bold transition ${
                audioEnabled ? "bg-rose-500 text-white" : "bg-slate-800 text-slate-200 hover:bg-slate-700"
              }`}
            >
              {audioEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {audioEnabled ? "Matikan Audio Sirine" : "Aktifkan Audio Sirine Demo"}
            </button>
          </div>
          {latestPayload?.timestamp_wib && (
            <div className="text-[11px] text-slate-500">
              Payload terakhir diterima: {formatWibTime(latestPayload.timestamp_wib)} (Mode: {latestPayload.mode})
            </div>
          )}
        </div>
      </div>

      {/* Deployed Village & School Nodes */}
      <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Radio className="h-4 w-4 text-emerald-400" />
          Daftar Node EWS Balai Desa & Sekolah Lereng Lawu
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {devices.map((d) => (
            <div key={d.id} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">{d.label}</span>
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  {d.status}
                </span>
              </div>
              <div className="text-slate-400">
                Desa {d.village_name}, Kab. {d.regency}
              </div>
              <div className="text-[11px] text-sky-400">
                UID: {d.device_uid} • Topik: <code>siagalawu/desa/{d.village_bps}/alert</code>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

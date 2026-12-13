import React, { useEffect, useRef, useState } from "react";
import mqtt from "mqtt";
import { Radio, Volume2, VolumeX, Cpu, Wifi, Shield } from "lucide-react";
import { apiFetch, formatWibTime } from "../api";

export default function IotMonitorView({ statusData }) {
  const [devices, setDevices] = useState([]);
  const [mqttConnected, setMqttConnected] = useState(false);
  const [mqttStatusLabel, setMqttStatusLabel] = useState("CONNECTING • siagalawu/alert/broadcast");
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

  useEffect(() => {
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    const brokerUrl = `${proto}://${window.location.host}/mqtt`;
    const client = mqtt.connect(brokerUrl, { reconnectPeriod: 4000 });

    client.on("connect", () => {
      setMqttConnected(true);
      setMqttStatusLabel("CONNECTED • siagalawu/alert/broadcast");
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
      setMqttConnected(false);
      setMqttStatusLabel("REST FALLBACK • siagalawu/alert/broadcast");
    });

    return () => {
      client.end(true);
    };
  }, []);

  useEffect(() => {
    if (audioTimerRef.current) {
      clearInterval(audioTimerRef.current);
      audioTimerRef.current = null;
    }
    const pattern = latestPayload?.siren_pattern || "SILENT";
    if (!audioEnabled || pattern === "SILENT") return;

    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const intervalMs =
      pattern === "EMERGENCY_RAPID" ? 250 : pattern === "CONTINUOUS_PULSE" ? 500 : 1100;
    const freq =
      pattern === "EMERGENCY_RAPID" ? 980 : pattern === "CONTINUOUS_PULSE" ? 780 : 580;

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

  const isSim = Boolean(statusData?.is_simulation_active) || latestPayload?.mode === "SIMULATION";
  const effectiveLevel = latestPayload?.level || statusData?.effective_level || 1;
  const ledColor =
    latestPayload?.led_color ||
    (effectiveLevel >= 4
      ? "RED"
      : effectiveLevel === 3
      ? "ORANGE"
      : effectiveLevel === 2
      ? "YELLOW"
      : "GREEN");
  const lcd1 =
    latestPayload?.lcd_line1 || (isSim ? "[SIM] LEVEL AKTIF" : "LAWU NORMAL LV.1");
  const lcd2 = latestPayload?.lcd_line2 || "PANTAU MAGMA";
  const sirenPattern = latestPayload?.siren_pattern || "SILENT";
  const isSirenActive = sirenPattern !== "SILENT";

  const ledStyles = {
    GREEN: "bg-[#2D6A4F] shadow-[0_0_20px_#2D6A4F]",
    YELLOW: "bg-[#E9A825] shadow-[0_0_24px_#E9A825] animate-pulse",
    ORANGE: "bg-[#E85D04] shadow-[0_0_28px_#E85D04] animate-pulse",
    RED: "bg-[#9B2226] shadow-[0_0_32px_#9B2226] animate-ping",
    DRILL: "bg-[#3A86FF] shadow-[0_0_28px_#3A86FF] animate-pulse",
  };
  const strobeClass =
    isSim && effectiveLevel === 1 ? ledStyles.DRILL : ledStyles[ledColor] || ledStyles.GREEN;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Ruggedized Weatherproof Hardware Enclosure Card */}
      <div className="lg:col-span-5 civic-card p-4 sm:p-5 space-y-4 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-heading text-sm font-bold text-[#1B4332]">
            <Cpu className="h-5 w-5 text-[#D95D39] shrink-0" />
            Virtual IoT Node (ESP32)
          </div>
          <span
            className={`max-w-full inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium whitespace-nowrap truncate ${
              mqttConnected
                ? "bg-[#ECFDF5] text-[#2D6A4F] border-[#2D6A4F]/40"
                : "bg-[#FFFBEB] text-[#78350F] border-[#E9A825]/50"
            }`}
          >
            <Wifi className="h-3 w-3 shrink-0" /> <span className="truncate">{mqttStatusLabel}</span>
          </span>
        </div>

        {/* Ruggedized IP66 Enclosure */}
        <div className="relative rounded-[14px] border-4 border-[#374151] bg-[#1E242B] p-4 sm:p-5 text-[#F7F5F0] shadow-lg space-y-4">
          <span className="absolute top-2 left-2 h-2.5 w-2.5 rounded-full bg-[#6B7280] border border-[#111827]" />
          <span className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full bg-[#6B7280] border border-[#111827]" />
          <span className="absolute bottom-2 left-2 h-2.5 w-2.5 rounded-full bg-[#6B7280] border border-[#111827]" />
          <span className="absolute bottom-2 right-2 h-2.5 w-2.5 rounded-full bg-[#6B7280] border border-[#111827]" />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#9CA3AF] flex items-center gap-1 whitespace-nowrap">
                <Shield className="h-3 w-3 text-[#2D6A4F] shrink-0" /> UNIT POSKO • IP66
              </div>
              <div className="font-mono text-xs text-white mt-0.5 whitespace-nowrap">
                {isSim ? "MODE: DRILL SIMULASI" : "MODE: RESMI MAGMA"}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {isSim && (
                <span className="rounded bg-[#3A86FF] px-2 py-0.5 font-mono text-[10px] font-bold text-white whitespace-nowrap">
                  DRILL
                </span>
              )}
              <div className="flex flex-col items-center gap-1">
                <div className={`h-8 w-8 rounded-full border-2 border-white/60 ${strobeClass}`} />
                <span className="font-mono text-[9px] text-[#9CA3AF] whitespace-nowrap">STROBE LED</span>
              </div>
            </div>
          </div>

          {/* Backlit 16x2 Character LCD Screen (320px-safe typography) */}
          <div className="rounded-lg border-4 border-[#111827] bg-[#163826] px-3 sm:px-4 py-3 shadow-inner overflow-hidden">
            <div className="font-mono text-xs sm:text-base tracking-[0.06em] sm:tracking-[0.14em] text-[#A7F3D0] leading-snug whitespace-pre">
              <div>{lcd1.padEnd(16, " ").slice(0, 16)}</div>
              <div>{lcd2.padEnd(16, " ").slice(0, 16)}</div>
            </div>
          </div>

          {/* Audio-Wave Siren Indicator & Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
            <div className="flex items-center gap-2.5">
              <div className="flex items-end gap-1 h-6 px-2 py-1 rounded bg-black/30 border border-white/10 shrink-0">
                {[0, 1, 2, 3, 4].map((bar) => (
                  <span
                    key={bar}
                    style={{ animationDelay: `${bar * 110}ms` }}
                    className={`w-1 rounded-full ${
                      isSirenActive ? "h-4 bg-[#D95D39] audio-wave-bar" : "h-1.5 bg-[#525B65]"
                    }`}
                  />
                ))}
              </div>
              <div className="text-xs">
                <div className="font-mono text-[10px] text-[#9CA3AF]">SIRINE</div>
                <div className="font-mono text-xs font-bold text-[#E9A825] whitespace-nowrap">
                  {sirenPattern}
                </div>
              </div>
            </div>

            <button
              onClick={() => setAudioEnabled((v) => !v)}
              className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-heading text-xs font-bold transition whitespace-nowrap ${
                audioEnabled
                  ? "bg-[#D95D39] text-white hover:bg-[#c24d2b]"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              {audioEnabled ? <Volume2 className="h-4 w-4 shrink-0" /> : <VolumeX className="h-4 w-4 shrink-0" />}
              <span>{audioEnabled ? "Matikan Audio" : "Uji Audio Sirine"}</span>
            </button>
          </div>

          {latestPayload?.timestamp_wib && (
            <div className="font-mono text-[10px] text-[#9CA3AF] whitespace-nowrap">
              WIB: {formatWibTime(latestPayload.timestamp_wib)}
            </div>
          )}
        </div>
      </div>

      {/* Deployed Village & School Nodes */}
      <div className="lg:col-span-7 civic-card p-4 sm:p-5 space-y-4 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DDD3] pb-3">
          <h3 className="font-heading text-sm font-bold text-[#1B4332] flex items-center gap-2">
            <Radio className="h-4 w-4 text-[#2D6A4F] shrink-0" />
            Jaringan Node EWS Desa & Sekolah
          </h3>
          <span className="font-mono text-xs text-[#525B65] whitespace-nowrap shrink-0">
            {devices.length} Unit Aktif
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {devices.map((d) => (
            <div key={d.id} className="rounded-[12px] border border-[#E2DDD3] bg-[#F7F5F0]/70 p-3.5 text-xs space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-heading font-bold text-[#1E242B] truncate">{d.label}</span>
                <span className="rounded-full bg-[#ECFDF5] border border-[#2D6A4F]/30 px-2 py-0.5 font-mono text-[10px] font-bold text-[#2D6A4F] whitespace-nowrap shrink-0">
                  {d.status}
                </span>
              </div>
              <div className="text-[#525B65]">
                Desa {d.village_name}, Kab. {d.regency}
              </div>
              <div className="font-mono text-[10px] text-[#1B4332] bg-white border border-[#E2DDD3] rounded px-2 py-1 truncate">
                {d.device_uid} • siagalawu/desa/{d.village_bps}/alert
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

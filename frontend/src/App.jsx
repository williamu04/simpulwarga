import React, { useCallback, useEffect, useState } from "react";
import { Map, Database, Radio, Cpu, BookOpen } from "lucide-react";
import { apiFetch, formatWibTime, OFFICIAL_ATTRIBUTION_TEXT, OFFICIAL_DISCLAIMER_TEXT } from "./api";
import BrandLogo from "./components/BrandLogo";
import { SimulationOverrideBar } from "./components/ComplianceBanner";
import MapView from "./components/MapView";
import MagmaFeedView from "./components/MagmaFeedView";
import SimulationView from "./components/SimulationView";
import IotMonitorView from "./components/IotMonitorView";
import EducationView from "./components/EducationView";

const TABS = [
  { id: "map", label: "Peta Evakuasi", icon: Map },
  { id: "magma", label: "Data MAGMA", icon: Database },
  { id: "sim", label: "Simulasi & Bot", icon: Radio },
  { id: "iot", label: "Node IoT", icon: Cpu },
  { id: "edu", label: "Edukasi", icon: BookOpen },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("map");
  const [statusData, setStatusData] = useState(null);
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem("siagalawu_user");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const fetchStatus = useCallback(async () => {
    try {
      const data = await apiFetch("/api/status/lawu");
      setStatusData(data);
    } catch {
      // ignore transient startup errors
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const timer = setInterval(fetchStatus, 30000);

    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${proto}://${window.location.host}/ws/updates`);
    ws.onmessage = () => {
      fetchStatus();
    };
    return () => {
      clearInterval(timer);
      ws.close();
    };
  }, [fetchStatus]);

  const handleResetSimulation = async () => {
    try {
      await apiFetch("/api/simulation/reset", { method: "POST" });
      await fetchStatus();
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("siagalawu_jwt");
    localStorage.removeItem("siagalawu_user");
    setUser(null);
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#1E242B] flex flex-col overflow-x-hidden">
      {/* Persistent Top Simulation Drill Override Banner */}
      <SimulationOverrideBar
        statusData={statusData}
        onResetSimulation={handleResetSimulation}
        hasAuth={Boolean(user)}
      />

      {/* Brand Header & Responsive Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#E2DDD3] bg-white/95 backdrop-blur topo-bg">
        <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-2.5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo className="h-10 w-10 sm:h-11 sm:w-11 shrink-0 shadow-sm" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-base sm:text-xl font-bold tracking-tight text-[#1B4332] whitespace-nowrap">
                  SIAGA LAWU
                </h1>
                <span className="inline-flex items-center rounded-full bg-[#1B4332]/10 border border-[#1B4332]/20 px-2.5 py-0.5 font-heading text-[10px] sm:text-[11px] font-bold tracking-wide text-[#1B4332] whitespace-nowrap shrink-0">
                  Karanganyar – Magetan
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-[#525B65] truncate">
                Peringatan Dini & Evakuasi Gunung Lawu
              </p>
            </div>
          </div>

          <nav
            aria-label="Navigasi Utama"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 xl:pb-0"
          >
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-[12px] px-3.5 py-2 font-heading text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                    active
                      ? "bg-[#1B4332] text-white shadow-sm"
                      : "bg-[#F7F5F0] text-[#1E242B] border border-[#E2DDD3] hover:bg-[#1B4332]/10 hover:text-[#1B4332]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1600px] w-full mx-auto px-3 sm:px-5 py-4 sm:py-5 space-y-4 flex-1 min-w-0">
        {activeTab === "map" && (
          <MapView
            statusData={statusData}
            user={user}
            onAuthSuccess={setUser}
            onStatusChanged={fetchStatus}
            onOpenSimTab={() => setActiveTab("sim")}
            onOpenIotTab={() => setActiveTab("iot")}
          />
        )}
        {activeTab === "magma" && <MagmaFeedView statusData={statusData} />}
        {activeTab === "sim" && (
          <SimulationView
            statusData={statusData}
            user={user}
            onAuthSuccess={setUser}
            onLogout={handleLogout}
            onStatusChanged={fetchStatus}
          />
        )}
        {activeTab === "iot" && <IotMonitorView statusData={statusData} />}
        {activeTab === "edu" && <EducationView />}
      </main>

      {/* Civic Footer */}
      <footer className="border-t border-[#E2DDD3] bg-white py-3.5 px-3 sm:px-5 text-[11px] text-[#525B65]">
        <div className="max-w-[1600px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <span>
            <strong className="text-[#1B4332]">SIAGA LAWU</strong> — Tim Semar Muda (UNS)
          </span>
          <span className="flex flex-wrap items-center justify-center sm:justify-end gap-x-2 gap-y-1">
            <span>{OFFICIAL_ATTRIBUTION_TEXT}</span>
            <span>•</span>
            <span className="font-mono">{formatWibTime(statusData?.official?.fetched_at)}</span>
            <span>•</span>
            <span>{OFFICIAL_DISCLAIMER_TEXT}</span>
          </span>
        </div>
      </footer>
    </div>
  );
}

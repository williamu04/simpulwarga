import React, { useCallback, useEffect, useState } from "react";
import { Map, Database, Radio, Cpu, BookOpen } from "lucide-react";
import { apiFetch, OFFICIAL_ATTRIBUTION_TEXT, OFFICIAL_DISCLAIMER_TEXT } from "./api";
import BrandLogo from "./components/BrandLogo";
import ComplianceBanner, { SimulationOverrideBar } from "./components/ComplianceBanner";
import MapView from "./components/MapView";
import MagmaFeedView from "./components/MagmaFeedView";
import SimulationView from "./components/SimulationView";
import IotMonitorView from "./components/IotMonitorView";
import EducationView from "./components/EducationView";

const TABS = [
  { id: "map", label: "Peta Evakuasi", icon: Map },
  { id: "magma", label: "Data Resmi MAGMA", icon: Database },
  { id: "sim", label: "Simulasi & Bot", icon: Radio },
  { id: "iot", label: "Node IoT Desa", icon: Cpu },
  { id: "edu", label: "Edukasi Bencana", icon: BookOpen },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("map");
  const [statusData, setStatusData] = useState(null);
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem("simpulwarga_user");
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
    localStorage.removeItem("simpulwarga_jwt");
    localStorage.removeItem("simpulwarga_user");
    setUser(null);
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#1E242B] flex flex-col">
      {/* Persistent Top Simulation Drill Override Banner */}
      <SimulationOverrideBar
        statusData={statusData}
        onResetSimulation={handleResetSimulation}
        hasAuth={Boolean(user)}
      />

      {/* Brand Header & Navigation with Topographic Contour Backdrop */}
      <header className="sticky top-0 z-30 border-b border-[#E2DDD3] bg-white/95 backdrop-blur topo-bg">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo className="h-11 w-11 shrink-0 shadow-sm" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-lg sm:text-xl font-bold tracking-tight text-[#1B4332]">
                  SimpulWarga
                </h1>
                <span className="inline-flex items-center rounded-full bg-[#1B4332]/10 border border-[#1B4332]/20 px-2.5 py-0.5 font-heading text-[11px] font-bold tracking-wide text-[#1B4332]">
                  SIAGA LAWU • Karanganyar – Magetan
                </span>
              </div>
              <p className="text-xs text-[#525B65]">
                Platform Kesiapsiagaan Komunitas, Peta Evakuasi & Peringatan Dini Lereng Gunung Lawu
              </p>
            </div>
          </div>

          <nav aria-label="Navigasi Utama" className="flex flex-wrap gap-1.5">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-[12px] px-3.5 py-2 font-heading text-xs font-semibold transition ${
                    active
                      ? "bg-[#1B4332] text-white shadow-sm"
                      : "bg-[#F7F5F0] text-[#1E242B] border border-[#E2DDD3] hover:bg-[#1B4332]/10 hover:text-[#1B4332]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl w-full mx-auto px-4 py-5 space-y-5 flex-1">
        {activeTab === "map" && <MapView statusData={statusData} />}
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

        {/* Mandatory PVMBG / MAGMA Attribution & Compliance Bar on Every View */}
        <ComplianceBanner statusData={statusData} showRecommendation={activeTab !== "map"} />
      </main>

      {/* Civic Footer */}
      <footer className="border-t border-[#E2DDD3] bg-white py-3.5 px-4 text-center text-[11px] text-[#525B65]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            <strong className="text-[#1B4332]">SimpulWarga • SIAGA LAWU</strong> — Tim Semar Muda (Universitas Sebelas Maret)
          </span>
          <span>
            {OFFICIAL_ATTRIBUTION_TEXT} • {OFFICIAL_DISCLAIMER_TEXT}
          </span>
        </div>
      </footer>
    </div>
  );
}

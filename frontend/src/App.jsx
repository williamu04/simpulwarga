import React, { useCallback, useEffect, useState } from "react";
import { Map, Database, Radio, Cpu, BookOpen, Mountain } from "lucide-react";
import { apiFetch } from "./api";
import ComplianceBanner from "./components/ComplianceBanner";
import MapView from "./components/MapView";
import MagmaFeedView from "./components/MagmaFeedView";
import SimulationView from "./components/SimulationView";
import IotMonitorView from "./components/IotMonitorView";
import EducationView from "./components/EducationView";

const TABS = [
  { id: "map", label: "Peta Evakuasi GIS", icon: Map },
  { id: "magma", label: "Data Resmi MAGMA", icon: Database },
  { id: "sim", label: "Simulasi & Bot Warga", icon: Radio },
  { id: "iot", label: "Monitor IoT Virtual", icon: Cpu },
  { id: "edu", label: "Edukasi Kebencanaan", icon: BookOpen },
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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-sky-500 to-emerald-500 flex items-center justify-center shadow-lg">
              <Mountain className="h-6 w-6 text-slate-950" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                SimpulWarga <span className="text-sky-400">• SiagaLawu</span>
              </h1>
              <p className="text-[11px] text-slate-400">
                Peringatan Dini, Evakuasi Spasial & Ketangguhan Desa Lereng Lawu (Karanganyar – Magetan)
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap gap-1.5">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                    active
                      ? "bg-sky-500 text-slate-950 shadow"
                      : "bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white"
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
      <main className="max-w-7xl w-full mx-auto px-4 py-4 space-y-4 flex-1">
        <ComplianceBanner
          statusData={statusData}
          onResetSimulation={handleResetSimulation}
          hasAuth={Boolean(user)}
        />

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
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-slate-900/50 py-3 px-4 text-center text-[11px] text-slate-500">
        Tim Semar Muda (Universitas Sebelas Maret) • MAGMA API Hackathon 2026 • Sumber Data: MAGMA Indonesia, PVMBG (Bukan kanal peringatan resmi PVMBG)
      </footer>
    </div>
  );
}

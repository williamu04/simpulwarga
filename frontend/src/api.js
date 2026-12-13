export async function apiFetch(path, options = {}) {
  const token = localStorage.getItem("simpulwarga_jwt");
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const resp = await fetch(path, { ...options, headers });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.detail || data.message || `HTTP ${resp.status}`);
  }
  return data;
}

export function formatWibTime(isoString) {
  if (!isoString) return "Belum tersedia";
  try {
    return new Date(isoString).toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      dateStyle: "medium",
      timeStyle: "medium",
    }) + " WIB";
  } catch {
    return isoString;
  }
}

export const LEVEL_BADGES = {
  1: { label: "Level I (Normal)", bg: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40", dot: "bg-emerald-400" },
  2: { label: "Level II (Waspada)", bg: "bg-amber-500/20 text-amber-300 border-amber-500/40", dot: "bg-amber-400" },
  3: { label: "Level III (Siaga)", bg: "bg-orange-500/20 text-orange-300 border-orange-500/40", dot: "bg-orange-400" },
  4: { label: "Level IV (Awas)", bg: "bg-rose-500/20 text-rose-300 border-rose-500/40", dot: "bg-rose-500" },
};

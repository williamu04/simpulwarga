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
    const formatted = new Date(isoString).toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    return `${formatted.replace(".", ":")} WIB`;
  } catch {
    return isoString;
  }
}

export const LEVEL_BADGES = {
  1: {
    label: "Level I (Normal)",
    short: "NORMAL",
    hex: "#2D6A4F",
    bg: "bg-[#ECFDF5] text-[#1B4332] border-[#2D6A4F]/40",
    solid: "bg-[#2D6A4F] text-white",
    dot: "bg-[#2D6A4F]",
  },
  2: {
    label: "Level II (Waspada)",
    short: "WASPADA",
    hex: "#E9A825",
    bg: "bg-[#FFFBEB] text-[#78350F] border-[#E9A825]/60",
    solid: "bg-[#E9A825] text-[#1E242B]",
    dot: "bg-[#E9A825]",
  },
  3: {
    label: "Level III (Siaga)",
    short: "SIAGA",
    hex: "#E85D04",
    bg: "bg-[#FFF7ED] text-[#9A3412] border-[#E85D04]/50",
    solid: "bg-[#E85D04] text-white",
    dot: "bg-[#E85D04]",
  },
  4: {
    label: "Level IV (Awas)",
    short: "AWAS",
    hex: "#9B2226",
    bg: "bg-[#FEF2F2] text-[#9B2226] border-[#9B2226]/50",
    solid: "bg-[#9B2226] text-white",
    dot: "bg-[#9B2226]",
  },
};

export const OFFICIAL_ATTRIBUTION_TEXT = "Sumber Data: MAGMA Indonesia, PVMBG - Badan Geologi";
export const OFFICIAL_DISCLAIMER_TEXT =
  "Aplikasi ini merupakan platform pendukung kesiapsiagaan komunitas dan bukan kanal peringatan resmi PVMBG.";

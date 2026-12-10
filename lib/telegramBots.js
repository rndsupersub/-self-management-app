// lib/telegramBots.js
// Satu sumber daftar bot Telegram. Bot dipisah per tugas:
// - self     : mencatat data utama (keuangan, pekerjaan, hafalan, dll)
// - daily    : reminder jadwal harian (hafalan, olahraga, dll)
// - supersub : reminder proyek brand Supersub
// - velqo    : reminder proyek brand Velqo
//
// Semua bot memakai chat ID Telegram yang sama (ID user), jadi user cukup
// link sekali lewat pairing code. Tidak perlu simpan chat ID terpisah.

export const TELEGRAM_BOTS = {
  self: {
    role: "self",
    label: "Self Management",
    deskripsi: "Mencatat data utama",
    tokenEnv: "TELEGRAM_BOT_TOKEN",
    usernameEnv: "TELEGRAM_BOT_USERNAME",
    usernameBawaan: "self_manage_alfathan_bot",
    path: "/api/telegram",
  },
  daily: {
    role: "daily",
    label: "Daily Reminder",
    deskripsi: "Reminder jadwal harian",
    tokenEnv: "TELEGRAM_DAILY_BOT_TOKEN",
    usernameEnv: "TELEGRAM_DAILY_BOT_USERNAME",
    usernameBawaan: "",
    path: "/api/telegram/daily",
  },
  supersub: {
    role: "supersub",
    label: "Reminder Proyek Supersub",
    deskripsi: "Deadline & vendor brand Supersub",
    tokenEnv: "TELEGRAM_SUPERSUB_BOT_TOKEN",
    usernameEnv: "TELEGRAM_SUPERSUB_BOT_USERNAME",
    usernameBawaan: "",
    path: "/api/telegram/proyek/supersub",
  },
  velqo: {
    role: "velqo",
    label: "Reminder Proyek Velqo",
    deskripsi: "Deadline & vendor brand Velqo",
    tokenEnv: "TELEGRAM_VELQO_BOT_TOKEN",
    usernameEnv: "TELEGRAM_VELQO_BOT_USERNAME",
    usernameBawaan: "",
    path: "/api/telegram/proyek/velqo",
  },
};

export const DAFTAR_ROLE_BOT = Object.keys(TELEGRAM_BOTS);
export const ROLE_BOT_PROYEK = ["supersub", "velqo"];

export function getBotConfig(role) {
  return TELEGRAM_BOTS[role] || null;
}

export function getBotToken(role) {
  const config = getBotConfig(role);
  if (!config) return "";
  return String(process.env[config.tokenEnv] || "").trim();
}

export function botAktif(role) {
  return !!getBotToken(role);
}

export function usernameBot(role) {
  const config = getBotConfig(role);
  if (!config) return "";
  const dariEnv = String(process.env[config.usernameEnv] || "").trim().replace(/^@/, "");
  return dariEnv || config.usernameBawaan;
}

// Cache getMe supaya redirect /reminder tidak memanggil Telegram berulang.
const cacheUsername = new Map();

export async function ambilUsernameBot(role) {
  const dariEnv = usernameBot(role);
  if (dariEnv) return dariEnv;
  if (cacheUsername.has(role)) return cacheUsername.get(role);

  const token = getBotToken(role);
  if (!token) return "";
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    const data = await res.json();
    const username = data.ok ? String(data.result?.username || "") : "";
    if (username) cacheUsername.set(role, username);
    return username;
  } catch (e) {
    console.error(`[telegram] getMe ${role} gagal:`, e.message);
    return "";
  }
}

export function linkBot(role) {
  const username = usernameBot(role);
  return username ? `https://t.me/${username}` : "";
}

// ========== PEMETAAN BRAND → BOT PROYEK ==========
// Brand dikenali dari id atau nama. Brand yang tidak cocok tetap dikirim ke
// bot proyek utama (Supersub) supaya reminder-nya tidak hilang.
function normalisasiTeks(teks) {
  return String(teks || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function roleProyekUntukBrand(brand = {}) {
  const teks = normalisasiTeks(
    [brand.brandId, brand.brandNama, brand.id, brand.nama, brand.ptNama]
      .filter(Boolean)
      .join(" ")
  );
  for (const role of ROLE_BOT_PROYEK) {
    if (teks.includes(normalisasiTeks(role))) return role;
  }
  return "supersub";
}

export function labelBrand(role) {
  const config = getBotConfig(role);
  if (!config) return "";
  return config.label.replace("Reminder Proyek ", "");
}

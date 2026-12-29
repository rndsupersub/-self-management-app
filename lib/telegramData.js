// lib/telegramData.js

// ========== KONFIGURASI ==========
export const TELEGRAM_CONFIG = {
  botToken: process.env.TELEGRAM_BOT_TOKEN || "",
  apiBase: "https://api.telegram.org",
};

// ========== GAYA PESAN SEMUA BOT ==========
// Semua bot (Self Management, Daily Reminder, Supersub, Velqo) memakai gaya
// yang sama: tanpa emoji hiasan, status memakai kata, judul cukup ditebalkan.
// Pembersihan dilakukan di lapisan kirim supaya semua jalur ikut, tanpa
// mengubah data yang tersimpan maupun isi tugas tiap bot.
const EMOJI_PESAN = /(?:[\p{Extended_Pictographic}\uFE0F\u200D\u20E3])+[ \t]?/gu;

export function rapikanGayaPesan(teks) {
  if (teks === null || teks === undefined) return teks;
  const baris = String(teks)
    .replace(EMOJI_PESAN, "")
    .split("\n")
    .map((b) => {
      const bersih = b.replace(/(\S)[ \t]{2,}/g, "$1 ").replace(/[ \t]+$/g, "");
      const isi = bersih
        .replace(/<[^>]*>/g, "")
        .replace(/[•·*\-–—:;,.()\s]/g, "");
      return isi ? bersih : "";
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return baris;
}

export function rapikanTombolTelegram(buttons) {
  if (!Array.isArray(buttons)) return buttons;
  return buttons.map((row) =>
    Array.isArray(row)
      ? row.map((tombol) => {
          if (!tombol || typeof tombol !== "object") return tombol;
          const teks = rapikanGayaPesan(tombol.text) || "Pilih";
          return { ...tombol, text: teks };
        })
      : row
  );
}

// ========== ESCAPE HTML ==========
export function escapeHtml(text) {
  if (!text) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}// ========== LABEL PT ==========
// Sebagian data lama sudah berawalan "PT", jadi jangan sampai jadi "PT PT Elfiqa".
export function labelPt(nama) {
  const teks = String(nama || "").trim();
  if (!teks) return "PT";
  return /^pt\b/i.test(teks) ? teks : `PT ${teks}`;
}

// ========== GENERATE PAIRING CODE ==========
export function generatePairingCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const values = new Uint32Array(6);
  globalThis.crypto.getRandomValues(values);
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[values[i] % chars.length];
  }
  return code;
}

// ========== KIRIM PESAN (TOKEN BOT TERTENTU) ==========
// token dipakai buat bot yang berbeda: daily reminder, proyek Supersub, dll.
export async function sendTelegramMessageVia(token, chatId, text, options = {}) {
  if (!token) throw new Error("Token bot Telegram belum diset");
  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const body = {
    chat_id: chatId,
    ...options,
    text: rapikanGayaPesan(text),
    parse_mode: "HTML",
  };
  if (options?.reply_markup?.inline_keyboard) {
    body.reply_markup = {
      ...options.reply_markup,
      inline_keyboard: rapikanTombolTelegram(options.reply_markup.inline_keyboard),
    };
  }
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!data.ok) console.error("[Telegram] Send failed:", data);
  return data;
}

// ========== KIRIM PESAN ==========
export async function sendTelegramMessage(chatId, text, options = {}) {
  return sendTelegramMessageVia(process.env.TELEGRAM_BOT_TOKEN, chatId, text, options);
}

// ========== KIRIM PESAN + TOMBOL (TOKEN BOT TERTENTU) ==========
export async function sendTelegramWithButtonsVia(token, chatId, text, buttons) {
  if (!token) throw new Error("Token bot Telegram belum diset");
  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const body = {
    chat_id: chatId,
    text: rapikanGayaPesan(text),
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: rapikanTombolTelegram(buttons) },
  };
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return await res.json();
}

// ========== KIRIM PESAN + TOMBOL ==========
export async function sendTelegramWithButtons(chatId, text, buttons) {
  return sendTelegramWithButtonsVia(process.env.TELEGRAM_BOT_TOKEN, chatId, text, buttons);
}

// ========== JAWAB CALLBACK (TOKEN BOT TERTENTU) ==========
export async function answerCallbackQueryVia(token, callbackQueryId, text = "") {
  if (!token) return;
  const url = `https://api.telegram.org/bot${token}/answerCallbackQuery`;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ callback_query_id: callbackQueryId, text: rapikanGayaPesan(text) }),
    });
  } catch (e) {
    // Gagal jawab callback jangan sampai membatalkan aksi user: dulu error di
    // sini bikin seluruh handler tombol berhenti sebelum apa pun dikerjakan.
    console.error("[Telegram] answerCallbackQuery gagal:", e.message);
  }
}

// ========== JAWAB CALLBACK ==========
export async function answerCallbackQuery(callbackQueryId, text = "") {
  return answerCallbackQueryVia(process.env.TELEGRAM_BOT_TOKEN, callbackQueryId, text);
}

// ========== EDIT PESAN (TOKEN BOT TERTENTU) ==========
export async function editTelegramMessageVia(token, chatId, messageId, text, buttons = null) {
  if (!token) return;
  const url = `https://api.telegram.org/bot${token}/editMessageText`;
  const body = {
    chat_id: chatId,
    message_id: messageId,
    text: rapikanGayaPesan(text),
    parse_mode: "HTML",
  };
  if (buttons) body.reply_markup = { inline_keyboard: rapikanTombolTelegram(buttons) };
  await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

// ========== EDIT PESAN ==========
export async function editTelegramMessage(chatId, messageId, text, buttons = null) {
  return editTelegramMessageVia(process.env.TELEGRAM_BOT_TOKEN, chatId, messageId, text, buttons);
}

// ========== PARSE COMMAND ==========
export function parseCommand(text) {
  if (!text || !text.startsWith("/")) return null;
  const parts = text.split("|").map((p) => p.trim());
  const firstPart = parts[0];
  const catatan = parts[1] || "";
  const autoChoice = parts[2] || "";
  const tokens = firstPart.split(/\s+/);
  // Di grup Telegram mengirim "/jadwalhariini@nama_bot". Buang bagian @bot.
  const commandToken = tokens[0].split("@")[0];
  const command = commandToken.slice(1).toLowerCase();
  const payload = tokens.slice(1).join(" ").trim();
  return { command, payload, catatan, autoChoice };
}

// ========== CARI MENU ==========
export function findMenuByCommand(command, menus, menusCustom) {
  const topMenu = (menus || []).find((m) => m.id === command && m.visible !== false);
  if (topMenu) return { type: "top", menu: topMenu };
  const customById = (menusCustom || {})[command];
  if (customById) return { type: "custom", menu: customById, key: command };
  if (menusCustom && typeof menusCustom === "object") {
    const customKey = Object.keys(menusCustom).find(
      (k) => (menusCustom[k].nama || "").toLowerCase() === command
    );
    if (customKey) return { type: "custom", menu: menusCustom[customKey], key: customKey };
  }
  return null;
}

// ========== CARI NESTED PATH ==========
export function resolveNestedPath(payload, kategori) {
  if (!kategori) return null;
  const norm = (s) => (s || "").toLowerCase().trim().replace(/\s+/g, "");

  if (payload.includes("/")) {
    const segs = payload.split("/").map(norm);
    let currentArr = kategori;
    let current = null;
    const path = [];
    const labels = [];
    for (const seg of segs) {
      let found = null;
      if (current === null) {
        found = (currentArr || []).find((k) => norm(k.nama) === seg);
      } else {
        found =
          (current.subKategori || []).find((s) => norm(s.nama) === seg) ||
          (current.tools || []).find((t) => norm(t.nama) === seg) ||
          (current.fitur || []).find((f) => norm(f.nama) === seg) ||
          (current.parts || []).find((p) => norm(p.nama) === seg);
      }
      if (!found) return null;
      path.push(found.id);
      labels.push(found.nama);
      current = found;
      if (!current.subKategori && !current.tools && !current.fitur && !current.parts) {
        currentArr = null;
      }
    }
    return { found: true, path, item: current, labels };
  }

  const target = norm(payload);
  const matches = [];
  searchAllNested(kategori, [], target, matches, []);
  if (matches.length === 0) return null;
  if (matches.length === 1) return { found: true, ...matches[0] };
  return { found: false, multiple: matches };
}

function searchAllNested(items, currentPath, target, results, parentLabels) {
  const norm = (s) => (s || "").toLowerCase().trim().replace(/\s+/g, "");
  (items || []).forEach((item) => {
    const newPath = [...currentPath, item.id];
    const newLabels = [...parentLabels, item.nama];
    if (norm(item.nama) === target) {
      results.push({ path: newPath, item, labels: newLabels });
    }
    if (item.subKategori) searchAllNested(item.subKategori, newPath, target, results, newLabels);
    if (item.tools) searchAllNested(item.tools, newPath, target, results, newLabels);
    if (item.fitur) searchAllNested(item.fitur, newPath, target, results, newLabels);
    if (item.parts) searchAllNested(item.parts, newPath, target, results, newLabels);
  });
}

// ========== CARI LEAF PALING DALEM ==========
export function findLeaf(item) {
  if (!item) return null;
  if (item.subKategori && item.subKategori.length > 0) return findLeaf(item.subKategori[0]);
  if (item.tools && item.tools.length > 0) return findLeaf(item.tools[0]);
  if (item.fitur && item.fitur.length > 0) return findLeaf(item.fitur[0]);
  if (item.parts && item.parts.length > 0) return findLeaf(item.parts[0]);
  return item;
}

// ========== DAFTARKAN COMMAND KE MENU BIRU TELEGRAM ==========
// Tanpa ini, tombol "/" di Telegram kosong dan user nggak tau harus ngetik apa.
// Default hanya untuk chat pribadi, supaya menu grup tidak ikut daftar panjang.
export async function setBotCommands(
  commands = [],
  tokenBot = process.env.TELEGRAM_BOT_TOKEN,
  scope = { type: "all_private_chats" }
) {
  const token = tokenBot;
  if (!token || commands.length === 0) return;
  try {
    const commandsBersih = commands.map((c) => ({
      ...c,
      description: rapikanGayaPesan(c.description || ""),
    }));
    await fetch(`https://api.telegram.org/bot${token}/setMyCommands`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commands: commandsBersih, scope }),
    });
  } catch (e) {
    console.error("[Telegram] setMyCommands gagal:", e.message);
  }
}

// Menu "/" di grup: cukup nama bot ini, bukan daftar perintah pribadi.
// Telegram menyimpan menu per scope, jadi chat pribadi tidak berubah.
const sudahAturMenuGrup = new Set();

export async function aturMenuGrup(tokenBot, username, label = "") {
  const token = tokenBot;
  const nama = String(username || "").toLowerCase().replace(/^@/, "");
  if (!token || !/^[a-z0-9_]{1,32}$/.test(nama)) return false;
  if (sudahAturMenuGrup.has(nama)) return true;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/setMyCommands`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        commands: [{ command: nama, description: rapikanGayaPesan(`${label || "Bot"}: panggil bot ini`) }],
        scope: { type: "all_group_chats" },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!data.ok) {
      console.error("[Telegram] aturMenuGrup ditolak:", data.description || res.status);
      return false;
    }
    sudahAturMenuGrup.add(nama);
    return true;
  } catch (e) {
    console.error("[Telegram] aturMenuGrup gagal:", e.message);
    return false;
  }
}

// Bot yang tidak dipakai di grup (bot utama): kosongkan menu grupnya.
const sudahHapusMenuGrup = new Set();

export async function hapusMenuGrup(tokenBot) {
  const token = tokenBot;
  if (!token) return;
  if (sudahHapusMenuGrup.has(token)) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/deleteMyCommands`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: { type: "all_group_chats" } }),
    });
    sudahHapusMenuGrup.add(token);
  } catch (e) {
    console.error("[Telegram] hapusMenuGrup gagal:", e.message);
  }
}

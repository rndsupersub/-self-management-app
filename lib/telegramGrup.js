// lib/telegramGrup.js
// Dukungan grup Telegram untuk bot reminder.
//
// Aturan di grup:
// - Bot diam kalau tidak dipanggil.
// - Bot menjawab kalau di-mention (@nama_bot), kalau dibalas pesan bot,
//   atau kalau percakapan grup sedang aktif (30 menit setelah dipanggil).
// - Chat pribadi tidak berubah: semua pesan tetap dijawab.
//
// User dicari dari ID pengirim (bukan ID grup), karena telegramChatId di
// Firestore menyimpan ID pribadi user. Reminder otomatis tetap ke chat pribadi.

import { ambilUsernameBot } from "./telegramBots";

const MASA_AKTIF_MS = 30 * 60 * 1000;
const KOLEKSI = "telegramGrup";

export function chatGrup(message) {
  const tipe = String(message?.chat?.type || "private");
  return tipe === "group" || tipe === "supergroup";
}

// ID user yang mengetik / menekan tombol. Di chat pribadi sama dengan chat ID.
export function idPengirim(update) {
  return (
    update?.message?.from?.id ||
    update?.callback_query?.from?.id ||
    update?.message?.chat?.id ||
    null
  );
}

export function namaPengirim(update) {
  const from = update?.message?.from || update?.callback_query?.from || null;
  return String(from?.first_name || from?.username || "").trim();
}

// Username bot dipakai untuk mendeteksi mention. Diambil dari env atau getMe.
export async function usernameBotUntukMention(role) {
  const username = await ambilUsernameBot(role);
  return String(username || "").replace(/^@/, "").toLowerCase();
}

// Buang "@nama_bot" dari teks, sisakan pertanyaannya.
export function buangMention(teks) {
  return String(teks || "")
    .replace(/@[A-Za-z0-9_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function disebutBot(teks, role) {
  const username = await usernameBotUntukMention(role);
  if (!username) return false;
  return new RegExp(`@${username}\\b`, "i").test(String(teks || ""));
}

// Status percakapan grup disimpan di Firestore supaya tetap jalan walau
// webhook-nya stateless (serverless).
export async function bacaGrupAktif(firestore, chatId) {
  try {
    const snap = await firestore.collection(KOLEKSI).doc(String(chatId)).get();
    if (!snap.exists) return null;
    const data = snap.data() || {};
    const sampai = new Date(data.aktifSampai || 0).getTime();
    if (!Number.isFinite(sampai) || sampai < Date.now()) return null;
    return data;
  } catch (e) {
    console.error("[telegram grup] gagal baca status:", e.message);
    return null;
  }
}

export async function aktifkanGrup(firestore, chatId, info = {}) {
  try {
    const sekarang = Date.now();
    await firestore
      .collection(KOLEKSI)
      .doc(String(chatId))
      .set(
        {
          chatId: Number(chatId) || String(chatId),
          namaGrup: info.namaGrup || "",
          uid: info.uid || "",
          aktifSampai: new Date(sekarang + MASA_AKTIF_MS).toISOString(),
          diperbarui: new Date(sekarang).toISOString(),
        },
        { merge: true }
      );
  } catch (e) {
    console.error("[telegram grup] gagal simpan status:", e.message);
  }
}

// Satu tempat keputusan: balas atau diam.
// Mengembalikan { balas, dipanggil, teks }.
export async function putuskanPesanGrup({ firestore, update, role, chatId }) {
  const grup = chatGrup(update?.message || update?.callback_query?.message);
  if (!grup) return { grup: false, balas: true, dipanggil: false, teks: update?.message?.text || "" };

  // Tombol inline di grup selalu dilayani: yang menekan sudah jelas user-nya.
  if (update.callback_query) return { grup: true, balas: true, dipanggil: false, teks: "" };

  const teksAsli = update?.message?.text || "";
  const dipanggil = await disebutBot(teksAsli, role);
  const balasKeBot = !!update?.message?.reply_to_message?.from?.is_bot;
  const perintah = /^\//.test(String(teksAsli).trim());
  const status = await bacaGrupAktif(firestore, chatId);

  return {
    grup: true,
    balas: dipanggil || balasKeBot || perintah || !!status,
    dipanggil,
    teks: dipanggil ? buangMention(teksAsli) : teksAsli,
  };
}

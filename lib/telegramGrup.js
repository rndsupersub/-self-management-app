// lib/telegramGrup.js
// Dukungan grup Telegram untuk bot reminder.
//
// Aturan di grup:
// - Bot diam kalau tidak dipanggil.
// - Bot menjawab kalau di-mention (@nama_bot), kalau dibalas pesan bot,
//   atau kalau percakapan grup sedang aktif (30 menit setelah dipanggil).
// - Perintah untuk bot lain (mis. /velqoreminderbot) diabaikan.
// - Perintah polos (/jadwalhariini) hanya dijawab kalau sesi bot ini aktif,
//   supaya beberapa bot dalam satu grup tidak menjawab bersamaan.
// - Chat pribadi tidak berubah: semua pesan tetap dijawab.
//
// User dicari dari ID pengirim (bukan ID grup), karena telegramChatId di
// Firestore menyimpan ID pribadi user. Reminder otomatis tetap ke chat pribadi.
//
// Sesi disimpan per bot (role) dan per grup. Satu grup hanya punya satu bot
// yang aktif: saat satu bot dipanggil, sesi bot lain di grup itu dimatikan.

import { ambilUsernameBot, usernameBot, DAFTAR_ROLE_BOT } from "./telegramBots";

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

// Nama bot tanpa @, tanpa garis bawah, dan tanpa tanda baca. Telegram lama
// kadang mengirim /selfmanagementbot, sedangkan username aslinya
// self_manage_alfathan_bot. Keduanya harus dianggap panggilan yang sama.
function normalNamaBot(teks) {
  return String(teks || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

// Bot utama hanya dipakai di chat pribadi. Di grup dia menjawab kalau
// dipanggil namanya, di-mention, atau dibalas pesannya. Selain itu diam.
export async function dipanggilBotUtama(update) {
  const teks = String(update?.message?.text || "");
  const username = await usernameBotUntukMention("self");
  if (username && new RegExp(`@${username}\\b`, "i").test(teks)) return true;

  // Hanya balasan ke pesan bot ini, bukan ke bot lain.
  const balasan = update?.message?.reply_to_message?.from;
  if (username && balasan?.is_bot && normalNamaBot(balasan.username) === normalNamaBot(username)) {
    return true;
  }

  const cocok = /^\/([A-Za-z0-9_]+)/.exec(teks.trim());
  if (!cocok) return false;
  const perintah = normalNamaBot(cocok[1]);
  const nama = normalNamaBot(username);
  return !!perintah && (perintah === nama || perintah === "selfmanagement" || perintah === "selfmanagementbot");
}

// Nama bot di dokumen sesi, supaya tiap bot punya sesi sendiri di grup.
function idDokumen(chatId, role) {
  return `${String(role || "bot")}_${String(chatId)}`;
}

// Grup yang pernah memakai bot ini oleh user tertentu. Dipakai rekap harian
// supaya rekap masuk ke grup brand, bukan hanya ke chat pribadi.
export async function grupUntukBot(firestore, role, uid) {
  if (!role || !uid) return [];
  try {
    const snap = await firestore.collection(KOLEKSI).where("role", "==", role).get();
    const hasil = [];
    snap.docs.forEach((doc) => {
      const data = doc.data() || {};
      const chatId = data.chatId;
      if (!chatId || Number(chatId) >= 0) return; // grup ID selalu negatif
      if (String(data.uid || "") !== String(uid)) return;
      if (!hasil.includes(chatId)) hasil.push(chatId);
    });
    return hasil;
  } catch (e) {
    console.error("[telegram grup] gagal cari grup bot:", e.message);
    return [];
  }
}

// Status percakapan grup disimpan di Firestore supaya tetap jalan walau
// webhook-nya stateless (serverless).
export async function bacaGrupAktif(firestore, chatId, role) {
  try {
    const snap = await firestore.collection(KOLEKSI).doc(idDokumen(chatId, role)).get();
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

// Matikan sesi bot lain di grup yang sama. Tujuannya: kalau user memanggil
// Daily, bot Supersub yang tadi aktif tidak ikut menjawab pertanyaan user.
async function matikanSesiBotLain(firestore, chatId, role) {
  const lain = DAFTAR_ROLE_BOT.filter((r) => r !== role);
  await Promise.all(
    lain.map(async (r) => {
      try {
        await firestore
          .collection(KOLEKSI)
          .doc(idDokumen(chatId, r))
          .set(
            {
              aktifSampai: new Date(0).toISOString(),
              diperbarui: new Date().toISOString(),
            },
            { merge: true }
          );
      } catch (e) {
        console.error(`[telegram grup] gagal matikan sesi ${r}:`, e.message);
      }
    })
  );
}

export async function aktifkanGrup(firestore, chatId, info = {}) {
  try {
    const sekarang = Date.now();
    if (!info.role) {
      console.error("[telegram grup] role kosong, sesi grup tidak disimpan");
      return;
    }
    await matikanSesiBotLain(firestore, chatId, info.role);
    await firestore
      .collection(KOLEKSI)
      .doc(idDokumen(chatId, info.role))
      .set(
        {
          role: info.role || "",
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
  const sendiri = await usernameBotUntukMention(role);
  const dipanggil = !!sendiri && new RegExp(`@${sendiri}\\b`, "i").test(teksAsli);

  // Balasan hanya dianggap panggilan kalau membalas pesan bot ini, bukan bot lain.
  const balasan = update?.message?.reply_to_message?.from;
  const balasKeBot =
    !!sendiri &&
    !!balasan?.is_bot &&
    normalNamaBot(balasan.username) === normalNamaBot(sendiri);

  // Balasan ke bot lain bukan untuk bot ini, walaupun sesinya sedang aktif.
  if (balasan?.is_bot && !balasKeBot && !dipanggil) {
    return { grup: true, balas: false, dipanggil: false, teks: teksAsli };
  }

  // Mention bot lain juga bukan untuk bot ini. Contoh: sesi Supersub masih
  // aktif, lalu user menulis @dialyreminderbot. Supersub harus diam.
  // Mention ke manusia (@nama) tidak dianggap panggilan bot.
  const mention = /@([A-Za-z0-9_]+)/.exec(teksAsli);
  if (!dipanggil && mention) {
    const namaMention = normalNamaBot(mention[1]);
    const botDikenal = DAFTAR_ROLE_BOT.some(
      (r) => normalNamaBot(usernameBot(r)) === namaMention
    );
    if (botDikenal) {
      return { grup: true, balas: false, dipanggil: false, teks: teksAsli };
    }
  }

  const status = await bacaGrupAktif(firestore, chatId, role);

  // Baca "/perintah" dan "/perintah@namabot".
  const cocokPerintah = /^\/([A-Za-z0-9_]+)(?:@([A-Za-z0-9_]+))?/.exec(String(teksAsli).trim());
  if (cocokPerintah) {
    const namaPerintah = cocokPerintah[1].toLowerCase();
    const alamat = cocokPerintah[2] ? cocokPerintah[2].toLowerCase() : "";

    // Perintah ditujukan ke bot lain: diam.
    if (alamat && sendiri && alamat !== sendiri) {
      return { grup: true, balas: false, dipanggil: false, teks: teksAsli };
    }
    // "/velqoreminderbot" ditulis lengkap: bukan untuk bot ini.
    if (!alamat && namaPerintah.endsWith("bot") && sendiri && namaPerintah !== sendiri) {
      return { grup: true, balas: false, dipanggil: false, teks: teksAsli };
    }
    // Perintah polos tanpa nama bot: hanya dijawab kalau sesi bot ini aktif,
    // supaya bot lain di grup yang sama tidak menjawab bersamaan.
    if (!alamat && namaPerintah !== sendiri && !status) {
      return { grup: true, balas: false, dipanggil: false, teks: teksAsli };
    }
  }

  return {
    grup: true,
    balas: dipanggil || balasKeBot || !!cocokPerintah || !!status,
    dipanggil,
    teks: dipanggil ? buangMention(teksAsli) : teksAsli,
  };
}

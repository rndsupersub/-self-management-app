// lib/telegramTanyaJawab.js
// Tanya-jawab bebas untuk bot reminder (di chat pribadi maupun grup).
// Pertanyaan sehari-hari diterjemahkan jadi jawaban dari Time Schedule yang
// sama dengan web. Kalau pertanyaannya tidak dikenali, pemanggil memakai
// pencarian biasa (buildHasilCari).

import { escapeHtml } from "./telegramData";
import { kumpulkanKegiatan, rentangPeriode } from "./telegramTimeSchedule";
import { cariReminderProyek } from "./telegramReminderProyek";
import { getJadwalHariIni, nowHHMM, hhmmToMinutes } from "./telegramReminder";
import { buildJadwalHariIniText } from "./telegramJadwalHariIni";
import { todayWIB, bersihkanLabel, formatJamJadwal, parseJamJadwal, urutkanJadwal } from "./jadwalHarian";
import { labelBrand } from "./telegramBots";
import { cariBentrok } from "./bentrokJadwal";
import {
  adalahKegiatanPembayaran,
  normalisasiPembayaran,
  jadwalPembayaran,
  sisaHarusDibayar,
  formatRupiah,
} from "./pembayaranVendor";

const NAMA_HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const NAMA_BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const NAMA_BULAN_PANJANG = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

// Kata yang tidak membantu mencari nama kegiatan.
const KATA_UMUM = new Set([
  "jadwal", "kegiatan", "agenda", "kerja", "untuk", "berapa", "hari", "lagi",
  "kapan", "deadline", "dari", "yang", "apa", "ada", "sudah", "belum", "tolong",
  "cek", "bos", "bot", "dong", "sih", "itu", "ini", "kah", "ya", "di", "ke",
  "dan", "atau", "sisa", "jam", "tanggal", "mulai", "selesai", "status", "mana",
  "siapa", "pic", "vendor", "follow", "up", "dikerjakan", "terlewat", "telat",
  "lewat", "masih", "tampilkan", "lihat", "info", "gimana", "bagaimana", "apa2",
  "semua", "total", "rekap", "ringkasan", "besok", "minggu", "bulan", "tahun",
  "kau", "kamu", "aku", "saya", "punya", "adakah", "apa saja", "apasaja",
]);

function normal(teks) {
  return String(teks || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function pad(n) {
  return String(n).padStart(2, "0");
}

// ========== OBROLAN RINGAN ==========
// Balasan untuk "ok", terima kasih, pujian, dan emoji. Tidak perlu data jadwal.

// Kalau ada kata tanya jadwal, pesan dianggap pertanyaan, bukan obrolan.
const KATA_TANYA = /\b(jadwal|kegiatan|agenda|siapa|kapan|berapa|vendor|supplier|pic|selesai|belum|besok|minggu|bulan|tahun|tambah|hapus|ubah|geser|cari|tolong|reminder|bentrok|terlambat|link|help)\b/;

const BALASAN = {
  okay: [
    "Siaaap bos 👍",
    "Oke bos, siap 👍",
    "Siap laksanakan bos 🫡",
    "Siaaap. Kalau butuh jadwal, panggil aja bos.",
    "Oke bos ✅ Ada lagi yang mau dicek?",
  ],
  makasih: [
    "Sama-sama bos 🙏",
    "Sama-sama bos, senang bisa bantu 🙌",
    "Sama-samaa bos 🤝",
    "Nggak masalah bos, sama-sama 🙏",
    "Sama-sama bos. Kalau perlu jadwal lagi, chat aja.",
  ],
  pujian: [
    "Terima kasih bos 🙏",
    "Wah, terima kasih bos 😄",
    "Makasih balik bos, saya kerja buat bos 💪",
    "Terima kasih bos. Senang kalau bermanfaat 🙌",
    "Terima kasih bos, bikin semangat 🔥",
  ],
  emoji: ["Iya bos 👋 Ada yang bisa saya bantu?", "Siap bos 😄 Tanya jadwal aja kalau perlu."],
};

function pilih(daftar) {
  return daftar[Math.floor(Math.random() * daftar.length)];
}

// Buang emoji supaya tinggal kata-katanya.
function tanpaEmoji(teks) {
  return String(teks || "")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{2764}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Pendekkan huruf berulang: "makasiih" jadi "makasih", "yaa" jadi "ya".
// Dipakai hanya untuk mencocokkan obrolan ringan, supaya "good" tetap utuh.
function lipatHuruf(teks) {
  return String(teks || "").replace(/([a-z])\1+/g, "$1");
}

function cocokPola(teks, lipat, pola) {
  return pola.test(teks) || pola.test(lipat);
}

// Balasan obrolan ringan, atau null kalau bukan obrolan.
export function balasObrolan(teks) {
  const asli = String(teks || "").trim();
  if (!asli) return null;

  const t = normal(tanpaEmoji(asli));
  const lipat = lipatHuruf(t);

  // Emoji saja, tanpa kata: balas sesuai emojinya.
  if (!t) {
    if (/[🙏🤲🙇]/u.test(asli)) return pilih(BALASAN.makasih);
    if (/[👍👌✌🤝👋]/u.test(asli)) return pilih(BALASAN.okay);
    if (/[❤️🔥😍👏💪🥰😘]/u.test(asli)) return pilih(BALASAN.pujian);
    return pilih(BALASAN.emoji);
  }

  if (KATA_TANYA.test(t)) return null;
  if (t.split(" ").filter(Boolean).length > 6) return null;

  if (
    cocokPola(
      t,
      lipat,
      /\b(makasih|terimakasih|terima kasih|thanks|thank you|thx|tq|mksh|tengkyu|syukron)\b/
    )
  ) {
    return pilih(BALASAN.makasih);
  }
  if (
    cocokPola(
      t,
      lipat,
      /\b(mantap|mantul|keren|hebat|bagus|top|gacor|nice|good|joss|jozz|pinter|pintar|pro|wow|luar biasa|the best)\b/
    )
  ) {
    return pilih(BALASAN.pujian);
  }
  if (
    cocokPola(
      t,
      lipat,
      /^(ok|oke|okay|okey|okelah|sip|siap|baik|baiklah|noted|santai|beres|gas|lanjut|yup|yes|yoi|yaps|betul|bener|sudah|udah|iya|ya|yah|yap)\b/
    )
  ) {
    return pilih(BALASAN.okay);
  }

  return null;
}

function tanggalPendek(tanggal) {
  const cocok = String(tanggal || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!cocok) return tanggal || "-";
  return `${Number(cocok[3])} ${NAMA_BULAN[Number(cocok[2]) - 1]} ${cocok[1]}`;
}

function namaHari(tanggal) {
  const d = new Date(`${tanggal}T00:00:00`);
  return Number.isNaN(d.getTime()) ? "" : NAMA_HARI[d.getDay()];
}

function selisihHari(dari, sampai) {
  const a = new Date(`${dari}T00:00:00`);
  const b = new Date(`${sampai}T00:00:00`);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

function geserHari(tanggal, jumlah) {
  const d = new Date(`${tanggal}T00:00:00`);
  d.setDate(d.getDate() + jumlah);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function labelRole(role) {
  return labelBrand(role) || "Daily Reminder";
}

function statusKegiatan(keg, hariIni) {
  if (keg.status === "selesai") return "selesai";
  if (keg._mulai <= hariIni && keg._selesai >= hariIni) return "berjalan";
  if (keg._mulai > hariIni) return "belum";
  return "lewat";
}

// Kalimat sisa waktu, misal "tinggal 8 hari lagi".
function sisaTeks(keg, hariIni) {
  if (keg.status === "selesai") return "sudah selesai ✅";
  const sisa = selisihHari(hariIni, keg._selesai);
  if (sisa > 0) return `tinggal ${sisa} hari lagi`;
  if (sisa === 0) return "jatuh tempo hari ini";
  return `sudah lewat ${Math.abs(sisa)} hari`;
}

function barisKegiatan(keg, hariIni, nomor = 0) {
  const judul = keg.judul || "Tanpa nama";
  const baris = [
    `• <b>${nomor ? `${nomor}. ` : ""}${escapeHtml(judul)}</b>`,
    `  🏢 ${escapeHtml(keg._lokasi)}`,
    `  📅 ${tanggalPendek(keg._mulai)}${keg._selesai && keg._selesai !== keg._mulai ? ` – ${tanggalPendek(keg._selesai)}` : ""} · ${sisaTeks(keg, hariIni)}`,
  ];
  if (keg._pic) baris.push(`  👤 ${escapeHtml(keg._pic)}`);
  return baris.join("\n");
}

function daftarTeks(daftar, hariIni, maks = 6) {
  return daftar
    .slice(0, maks)
    .map((keg, i) => barisKegiatan(keg, hariIni, i + 1))
    .join("\n");
}

function kataKunci(teks) {
  return normal(teks)
    .split(" ")
    .filter((kata) => kata.length >= 3 && !KATA_UMUM.has(kata));
}

// Cari kegiatan yang judulnya paling cocok dengan kata kunci pertanyaan.
// Kunci yang cocok semua dan cocok sebagai frasa utuh dapat skor lebih besar,
// supaya "belajar agama" tidak kalah oleh "Belajar Bahasa".
function cariKegiatan(semua, teks) {
  const kunci = kataKunci(teks);
  if (kunci.length === 0) return [];
  const frasa = kunci.join(" ");
  const hasil = [];
  semua.forEach((keg) => {
    const judul = normal(keg.judul);
    const lokasi = normal(keg._lokasi);
    let skor = 0;
    kunci.forEach((kata) => {
      if (judul.includes(kata)) skor += 3;
      else if (lokasi.includes(kata)) skor += 1;
    });
    if (skor === 0) return;
    if (frasa && judul.includes(frasa)) skor += 6;
    if (kunci.length > 1 && kunci.every((kata) => judul.includes(kata) || lokasi.includes(kata))) {
      skor += 4;
    }
    hasil.push({ keg, skor });
  });
  return hasil.sort((a, b) => b.skor - a.skor).map((item) => item.keg);
}

// Cari item jadwal harian pribadi dengan skor yang sama.
function cariItemPribadi(daftar, teks) {
  const kunci = kataKunci(teks);
  if (kunci.length === 0) return [];
  const frasa = kunci.join(" ");
  const hasil = [];
  daftar.forEach((item) => {
    const label = normal(item.label);
    const unit = normal(item.unit);
    let skor = 0;
    kunci.forEach((kata) => {
      if (label.includes(kata)) skor += 3;
      else if (unit.includes(kata)) skor += 1;
    });
    if (skor === 0) return;
    if (frasa && label.includes(frasa)) skor += 6;
    if (kunci.length > 1 && kunci.every((kata) => label.includes(kata) || unit.includes(kata))) {
      skor += 4;
    }
    hasil.push({ item, skor });
  });
  return hasil.sort((a, b) => b.skor - a.skor).map((h) => h.item);
}

// Contoh pertanyaan yang ditampilkan.
// Daily = jadwal harian pribadi. Bot proyek = kegiatan brand.
function contohPertanyaan(role) {
  if (role === "daily") {
    return [
      "• “ada jadwal apa hari ini?”",
      "• “besok apa?”",
      "• “apa yang belum selesai?”",
      "• “apa yang sudah selesai?”",
      "• “jam berapa olahraga?”",
    ];
  }
  return [
    "• “ada jadwal apa hari ini?”",
    "• “ada yang terlewat?”",
    "• “ada pembayaran apa saja bulan ini?”",
    "• “pembayaran handgrips berapa hari lagi?”",
    "• “siapa PIC controlling?”",
    "• “vendor mana yang perlu follow up?”",
    "• “jadwal besok” atau “minggu ini”",
  ];
}

export function sapaanGrup(role, nama = "") {
  const label = labelRole(role);
  const baris = [
    `Iya bos 👋 saya <b>${escapeHtml(label)}</b>.${nama ? ` Halo ${escapeHtml(nama)}.` : ""}`,
    "",
  ];

  if (role === "daily") {
    baris.push(
      "Saya urus jadwal dan reminder harian.",
      "",
      "Contoh:",
      ...contohPertanyaan("daily"),
      "",
      "<i>Reminder otomatis tetap saya kirim ke chat pribadi, bukan ke grup.</i>"
    );
  } else {
    baris.push("Tanya apa saja soal jadwal. Contoh:", ...contohPertanyaan(role), "");
    baris.push(
      "<i>Di grup saya jawab kalau dipanggil. Di chat pribadi semua pesan saya balas, dan reminder otomatis tetap masuk ke chat pribadi.</i>"
    );
  }

  return baris.join("\n");
}

export function bantuanGrup(role, username = "") {
  const label = labelRole(role);
  const panggilan = username ? `@${String(username).replace(/^@/, "")}` : "nama bot ini";
  const akhiran = username ? `@${String(username).replace(/^@/, "")}` : "";

  if (role === "daily") {
    return [
      `<b>🔔 ${escapeHtml(label)}</b> — cara pakai di grup:`,
      ``,
      `1. Wajib sekali saja: BotFather → /setprivacy → pilih bot ini → <b>Disable</b>, lalu keluarkan dan masukkan ulang bot ke grup.`,
      `2. Panggil saya: <code>${escapeHtml(panggilan)}</code> atau tulis pertanyaan setelah mention.`,
      `3. Setelah dipanggil, saya jawab pertanyaan bebas selama 30 menit.`,
      ``,
      `<b>Perintah:</b>`,
      `<code>/jadwalhariini${akhiran}</code> — jadwal harian hari ini`,
      `<code>/cari${akhiran} kata</code> — cari kegiatan harian`,
      `<code>/reminder${akhiran}</code> — status ON/OFF`,
      ``,
      `<i>Reminder otomatis saya kirim ke chat pribadi, bukan ke grup.</i>`,
      `<i>Jadwal PT/brand pakai bot Supersub atau Velqo.</i>`,
    ].join("\n");
  }

  return [
    `<b>📋 ${escapeHtml(label)}</b> — cara pakai di grup:`,
    ``,
    `1. Wajib sekali saja: BotFather → /setprivacy → pilih bot ini → <b>Disable</b>, lalu keluarkan dan masukkan ulang bot ke grup.`,
    `2. Panggil saya: <code>${escapeHtml(panggilan)}</code> atau tulis pertanyaan setelah mention.`,
    `3. Setelah dipanggil, saya jawab pertanyaan bebas selama 30 menit.`,
    `4. Perintah dan tombol ubah jadwal tetap bisa dipakai di grup.`,
    ``,
    `<b>Perintah:</b>`,
    `<code>/jadwalhariini${akhiran}</code> — Time Schedule lengkap + tombol aksi`,
    `<code>/tambahjadwal${akhiran}</code> — isi jadwal baru`,
    `<code>/cari${akhiran} kata</code> — cari kegiatan`,
    `<code>/reminder${akhiran}</code> — status ON/OFF`,
    ``,
    `<i>Kalau grup punya beberapa bot, perintah polos diabaikan. Tulis nama bot di belakang perintah, misal <code>/jadwalhariini${akhiran}</code>. Setelah saya dipanggil, 30 menit ke depan perintah polos juga saya balas.</i>`,
    `<i>Bot lain di grup ini tidak ikut menjawab.</i>`,
    `<i>Data tetap sama dengan web. Reminder otomatis dikirim ke chat pribadi, bukan ke grup.</i>`,
  ].join("\n");
}

// Pertanyaan yang tidak dikenali: minta contoh, jangan diam.
export function belumPahamGrup(role) {
  const label = labelRole(role);
  return [
    `Hmm, saya belum nangkep maksudnya bos 🤔`,
    ``,
    `Saya bisa jawab soal <b>${escapeHtml(label)}</b>. Coba:`,
    ...contohPertanyaan(role),
    ``,
    `<i>Ketik /help buat daftar lengkap.</i>`,
  ].join("\n");
}

// ========== JADWAL HARIAN PRIBADI (BOT DAILY) ==========
// Bot Daily hanya memakai jadwalUser (olahraga, hafalan, belajar, dll),
// bukan Time Schedule proyek PT. `pribadi: true` menandai sumber datanya.

function itemPribadiHari(userData, tanggal) {
  const progress = userData?.dailyProgress?.[tanggal] || {};
  const sekarang = hhmmToMinutes(nowHHMM());
  const hariIni = todayWIB();
  const masaDepan = String(tanggal) > hariIni;
  return urutkanJadwal(getJadwalHariIni(userData, tanggal)).map((item) => {
    const kunci = item.id || item._kunci;
    const { mulai, selesai } = parseJamJadwal(item);
    const a = hhmmToMinutes(mulai);
    const b = hhmmToMinutes(selesai || mulai);
    const dicatat = !!progress[kunci]?.selesai;
    let status = "belum";
    if (dicatat) status = "selesai";
    else if (masaDepan) status = "belum";
    else if (mulai && a <= sekarang && sekarang <= (b > a ? b : a + 60)) status = "berjalan";
    else if (b && sekarang > b) status = "lewat";
    return {
      ...item,
      _kunci: kunci,
      _jamMulai: mulai,
      _jamSelesai: selesai,
      _statusPribadi: status,
    };
  });
}

function barisItemPribadi(item) {
  const label = escapeHtml(bersihkanLabel(item.label) || "Kegiatan");
  const jam = formatJamJadwal(item._jamMulai, item._jamSelesai);
  const tanda =
    item._statusPribadi === "selesai"
      ? " ✅"
      : item._statusPribadi === "berjalan"
        ? " ⏳"
        : item._statusPribadi === "lewat"
          ? " ⚠️"
          : "";
  return [
    `• <b>${label}</b>${tanda}`,
    jam ? `  ⏰ ${jam}${item._dipindah ? " (dipindah hari ini)" : ""}` : "",
    item.unit ? `  🎯 ${escapeHtml(item.unit)}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function daftarPribadi(daftar, maks = 20) {
  const tampil = daftar.slice(0, maks).map(barisItemPribadi).join("\n");
  if (daftar.length <= maks) return tampil;
  return `${tampil}\n\n<i>…dan ${daftar.length - maks} kegiatan lain. Ketik /jadwalhariini untuk daftar lengkap.</i>`;
}

function jawabJadwalPribadi({ userData, teks = "", nama = "" }) {
  const t = normal(teks);
  const hariIni = todayWIB();
  const daftar = itemPribadiHari(userData, hariIni);
  const selesai = daftar.filter((item) => item._statusPribadi === "selesai");
  const belum = daftar.filter((item) => item._statusPribadi !== "selesai");

  const sapaanSaja =
    /^(hai|halo|hallo|hi|hey|pagi|siang|sore|malam|assalamualaikum|salam|ping|tes|test|bot|bos)\b/.test(t) &&
    t.length <= 30;
  if (!t || sapaanSaja) return { text: sapaanGrup("daily", nama) };

  if (/reminder/.test(t)) {
    return {
      text: "⏰ Reminder harian diatur lewat /reminder. Di situ bisa nyalakan atau matikan tiap kegiatan.",
    };
  }

  if (/besok/.test(t)) {
    const besok = geserHari(hariIni, 1);
    const list = itemPribadiHari(userData, besok);
    const judul = `📅 <b>Jadwal besok</b> · ${namaHari(besok)}, ${tanggalPendek(besok)}`;
    if (list.length === 0) {
      return { text: `${judul}\n\nKosong bos, belum ada kegiatan besok.`, pribadi: true };
    }
    return { text: `${judul}\n\n${daftarPribadi(list)}`, pribadi: true };
  }

  if (/terlewat|telat|belum (selesai|dikerjakan)|belum/.test(t)) {
    if (belum.length === 0) {
      return { text: "Aman bos 👍 semua jadwal hari ini sudah selesai.", pribadi: true };
    }
    return {
      text: [
        `⏳ <b>Belum selesai hari ini (${belum.length})</b>`,
        "",
        daftarPribadi(belum),
        "",
        "<i>Tandai selesai lewat tombol di reminder atau web.</i>",
      ].join("\n"),
      pribadi: true,
    };
  }

  if (/selesai|beres|done/.test(t)) {
    if (selesai.length === 0) {
      return { text: "Belum ada kegiatan yang ditandai selesai hari ini bos.", pribadi: true };
    }
    return {
      text: [`✅ <b>Sudah selesai hari ini (${selesai.length})</b>`, "", daftarPribadi(selesai)].join("\n"),
      pribadi: true,
    };
  }

  // Pertanyaan jam kegiatan tertentu, mis. "jam berapa olahraga?"
  // atau "belajar agama kapan?". Pilih yang skornya paling tinggi.
  if (/jam|pukul|kapan|berapa/.test(t)) {
    const cocok = cariItemPribadi(daftar, teks);
    if (cocok.length > 0) {
      return {
        text: [`⏰ <b>Jadwal ${escapeHtml(cocok[0].label)}</b>`, "", daftarPribadi(cocok, 3)].join("\n"),
        pribadi: true,
      };
    }
  }

  if (/jadwal|agenda|hari ini|hariini|apa saja|kegiatan|aktivitas|rutinitas/.test(t)) {
    return { text: buildJadwalHariIniText(userData, hariIni), pribadi: true };
  }

  // Sebut nama kegiatan tanpa kata tanya, mis. "belajar agama".
  const cocok = cariItemPribadi(daftar, teks);
  if (cocok.length > 0) {
    return {
      text: [
        `⏰ <b>Ketemu ${cocok.length} jadwal</b> bos:`,
        "",
        daftarPribadi(cocok, 5),
        "",
        `<i>Tanya “jam berapa” atau “kapan” kalau mau jamnya.</i>`,
      ].join("\n"),
      pribadi: true,
    };
  }

  return null;
}

// ========== PEMBAYARAN VENDOR ==========
// Pertanyaan seperti "ada pembayaran apa saja bulan ini?" dijawab dari
// kegiatan Time Schedule yang dikenali sebagai pembayaran (punya rencana
// pembayaran atau judul DP/pelunasan/pembayaran).

function akhirBulan(tanggal) {
  const tahun = Number(String(tanggal).slice(0, 4));
  const bulan = Number(String(tanggal).slice(5, 7));
  const akhir = new Date(tahun, bulan, 0);
  return `${akhir.getFullYear()}-${pad(akhir.getMonth() + 1)}-${pad(akhir.getDate())}`;
}

function tanggalPanjang(tanggal) {
  const cocok = String(tanggal || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!cocok) return tanggal || "-";
  return `tanggal ${Number(cocok[3])} ${NAMA_BULAN_PANJANG[Number(cocok[2]) - 1]} ${cocok[1]}`;
}

// Kalimat sisa waktu untuk satu tanggal rencana pembayaran.
function sisaTeksTanggal(tanggal, hariIni) {
  const sisa = selisihHari(hariIni, tanggal);
  if (sisa > 0) return `tinggal ${sisa} hari lagi`;
  if (sisa === 0) return "jatuh tempo hari ini";
  return `sudah lewat ${Math.abs(sisa)} hari`;
}

// ========== BAHASA WAKTU PEMBAYARAN ==========
// Nama bulan dan ejaan yang umum dipakai. "dibulan"/"bln" dirapikan dulu di
// normalWaktuPembayaran supaya pertanyaan tetap terbaca.
const ALIAS_BULAN_PEMBAYARAN = {
  januari: 0, january: 0, jan: 0,
  februari: 1, february: 1, pebruari: 1, feb: 1,
  maret: 2, march: 2, mar: 2,
  april: 3, apr: 3,
  mei: 4, may: 4,
  juni: 5, june: 5, jun: 5,
  juli: 6, july: 6, jul: 6,
  agustus: 7, august: 7, agu: 7, ags: 7,
  september: 8, sep: 8, sept: 8,
  oktober: 9, october: 9, okt: 9, oct: 9,
  november: 10, nopember: 10, nov: 10,
  desember: 11, december: 11, des: 11,
};

function normalWaktuPembayaran(teks) {
  return normal(teks)
    .replace(/\bdibulan\b/g, "di bulan")
    .replace(/\bbln\b/g, "bulan")
    .replace(/\bblnnya\b/g, "bulannya");
}

function jarakEdit(a, b) {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let kiriAtas = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const atas = dp[j];
      dp[j] = Math.min(
        dp[j] + 1,
        dp[j - 1] + 1,
        kiriAtas + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      kiriAtas = atas;
    }
  }
  return dp[b.length];
}

function indeksBulanPembayaran(kata) {
  if (Object.prototype.hasOwnProperty.call(ALIAS_BULAN_PEMBAYARAN, kata)) {
    return ALIAS_BULAN_PEMBAYARAN[kata];
  }
  // Toleransi satu salah ketik untuk nama bulan yang panjang, mis. "desmber".
  if (kata.length >= 5) {
    for (const nama of NAMA_BULAN_PANJANG) {
      if (jarakEdit(kata, nama.toLowerCase()) <= 1) {
        return NAMA_BULAN_PANJANG.indexOf(nama);
      }
    }
  }
  return null;
}

// Mengumpulkan bulan yang disebut, nomor bulan (mis. "bulan 12"), dan tahun
// yang menempel padanya. Contoh: "desember 2026 dan januari" -> Des 2026, Jan 2027.
function temukanPenyebutanBulan(t) {
  const kata = t.split(/\s+/).filter(Boolean);
  const hasil = [];
  for (let i = 0; i < kata.length; i++) {
    let indeks = indeksBulanPembayaran(kata[i]);
    let lebar = 1;
    if (indeks === null && kata[i] === "bulan" && /^(?:1[0-2]|[1-9])$/.test(kata[i + 1] || "")) {
      indeks = Number(kata[i + 1]) - 1;
      lebar = 2;
    }
    if (indeks === null) continue;
    let tahun = null;
    let lebarTotal = lebar;
    if (/^(?:19|20)\d{2}$/.test(kata[i + lebar] || "")) {
      tahun = Number(kata[i + lebar]);
      lebarTotal += 1;
    }
    hasil.push({ bulan: indeks, tahun, awal: i, akhir: i + lebarTotal - 1 });
    i += lebarTotal - 1;
  }
  return { hasil, kata };
}

function rentangSatuBulan(tahun, indeksBulan, label) {
  const mulai = `${tahun}-${pad(indeksBulan + 1)}-01`;
  return {
    mulai,
    selesai: akhirBulan(mulai),
    label: label || `${NAMA_BULAN_PANJANG[indeksBulan]} ${tahun}`,
  };
}

// Semua rentang dari pertanyaan pembayaran. Selalu mengembalikan array karena
// satu pertanyaan bisa menyebut beberapa bulan.
export function daftarRentangPembayaran(teks, hariIni = todayWIB()) {
  const t = normalWaktuPembayaran(teks);
  const tahunIni = Number(hariIni.slice(0, 4));
  const bulanIni = Number(hariIni.slice(5, 7)) - 1;
  const tanggalIni = new Date(`${hariIni}T00:00:00`);

  if (/besok/.test(t)) {
    const tanggal = geserHari(hariIni, 1);
    return [{ mulai: tanggal, selesai: tanggal, label: `besok, ${tanggalPendek(tanggal)}` }];
  }
  if (/hari ini/.test(t)) {
    return [{ mulai: hariIni, selesai: hariIni, label: `hari ini, ${tanggalPendek(hariIni)}` }];
  }
  if (/minggu ini|seminggu|7 hari|tujuh hari/.test(t)) {
    const akhir = geserHari(hariIni, 7);
    return [{
      mulai: hariIni,
      selesai: akhir,
      label: `minggu ini (${tanggalPendek(hariIni)} – ${tanggalPendek(akhir)})`,
    }];
  }

  const { hasil: sebutan, kata } = temukanPenyebutanBulan(t);
  if (sebutan.length > 0) {
    let sebelumnya = null;
    const denganTahun = sebutan.map((m) => {
      let tahun = m.tahun;
      if (tahun === null) {
        if (sebelumnya) {
          tahun = sebelumnya.tahun + (m.bulan < sebelumnya.bulan ? 1 : 0);
        } else {
          const tahunIniDisebut = /tahun ini/.test(t);
          const arah = /tahun lalu/.test(t) ? -1 : /tahun depan/.test(t) ? 1 : 0;
          tahun = tahunIni + arah;
          // Bulan tanpa tahun = kemunculan berikutnya. Jadi Januari yang
          // ditanya pada Desember 2026 dibaca Januari 2027.
          if (arah === 0 && !tahunIniDisebut && m.bulan < bulanIni) tahun += 1;
        }
      }
      sebelumnya = { bulan: m.bulan, tahun };
      return { ...m, tahun };
    });

    // "Januari sampai Maret" diisi bulan yang dilewati; "Desember dan Januari"
    // tetap dua bulan terpisah.
    const hasilRentang = [];
    const sudahAda = new Set();
    const tambah = (tahun, bulan) => {
      const kunci = `${tahun}-${bulan}`;
      if (sudahAda.has(kunci)) return;
      sudahAda.add(kunci);
      hasilRentang.push(rentangSatuBulan(tahun, bulan));
    };
    for (let i = 0; i < denganTahun.length; i++) {
      const sekarang = denganTahun[i];
      const berikut = denganTahun[i + 1];
      if (berikut) {
        const antara = kata.slice(sekarang.akhir + 1, berikut.awal).join(" ");
        if (/\b(?:sampai|hingga|sd|s d)\b/.test(antara)) {
          const d = new Date(sekarang.tahun, sekarang.bulan, 1);
          const akhir = new Date(berikut.tahun, berikut.bulan, 1);
          while (d <= akhir) {
            tambah(d.getFullYear(), d.getMonth());
            d.setMonth(d.getMonth() + 1);
          }
          i += 1;
          continue;
        }
      }
      tambah(sekarang.tahun, sekarang.bulan);
    }
    return hasilRentang;
  }

  if (/bulan lalu/.test(t)) {
    const d = new Date(tanggalIni.getFullYear(), tanggalIni.getMonth() - 1, 1);
    return [rentangSatuBulan(d.getFullYear(), d.getMonth(), `bulan lalu (${NAMA_BULAN[d.getMonth()]} ${d.getFullYear()})`)];
  }
  if (/bulan depan/.test(t)) {
    const awal = new Date(`${hariIni.slice(0, 7)}-01T00:00:00`);
    awal.setMonth(awal.getMonth() + 1);
    return [rentangSatuBulan(awal.getFullYear(), awal.getMonth(), `bulan depan (${NAMA_BULAN[awal.getMonth()]} ${awal.getFullYear()})`)];
  }
  if (/triwulan/.test(t)) {
    const p = rentangPeriode("triwulan", hariIni);
    return [{ mulai: p.mulai, selesai: p.selesai, label: `triwulan ini (${p.label.replace(/^Triwulan · /, "")})` }];
  }
  if (/semester/.test(t)) {
    const p = rentangPeriode("semester", hariIni);
    return [{ mulai: p.mulai, selesai: p.selesai, label: `semester ini (${p.label.replace(/^Semester · /, "")})` }];
  }
  if (/tahunan|tahun ini/.test(t)) {
    const p = rentangPeriode("tahunan", hariIni);
    return [{ mulai: p.mulai, selesai: p.selesai, label: `tahun ${p.mulai.slice(0, 4)}` }];
  }
  if (/tahun lalu/.test(t)) {
    const tahun = tahunIni - 1;
    return [{ mulai: `${tahun}-01-01`, selesai: `${tahun}-12-31`, label: `tahun ${tahun}` }];
  }
  if (/tahun depan/.test(t)) {
    const tahun = tahunIni + 1;
    return [{ mulai: `${tahun}-01-01`, selesai: `${tahun}-12-31`, label: `tahun ${tahun}` }];
  }

  const maju = t.match(/\b(\d{1,2})\s+bulan\s+(?:ke depan|kedepan|berikutnya)\b/);
  if (maju) {
    const jumlah = Math.max(1, Math.min(12, Number(maju[1]) || 1));
    const hasil = [];
    for (let i = 0; i < jumlah; i++) {
      const d = new Date(tanggalIni.getFullYear(), tanggalIni.getMonth() + i, 1);
      hasil.push(rentangSatuBulan(d.getFullYear(), d.getMonth()));
    }
    return hasil;
  }

  return [rentangSatuBulan(tahunIni, bulanIni, `bulan ini (${NAMA_BULAN[bulanIni]} ${tahunIni})`)];
}

// Filter status pembayaran. "belum" berarti hanya jadwal yang belum dibayar;
// "sudah" hanya yang sudah dibayar; "semua" tidak memfilter.
export function bacaStatusPembayaran(teks) {
  const t = normalWaktuPembayaran(teks);
  if (
    /(?:belum|blm|blom|blm)\s+(?:di\s*)?(?:bayar|lunas|terbayar)|masih\s+(?:harus|perlu|kurang)\s+(?:di\s*)?(?:bayar|dibayar)|kurang\s+bayar|sisa\s+(?:bayar|pembayaran|tagihan)|outstanding|tunggakan|nunggak|\butang\b|\bhutang\b/.test(t)
  ) {
    return "belum";
  }
  if (
    /(?:sudah|udah|sdh|telah)\s+(?:di\s*)?(?:bayar|lunas|terbayar)|(?:pembayaran\s+)?lunas\b|sudah\s+beres/.test(t)
  ) {
    return "sudah";
  }
  return "semua";
}

function adalahPertanyaanRekapPembayaran(t) {
  if (!/pembayaran|pelunasan|down payment|\bdp\b|cicilan|tagihan|bayar/.test(t)) return false;
  const adaWaktu =
    /(?:hari ini|besok|minggu ini|seminggu|7 hari|tujuh hari|bulan ini|bulan depan|bulan lalu|tahun ini|tahun depan|tahun lalu|triwulan|semester|tahunan|\b\d+\s+bulan\s+(?:ke depan|kedepan|berikutnya))/.test(t) ||
    temukanPenyebutanBulan(t).hasil.length > 0;
  if (adaWaktu) return true;
  if (bacaStatusPembayaran(t) !== "semua") return true;
  return /(apa saja|apa aja|daftar|list|semua|bulanan|total|rekap|ringkasan|tagihan|ada pembayaran|pembayaran apa|jadwal pembayaran|jadwal bayar)/.test(t);
}

// Satu jadwal bayar = satu kegiatan + tanggal rencana DP / pelunasan yang
// jatuh di periode pertanyaan. Kegiatan lama tanpa rencana tetap ikut, pakai
// tanggal kegiatannya.
function kumpulkanJadwalPembayaran(userData, role, r, status = "semua") {
  const perKeg = new Map();
  kumpulkanKegiatan(userData, role)
    .filter(adalahKegiatanPembayaran)
    .forEach((keg) => {
      const pb = keg._pembayaran || normalisasiPembayaran(keg);
      const kunci = keg._ref || keg.id || keg.judul;
      if (pb) {
        const jadwal = jadwalPembayaran(keg, pb)
          .filter((j) => j.tanggal >= r.mulai && j.tanggal <= r.selesai)
          .filter((j) => {
            if (status === "belum") return !j.lunas;
            if (status === "sudah") return j.lunas;
            return true;
          });
        if (jadwal.length === 0) return;
        perKeg.set(kunci, { keg, pb, jadwal });
        return;
      }
      // Kegiatan lama tanpa rencana pembayaran tidak punya status lunas yang
      // bisa dipastikan. Hanya ikut di daftar "semua".
      if (status === "semua" && keg._mulai <= r.selesai && keg._selesai >= r.mulai) {
        perKeg.set(kunci, { keg, pb: null, jadwal: [] });
      }
    });
  return [...perKeg.values()].sort((a, b) => {
    const ta = a.jadwal[0]?.tanggal || a.keg._mulai;
    const tb = b.jadwal[0]?.tanggal || b.keg._mulai;
    return String(ta).localeCompare(String(tb));
  });
}

function labelRentangGabungan(rentangs) {
  const label = rentangs.map((r) => r.label);
  if (label.length <= 1) return label[0] || "";
  if (label.length === 2) return `${label[0]} dan ${label[1]}`;
  return `${label.slice(0, -1).join(", ")}, dan ${label[label.length - 1]}`;
}

export function jawabPembayaran({ userData, role, t, hariIni = todayWIB() }) {
  const rentangs = daftarRentangPembayaran(t, hariIni);
  const status = bacaStatusPembayaran(t);
  const bagian = rentangs.map((r) => ({
    r,
    daftar: kumpulkanJadwalPembayaran(userData, role, r, status),
  }));
  const adaIsi = bagian.some((b) => b.daftar.length > 0);
  const label = labelRentangGabungan(rentangs);
  const kataStatus =
    status === "belum" ? " yang belum dibayar" : status === "sudah" ? " yang sudah dibayar" : "";

  if (!adaIsi) {
    return {
      text: `Belum ada jadwal pembayaran${kataStatus} ${escapeHtml(label)} bos.\n\nAda lagi yang mau ditanyain bos?`,
    };
  }

  const baris = [`Ada bos, pembayaran ${escapeHtml(label)}${kataStatus}:`, ""];
  let totalSisa = 0;
  let totalSudah = 0;
  let jumlahTampil = 0;
  let jumlahLewat = 0;
  const maks = 10;
  const sudahDihitung = new Set();

  bagian.forEach(({ r, daftar }) => {
    if (rentangs.length > 1) baris.push(`<b>${escapeHtml(r.label)}</b>`);
    if (daftar.length === 0) {
      baris.push("<i>Tidak ada jadwal pembayaran.</i>");
      baris.push("");
      return;
    }
    daftar.forEach(({ keg, pb, jadwal }) => {
      if (jumlahTampil >= maks) {
        jumlahLewat += 1;
        return;
      }
      jumlahTampil += 1;
      const huruf = String.fromCharCode(65 + jumlahTampil - 1);
      baris.push(`${huruf}. <b>${escapeHtml(keg.judul || "Pembayaran")}</b>`);
      baris.push(`🏢 ${escapeHtml(keg._lokasi)}`);
      if (keg._pic) baris.push(`🏭 Vendor/PIC: ${escapeHtml(keg._pic)}`);

      if (!pb) {
        baris.push(
          `📅 ${tanggalPendek(keg._mulai)}${keg._selesai !== keg._mulai ? ` – ${tanggalPendek(keg._selesai)}` : ""} · ${sisaTeks(keg, hariIni)}`
        );
        baris.push("");
        return;
      }

      const sisa = sisaHarusDibayar(pb);
      const kunci = keg._ref || keg.id || keg.judul;
      if (!sudahDihitung.has(kunci)) {
        totalSisa += sisa;
        sudahDihitung.add(kunci);
      }
      if (status === "sudah") {
        totalSudah += jadwal.reduce((n, j) => n + (j.lunas ? Number(j.nominal) || 0 : 0), 0);
      }
      baris.push(`Total: <b>${formatRupiah(pb.total)}</b>`);
      baris.push(`Yang harus dibayar: <b>${formatRupiah(sisa)}</b>`);
      if (pb.dpLunas && !pb.pelunasanLunas) {
        baris.push(
          `✅ Kamu udah bayar down payment ini (DP ${pb.dpPersen}% = ${formatRupiah(pb.dpNominal)})`
        );
        if (sisa > 0) baris.push(`Sisa pelunasan: ${formatRupiah(sisa)}`);
      } else if (pb.pelunasanLunas) {
        baris.push("✅ Pembayaran ini sudah lunas");
      }
      baris.push("");
      jadwal.forEach((j) => {
        baris.push(`• ${j.lunas ? "✅ sudah dibayar" : sisaTeksTanggal(j.tanggal, hariIni)}`);
        baris.push(
          `  ${tanggalPanjang(j.tanggal)} (${j.label}) · ${formatRupiah(j.nominal)}${j.lunas ? " ✅" : ""}`
        );
      });
      const rek = pb.rekening || {};
      if (rek.jenis || rek.nomor || rek.nama) {
        baris.push("");
        baris.push(
          `🏦 Rekening: ${escapeHtml(rek.jenis || "-")} · ${escapeHtml(rek.nomor || "-")} · ${escapeHtml(rek.nama || "-")}`
        );
      }
      baris.push("");
    });
  });

  if (jumlahLewat > 0) {
    baris.push(`<i>…dan ${jumlahLewat} pembayaran lain. Cek /jadwalhariini.</i>`);
    baris.push("");
  }
  if (status === "sudah") {
    baris.push(`Total yang sudah dibayar: <b>${formatRupiah(totalSudah)}</b>`);
    baris.push("");
  } else if (totalSisa > 0) {
    baris.push(`Total yang masih harus dibayar: <b>${formatRupiah(totalSisa)}</b>`);
    baris.push("");
  }
  baris.push("Ada lagi yang mau ditanyain bos?");
  return { text: baris.join("\n") };
}

// ========== JAWABAN ==========
// Mengembalikan { text } kalau pertanyaan dikenali, atau null kalau bukan
// pertanyaan jadwal (pemanggil lanjut ke pencarian biasa).
// `pribadi: true` = pakai jadwal harian pribadi, bukan jadwal proyek.
export function jawabPertanyaan({ userData, role = "daily", teks = "", nama = "", pribadi = false }) {
  const obrolan = balasObrolan(teks);
  if (obrolan) return { text: obrolan };

  const t = normal(teks);
  if (!t) return { text: sapaanGrup(role, nama) };
  if (!userData) return null;

  const hariIni = todayWIB();

  // --- Pembayaran vendor (dikenali dari data pembayaran atau judul kegiatan) ---
  const tBayar = normalWaktuPembayaran(t);
  if (adalahPertanyaanRekapPembayaran(tBayar)) {
    return jawabPembayaran({ userData, role, t: tBayar, hariIni });
  }

  if (pribadi) return jawabJadwalPribadi({ userData, teks, nama });

  const semua = kumpulkanKegiatan(userData, role);
  const milikSaya = semua;

  const sapaanSaja = /^(hai|halo|hallo|hi|hey|pagi|siang|sore|malam|assalamualaikum|salam|ping|tes|test|bot|bos)\b/.test(t) && t.length <= 30;
  if (sapaanSaja) return { text: sapaanGrup(role, nama) };

  // --- Berapa hari lagi / kapan X ---
  if (/berapa (hari|lama)|kapan|deadline|jatuh tempo|sisa (hari|waktu)|hitung hari|udah berapa|sudah berapa/.test(t)) {
    const cocok = cariKegiatan(milikSaya, t);
    if (cocok.length === 0) {
      const kunci = kataKunci(teks).join(" ");
      return {
        text: [
          `Saya nggak nemu kegiatan${kunci ? ` yang cocok dengan <b>${escapeHtml(kunci)}</b>` : ""}.`,
          ``,
          `<i>Coba sebut nama kegiatannya, contoh: “pembayaran handgrips berapa hari lagi?”</i>`,
        ].join("\n"),
      };
    }
    const utama = cocok[0];
    const sisa = selisihHari(hariIni, utama._selesai);
    const pembuka = utama.status === "selesai"
      ? `Kegiatan itu <b>sudah selesai</b> bos ✅`
      : sisa > 0
        ? `Tinggal <b>${sisa} hari lagi</b> bos.`
        : sisa === 0
          ? `Jatuh tempo <b>hari ini</b> bos.`
          : `Sudah lewat <b>${Math.abs(sisa)} hari</b> bos.`;

    const baris = [`Iya bos, ${pembuka}`, "", barisKegiatan(utama, hariIni)];
    // Kegiatan pembayaran: tampilkan juga jadwal DP / pelunasan dari tanggal rencana.
    const jadwalUtama = jadwalPembayaran(utama);
    if (jadwalUtama.length > 0) {
      baris.push("");
      baris.push("💳 <b>Jadwal pembayaran:</b>");
      jadwalUtama.forEach((j) => {
        baris.push(
          `• ${j.lunas ? "✅ sudah dibayar" : sisaTeksTanggal(j.tanggal, hariIni)} — ${tanggalPanjang(j.tanggal)} (${j.label}) · ${formatRupiah(j.nominal)}`
        );
      });
    }
    if (cocok.length > 1) {
      baris.push("");
      baris.push(`<i>${cocok.length - 1} kegiatan lain juga cocok. Sebut nama yang lebih lengkap kalau bukan ini.</i>`);
    }
    baris.push("");
    baris.push(`<i>Ketuk /jadwalhariini buat ubah tanggal atau tandai selesai.</i>`);
    return { text: baris.join("\n") };
  }

  // --- Ada yang terlewat ---
  if (/terlewat|telat|kelewatan|overdue|ketinggalan|belum (dikerjakan|selesai)|lewat tanggal|molor/.test(t)) {
    const lewat = milikSaya.filter((keg) => statusKegiatan(keg, hariIni) === "lewat");
    if (lewat.length === 0) {
      return { text: `Aman bos 👍 Nggak ada kegiatan yang lewat tanggal. Semua masih on track.` };
    }
    return {
      text: [
        `Ada <b>${lewat.length} kegiatan lewat tanggal</b> bos:`,
        "",
        daftarTeks(lewat, hariIni, 8),
        "",
        `<i>Semua kegiatan lewat juga tercantum di /jadwalhariini.</i>`,
      ].join("\n"),
    };
  }

  // --- Vendor perlu follow up ---
  if (/vendor|supplier|toko/.test(t) && /follow|kunjung|mana|belum|telat|cek|update/.test(t)) {
    const vendor = cariReminderProyek(userData)
      .filter((rem) => String(rem.tipe || "").startsWith("vendor_"))
      .filter((rem) => !role || (rem.bot || "supersub") === role || role === "daily");
    if (vendor.length === 0) return { text: `Nggak ada vendor yang perlu di-follow up sekarang bos 👍` };
    const baris = [`Ada <b>${vendor.length} vendor</b> yang perlu di-follow up bos:`, ""];
    vendor.slice(0, 8).forEach((rem, i) => {
      baris.push(`${i + 1}. <b>${escapeHtml(rem.vendorNama)}</b> — ${rem.selisihHari} hari nggak dikunjungi`);
      baris.push(`   🏢 ${escapeHtml(rem.brandNama)} · terakhir ${escapeHtml(rem.lastVisit || "-")}`);
    });
    return { text: baris.join("\n") };
  }

  // --- Besok ---
  if (/besok/.test(t)) {
    const besok = geserHari(hariIni, 1);
    const daftar = milikSaya.filter((keg) => keg._mulai <= besok && keg._selesai >= besok && keg.status !== "selesai");
    const judul = `📅 <b>Jadwal besok</b> · ${namaHari(besok)}, ${tanggalPendek(besok)}`;
    if (daftar.length === 0) return { text: `${judul}\n\nKosong bos, belum ada kegiatan besok.` };
    return { text: `${judul}\n\n${daftarTeks(daftar, hariIni)}` };
  }

  // --- Minggu ini ---
  if (/minggu ini|seminggu|7 hari|tujuh hari/.test(t)) {
    const akhir = geserHari(hariIni, 7);
    const daftar = milikSaya.filter(
      (keg) => keg.status !== "selesai" && keg._mulai <= akhir && keg._selesai >= hariIni
    );
    const judul = `📅 <b>Jadwal 7 hari ke depan</b> · ${tanggalPendek(hariIni)} – ${tanggalPendek(akhir)}`;
    if (daftar.length === 0) return { text: `${judul}\n\nKosong bos.` };
    return { text: `${judul}\n\n${daftarTeks(daftar, hariIni, 8)}` };
  }

  // --- Bulan ini ---
  if (/bulan ini|bulanan/.test(t)) {
    const akhirBulan = `${hariIni.slice(0, 7)}-31`;
    const daftar = milikSaya.filter(
      (keg) => keg._mulai <= akhirBulan && keg._selesai >= `${hariIni.slice(0, 7)}-01`
    );
    const selesai = daftar.filter((keg) => keg.status === "selesai").length;
    const lewat = daftar.filter((keg) => statusKegiatan(keg, hariIni) === "lewat").length;
    const judul = `📊 <b>Ringkasan ${escapeHtml(labelRole(role))}</b> · ${NAMA_BULAN[Number(hariIni.slice(5, 7)) - 1]} ${hariIni.slice(0, 4)}`;
    return {
      text: [
        judul,
        "",
        `Total ${daftar.length} kegiatan · ${selesai} selesai · ${lewat} lewat tanggal · ${daftar.length - selesai} belum selesai.`,
        "",
        daftar.filter((keg) => keg.status !== "selesai").length > 0
          ? `Yang belum selesai:\n${daftarTeks(daftar.filter((keg) => keg.status !== "selesai"), hariIni, 5)}`
          : `Semua kegiatan bulan ini sudah selesai bos 💪`,
      ].join("\n"),
    };
  }

  // --- Hari ini / agenda ---
  const tanyaHariIni = !/selesai|beres|done/.test(t) &&
    (/hari ini|hariini|agenda|ada apa|jadwal apa|apa saja|yang mana/.test(t) ||
      (/jadwal/.test(t) && !/tambah|isi|buat|baru/.test(t)));
  if (tanyaHariIni) {
    const daftar = milikSaya.filter((keg) => keg._mulai <= hariIni && keg._selesai >= hariIni);
    const belum = daftar.filter((keg) => keg.status !== "selesai");
    const judul = `📅 <b>Jadwal hari ini</b> · ${namaHari(hariIni)}, ${tanggalPendek(hariIni)}`;
    const lewat = milikSaya.filter((keg) => statusKegiatan(keg, hariIni) === "lewat");

    if (belum.length === 0) {
      const berikut = milikSaya.filter((keg) => keg._mulai > hariIni && keg.status !== "selesai").slice(0, 3);
      return {
        text: [
          judul,
          "",
          `Hari ini kosong bos 👍${daftar.length > 0 ? ` ${daftar.length} kegiatan sudah selesai.` : ""}`,
          lewat.length > 0 ? `⚠️ Ada ${lewat.length} kegiatan yang lewat tanggal.` : "",
          berikut.length > 0 ? `\n<b>Berikutnya:</b>\n${daftarTeks(berikut, hariIni, 3)}` : "",
        ].filter(Boolean).join("\n"),
      };
    }

    return {
      text: [
        judul,
        "",
        `Ada <b>${belum.length} kegiatan</b> buat hari ini bos:`,
        "",
        daftarTeks(belum, hariIni, 8),
        lewat.length > 0 ? `\n⚠️ ${lewat.length} kegiatan lain sudah lewat tanggal.` : "",
        "",
        `<i>Detail lengkap: /jadwalhariini</i>`,
      ].filter(Boolean).join("\n"),
    };
  }

  // --- Yang sudah selesai ---
  if (/selesai|beres|done/.test(t) && /(sudah|apa|mana|yang|semua|list|daftar)/.test(t)) {
    const done = milikSaya.filter((keg) => keg.status === "selesai");
    if (done.length === 0) return { text: `Belum ada kegiatan yang ditandai selesai bos.` };
    return {
      text: [
        `✅ <b>${done.length} kegiatan sudah selesai.</b>`,
        "",
        daftarTeks(done.slice(-6).reverse(), hariIni),
      ].join("\n"),
    };
  }

  // --- Bentrok ---
  if (/bentrok|tabrak|barengan|dobel/.test(t)) {
    const daftar = milikSaya.map((keg) => ({
      ...keg,
      id: keg._ref,
      brandId: keg._brandId,
      brandNama: keg._brandNama,
      picKey: keg._picKey,
    }));
    const bentrok = daftar.filter((keg) => cariBentrok(keg, daftar).length > 0);
    if (bentrok.length === 0) return { text: `Nggak ada jadwal bentrok bos 👍` };
    const baris = [`⚠️ Ada <b>${bentrok.length} kegiatan bentrok</b> bos:`, ""];
    bentrok.slice(0, 6).forEach((keg, i) => {
      const lawan = cariBentrok(keg, daftar).map((k) => k.judul).slice(0, 2);
      baris.push(`${i + 1}. <b>${escapeHtml(keg.judul || "Tanpa nama")}</b> — ${escapeHtml(keg._lokasi)}`);
      baris.push(`   📅 ${tanggalPendek(keg._mulai)}${keg._selesai !== keg._mulai ? ` – ${tanggalPendek(keg._selesai)}` : ""}`);
      baris.push(`   ⚠️ Bentrok dengan: ${escapeHtml(lawan.join(", "))}`);
    });
    return { text: baris.join("\n") };
  }

  // --- Siapa PIC / detail kegiatan ---
  if (/siapa|pic|penanggung jawab|yang handle|vendor apa|vendornya/.test(t)) {
    const cocok = cariKegiatan(milikSaya, t);
    if (cocok.length === 0) {
      return { text: `Kegiatan apa yang mau dicek bos? Sebut namanya, contoh: “siapa PIC controlling?”` };
    }
    const keg = cocok[0];
    return {
      text: [
        `<b>${escapeHtml(keg.judul || "Tanpa nama")}</b>`,
        "",
        `👤 PIC / vendor: <b>${escapeHtml(keg._pic || "belum ada")}</b>`,
        `🏢 ${escapeHtml(keg._lokasi)}`,
        `📅 ${tanggalPendek(keg._mulai)}${keg._selesai !== keg._mulai ? ` – ${tanggalPendek(keg._selesai)}` : ""} · ${sisaTeks(keg, hariIni)}`,
        keg._kategori ? `🏷️ ${escapeHtml(keg._kategori)}` : "",
      ].filter(Boolean).join("\n"),
    };
  }

  // --- Ringkasan total ---
  if (/rekap|ringkasan|summary|total|statistik|gambaran/.test(t)) {
    const berjalan = milikSaya.filter((keg) => statusKegiatan(keg, hariIni) === "berjalan").length;
    const lewat = milikSaya.filter((keg) => statusKegiatan(keg, hariIni) === "lewat").length;
    const belum = milikSaya.filter((keg) => statusKegiatan(keg, hariIni) === "belum").length;
    const selesai = milikSaya.filter((keg) => keg.status === "selesai").length;
    return {
      text: [
        `📊 <b>Ringkasan ${escapeHtml(labelRole(role))}</b>`,
        ``,
        `Total ${milikSaya.length} kegiatan`,
        `⏳ Berjalan: ${berjalan}`,
        `🕓 Belum mulai: ${belum}`,
        `⚠️ Lewat tanggal: ${lewat}`,
        `✅ Selesai: ${selesai}`,
      ].join("\n"),
    };
  }

  // --- Sebut nama kegiatan tanpa kata tanya: tampilkan yang cocok ---
  const cocok = cariKegiatan(milikSaya, teks);
  if (cocok.length > 0) {
    return {
      text: [
        `Ketemu <b>${cocok.length} kegiatan</b> bos:`,
        "",
        daftarTeks(cocok, hariIni, 6),
        "",
        `<i>Tanya “berapa hari lagi” kalau mau hitungan sisanya.</i>`,
      ].join("\n"),
    };
  }

  return null;
}

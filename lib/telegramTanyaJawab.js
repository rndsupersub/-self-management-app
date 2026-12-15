// lib/telegramTanyaJawab.js
// Tanya-jawab bebas untuk bot reminder (di chat pribadi maupun grup).
// Pertanyaan sehari-hari diterjemahkan jadi jawaban dari Time Schedule yang
// sama dengan web. Kalau pertanyaannya tidak dikenali, pemanggil memakai
// pencarian biasa (buildHasilCari).

import { escapeHtml } from "./telegramData";
import { kumpulkanKegiatan } from "./telegramTimeSchedule";
import { cariReminderProyek } from "./telegramReminderProyek";
import { getJadwalHariIni, nowHHMM, hhmmToMinutes } from "./telegramReminder";
import { buildJadwalHariIniText } from "./telegramJadwalHariIni";
import { todayWIB, bersihkanLabel, formatJamJadwal, parseJamJadwal, urutkanJadwal } from "./jadwalHarian";
import { labelBrand } from "./telegramBots";
import { cariBentrok } from "./bentrokJadwal";
import {
  adalahKegiatanPembayaran,
  normalisasiPembayaran,
  jenisPembayaran,
  rincianPembayaranKegiatan,
  hitungTotalPembayaran,
  formatRupiah,
} from "./pembayaranVendor";

const NAMA_HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const NAMA_BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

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

// Balasan obrolan ringan, atau null kalau bukan obrolan.
export function balasObrolan(teks) {
  const asli = String(teks || "").trim();
  if (!asli) return null;

  const t = normal(tanpaEmoji(asli));

  // Emoji saja, tanpa kata: balas sesuai emojinya.
  if (!t) {
    if (asli.includes("🙏")) return pilih(BALASAN.makasih);
    if (/[👍👌✌🤝]/u.test(asli)) return pilih(BALASAN.okay);
    if (/[❤️🔥😍👏💪🥰😘]/u.test(asli)) return pilih(BALASAN.pujian);
    return pilih(BALASAN.emoji);
  }

  if (KATA_TANYA.test(t)) return null;
  if (t.split(" ").filter(Boolean).length > 6) return null;

  if (/\b(makasih|terimakasih|terima kasih|thanks|thank you|thx|tq|mksh|tengkyu|syukron)\b/.test(t)) {
    return pilih(BALASAN.makasih);
  }
  if (/\b(mantap|mantul|keren|hebat|bagus|top|gacor|nice|good|joss|jozz|pinter|pintar|pro|wow|luar biasa|the best)\b/.test(t)) {
    return pilih(BALASAN.pujian);
  }
  if (/^(ok|oke|okay|okey|okelah|sip|siap|siapp|baik|baiklah|noted|santai|beres|gas|lanjut|yup|yes|yoi|yaps|betul|bener|sudah|udah|iya)\b/.test(t)) {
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
function cariKegiatan(semua, teks) {
  const kunci = kataKunci(teks);
  if (kunci.length === 0) return [];
  const hasil = [];
  semua.forEach((keg) => {
    const judul = normal(keg.judul);
    const lokasi = normal(keg._lokasi);
    let skor = 0;
    kunci.forEach((kata) => {
      if (judul.includes(kata)) skor += 3;
      else if (lokasi.includes(kata)) skor += 1;
    });
    if (skor > 0) hasil.push({ keg, skor });
  });
  return hasil.sort((a, b) => b.skor - a.skor).map((item) => item.keg);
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

function daftarPribadi(daftar, maks = 8) {
  return daftar.slice(0, maks).map(barisItemPribadi).join("\n");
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

  // Pertanyaan jam kegiatan tertentu, mis. "jam berapa olahraga?".
  if (/jam|pukul|kapan|berapa/.test(t)) {
    const kunci = kataKunci(teks);
    const cocok = daftar.filter((item) =>
      kunci.some(
        (kata) => normal(item.label).includes(kata) || normal(item.unit).includes(kata)
      )
    );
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

function rentangPembayaran(t, hariIni) {
  if (/besok/.test(t)) {
    const tanggal = geserHari(hariIni, 1);
    return { mulai: tanggal, selesai: tanggal, label: `besok, ${tanggalPendek(tanggal)}` };
  }
  if (/minggu ini|seminggu|7 hari|tujuh hari/.test(t)) {
    const akhir = geserHari(hariIni, 7);
    return {
      mulai: hariIni,
      selesai: akhir,
      label: `7 hari ke depan (${tanggalPendek(hariIni)} – ${tanggalPendek(akhir)})`,
    };
  }
  if (/bulan depan/.test(t)) {
    const awal = new Date(`${hariIni.slice(0, 7)}-01T00:00:00`);
    awal.setMonth(awal.getMonth() + 1);
    const mulai = `${awal.getFullYear()}-${pad(awal.getMonth() + 1)}-01`;
    return {
      mulai,
      selesai: akhirBulan(mulai),
      label: `bulan depan (${NAMA_BULAN[awal.getMonth()]} ${awal.getFullYear()})`,
    };
  }
  if (/tahun ini/.test(t)) {
    const tahun = hariIni.slice(0, 4);
    return { mulai: `${tahun}-01-01`, selesai: `${tahun}-12-31`, label: `tahun ${tahun}` };
  }
  if (/hari ini/.test(t)) {
    return { mulai: hariIni, selesai: hariIni, label: `hari ini, ${tanggalPendek(hariIni)}` };
  }
  const mulai = `${hariIni.slice(0, 7)}-01`;
  return {
    mulai,
    selesai: akhirBulan(hariIni),
    label: `bulan ini (${NAMA_BULAN[Number(hariIni.slice(5, 7)) - 1]} ${hariIni.slice(0, 4)})`,
  };
}

function jawabPembayaran({ userData, role, t, hariIni }) {
  const r = rentangPembayaran(t, hariIni);
  const daftar = kumpulkanKegiatan(userData, role)
    .filter(adalahKegiatanPembayaran)
    .filter((keg) => keg._mulai <= r.selesai && keg._selesai >= r.mulai);

  const judul = `💳 <b>Pembayaran vendor</b> · ${escapeHtml(r.label)}`;
  if (daftar.length === 0) {
    return { text: `${judul}\n\nBelum ada jadwal pembayaran di periode ini bos.` };
  }

  const baris = [judul, ""];
  daftar.slice(0, 10).forEach((keg, i) => {
    const pb = keg._pembayaran || normalisasiPembayaran(keg);
    const jenis = jenisPembayaran(keg);
    const lunas =
      jenis === "dp" ? pb?.dpLunas : jenis === "pelunasan" ? pb?.pelunasanLunas : false;

    baris.push(`${i + 1}. <b>${escapeHtml(keg.judul || "Pembayaran")}</b>`);
    if (keg._pic) baris.push(`   🏭 Vendor/PIC: ${escapeHtml(keg._pic)}`);
    baris.push(`   🏢 ${escapeHtml(keg._lokasi)}`);
    baris.push(
      `   💳 ${escapeHtml(rincianPembayaranKegiatan(keg, pb))}${lunas ? " · ✅ sudah dibayar" : ""}`
    );
    baris.push(
      `   📅 ${tanggalPendek(keg._mulai)}${keg._selesai !== keg._mulai ? ` – ${tanggalPendek(keg._selesai)}` : ""} · ${sisaTeks(keg, hariIni)}`
    );
  });
  if (daftar.length > 10) {
    baris.push(`<i>…dan ${daftar.length - 10} pembayaran lain. Cek /jadwalhariini.</i>`);
  }
  const totalNominal = hitungTotalPembayaran(daftar);
  baris.push("");
  baris.push(
    `Total <b>${daftar.length} kegiatan pembayaran</b>${totalNominal > 0 ? ` · nilai tercatat <b>${formatRupiah(totalNominal)}</b>` : ""}.`
  );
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
  if (
    /pembayaran|pelunasan|down payment|\bdp\b|cicilan|tagihan/.test(t) &&
    /(apa saja|apa aja|daftar|list|semua|bulan ini|bulanan|minggu ini|tahun ini|hari ini|besok|total|rekap|ringkasan|tagihan|ada pembayaran|pembayaran apa|jadwal pembayaran)/.test(t)
  ) {
    return jawabPembayaran({ userData, role, t, hariIni });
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

// lib/telegramRekapHarian.js
// Rekap kerja harian jam 17:30 WIB untuk tiap bot brand (Supersub, Velqo).
// Dipakai cron /api/telegram/reminder.
//
// Rekap mengikuti brand yang ada di data user, jadi brand baru tidak perlu
// didaftarkan di sini. Brand yang belum punya bot sendiri ikut rekap bot
// proyek yang jadi pasangannya (lihat roleProyekUntukBrand di telegramBots).

import { escapeHtml } from "./telegramData";
import { kumpulkanKegiatan } from "./telegramTimeSchedule";
import { labelBrand } from "./telegramBots";
import { todayWIB } from "./jadwalHarian";

const NAMA_HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function pad(n) {
  return String(n).padStart(2, "0");
}

function geserHari(tanggal, jumlah) {
  const d = new Date(`${tanggal}T00:00:00`);
  d.setDate(d.getDate() + jumlah);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function tanggalPanjang(tanggal) {
  const d = new Date(`${tanggal}T00:00:00`);
  if (Number.isNaN(d.getTime())) return tanggal;
  return `${NAMA_HARI[d.getDay()]}, ${d.getDate()} ${NAMA_BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

function tanggalPendek(tanggal) {
  const cocok = String(tanggal || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!cocok) return tanggal || "-";
  return `${Number(cocok[3])} ${NAMA_BULAN[Number(cocok[2]) - 1].slice(0, 3)}`;
}

function baris(keg) {
  const judul = escapeHtml(keg.judul || "Tanpa nama");
  const lokasi = escapeHtml(keg._lokasi || "");
  const tgl = `${tanggalPendek(keg._mulai)}${
    keg._selesai && keg._selesai !== keg._mulai ? ` – ${tanggalPendek(keg._selesai)}` : ""
  }`;
  return [`• <b>${judul}</b>`, `  🏢 ${lokasi}`, `  🗓️ ${tgl}`].join("\n");
}

// Teks rekap satu brand. Mengembalikan "" kalau tidak ada kegiatan sama sekali,
// supaya bot tidak mengirim pesan kosong tiap hari.
export function buildRekapHarianBrand(userData, role, tanggal = todayWIB()) {
  const semua = kumpulkanKegiatan(userData, role);
  const hariIni = semua.filter((keg) => keg._mulai <= tanggal && keg._selesai >= tanggal);
  const lewat = semua.filter((keg) => keg.status !== "selesai" && keg._selesai < tanggal);
  const besokTgl = geserHari(tanggal, 1);
  const besok = semua.filter(
    (keg) => keg.status !== "selesai" && keg._mulai <= besokTgl && keg._selesai >= besokTgl
  );

  if (hariIni.length === 0 && lewat.length === 0 && besok.length === 0) return "";

  const selesai = hariIni.filter((keg) => keg.status === "selesai");
  const belum = hariIni.filter((keg) => keg.status !== "selesai");
  const label = labelBrand(role) || role;

  const isi = [
    `📋 <b>REKAP KERJA ${escapeHtml(label.toUpperCase())}</b>`,
    `🗓️ ${tanggalPanjang(tanggal)} · 17:30 WIB`,
    "",
    `Hari ini: <b>${hariIni.length}</b> kegiatan · ${selesai.length} selesai · ${belum.length} belum`,
  ];

  if (selesai.length > 0) {
    isi.push("", `<b>✅ SELESAI (${selesai.length})</b>`);
    selesai.slice(0, 6).forEach((keg) => isi.push(baris(keg)));
    if (selesai.length > 6) isi.push(`<i>…dan ${selesai.length - 6} lagi.</i>`);
  }

  if (belum.length > 0) {
    isi.push("", `<b>⏳ BELUM SELESAI (${belum.length})</b>`);
    belum.slice(0, 6).forEach((keg) => isi.push(baris(keg)));
    if (belum.length > 6) isi.push(`<i>…dan ${belum.length - 6} lagi.</i>`);
  }

  if (lewat.length > 0) {
    isi.push("", `⚠️ <b>${lewat.length} kegiatan lewat tanggal</b> dan belum ditandai selesai.`);
  }

  if (besok.length > 0) {
    isi.push("", `<b>📅 BESOK (${besok.length})</b>`);
    besok.slice(0, 4).forEach((keg) => {
      isi.push(`• ${escapeHtml(keg.judul || "Tanpa nama")} — ${escapeHtml(keg._lokasi || "")}`);
    });
    if (besok.length > 4) isi.push(`<i>…dan ${besok.length - 4} lagi.</i>`);
  }

  isi.push("", `<i>Cek /jadwalhariini untuk tandai selesai, geser, atau hapus.</i>`);
  return isi.join("\n").slice(0, 3900);
}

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
import { DEFAULT_PRIORITAS } from "./pekerjaanData";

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

function selisihHari(dari, sampai) {
  const a = new Date(`${dari}T00:00:00`);
  const b = new Date(`${sampai}T00:00:00`);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

// Kalimat "berapa hari lagi" untuk tanggal mulai dan tanggal selesai.
function labelMulai(keg, tanggal) {
  const n = selisihHari(tanggal, keg._mulai);
  if (n > 0) return `${n} hari lagi`;
  if (n === 0) return "hari ini";
  return `${Math.abs(n)} hari lalu`;
}

function labelSelesai(keg, tanggal) {
  if (keg.status === "selesai") return "";
  const n = selisihHari(tanggal, keg._selesai);
  if (n > 0) return `${n} hari lagi`;
  if (n === 0) return "hari ini";
  return `lewat ${Math.abs(n)} hari`;
}

function barisTanggal(keg, tanggal) {
  const mulai = `${tanggalPendek(keg._mulai)} (${labelMulai(keg, tanggal)})`;
  const relSelesai = labelSelesai(keg, tanggal);
  const selesai = `${tanggalPendek(keg._selesai)}${relSelesai ? ` (${relSelesai})` : ""}`;
  return `  🗓️ Mulai ${mulai} · Selesai ${selesai}`;
}

function labelPrioritas(keg, userData) {
  if (!keg.prioritas) return "";
  const daftar = (keg._tipe === "bisnis" ? userData.bisnisPrioritasList : userData.prioritasList) || [];
  const semua = daftar.length > 0 ? daftar : DEFAULT_PRIORITAS;
  return semua.find((p) => p.id === keg.prioritas)?.label || "";
}

function baris(keg, tanggal, userData, tampilkanPrioritas) {
  const judul = escapeHtml(keg.judul || "Tanpa nama");
  const prioritas = tampilkanPrioritas ? labelPrioritas(keg, userData) : "";
  const teks = [`• <b>${judul}</b>${prioritas ? ` <i>(${escapeHtml(prioritas)})</i>` : ""}`];
  teks.push(`  🏢 ${escapeHtml(keg._lokasi || "")}`);
  if (keg._pic) teks.push(`  👤 ${escapeHtml(keg._pic)}`);
  if (keg._kategori) teks.push(`  🏷️ ${escapeHtml(keg._kategori)}`);
  teks.push(barisTanggal(keg, tanggal));
  return teks.join("\n");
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

  // Prioritas cuma ditampilkan kalau kegiatannya lebih dari satu dan beda-beda.
  const prioritasUnik = new Set(hariIni.map((keg) => keg.prioritas || ""));
  const tampilkanPrioritas = hariIni.length > 1 && prioritasUnik.size > 1;

  // Pembuka cerita dari data, bahasa santai.
  const pembuka = [];
  if (hariIni.length === 0) {
    pembuka.push("Hari ini nggak ada kegiatan.");
  } else if (belum.length === 0) {
    pembuka.push(`Hari ini beres semua, ${hariIni.length} kegiatan.`);
  } else {
    pembuka.push(
      `Hari ini ada ${hariIni.length} kegiatan. ${selesai.length} udah beres, ${belum.length} masih jalan.`
    );
  }
  if (lewat.length > 0) {
    pembuka.push(`Ada ${lewat.length} yang lewat tanggal nih, belum ditandai selesai.`);
  }

  const isi = [
    `📋 <b>REKAP KERJA ${escapeHtml(label.toUpperCase())}</b>`,
    `🗓️ ${tanggalPanjang(tanggal)} · 17:30 WIB`,
    "",
    pembuka.join(" "),
  ];

  if (selesai.length > 0) {
    isi.push("", `<b>✅ SELESAI (${selesai.length})</b>`);
    selesai.slice(0, 6).forEach((keg) => isi.push(baris(keg, tanggal, userData, tampilkanPrioritas)));
    if (selesai.length > 6) isi.push(`<i>…dan ${selesai.length - 6} lagi.</i>`);
  }

  if (belum.length > 0) {
    isi.push("", `<b>⏳ BELUM SELESAI (${belum.length})</b>`);
    belum.slice(0, 6).forEach((keg) => isi.push(baris(keg, tanggal, userData, tampilkanPrioritas)));
    if (belum.length > 6) isi.push(`<i>…dan ${belum.length - 6} lagi.</i>`);
  }

  if (lewat.length > 0) {
    isi.push("", `<b>⚠️ LEWAT TANGGAL (${lewat.length})</b>`);
    lewat.slice(0, 3).forEach((keg) => isi.push(baris(keg, tanggal, userData, false)));
    if (lewat.length > 3) isi.push(`<i>…dan ${lewat.length - 3} lagi.</i>`);
  }

  if (besok.length > 0) {
    isi.push("", `<b>📅 BESOK (${besok.length})</b>`);
    besok.slice(0, 3).forEach((keg) => isi.push(baris(keg, tanggal, userData, false)));
    if (besok.length > 3) isi.push(`<i>…dan ${besok.length - 3} lagi.</i>`);
  }

  // Penutup: satu kegiatan paling perlu dilihat besok, dahulukan prioritas.
  if (besok.length > 0) {
    const utama = besok.find((keg) => keg.prioritas === "utama");
    const sorot = utama || besok[0];
    const judul = escapeHtml(sorot.judul || "Tanpa nama");
    isi.push(
      "",
      `Yang paling perlu dilihat besok: <b>${judul}</b>. Mulai ${tanggalPendek(sorot._mulai)}, selesai ${tanggalPendek(sorot._selesai)} (${labelSelesai(sorot, tanggal)}).`
    );
  }

  isi.push("", `<i>Cek /jadwalhariini untuk tandai selesai, geser, atau hapus.</i>`);
  return isi.join("\n").slice(0, 3900);
}

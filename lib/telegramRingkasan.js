// lib/telegramRingkasan.js
// Ringkasan otomatis Time Schedule lewat bot Telegram:
// - ringkasan mingguan (dikirim Senin pagi)
// - rekap bulanan (dikirim tanggal 1 pagi)
// Dipakai cron /api/telegram/reminder.

import { escapeHtml } from "./telegramData";
import { kumpulkanKegiatan } from "./telegramTimeSchedule";
import { cariBentrok, pesanBentrok } from "./bentrokJadwal";
import { todayWIB } from "./jadwalHarian";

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

function tglPendek(tanggal) {
  const cocok = String(tanggal || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!cocok) return tanggal || "-";
  return `${Number(cocok[3])} ${NAMA_BULAN[Number(cocok[2]) - 1].slice(0, 3)}`;
}

// Senin sebagai awal minggu.
export function awalMinggu(tanggal) {
  const d = new Date(`${tanggal}T00:00:00`);
  const offset = (d.getDay() + 6) % 7;
  return geserHari(tanggal, -offset);
}

function statusKegiatan(keg, hariIni) {
  if (keg.status === "selesai") return "selesai";
  if (keg._mulai <= hariIni && keg._selesai >= hariIni) return "berjalan";
  if (keg._mulai > hariIni) return "belum";
  return "lewat";
}

function barisKegiatan(keg, status) {
  const tanda =
    status === "lewat" ? "⚠️ lewat" : status === "selesai" ? "✅" : status === "berjalan" ? "⏳" : "🕓";
  return `• ${tanda} <b>${escapeHtml(keg.judul || "Tanpa nama")}</b> — ${escapeHtml(keg._lokasi)}`;
}

export function buildRingkasanMingguan(userData, tanggal = todayWIB()) {
  const mulai = awalMinggu(tanggal);
  const selesai = geserHari(mulai, 6);
  const semua = kumpulkanKegiatan(userData, "daily").filter(
    (keg) => keg._mulai <= selesai && keg._selesai >= mulai
  );

  const baris = [
    `🗓️ <b>RINGKASAN MINGGU INI</b>`,
    `${tglPendek(mulai)} – ${tglPendek(selesai)}`,
    "",
  ];

  if (semua.length === 0) {
    baris.push("<i>Tidak ada kegiatan minggu ini.</i>");
    return baris.join("\n");
  }

  const kelompok = { berjalan: [], belum: [], lewat: [], selesai: [] };
  semua.forEach((keg) => kelompok[statusKegiatan(keg, tanggal)].push(keg));

  baris.push(
    `Total <b>${semua.length}</b> kegiatan · ${kelompok.berjalan.length} berjalan · ${kelompok.belum.length} belum · ${kelompok.selesai.length} selesai`
  );
  baris.push("");

  if (kelompok.lewat.length > 0) {
    baris.push(`<b>⚠️ SUDAH LEWAT TANGGAL (${kelompok.lewat.length})</b>`);
    kelompok.lewat.slice(0, 5).forEach((keg) => baris.push(barisKegiatan(keg, "lewat")));
    baris.push("");
  }
  if (kelompok.berjalan.length > 0) {
    baris.push(`<b>⏳ SEDANG BERJALAN (${kelompok.berjalan.length})</b>`);
    kelompok.berjalan.slice(0, 5).forEach((keg) => baris.push(barisKegiatan(keg, "berjalan")));
    baris.push("");
  }
  if (kelompok.belum.length > 0) {
    baris.push(`<b>🕓 BELUM MULAI (${kelompok.belum.length})</b>`);
    kelompok.belum.slice(0, 5).forEach((keg) => baris.push(barisKegiatan(keg, "belum")));
    baris.push("");
  }
  if (kelompok.selesai.length > 0) {
    baris.push(`<b>✅ SELESAI (${kelompok.selesai.length})</b>`);
    kelompok.selesai.slice(0, 5).forEach((keg) => baris.push(barisKegiatan(keg, "selesai")));
    baris.push("");
  }

  const daftarBentrok = semua.map((keg) => ({
    ...keg,
    id: keg._ref,
    brandId: keg._brandId,
    brandNama: keg._brandNama,
    picKey: keg._picKey,
  }));
  const jumlahBentrok = daftarBentrok.filter(
    (keg) => cariBentrok(keg, daftarBentrok).length > 0
  ).length;
  if (jumlahBentrok > 0) {
    baris.push(`⚠️ <b>${jumlahBentrok} kegiatan bentrok jadwal.</b> Buka /jadwalhariini buat lihat detailnya.`);
    baris.push("");
  }

  baris.push(`<i>Buka /jadwalhariini buat tandai selesai, geser, atau hapus.</i>`);
  return baris.join("\n").slice(0, 3900);
}

export function buildRekapBulanan(userData, tanggal = todayWIB()) {
  const tahun = Number(tanggal.slice(0, 4));
  const bulan = Number(tanggal.slice(5, 7));
  const lalu = bulan === 1 ? { tahun: tahun - 1, bulan: 12 } : { tahun, bulan: bulan - 1 };
  const mulai = `${lalu.tahun}-${pad(lalu.bulan)}-01`;
  const akhir = new Date(lalu.tahun, lalu.bulan, 0);
  const selesai = `${akhir.getFullYear()}-${pad(akhir.getMonth() + 1)}-${pad(akhir.getDate())}`;

  const semua = kumpulkanKegiatan(userData, "daily").filter(
    (keg) => keg._mulai <= selesai && keg._selesai >= mulai
  );
  const sudah = semua.filter((keg) => keg.status === "selesai");
  const telat = semua.filter((keg) => keg.status !== "selesai" && keg._selesai < tanggal);

  const baris = [
    `📅 <b>REKAP ${NAMA_BULAN[lalu.bulan - 1].toUpperCase()} ${lalu.tahun}</b>`,
    `${tglPendek(mulai)} – ${tglPendek(selesai)}`,
    "",
    `Total: <b>${semua.length}</b> kegiatan`,
    `✅ Selesai: <b>${sudah.length}</b>`,
    `⚠️ Belum selesai: <b>${telat.length}</b>`,
    "",
  ];

  if (sudah.length > 0) {
    baris.push(`<b>Yang selesai</b>`);
    sudah.slice(0, 10).forEach((keg) => baris.push(barisKegiatan(keg, "selesai")));
    if (sudah.length > 10) baris.push(`<i>…dan ${sudah.length - 10} lagi.</i>`);
    baris.push("");
  }
  if (telat.length > 0) {
    baris.push(`<b>Yang belum selesai</b>`);
    telat.slice(0, 10).forEach((keg) => baris.push(barisKegiatan(keg, "lewat")));
    if (telat.length > 10) baris.push(`<i>…dan ${telat.length - 10} lagi.</i>`);
    baris.push("");
  }

  baris.push(`<i>Rekap lengkap ada di web: menu Laporan.</i>`);
  return baris.join("\n").slice(0, 3900);
}

export function ringkasanBentrokMingguan(userData, tanggal = todayWIB()) {
  const mulai = awalMinggu(tanggal);
  const selesai = geserHari(mulai, 6);
  const semua = kumpulkanKegiatan(userData, "daily")
    .filter((keg) => keg._mulai <= selesai && keg._selesai >= mulai)
    .map((keg) => ({
      ...keg,
      id: keg._ref,
      brandId: keg._brandId,
      brandNama: keg._brandNama,
      picKey: keg._picKey,
    }));
  const hasil = [];
  semua.forEach((keg) => {
    const bentrok = cariBentrok(keg, semua);
    if (bentrok.length > 0) hasil.push(`${keg.judul}: ${pesanBentrok(bentrok)}`);
  });
  return hasil;
}

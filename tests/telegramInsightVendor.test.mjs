// tests/telegramInsightVendor.test.mjs
// Insight kunjungan vendor berasal dari logKunjungan, dianalisis dengan fungsi
// yang sama seperti halaman Evaluasi Vendor.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && !/\.[a-z0-9]+$/i.test(specifier)) {
      return nextResolve(`${specifier}.js`, context);
    }
    return nextResolve(specifier, context);
  },
});

const { jawabPertanyaan } = await import("../lib/telegramTanyaJawab.js");
const HARI_INI = "2026-12-29";

const LOG_PAWSTEEL = [
  { tanggal: "2026-12-03", status: "tidak_layak", progress: "delay", catatan: "Repair belum selesai karena pemolesan dilakukan pada seluruh bagian matrecc" },
  { tanggal: "2026-12-04", status: "tidak_layak", progress: "delay", catatan: "baru selesai dipoles" },
  { tanggal: "2026-12-09", status: "tidak_layak", progress: "delay", catatan: "sample belum keluar" },
  { tanggal: "2026-12-10", status: "tidak_layak", progress: "delay", catatan: "belum selesai" },
  { tanggal: "2026-12-11", status: "tidak_layak", progress: "delay", catatan: "Ada kabar bahwa harus di rekonstruksi ulang" },
  { tanggal: "2026-12-12", status: "tidak_layak", progress: "delay", catatan: "belum ada kabar estimasi waktu dari vendor" },
  { tanggal: "2026-12-14", status: "tidak_layak", progress: "delay", catatan: "progress delay, perbaikan cetakan dimulai tanggal 16 sampai 10 hari kerja" },
  { tanggal: "2026-12-17", status: "tidak_layak", progress: "on_track", catatan: "masih dalam progress, dan assembling packing dilakukan disini" },
  { tanggal: "2026-12-18", status: "layak", progress: "on_track", catatan: "follow up progress perbaikan moulding handgrips" },
  { tanggal: "2026-12-21", status: "layak", progress: "on_track", catatan: "follow up progress perbaikan moulding handgrips" },
  { tanggal: "2026-12-22", status: "layak", progress: "on_track", catatan: "follow up progress perbaikan moulding handgrips" },
  { tanggal: "2026-12-23", status: "layak", progress: "on_track", catatan: "follow up progress perbaikan moulding handgrips" },
  { tanggal: "2026-12-24", status: "layak", progress: "on_track", catatan: "follow up progress perbaikan moulding handgrips" },
  { tanggal: "2026-12-26", status: "layak", progress: "on_track", catatan: "follow up progress perbaikan moulding handgrips" },
  { tanggal: "2026-12-28", status: "layak", progress: "on_track", catatan: "moulding handgrips sudah selesai, tembaga pendingin belum didapat produsen" },
  { tanggal: "2026-12-29", status: "tidak_layak", progress: "", catatan: "follow up sample; moulding selesai (tersisa part tembaga kuningan)" },
];

const dataInsight = {
  pekerjaan: [
    {
      id: "pt1",
      nama: "PT Elfiqa",
      brands: [
        {
          id: "b1",
          nama: "Supersub",
          vendorList: [
            {
              id: "v1",
              nama: "Pawsteel RYO",
              logKunjungan: LOG_PAWSTEEL,
            },
          ],
          kegiatan: [
            {
              id: "p1",
              judul: "Menunggu hasil repair Handgrips",
              tanggalMulai: "2026-12-01",
              tanggalSelesai: "2026-12-30",
              vendorMode: "manual",
              vendorId: "v1",
            },
            {
              id: "p2",
              judul: "Sample Handgrips setelah repair",
              tanggalMulai: "2026-12-31",
              tanggalSelesai: "2027-01-02",
              vendorMode: "manual",
              vendorId: "v1",
            },
          ],
        },
      ],
    },
  ],
  bisnisBrands: [],
};

const tanya = (teks) =>
  jawabPertanyaan({
    userData: dataInsight,
    role: "supersub",
    teks,
    nama: "Fathan",
    hariIni: HARI_INI,
  }).text;

test("insight vendor memakai jumlah dan progress kunjungan yang sama dengan halaman Evaluasi", () => {
  const teks = tanya("insight vendor pawsteel desember 2026");
  assert.match(teks, /^<b>Insight kunjungan Pawsteel RYO · Desember 2026<\/b>/);
  assert.match(teks, /Total 16 kunjungan · On Track 8 · Delay 7 · Selesai 0 · Belum diisi 1\./);
  assert.match(teks, /Kesimpulan:/);
  assert.match(teks, /9 dari 16 kunjungan \(56%\)/);
  assert.match(teks, /Saran:/);
  assert.doesNotMatch(teks, /Ringkasan Supersub/);
});

test("pertanyaan delay menampilkan kunjungan yang delay", () => {
  const teks = tanya("pawsteel delay berapa kali bulan ini");
  assert.match(teks, /Insight kunjungan Pawsteel RYO/);
  assert.match(teks, /Kunjungan delay \(7\)/);
  assert.match(teks, /rekonstruksi ulang/);
});

test("pertanyaan vendor yang ambigu menunjukkan insight kunjungan dan kegiatan", () => {
  const teks = tanya("vendor pawsteel bulan ini ngapain aja");
  assert.match(teks, /^<b>Insight kunjungan Pawsteel RYO/);
  assert.match(teks, /Total 16 kunjungan/);
  assert.match(teks, /<b>Kegiatan Pawsteel RYO · bulan ini \(Des 2026\)<\/b>/);
  assert.match(teks, /Menunggu hasil repair Handgrips/);
});

test("pertanyaan yang tegas tetap memilih satu sumber data", () => {
  const kegiatan = tanya("kegiatan pawsteel desember");
  assert.match(kegiatan, /^<b>Kegiatan Pawsteel RYO · Desember 2026<\/b>/);
  assert.doesNotMatch(kegiatan, /Insight kunjungan/);

  const insight = tanya("insight vendor pawsteel desember");
  assert.match(insight, /^<b>Insight kunjungan Pawsteel RYO · Desember 2026<\/b>/);
  assert.doesNotMatch(insight, /<b>Kegiatan Pawsteel RYO/);
});

test("insight memakai periode adaptif dan menangani periode tanpa kunjungan", () => {
  const kosong = tanya("insight vendor pawsteel november 2026");
  assert.match(kosong, /^<b>Insight kunjungan Pawsteel RYO · November 2026<\/b>/);
  assert.match(kosong, /Belum ada kunjungan ke Pawsteel RYO pada November 2026 bos\./);
});

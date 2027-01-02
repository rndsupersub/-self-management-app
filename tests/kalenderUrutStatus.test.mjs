// tests/kalenderUrutStatus.test.mjs
// Urutan tanggal dan filter status untuk Kalender Pekerjaan.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  cocokFilterStatusKegiatan,
  rentangTanggalKegiatan,
  urutkanKegiatanMenurutTanggal,
} from "../lib/urutKegiatan.js";

test("kegiatan yang baru dicatat dengan tanggal kemarin masuk ke posisi tanggalnya", () => {
  const daftar = [
    { id: "baru-kemarin", judul: "Kegiatan kemarin", tanggalMulai: "2027-01-01", tanggalSelesai: "2027-01-01" },
    { id: "awal-desember", judul: "Kegiatan awal", tanggalMulai: "2026-12-01", tanggalSelesai: "2026-12-02" },
    { id: "besok", judul: "Kegiatan besok", tanggalMulai: "2027-01-03", tanggalSelesai: "2027-01-03" },
  ];
  const hasil = urutkanKegiatanMenurutTanggal(daftar).map((k) => k.id);
  assert.deepEqual(hasil, ["awal-desember", "baru-kemarin", "besok"]);
  assert.deepEqual(daftar.map((k) => k.id), ["baru-kemarin", "awal-desember", "besok"]);
});

test("tanggal mulai sama diurutkan lewat tanggal selesai lalu judul", () => {
  const daftar = [
    { id: "selesai-lama", judul: "B", tanggalMulai: "2027-01-02", tanggalSelesai: "2027-01-08" },
    { id: "selesai-cepat-b", judul: "Beta", tanggalMulai: "2027-01-02", tanggalSelesai: "2027-01-04" },
    { id: "selesai-cepat-a", judul: "Alfa", tanggalMulai: "2027-01-02", tanggalSelesai: "2027-01-04" },
  ];
  const hasil = urutkanKegiatanMenurutTanggal(daftar).map((k) => k.id);
  assert.deepEqual(hasil, ["selesai-cepat-a", "selesai-cepat-b", "selesai-lama"]);
});

test("kegiatan tanpa tanggal diletakkan di akhir dan tanggal khusus bisa dipakai", () => {
  const daftar = [
    { id: "tanpa-tanggal", judul: "Tanpa tanggal" },
    { id: "pakai-rentang", judul: "Pakai rentang", tanggalMulai: "2027-03-01", rentang: { mulai: "2027-01-01", selesai: "2027-01-01" } },
    { id: "biasa", judul: "Biasa", tanggalMulai: "2027-02-01" },
  ];
  const hasil = urutkanKegiatanMenurutTanggal(
    daftar,
    (k) => k.rentang || rentangTanggalKegiatan(k)
  ).map((k) => k.id);
  assert.deepEqual(hasil, ["pakai-rentang", "biasa", "tanpa-tanggal"]);
});

test("filter status: belum selesai mencakup yang belum bertanda selesai", () => {
  assert.equal(cocokFilterStatusKegiatan({ status: "selesai" }, "belum"), false);
  assert.equal(cocokFilterStatusKegiatan({}, "belum"), true);
  assert.equal(cocokFilterStatusKegiatan({ status: "proses" }, "belum"), true);
  assert.equal(cocokFilterStatusKegiatan({ status: "selesai" }, "selesai"), true);
  assert.equal(cocokFilterStatusKegiatan({}, "selesai"), false);
  assert.equal(cocokFilterStatusKegiatan({ status: "selesai" }, "semua"), true);
});

test("kalender memakai filter dan urutan bersama; ringkasan cetak mengikuti keadaan layar", () => {
  const komponen = readFileSync(new URL("../components/KalenderPekerjaan.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../app/print.css", import.meta.url), "utf8");
  assert.match(komponen, /cocokFilterStatusKegiatan/);
  assert.match(komponen, /urutkanKegiatanMenurutTanggal/);
  assert.match(komponen, /aria-expanded=\{semuaKegiatanTerbuka\}/);
  assert.match(komponen, /data-rincian-ringkas="true"/);
  assert.match(komponen, /data-html2canvas-ignore="true"[\s\S]*Semua Kegiatan/);
  assert.match(komponen, /data-ringkasan-jadwal="true"/);
  assert.match(komponen, /data-ringkasan-item="true"/);
  assert.match(
    komponen,
    /<div className="flex flex-wrap justify-between items-center gap-2 mb-2">\s*<h4 className="text-xs font-bold text-gray-700">Ringkasan di Bawah Jadwal<\/h4>\s*<div className="flex gap-1" data-html2canvas-ignore="true">/
  );
  assert.doesNotMatch(css, /\[data-rincian-ringkas="true"\]/);
  assert.match(
    css,
    /\[data-ringkasan-jadwal="true"\]\s*\{\s*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\) !important;/
  );
  assert.match(
    css,
    /\[data-ringkasan-item="true"\]\s*\{\s*break-inside:\s*avoid !important;/
  );
});

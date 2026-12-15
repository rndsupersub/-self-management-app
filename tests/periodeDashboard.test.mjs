// tests/periodeDashboard.test.mjs
// Tes navigasi periode Dashboard Keuangan + helper keuangan bertanggal acuan.
// Jalankan:
//   node --test tests/periodeDashboard.test.mjs

import test from "node:test";
import assert from "node:assert/strict";

import {
  getRentangDashboard,
  geserAcuan,
  labelKartuPeriode,
  bisaMajuPeriode,
} from "../lib/periodeDashboard.js";
import { hitungCash, hitungPengeluaranBulanIni, hitungPengeluaranMingguIni } from "../lib/keuanganData.js";

const HARI_INI = "2026-12-15"; // Selasa

// Transaksi: November 2025 (tahun lalu), November 2026 (bulan lalu), Desember 2026.
const TRX = {
  "2025-11-10": [{ jenis: "masuk", nominal: 1000000 }, { jenis: "keluar", nominal: 400000 }],
  "2026-11-10": [{ jenis: "keluar", nominal: 250000 }, { jenis: "sedekah", nominal: 50000 }],
  "2026-12-14": [{ jenis: "keluar", nominal: 100000 }],
  "2026-12-15": [{ jenis: "masuk", nominal: 300000 }, { jenis: "keluar", nominal: 75000 }],
  "2026-12-16": [{ jenis: "keluar", nominal: 900000 }],
};

test("rentang harian, mingguan, bulanan, tahunan dihitung lokal", () => {
  assert.deepEqual(
    { mulai: getRentangDashboard("hari", HARI_INI).mulai, selesai: getRentangDashboard("hari", HARI_INI).selesai },
    { mulai: "2026-12-15", selesai: "2026-12-15" }
  );
  assert.deepEqual(
    { mulai: getRentangDashboard("minggu", HARI_INI).mulai, selesai: getRentangDashboard("minggu", HARI_INI).selesai },
    { mulai: "2026-12-14", selesai: "2026-12-20" }
  );
  assert.deepEqual(
    { mulai: getRentangDashboard("bulan", HARI_INI).mulai, selesai: getRentangDashboard("bulan", HARI_INI).selesai },
    { mulai: "2026-12-01", selesai: "2026-12-31" }
  );
  assert.deepEqual(
    { mulai: getRentangDashboard("tahun", HARI_INI).mulai, selesai: getRentangDashboard("tahun", HARI_INI).selesai },
    { mulai: "2026-01-01", selesai: "2026-12-31" }
  );
});

test("geser acuan bisa mundur per hari, minggu, bulan, tahun", () => {
  assert.equal(geserAcuan("hari", HARI_INI, -1), "2026-12-14");
  assert.equal(geserAcuan("minggu", HARI_INI, -1), "2026-12-08");
  assert.equal(geserAcuan("bulan", HARI_INI, -1), "2026-11-15");
  assert.equal(geserAcuan("tahun", HARI_INI, -1), "2025-12-15");
  // Tanggal dijepit ke akhir bulan yang ada.
  assert.equal(geserAcuan("bulan", "2026-03-31", -1), "2026-02-28");
  assert.equal(geserAcuan("tahun", "2024-02-29", -1), "2023-02-28");
});

test("label kartu mengenali hari ini, kemarin, bulan lalu, tahun lalu", () => {
  const label = (mode, acuan) =>
    labelKartuPeriode(mode, acuan, getRentangDashboard(mode, acuan), HARI_INI);
  assert.equal(label("hari", HARI_INI), "Hari Ini");
  assert.equal(label("hari", "2026-12-14"), "Kemarin");
  assert.equal(label("bulan", HARI_INI), "Bulan Ini");
  assert.equal(label("bulan", "2026-11-15"), "Bulan Lalu");
  assert.equal(label("tahun", HARI_INI), "Tahun Ini");
  assert.equal(label("tahun", "2025-12-15"), "Tahun Lalu");
});

test("tombol maju aktif hanya saat periode lampau", () => {
  assert.equal(bisaMajuPeriode("hari", HARI_INI, HARI_INI), false);
  assert.equal(bisaMajuPeriode("hari", "2026-12-14", HARI_INI), true);
  assert.equal(bisaMajuPeriode("bulan", HARI_INI, HARI_INI), false);
  assert.equal(bisaMajuPeriode("bulan", "2026-11-15", HARI_INI), true);
  assert.equal(bisaMajuPeriode("tahun", "2025-12-15", HARI_INI), true);
});

test("pengeluaran dan cash mengikuti tanggal acuan lampau", () => {
  assert.equal(hitungPengeluaranBulanIni(TRX, "2026-11-15"), 300000);
  // Minggu 14–20 Des 2026: 100rb + 75rb + 900rb (semua yang bertanggal di minggu itu).
  assert.equal(hitungPengeluaranMingguIni(TRX, "2026-12-14"), 1075000);
  // Cash sampai 14 Des 2026: masuk 1.000.000 - keluar (400rb + 250rb + 50rb + 100rb) = 200.000.
  assert.equal(hitungCash(TRX, "2026-12-14"), 200000);
  // Tanpa batas tanggal = perilaku lama (semua transaksi ikut).
  assert.equal(hitungCash(TRX), 1000000 + 300000 - 400000 - 250000 - 50000 - 100000 - 75000 - 900000);
});

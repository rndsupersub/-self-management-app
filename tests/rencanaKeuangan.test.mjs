// tests/rencanaKeuangan.test.mjs
// Tes bacaan Rencana: total dibayar dan sisa bulan tenggat.
// Rencana tidak membuat dompet/transaksi baru; ia hanya membaca data lama.

import test from "node:test";
import assert from "node:assert/strict";

import {
  hitungTerbayarRencana,
  hitungSisaBulanTenggat,
} from "../lib/keuanganData.js";

const transaksi = {
  "2026-11-30": [
    { id: "a", tanggal: "2026-11-30", jenis: "keluar", nominal: 200000, walletId: "hutang" },
  ],
  "2026-12-01": [
    { id: "b", tanggal: "2026-12-01", jenis: "keluar", nominal: 1000000, walletId: "hutang" },
    { id: "c", tanggal: "2026-12-01", jenis: "keluar", nominal: 500000, walletId: "lain" },
  ],
  "2026-12-02": [
    { id: "d", tanggal: "2026-12-02", jenis: "pakai_tabungan", nominal: 350000, walletId: "tabungan", dompetKeluar: "hutang" },
    { id: "e", tanggal: "2026-12-02", jenis: "masuk", nominal: 999999, walletId: "hutang" },
  ],
  "2027-01-01": [
    { id: "f", tanggal: "2027-01-01", jenis: "keluar", nominal: 777777, walletId: "hutang" },
  ],
};

test("Rencana menghitung pengeluaran dompet dan pakai tabungan ke dompet itu", () => {
  // Semua riwayat.
  assert.equal(hitungTerbayarRencana(transaksi, "hutang", "", "2026-12-31"), 1550000);
  // Mulai Desember: transaksi November tidak ikut; transaksi Januari (masa depan) tidak ikut.
  assert.equal(hitungTerbayarRencana(transaksi, "hutang", "2026-12-01", "2026-12-31"), 1350000);
  // Transaksi "masuk" dan dompet lain tidak ikut dihitung.
  assert.equal(hitungTerbayarRencana(transaksi, "hutang", "2026-12-01", "2026-12-02"), 1350000);
  // Dompet tanpa transaksi = 0.
  assert.equal(hitungTerbayarRencana(transaksi, "tidak-ada"), 0);
});

test("sisa bulan tenggat memakai bulan kalender, bukan 30 hari kaku", () => {
  assert.equal(hitungSisaBulanTenggat("2027-03-28", "2026-12-28"), 3);
  assert.equal(hitungSisaBulanTenggat("2027-01-28", "2026-12-28"), 1);
  assert.equal(hitungSisaBulanTenggat("2027-01-15", "2026-12-28"), 1);
  assert.equal(hitungSisaBulanTenggat("2026-12-28", "2026-12-28"), 0);
  assert.equal(hitungSisaBulanTenggat("2026-12-01", "2026-12-28"), 0);
  assert.equal(hitungSisaBulanTenggat("", "2026-12-28"), null);
});

test("data dompet/goal lama tanpa field Rencana tetap tidak berubah", () => {
  const dompet = { id: "hutang", nama: "Bayar hutang", tipe: "spending", periode: "bulanan", budget: 1000000 };
  assert.equal(dompet.targetTotal, undefined);
  assert.equal(dompet.rencanaMulai, undefined);
  assert.equal(hitungTerbayarRencana(transaksi, dompet.id, dompet.rencanaMulai || "", "2026-12-31"), 1550000);
});

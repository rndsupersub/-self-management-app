// tests/bentrokJadwal.test.mjs
// Tes deteksi bentrok jadwal kegiatan Pekerjaan.
// Jalankan:
//   node --test tests/bentrokJadwal.test.mjs

import test from "node:test";
import assert from "node:assert/strict";

import { cariBentrok, hitungBentrokSemua } from "../lib/bentrokJadwal.js";

function keg(id, status, ubahan = {}) {
  return {
    id,
    judul: id,
    tanggalMulai: "2026-12-21",
    tanggalSelesai: "2026-12-21",
    status,
    brandId: "brand_1",
    ...ubahan,
  };
}

test("kegiatan selesai tidak dihitung bentrok sebagai target", () => {
  const selesai = keg("selesai", "selesai");
  const berjalan = keg("berjalan", "belum");
  assert.deepEqual(cariBentrok(selesai, [selesai, berjalan]), []);
});

test("pasangan selesai + aktif tidak masuk daftar bentrok", () => {
  const selesai = keg("selesai", "selesai");
  const berjalan = keg("berjalan", "belum");
  assert.equal(hitungBentrokSemua([selesai, berjalan]).size, 0);
});

test("dua kegiatan aktif di brand dan tanggal sama tetap terdeteksi bentrok", () => {
  const a = keg("a", "belum");
  const b = keg("b", "belum");
  assert.deepEqual(cariBentrok(a, [a, b]).map((x) => x.id), ["b"]);
  const peta = hitungBentrokSemua([a, b]);
  assert.deepEqual([...peta.keys()].sort(), ["a", "b"]);
});

test("kegiatan aktif di brand berbeda tanpa PIC sama tidak bentrok", () => {
  const a = keg("a", "belum", { brandId: "brand_1" });
  const b = keg("b", "belum", { brandId: "brand_2" });
  assert.deepEqual(cariBentrok(a, [a, b]), []);
});

test("kegiatan selesai juga tidak bentrok karena PIC yang sama", () => {
  const selesai = keg("selesai", "selesai", { brandId: "brand_1", vendorMode: "rnd" });
  const berjalan = keg("berjalan", "belum", { brandId: "brand_2", vendorMode: "rnd" });
  assert.deepEqual(cariBentrok(berjalan, [selesai, berjalan]), []);
  assert.equal(hitungBentrokSemua([selesai, berjalan]).size, 0);
});

test("form kegiatan baru (tanpa status) tetap dicek bentroknya", () => {
  const berjalan = keg("berjalan", "belum");
  const baru = { id: "__baru__", judul: "Baru", tanggalMulai: "2026-12-21", tanggalSelesai: "2026-12-21", brandId: "brand_1" };
  assert.deepEqual(cariBentrok(baru, [berjalan]).map((x) => x.id), ["berjalan"]);
});

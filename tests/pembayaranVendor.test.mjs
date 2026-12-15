// tests/pembayaranVendor.test.mjs
// Tes helper pembayaran vendor (dipakai web + Telegram).
// Jalankan:
//   node --test tests/pembayaranVendor.test.mjs

import test from "node:test";
import assert from "node:assert/strict";

import {
  adalahKegiatanPembayaran,
  normalisasiPembayaran,
  rincianPembayaranKegiatan,
  hitungTotalPembayaran,
} from "../lib/pembayaranVendor.js";

const rencana = { total: 10000000, dpPersen: 50 };
const dp = { id: "1", brandId: "b1", judul: "Down Payment Kertas Packaging", pembayaran: rencana };
const pelunasan = { id: "2", brandId: "b1", judul: "Pelunasan Kertas Packaging", pembayaran: rencana };

test("kegiatan DP + pelunasan dengan rencana sama dihitung satu total", () => {
  assert.equal(hitungTotalPembayaran([dp, pelunasan]), 10000000);
});

test("hanya kegiatan DP dihitung sebesar porsi DP", () => {
  assert.equal(hitungTotalPembayaran([dp]), 5000000);
});

test("rencana pembayaran berbeda dijumlahkan", () => {
  const lain = {
    id: "3",
    brandId: "b1",
    judul: "Down Payment Mika Packaging",
    pembayaran: { total: 4000000, dpPersen: 50 },
  };
  assert.equal(hitungTotalPembayaran([dp, pelunasan, lain]), 12000000);
});

test("rincian kegiatan DP dan pelunasan tidak mengulang total rencana", () => {
  assert.equal(
    rincianPembayaranKegiatan(dp, normalisasiPembayaran(dp)),
    "DP 50% · Rp 5.000.000"
  );
  assert.equal(
    rincianPembayaranKegiatan(pelunasan, normalisasiPembayaran(pelunasan)),
    "Pelunasan · Rp 5.000.000"
  );
});

test("kegiatan lama tetap dikenali sebagai pembayaran dari judul", () => {
  const lama = { judul: "Pelunasan Produksi Handgrips" };
  assert.equal(adalahKegiatanPembayaran(lama), true);
  assert.equal(rincianPembayaranKegiatan(lama, normalisasiPembayaran(lama)), "Pelunasan");
});

test("kegiatan biasa bukan pembayaran", () => {
  assert.equal(adalahKegiatanPembayaran({ judul: "Produksi Handgrips" }), false);
});

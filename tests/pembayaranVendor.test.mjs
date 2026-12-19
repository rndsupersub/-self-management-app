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
  jadwalPembayaran,
  rentangJadwalPembayaran,
  sisaHarusDibayar,
} from "../lib/pembayaranVendor.js";
import {
  normalisasiKategoriKegiatanList,
  normalisasiKategoriKegiatanId,
  normalisasiKategoriPekerjaan,
} from "../lib/pekerjaanData.js";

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

test("kegiatan berkategori Pembayaran tanpa data bayar tetap dikenali", () => {
  assert.equal(adalahKegiatanPembayaran({ judul: "test 2", kategori: "pembayaran" }), true);
  assert.equal(adalahKegiatanPembayaran({ judul: "test 2", kategori: "pelunasan" }), true);
  assert.equal(adalahKegiatanPembayaran({ judul: "test 2", kategori: "design" }), false);
});

test("kategori Down payment dan Pelunasan diganti jadi satu Pembayaran", () => {
  const daftar = normalisasiKategoriKegiatanList([
    { id: "analisis", label: "📊 Analisis" },
    { id: "lama_dp", label: "🟩 Down payment" },
    { id: "lama_pelunasan", label: "🤝 Pelunasan" },
  ]);
  assert.equal(daftar.filter((k) => k.id === "pembayaran").length, 1);
  assert.equal(daftar.find((k) => k.id === "pembayaran").label, "Pembayaran");
  assert.equal(daftar.some((k) => /down payment|pelunasan/i.test(k.label)), false);
});

test("daftar kategori tanpa Pembayaran tidak ditambah Pembayaran otomatis", () => {
  const daftar = normalisasiKategoriKegiatanList([{ id: "analisis", label: "📊 Analisis" }]);
  assert.equal(daftar.some((k) => k.id === "pembayaran"), false);
});

test("kategori dobel dibuang berdasarkan id dan label", () => {
  const daftar = normalisasiKategoriKegiatanList([
    { id: "pembayaran", label: "Pembayaran" },
    { id: "analisis", label: "Analisis" },
    { id: "analisis_2", label: " analisis " },
    { id: "pembayaran_2", label: "Pelunasan" },
  ]);
  assert.equal(daftar.filter((k) => k.id === "pembayaran").length, 1);
  assert.equal(daftar.filter((k) => k.label.toLowerCase() === "analisis").length, 1);
});

test("kategori lama di kegiatan ikut pindah ke pembayaran", () => {
  assert.equal(normalisasiKategoriKegiatanId("lama_dp"), "lama_dp");
  assert.equal(normalisasiKategoriKegiatanId("down_payment"), "pembayaran");
  assert.equal(normalisasiKategoriKegiatanId("pelunasan"), "pembayaran");
  const [pt] = normalisasiKategoriPekerjaan([
    { id: "p", brands: [{ id: "b", kegiatan: [{ id: "k", kategori: "pelunasan" }] }] },
  ]);
  assert.equal(pt.brands[0].kegiatan[0].kategori, "pembayaran");
});

test("tanggal rencana DP dan pelunasan jadi jadwal pembayaran", () => {
  const keg = {
    id: "k1",
    judul: "Handgrips",
    pembayaran: {
      total: 10000000,
      dpPersen: 50,
      tanggalDp: "2026-12-20",
      tanggalPelunasan: "2027-01-05",
      dpLunas: true,
      rekening: { jenis: "BCA", nomor: "123", nama: "PT Elfiqa" },
    },
  };
  const jadwal = jadwalPembayaran(keg);
  assert.equal(jadwal.length, 2);
  assert.equal(jadwal[0].label, "Down Payment");
  assert.equal(jadwal[0].tanggal, "2026-12-20");
  assert.equal(jadwal[1].label, "Pelunasan");
  assert.equal(jadwal[1].tanggal, "2027-01-05");
  const pb = normalisasiPembayaran(keg);
  assert.equal(pb.rekening.nomor, "123");
  assert.equal(sisaHarusDibayar(pb), 5000000);
});

test("judul DP tetap memuat tanggal rencana pelunasan", () => {
  const keg = {
    id: "k2",
    judul: "DP Handgrips",
    pembayaran: {
      total: 20000000,
      dpPersen: 30,
      tanggalDp: "2026-12-16",
      tanggalPelunasan: "2026-12-31",
    },
  };
  const jadwal = jadwalPembayaran(keg);
  assert.deepEqual(jadwal.map((j) => j.jenis), ["dp", "pelunasan"]);
  assert.deepEqual(jadwal.map((j) => j.tanggal), ["2026-12-16", "2026-12-31"]);
  assert.deepEqual(rentangJadwalPembayaran(keg), {
    mulai: "2026-12-16",
    selesai: "2026-12-31",
  });
});

test("judul Pelunasan tetap memuat tanggal rencana DP", () => {
  const keg = {
    id: "k3",
    judul: "Pelunasan Handgrips",
    pembayaran: {
      total: 20000000,
      dpPersen: 30,
      tanggalDp: "2026-12-16",
      tanggalPelunasan: "2026-12-31",
    },
  };
  const jadwal = jadwalPembayaran(keg);
  assert.deepEqual(jadwal.map((j) => j.jenis), ["dp", "pelunasan"]);
  assert.equal(jadwal[0].singkat, "DP 30%");
});

test("rentang pembayaran null kalau tanggal rencana kosong", () => {
  const keg = { id: "k4", judul: "Handgrips", pembayaran: { total: 1000000, dpPersen: 50 } };
  assert.equal(rentangJadwalPembayaran(keg), null);
});

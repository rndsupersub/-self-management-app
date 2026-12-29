// tests/telegramKatalogPekerjaan.test.mjs
// Katalog sumber non-Time-Schedule: laporan, evaluasi, ide, buku, tab peran,
// dan tab catatan buatan pengguna.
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

const { buatTabCustom } = await import("../lib/tabPekerjaan.js");
const { bangunKatalogPekerjaan } = await import("../lib/telegramPekerjaan.js");
const { jawabPertanyaan } = await import("../lib/telegramTanyaJawab.js");

const HARI_INI = "2026-12-29";
const tabGudang = buatTabCustom({}, { nama: "Catatan Gudang", bentuk: "catatan" }).config.custom[0].id;

const data = {
  _uid: "uji-katalog",
  peran: "teknisi",
  pekerjaan: [
    {
      id: "pt1",
      nama: "PT Elfiqa",
      brands: [
        {
          id: "b1",
          nama: "Supersub",
          tabConfig: {
            tambahan: [],
            custom: [{ id: tabGudang, nama: "Catatan Gudang", bentuk: "catatan", kolom: [] }],
            urutan: [],
            sembunyi: [],
          },
          kegiatan: [],
          vendorList: [
            {
              id: "v1",
              nama: "Pawsteel RYO",
              kategoriId: "moulding",
              kontak: { nama: "Budi", telp: "0800-0000-0001", email: "vendor@example.com" },
              alamat: "Bandung",
              catatan: "Vendor moulding handgrips.",
              updatedAt: "2026-12-01T08:00:00.000Z",
              logKunjungan: [],
            },
          ],
          insightData: [
            {
              id: "ins1",
              nama: "Insight Pawsteel Desember",
              mulai: "2026-12-01",
              selesai: "2026-12-31",
              rentangLabel: "Desember 2026",
              kataKunci: "pawsteel",
              ringkasan: [{
                vendorId: "v1",
                nama: "Pawsteel RYO",
                total: 16,
                kesimpulan: "Ada 9 kunjungan bermasalah.",
                solusi: "Tetapkan satu PIC.",
                onTrack: 8,
                delay: 7,
                selesai: 0,
                kosong: 1,
              }],
            },
          ],
          laporanData: {
            harian: {
              "2026-12-29": {
                tanggal: "2026-12-29",
                reports: [{
                  id: "l1",
                  judul: "Laporan Perbaikan Handgrips",
                  fields: {
                    ringkasan: "Moulding handgrips selesai dipoles.",
                    kendala: "Tembaga pendingin belum datang.",
                    solusi: "Follow up vendor.",
                  },
                }],
              },
              "2026-11-10": {
                tanggal: "2026-11-10",
                reports: [{
                  id: "l0",
                  judul: "Laporan November",
                  fields: { ringkasan: "Masih menunggu sample bulan November." },
                }],
              },
            },
            bulanan: {
              "2026-12": {
                tanggal: "2026-12-01",
                bulan: 12,
                tahun: 2026,
                reports: [{
                  id: "l2",
                  judul: "Laporan Bulanan Desember",
                  fields: { ringkasan: "Moulding Handgrips selesai, menunggu tembaga." },
                }],
              },
            },
          },
          evaluasiData: {
            bulanan: {
              "2026-12": {
                periodeMulai: "2026-12-01",
                periodeSelesai: "2026-12-31",
                reports: [{
                  id: "e1",
                  judul: "Evaluasi Kinerja Desember",
                  fields: { ringkasan: "Hasil evaluasi produksi bulan ini.", kendala: "Pengiriman tembaga lambat." },
                }],
              },
              "2026-10": {
                periodeMulai: "2026-10-01",
                periodeSelesai: "2026-10-31",
                reports: [{ id: "e0", judul: "Evaluasi Oktober", fields: { ringkasan: "Evaluasi lama." } }],
              },
            },
          },
          dumpIdeas: [
            {
              id: "i1",
              judul: "Kemasan lebih tipis",
              tipe: "catatan",
              isi: { catatan: [{ id: "c1", teks: "Coba bahan kemasan yang lebih tipis dan murah." }] },
              createdAt: "2026-12-10T08:00:00.000Z",
              updatedAt: "2026-12-11T08:00:00.000Z",
            },
            {
              id: "i2",
              judul: "Ide lampu bengkel",
              tipe: "slide",
              isi: { slides: [{ id: "s1", judul: "Lampu LED", isi: "<p>Ganti lampu bengkel ke LED.</p>" }] },
              createdAt: "2026-11-02T08:00:00.000Z",
              updatedAt: "2026-11-02T08:00:00.000Z",
            },
          ],
          bukuList: [
            {
              id: "b1",
              judul: "Buku Proses Handgrips",
              produk: "Moulding Handgrips",
              status: "draf",
              ringkasan: "Catatan proses pembuatan handgrips.",
              bab: [{ id: "bab1", judul: "Proses Pembuatan", isi: "<p>Pemolesan dan inspeksi.</p>" }],
              checklist: [{ id: "c1", teks: "Cek dimensi produk", selesai: false }],
              createdAt: "2026-12-01T08:00:00.000Z",
              updatedAt: "2026-12-20T08:00:00.000Z",
            },
            {
              id: "b2",
              judul: "Buku Produk Lama",
              status: "selesai",
              ringkasan: "Produk lama sudah selesai.",
              updatedAt: "2026-12-15T08:00:00.000Z",
            },
          ],
          tabData: {
            "work-order": [
              {
                id: "wo1",
                nomor: "WO-001",
                pelanggan_mesin: "Mesin A",
                keluhan: "Moulding Handgrips belum selesai.",
                status: "Belum selesai",
                teknisi: "Pawsteel",
                tanggal: "2026-12-20",
                catatan: "Tunggu tembaga.",
              },
              {
                id: "wo2",
                nomor: "WO-002",
                pelanggan_mesin: "Mesin B",
                keluhan: "Ganti bearing.",
                status: "Selesai",
                teknisi: "Tim A",
                tanggal: "2026-12-05",
              },
              {
                id: "wo3",
                nomor: "WO-003",
                pelanggan_mesin: "Mesin C",
                keluhan: "Kalibrasi sensor.",
                status: "Selesai",
                teknisi: "Tim B",
                tanggal: "2026-11-20",
              },
            ],
            [tabGudang]: [
              { id: "cg1", judul: "Stok besi", isi: "Sisa 20 lembar di rak A.", label: "Penting", tanggal: "2026-12-20" },
            ],
          },
        },
      ],
    },
  ],
  bisnisBrands: [],
};

const tanya = (teks) =>
  jawabPertanyaan({ userData: data, role: "supersub", teks, nama: "Fathan", hariIni: HARI_INI }).text;

test("katalog membaca semua sumber non-Time-Schedule dengan bentuk seragam", () => {
  const sumber = new Set(bangunKatalogPekerjaan(data, "supersub").map((x) => x.sumberId));
  assert.ok(sumber.has("laporan"));
  assert.ok(sumber.has("evaluasi"));
  assert.ok(sumber.has("ide"));
  assert.ok(sumber.has("buku"));
  assert.ok(sumber.has("tab:work-order"));
  assert.ok(sumber.has(`tab:${tabGudang}`));
});

test("laporan dan evaluasi bisa disaring per bulan", () => {
  const laporan = tanya("laporan desember 2026");
  assert.match(laporan, /^<b>Laporan · Desember 2026<\/b>/);
  assert.match(laporan, /Laporan Perbaikan Handgrips/);
  assert.match(laporan, /Laporan Bulanan Desember/);
  assert.doesNotMatch(laporan, /Laporan November/);
  assert.doesNotMatch(laporan, /Ringkasan Supersub/);

  const evaluasi = tanya("evaluasi desember 2026");
  assert.match(evaluasi, /^<b>Evaluasi · Desember 2026<\/b>/);
  assert.match(evaluasi, /Evaluasi Kinerja Desember/);
  assert.doesNotMatch(evaluasi, /Evaluasi Oktober/);
});

test("ide dicari isinya, buku bisa disaring status", () => {
  const ide = tanya("ide tentang kemasan");
  assert.match(ide, /^<b>Dump Ideas<\/b>/);
  assert.match(ide, /Kemasan lebih tipis/);
  assert.match(ide, /lebih tipis dan murah/);
  assert.doesNotMatch(ide, /Ide lampu bengkel/);

  const buku = tanya("buku proyek yang selesai");
  assert.match(buku, /^<b>Buku Proyek<\/b>/);
  assert.match(buku, /Buku Produk Lama/);
  assert.doesNotMatch(buku, /Buku Proses Handgrips/);
});

test("tab Work Order memakai waktu dan status", () => {
  const teks = tanya("work order yang belum selesai bulan ini");
  assert.match(teks, /^<b>Tab Work Order · bulan ini \(Des 2026\)<\/b>/);
  assert.match(teks, /WO-001/);
  assert.doesNotMatch(teks, /WO-002/);
  assert.doesNotMatch(teks, /WO-003/);
});

test("tab catatan buatan pengguna ikut terbaca", () => {
  const teks = tanya("catatan gudang desember");
  assert.match(teks, /^<b>Tab Catatan Gudang · Desember 2026<\/b>/);
  assert.match(teks, /Stok besi/);
  assert.match(teks, /Sisa 20 lembar di rak A/);
});

test("profil dan kontak vendor ikut terbaca", () => {
  const teks = tanya("kontak pawsteel");
  assert.match(teks, /^<b>Vendor<\/b>/);
  assert.match(teks, /Pawsteel RYO/);
  assert.match(teks, /vendor@example\.com/);
  assert.match(teks, /0800-0000-0001/);
});

test("insight vendor yang pernah disimpan ikut terbaca", () => {
  const teks = tanya("riwayat insight desember");
  assert.match(teks, /^<b>Insight Vendor · Desember 2026<\/b>/);
  assert.match(teks, /Insight Pawsteel Desember/);
  assert.match(teks, /Ada 9 kunjungan bermasalah/);
});

test("kata spesifik tanpa nama sumber mencari di katalog Pekerjaan", () => {
  const teks = tanya("kemasan");
  assert.match(teks, /^<b>Data Pekerjaan<\/b>/);
  assert.match(teks, /Kemasan lebih tipis/);
  assert.match(teks, /Dump Ideas/);
});

test("pertanyaan sumber tanpa data menjawab tidak ada data", () => {
  const teks = tanya("laporan tahun depan");
  assert.match(teks, /Tidak ada data Laporan · tahun 2027 bos\./);
});

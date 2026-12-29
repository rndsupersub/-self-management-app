// tests/telegramPembayaran.test.mjs
// Tes bahasa waktu, filter status, dan gerbang pertanyaan rekap pembayaran.
// Modul Telegram memakai import tanpa ekstensi khas Next.js; hook ini hanya
// menambahkan .js saat tes Node membacanya.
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

const {
  bacaStatusPembayaran,
  daftarRentangPembayaran,
  jawabPembayaran,
  jawabPertanyaan,
} = await import("../lib/telegramTanyaJawab.js");

const userData = {
  pekerjaan: [
    {
      id: "pt1",
      nama: "PT Elfiqa",
      brands: [
        {
          id: "b1",
          nama: "Supersub",
          kegiatan: [
            {
              id: "k1",
              judul: "Pembayaran Kertas Packing",
              kategori: "pembayaran",
              tanggalMulai: "2026-12-16",
              tanggalSelesai: "2026-12-31",
              pembayaran: {
                total: 1850000,
                dpPersen: 50,
                tanggalDp: "2026-12-16",
                tanggalPelunasan: "2026-12-31",
                dpLunas: true,
                pelunasanLunas: false,
                rekening: { jenis: "BCA", nomor: "123", nama: "Vendor" },
              },
            },
            {
              id: "k2",
              judul: "Pembayaran Payment Mika Packaging",
              kategori: "pembayaran",
              tanggalMulai: "2026-11-16",
              tanggalSelesai: "2026-12-18",
              pembayaran: {
                total: 16866448,
                dpPersen: 50,
                tanggalDp: "2026-11-16",
                tanggalPelunasan: "2026-12-18",
                dpLunas: true,
                pelunasanLunas: true,
              },
            },
            {
              id: "k3",
              judul: "pembayaran produksi Handgrips",
              kategori: "pembayaran",
              tanggalMulai: "2027-01-01",
              tanggalSelesai: "2027-01-08",
            },
          ],
        },
      ],
    },
  ],
  bisnisBrands: [],
};

const HARI_INI = "2026-12-29";
const jawab = (t) => jawabPembayaran({ userData, role: "supersub", t, hariIni: HARI_INI }).text;

test("nama bulan dibaca, termasuk ejaan 'dibulan' dan urutan Desember–Januari", () => {
  const r = daftarRentangPembayaran("ada pembayaran apa? dibulan desember dan januari", HARI_INI);
  assert.deepEqual(r.map((x) => x.label), ["Desember 2026", "Januari 2027"]);
  assert.equal(r[0].mulai, "2026-12-01");
  assert.equal(r[0].selesai, "2026-12-31");
  assert.equal(r[1].mulai, "2027-01-01");
  assert.equal(r[1].selesai, "2027-01-31");
});

test("daftar bulan, tahun, ejaan salah, dan kata bulan lalu/depan terbaca", () => {
  assert.deepEqual(
    daftarRentangPembayaran("pembayaran bulan januari 2027", HARI_INI).map((x) => x.label),
    ["Januari 2027"]
  );
  assert.deepEqual(
    daftarRentangPembayaran("tagihan desmber dan january", HARI_INI).map((x) => x.label),
    ["Desember 2026", "Januari 2027"]
  );
  assert.deepEqual(
    daftarRentangPembayaran("pembayaran bulan lalu", HARI_INI).map((x) => x.label),
    ["bulan lalu (Nov 2026)"]
  );
  assert.deepEqual(
    daftarRentangPembayaran("pembayaran bulan depan", HARI_INI).map((x) => x.label),
    ["bulan depan (Jan 2027)"]
  );
  assert.deepEqual(
    daftarRentangPembayaran("pembayaran bulan 12 dan bulan 1", HARI_INI).map((x) => x.label),
    ["Desember 2026", "Januari 2027"]
  );
  assert.deepEqual(
    daftarRentangPembayaran("pembayaran januari tahun ini", HARI_INI).map((x) => x.label),
    ["Januari 2026"]
  );
});

test("filter status pembayaran", () => {
  assert.equal(bacaStatusPembayaran("pembayaran bulan desember yang belum dibayar"), "belum");
  assert.equal(bacaStatusPembayaran("pembayaran desember belum lunas"), "belum");
  assert.equal(bacaStatusPembayaran("pembayaran desember yang sudah dibayar"), "sudah");
  assert.equal(bacaStatusPembayaran("pembayaran desember"), "semua");
});

test("pertanyaan desember dan januari menampilkan dua bagian bulan", () => {
  const teks = jawab("ada pembayaran apa? di bulan desember dan januari");
  assert.match(teks, /Desember 2026 dan Januari 2027/);
  assert.match(teks, /Desember 2026/);
  assert.match(teks, /Januari 2027/);
  assert.match(teks, /Pembayaran Kertas Packing/);
  assert.match(teks, /pembayaran produksi Handgrips/);
});

test("pertanyaan 'pembayaran bulan januari' masuk ke rekap pembayaran, bukan cari kegiatan", () => {
  const hasil = jawabPertanyaan({
    userData,
    role: "supersub",
    teks: "pembayaran bulan januari",
    nama: "Fathan",
  });
  assert.ok(hasil && hasil.text);
  assert.doesNotMatch(hasil.text, /^Ketemu/);
  assert.match(hasil.text, /Ada bos, pembayaran Januari/);
  assert.match(hasil.text, /pembayaran produksi Handgrips/);
});

test("filter 'belum dibayar' hanya menampilkan jadwal yang belum dibayar", () => {
  const teks = jawab("pembayaran di bulan desember yang belum dibayar");
  assert.match(teks, /Desember 2026 yang belum dibayar/);
  assert.match(teks, /Pembayaran Kertas Packing/);
  assert.doesNotMatch(teks, /Payment Mika Packaging/);
  assert.match(teks, /Total yang masih harus dibayar: <b>Rp 925\.000<\/b>/);
});

test("pertanyaan spesifik tentang satu pembayaran tetap ditangani sebagai detail", () => {
  const hasil = jawabPertanyaan({
    userData,
    role: "supersub",
    teks: "pembayaran handgrips berapa hari lagi?",
    nama: "Fathan",
  });
  assert.ok(hasil && hasil.text);
  assert.doesNotMatch(hasil.text, /^Ada bos, pembayaran/);
});

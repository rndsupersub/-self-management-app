// tests/telegramWaktuKegiatan.test.mjs
// Pembaca waktu adaptif + penyaring vendor/status untuk pertanyaan Telegram.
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

const { bacaRentangWaktu, adaPenyebutWaktu } = await import("../lib/telegramWaktu.js");
const { jawabPertanyaan } = await import("../lib/telegramTanyaJawab.js");

const HARI_INI = "2026-12-29";

const dataKegiatan = {
  pekerjaan: [
    {
      id: "pt1",
      nama: "PT Elfiqa",
      brands: [
        {
          id: "b1",
          nama: "Supersub",
          vendorList: [
            { id: "v1", nama: "Pawsteel RYO" },
            { id: "v2", nama: "Dus karunia Bandung" },
            { id: "v3", nama: "Viara Vacuum" },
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
            {
              id: "p3",
              judul: "Perbaikan selesai Handgrips",
              tanggalMulai: "2026-12-02",
              tanggalSelesai: "2026-12-05",
              status: "selesai",
              vendorMode: "manual",
              vendorId: "v1",
            },
            {
              id: "p4",
              judul: "Produksi Kertas Packaging",
              tanggalMulai: "2026-12-16",
              tanggalSelesai: "2026-12-31",
              vendorMode: "manual",
              vendorId: "v2",
            },
            {
              id: "p5",
              judul: "Repair Handgrips Januari",
              tanggalMulai: "2027-01-05",
              tanggalSelesai: "2027-01-10",
              vendorMode: "manual",
              vendorId: "v1",
            },
            {
              id: "p6",
              judul: "Proyek lama Handgrips",
              tanggalMulai: "2025-11-01",
              tanggalSelesai: "2025-11-03",
              status: "selesai",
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

function tanya(teks, data = dataKegiatan) {
  return jawabPertanyaan({
    userData: data,
    role: "supersub",
    teks,
    nama: "Fathan",
    hariIni: HARI_INI,
  }).text;
}

test("waktu adaptif: tahun, tahun depan, bulan bergeser, kabisat", () => {
  const tahun2026 = bacaRentangWaktu("pembayaran tahun 2026", HARI_INI)[0];
  assert.deepEqual(tahun2026, {
    mulai: "2026-01-01",
    selesai: "2026-12-31",
    label: "tahun 2026",
  });

  const tahunDepan = bacaRentangWaktu("pembayaran tahun depan", HARI_INI)[0];
  assert.equal(tahunDepan.label, "tahun 2027");
  assert.equal(tahunDepan.selesai, "2027-12-31");

  const bulanDepanAkhirTahun = bacaRentangWaktu("pembayaran bulan depan", "2026-12-31")[0];
  assert.equal(bulanDepanAkhirTahun.mulai, "2027-01-01");
  assert.equal(bulanDepanAkhirTahun.selesai, "2027-01-31");

  const bulanLaluAwalTahun = bacaRentangWaktu("pembayaran bulan lalu", "2027-01-01")[0];
  assert.equal(bulanLaluAwalTahun.mulai, "2026-12-01");
  assert.equal(bulanLaluAwalTahun.selesai, "2026-12-31");

  const bulanIniTahunDepan = bacaRentangWaktu("pembayaran bulan ini", "2027-01-15")[0];
  assert.equal(bulanIniTahunDepan.mulai, "2027-01-01");
  assert.equal(bulanIniTahunDepan.selesai, "2027-01-31");

  const tahunDepanDari2027 = bacaRentangWaktu("pembayaran tahun depan", "2027-12-29")[0];
  assert.equal(tahunDepanDari2027.label, "tahun 2028");

  const feb2027 = bacaRentangWaktu("pembayaran februari 2027", HARI_INI)[0];
  const feb2028 = bacaRentangWaktu("pembayaran februari 2028", HARI_INI)[0];
  assert.equal(feb2027.selesai, "2027-02-28");
  assert.equal(feb2028.selesai, "2028-02-29");

  const sepanjang2026 = bacaRentangWaktu("pembayaran sepanjang 2026", HARI_INI)[0];
  assert.equal(sepanjang2026.label, "tahun 2026");

  assert.equal(adaPenyebutWaktu("yang sudah dibayar di tahun 2026"), true);
  assert.equal(adaPenyebutWaktu("pembayaran tahun depan"), true);
  assert.equal(adaPenyebutWaktu("pembayaran"), false);
});

test("tahun 2026 dan tahun depan dipakai untuk pembayaran, bukan bawaan bulan ini", () => {
  const data = {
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
                id: "bayar1",
                judul: "Pembayaran Awal",
                kategori: "pembayaran",
                tanggalMulai: "2026-01-10",
                tanggalSelesai: "2026-02-10",
                pembayaran: {
                  total: 200000,
                  dpPersen: 50,
                  tanggalDp: "2026-01-10",
                  tanggalPelunasan: "2026-02-10",
                  dpLunas: true,
                  pelunasanLunas: true,
                },
              },
              {
                id: "bayar2",
                judul: "Pembayaran Akhir Tahun",
                kategori: "pembayaran",
                tanggalMulai: "2026-12-20",
                tanggalSelesai: "2027-01-05",
                pembayaran: {
                  total: 200000,
                  dpPersen: 50,
                  tanggalDp: "2026-12-20",
                  tanggalPelunasan: "2027-01-05",
                  dpLunas: true,
                  pelunasanLunas: false,
                },
              },
            ],
          },
        ],
      },
    ],
    bisnisBrands: [],
  };

  const teks2026 = tanya("yang sudah dibayar di tahun 2026", data);
  assert.match(teks2026, /pembayaran tahun 2026 yang sudah dibayar/);
  assert.match(teks2026, /10 Januari 2026/);
  assert.match(teks2026, /10 Februari 2026/);
  assert.match(teks2026, /20 Desember 2026/);
  assert.doesNotMatch(teks2026, /5 Januari 2027/);
  assert.match(teks2026, /Total yang sudah dibayar: <b>Rp 300\.000<\/b>/);

  const teksTahunDepan = tanya("pembayaran tahun depan", data);
  assert.match(teksTahunDepan, /pembayaran tahun 2027:/);
  assert.match(teksTahunDepan, /5 Januari 2027/);
});

test("vendor pawsteel bulan ini menampilkan kegiatan Pawsteel saja", () => {
  const teks = tanya("vendor pawsteel bulan ini ngapain aja");
  assert.match(teks, /^<b>Kegiatan Pawsteel RYO · bulan ini \(Des 2026\)<\/b>/);
  assert.match(teks, /Menunggu hasil repair Handgrips/);
  assert.match(teks, /Sample Handgrips setelah repair/);
  assert.match(teks, /Perbaikan selesai Handgrips/);
  assert.doesNotMatch(teks, /Produksi Kertas Packaging/);
  assert.doesNotMatch(teks, /Ringkasan Supersub/);
});

test("vendor + status + waktu bisa digabung", () => {
  const teks = tanya("pawsteel desember yang belum selesai apa aja");
  assert.match(teks, /^<b>Kegiatan Pawsteel RYO yang belum selesai · Desember 2026<\/b>/);
  assert.match(teks, /Menunggu hasil repair Handgrips/);
  assert.match(teks, /Sample Handgrips setelah repair/);
  assert.doesNotMatch(teks, /Perbaikan selesai Handgrips/);
  assert.doesNotMatch(teks, /Repair Handgrips Januari/);
});

test("vendor tahun depan dan tahun 2026 memakai rentang yang benar", () => {
  const teksDepan = tanya("kegiatan pawsteel tahun depan");
  assert.match(teksDepan, /^<b>Kegiatan Pawsteel RYO · tahun 2027<\/b>/);
  assert.match(teksDepan, /Repair Handgrips Januari/);
  assert.doesNotMatch(teksDepan, /Proyek lama Handgrips/);

  const teks2026 = tanya("kegiatan pawsteel tahun 2026");
  assert.match(teks2026, /^<b>Kegiatan Pawsteel RYO · tahun 2026<\/b>/);
  assert.match(teks2026, /Menunggu hasil repair Handgrips/);
  assert.doesNotMatch(teks2026, /Proyek lama Handgrips/);
  assert.doesNotMatch(teks2026, /Repair Handgrips Januari/);
});

test("pertanyaan kegiatan tanpa vendor juga memakai waktu dan status bersama", () => {
  const teks = tanya("kegiatan bulan desember yang belum selesai");
  assert.match(teks, /^<b>Kegiatan Supersub yang belum selesai · Desember 2026<\/b>/);
  assert.match(teks, /Menunggu hasil repair Handgrips/);
  assert.doesNotMatch(teks, /Perbaikan selesai Handgrips/);
  assert.doesNotMatch(teks, /Ringkasan Supersub · Des 2026/);

  const selesai2026 = tanya("yang sudah selesai di tahun 2026");
  assert.match(selesai2026, /^<b>Kegiatan Supersub yang sudah selesai · tahun 2026<\/b>/);
  assert.match(selesai2026, /Perbaikan selesai Handgrips/);
  assert.doesNotMatch(selesai2026, /Proyek lama Handgrips/);
});

test("pertanyaan lama yang spesifik tetap dijalur detail", () => {
  const teks = tanya("berapa hari lagi Menunggu hasil repair Handgrips?");
  assert.match(teks, /Iya bos/);
  assert.doesNotMatch(teks, /^<b>Kegiatan Pawsteel/);
});

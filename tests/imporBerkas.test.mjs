import test from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import { bacaBerkasImpor } from "../lib/imporBerkas.js";
import {
  bidangDariJenis,
  cariDugaanVendorMirip,
  cariKandidatTabel,
  pratinjauTabelImpor,
  tebakPemetaan,
} from "../lib/imporTabel.js";
import { bidangDariKolom } from "../lib/imporTabel.js";
import { nilaiDariSelTabel } from "../lib/tabPekerjaan.js";

function berkasDariBytes(bytes, nama) {
  return new File([bytes], nama, { type: "application/octet-stream" });
}

function bukuKerja(sheets) {
  const wb = XLSX.utils.book_new();
  for (const [nama, rows] of Object.entries(sheets)) {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, nama);
  }
  return XLSX.write(wb, { type: "array", bookType: "xlsx" });
}

test("tebak pemetaan vendor: kolom lembar 'Daftar PT dan CV' dikenali", () => {
  const header = ["", "no", "Nama perusahaan", "No telp marketing/ reservation", "No Telepon Teknisi/ RND", "alamat", "Alamat Pabrik"];
  const { peta } = tebakPemetaan(bidangDariJenis("vendor"), header);
  assert.equal(peta[2], "nama");
  assert.equal(peta[3], "kontakTelp");
  assert.equal(peta[4], "catatan");
  assert.equal(peta[5], "alamat");
  assert.equal(peta[6], "alamat");
  assert.equal(peta[1], "");
});

test("berkas xlsx dibaca sebagai Excel, bukan teks; tabel vendor yang cocok ditemukan", async () => {
  const rows = [
    [],
    [],
    [],
    [],
    ["", "no", "Nama perusahaan", "No telp marketing/ reservation", "No Telepon Teknisi/ RND", "alamat", "Alamat Pabrik"],
    ["", 1, "PT BATOM KIMIA", "62 851-8300-1373", "", "Jl. Raya Kopo No.104A", ""],
    ["", 2, "ADRIAN MAHESA SEJAHTERA", "62 817-1778-8188", "62 817-9988-188", "Jl. Raya Ciangsana", "Jl. Raya Pabrik"],
  ];
  const buf = bukuKerja({
    "Template pertanyaan": [["No", "Pertanyaan", "Jawaban"], [1, "Sistem Kerja", ""]],
    "Daftar PT dan CV": rows,
    "hpp dan harga jual": [["", "NAMA", "HARGA", "KETERANGAN"], ["", "PENGKILAP", 11875, "250 ml"]],
  });
  const hasil = await bacaBerkasImpor(berkasDariBytes(buf, "Database Pabrik.xlsx"));
  assert.equal(hasil.jenisFile, "xlsx");
  assert.equal(hasil.tabel.length, 3);

  const kandidat = cariKandidatTabel("vendor", hasil.tabel, {});
  assert.ok(kandidat, "kandidat vendor harus ditemukan");
  assert.equal(hasil.tabel[kandidat.index].nama, "Daftar PT dan CV");
  assert.equal(kandidat.headerRow, 4);
  assert.equal(kandidat.jumlahValid, 2);
  assert.equal(kandidat.jumlahSalah, 0);

  const pertama = kandidat.baris[0].sel;
  assert.equal(pertama.nama, "PT BATOM KIMIA");
  assert.equal(pertama.kontakTelp, "62 851-8300-1373");
  assert.equal(pertama.alamat, "Jl. Raya Kopo No.104A");

  const kedua = kandidat.baris[1].sel;
  assert.equal(kedua.alamat, "Jl. Raya Ciangsana\nJl. Raya Pabrik");
  assert.match(kedua.catatan, /62 817-9988-188/);
});

test("tabel pertanyaan tidak dianggap daftar vendor", async () => {
  const buf = bukuKerja({
    "Template pertanyaan": [["No", "Pertanyaan", "Jawaban"], [1, "Sistem Kerja", "Jawaban"]],
  });
  const hasil = await bacaBerkasImpor(berkasDariBytes(buf, "tanya.xlsx"));
  assert.equal(cariKandidatTabel("vendor", hasil.tabel, {}), null);
});

test("CSV tetap terbaca seperti sebelumnya (pemisah titik koma)", async () => {
  const teks = "\uFEFFNama;No Telp;Alamat\nPT Contoh;0812-000;Bandung\nCV Kedua;0813-111;Jakarta\n";
  const hasil = await bacaBerkasImpor(new File([teks], "vendor.csv", { type: "text/csv" }));
  assert.equal(hasil.jenisFile, "teks");
  const k = cariKandidatTabel("vendor", hasil.tabel, {});
  assert.ok(k);
  assert.equal(k.jumlahValid, 2);
  assert.equal(k.baris[1].sel.nama, "CV Kedua");
});

test("jenis kegiatan dan transaksi juga mendapat pendeteksi tabel sendiri", async () => {
  const buf = bukuKerja({
    Kegiatan: [
      ["Judul", "Tanggal Mulai", "Tanggal Selesai", "Kategori", "Prioritas", "Sumber", "PIC / Vendor", "Catatan"],
      ["Riset kemasan", "2026-01-10", "2026-01-15", "Analisis", "Utama", "Gua", "", "Contoh"],
    ],
    Keuangan: [
      ["Tanggal", "Jenis", "Nominal", "Kategori", "Dompet", "Catatan"],
      ["2026-01-10", "keluar", "25000", "Makan", "", "Kopi"],
    ],
  });
  const hasil = await bacaBerkasImpor(berkasDariBytes(buf, "campur.xlsx"));
  const keg = cariKandidatTabel("kegiatan", hasil.tabel, {});
  assert.ok(keg);
  assert.equal(hasil.tabel[keg.index].nama, "Kegiatan");
  assert.equal(keg.baris[0].sel.judul, "Riset kemasan");
  assert.equal(keg.jumlahValid, 1);

  const trx = cariKandidatTabel("transaksi", hasil.tabel, {});
  assert.ok(trx);
  assert.equal(hasil.tabel[trx.index].nama, "Keuangan");
  assert.equal(trx.baris[0].sel.nominal, "25000");
  assert.equal(trx.jumlahValid, 1);
});

test("berkas biner tak dikenal ditolak dengan pesan yang jelas", async () => {
  const acak = new Uint8Array(400).map((_, i) => (i * 37 + 11) % 256);
  await assert.rejects(() => bacaBerkasImpor(berkasDariBytes(acak, "aneh.bin")), /tidak dikenali/i);
});

test("badan tab Daftar: kolom pengguna dikenali dan nilainya dikonversi", () => {
  const kolom = [
    { id: "nama", nama: "Nama", tipe: "teks", wajib: true },
    { id: "nominal", nama: "Nominal", tipe: "angka" },
    { id: "lunas", nama: "Lunas", tipe: "centang" },
  ];
  const bidang = bidangDariKolom(kolom);
  const { peta } = tebakPemetaan(bidang, ["Nama", "Nominal", "Lunas", "Catatan lain"]);
  assert.deepEqual(peta, ["nama", "nominal", "lunas", ""]);
  const { nilai, lengkap } = nilaiDariSelTabel(kolom, { nama: "PT A", nominal: "25.000", lunas: "Ya" });
  assert.equal(lengkap, true);
  assert.equal(nilai.nominal, 25000);
  assert.equal(nilai.lunas, true);
});

test("baris tanpa field wajib dianggap salah oleh validasi", () => {
  const tabel = [
    ["Judul", "Tanggal Mulai", "Tanggal Selesai", "Kategori", "Prioritas", "Sumber", "PIC / Vendor", "Catatan"],
    ["", "2026-01-10", "", "Analisis", "Utama", "Gua", "", ""],
  ];
  const bidang = bidangDariJenis("kegiatan");
  const { peta } = tebakPemetaan(bidang, tabel[0]);
  const p = pratinjauTabelImpor("kegiatan", tabel, 0, peta, {});
  assert.equal(p.jumlahValid, 0);
  assert.equal(p.baris[0].galat[0], "Judul wajib diisi.");
});

test("vendor yang mirip ditandai 'mungkin sama', yang yakin digabung", () => {
  const vendorList = [
    { id: "1", nama: "PT Batom" },
    { id: "2", nama: "DENZ AUTOCARE" },
    { id: "3", nama: "Inovasi Sukses global" },
  ];
  const batom = cariDugaanVendorMirip("PT BATOM KIMIA", vendorList);
  assert.equal(batom.yakin, false);
  assert.equal(batom.vendor.nama, "PT Batom");
  assert.ok(batom.skor >= 0.52 && batom.skor < 0.8);

  const denz = cariDugaanVendorMirip("DENZ AUTO DETAILING", vendorList);
  assert.equal(denz.yakin, false);
  assert.equal(denz.vendor.nama, "DENZ AUTOCARE");

  const yakin = cariDugaanVendorMirip("PT INOVASI SUKSES GLOBAL", vendorList);
  assert.equal(yakin.yakin, true);
  assert.equal(yakin.vendor.nama, "Inovasi Sukses global");

  assert.equal(cariDugaanVendorMirip("CV ALFI JAYA", vendorList), null);
});

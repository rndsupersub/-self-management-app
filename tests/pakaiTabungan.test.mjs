// tests/pakaiTabungan.test.mjs
// Tes aturan "Pakai Tabungan": uang keluar dari dompet target tanpa mengubah
// cash, saldo target berkurang, dan pemakaian tidak boleh melebihi saldo.
// Jalankan:
//   node --test tests/pakaiTabungan.test.mjs

import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_DOMPET,
  DEFAULT_KATEGORI,
  DEFAULT_KATEGORI_BARU,
  cekPakaiTabungan,
  daftarKategori,
  daftarPemakaianTabungan,
  deriveWalletId,
  dompetDiizinkanGoal,
  hitungCash,
  hitungPemakaianWallet,
  hitungPengeluaranBulanIni,
  hitungProgressGoal,
  hitungProgressWallet,
  hitungSaldoWallet,
  hitungTotalTabungan,
  infoPakaiTabungan,
  pelanggaranPakaiTabungan,
  saldoTabunganTersedia,
} from "../lib/keuanganData.js";
import { analisisRiwayat } from "../lib/riwayatKeuangan.js";

const TRANSAKSI = {
  "2026-12-01": [{ id: "m1", jenis: "masuk", nominal: 2000000, walletId: "gaji_bulanan" }],
  "2026-12-02": [{ id: "s1", jenis: "tabungan", nominal: 150000, walletId: "service" }],
  "2026-12-28": [{ id: "p1", jenis: "pakai_tabungan", nominal: 150000, walletId: "service" }],
};

test("pakai tabungan mengurangi saldo target, cash tetap", () => {
  assert.equal(hitungCash(TRANSAKSI), 1850000);
  assert.equal(hitungSaldoWallet(TRANSAKSI, "service"), 0);
  assert.equal(hitungPemakaianWallet(TRANSAKSI, "service"), 150000);

  const goal = { id: "g1", nama: "Service Motor", target: 150000, walletId: "service" };
  const progress = hitungProgressGoal(goal, [], TRANSAKSI);
  assert.equal(progress.saldo, 0);
  assert.equal(progress.persen, 0);
});

test("pakai tabungan ikut dihitung sebagai pengeluaran bulan itu", () => {
  assert.equal(hitungPengeluaranBulanIni(TRANSAKSI, "2026-12-28"), 150000);
  assert.equal(hitungPengeluaranBulanIni(TRANSAKSI, "2026-11-15"), 0);
});

test("sisa bulan lalu ikut dihitung untuk goal rutin bulanan", () => {
  const trx = {
    "2026-11-20": [{ id: "a", jenis: "tabungan", nominal: 150000, walletId: "service" }],
    "2026-12-05": [{ id: "b", jenis: "tabungan", nominal: 100000, walletId: "service" }],
  };
  const goal = {
    id: "g1",
    nama: "Service Motor",
    target: 150000,
    walletId: "service",
    rutinBulanan: true,
  };
  assert.equal(hitungSaldoWallet(trx, "service"), 250000);
  const progress = hitungProgressGoal(goal, [], trx);
  assert.equal(progress.saldo, 250000);
  assert.equal(progress.persen, 100);
});

test("pakai tabungan tidak boleh melebihi saldo dompet", () => {
  const trx = {
    "2026-12-02": [{ id: "s1", jenis: "tabungan", nominal: 150000, walletId: "service" }],
  };
  assert.match(
    cekPakaiTabungan({
      keuanganTransaksi: trx,
      walletId: "service",
      nominal: 200000,
      tanggal: "2026-12-28",
    }),
    /tidak cukup/i
  );
  assert.equal(
    cekPakaiTabungan({
      keuanganTransaksi: trx,
      walletId: "service",
      nominal: 150000,
      tanggal: "2026-12-28",
    }),
    ""
  );
  assert.match(
    cekPakaiTabungan({ keuanganTransaksi: trx, walletId: "", nominal: 50000 }),
    /pilih dompet/i
  );
});

test("setoran setelah tanggal transaksi belum dihitung; edit mengabaikan nominal lama", () => {
  const trx = {
    "2026-12-02": [{ id: "s1", jenis: "tabungan", nominal: 150000, walletId: "service" }],
    "2026-12-30": [{ id: "s2", jenis: "tabungan", nominal: 500000, walletId: "service" }],
  };
  assert.equal(
    saldoTabunganTersedia({ keuanganTransaksi: trx, walletId: "service", tanggal: "2026-12-28" }),
    150000
  );

  const trxEdit = {
    "2026-12-02": [{ id: "s1", jenis: "tabungan", nominal: 150000, walletId: "service" }],
    "2026-12-28": [
      { id: "p1", jenis: "pakai_tabungan", nominal: 100000, walletId: "service" },
    ],
  };
  // Nominal lama Rp 100.000 dikeluarkan dari hitungan saat mengedit transaksi itu.
  assert.equal(
    cekPakaiTabungan({
      keuanganTransaksi: trxEdit,
      walletId: "service",
      nominal: 150000,
      tanggal: "2026-12-28",
      idAbaikan: "p1",
    }),
    ""
  );
  assert.match(
    cekPakaiTabungan({
      keuanganTransaksi: trxEdit,
      walletId: "service",
      nominal: 160000,
      tanggal: "2026-12-28",
      idAbaikan: "p1",
    }),
    /tidak cukup/i
  );
});

test("pakai tabungan memakai kategori Keluar dan dompet target", () => {
  assert.deepEqual(
    daftarKategori(DEFAULT_KATEGORI_BARU, "pakai_tabungan"),
    DEFAULT_KATEGORI_BARU.keluar
  );
  const dompet = [
    { id: "operasional", nama: "Operasional", tipe: "spending" },
    { id: "service_motor", nama: "Service Motor", tipe: "target" },
  ];
  assert.equal(
    deriveWalletId(DEFAULT_KATEGORI_BARU, "pakai_tabungan", "kat_operasional", dompet),
    "service_motor"
  );
});

test("Tabungan Saya dan Total Aset sesuai contoh: 100rb masuk, 30rb belanja, 5rb sedekah, 20rb tabung, 2rb pakai", () => {
  const trx = {
    "2026-12-01": [{ id: "m1", jenis: "masuk", nominal: 100000, walletId: "gaji_bulanan" }],
    "2026-12-02": [
      { id: "k1", jenis: "keluar", nominal: 30000, walletId: "operasional" },
      { id: "sd1", jenis: "sedekah", nominal: 5000, walletId: "operasional" },
    ],
    "2026-12-03": [{ id: "t1", jenis: "tabungan", nominal: 20000, walletId: "investasi_emas" }],
  };
  assert.equal(hitungCash(trx), 45000);
  assert.equal(hitungTotalTabungan(trx), 20000);
  assert.equal(hitungCash(trx) + hitungTotalTabungan(trx), 65000);

  const setelahPakai = {
    ...trx,
    "2026-12-04": [
      {
        id: "p1",
        jenis: "pakai_tabungan",
        nominal: 2000,
        walletId: "investasi_emas",
        kategoriId: "kat_operasional",
      },
    ],
  };
  assert.equal(hitungCash(setelahPakai), 45000);
  assert.equal(hitungTotalTabungan(setelahPakai), 18000);
  assert.equal(hitungCash(setelahPakai) + hitungTotalTabungan(setelahPakai), 63000);
});

const DOMPET_SPENDING = [
  { id: "operasional", nama: "Operasional", tipe: "spending" },
  { id: "lifestyle", nama: "Lifestyle", tipe: "spending" },
  { id: "keluarga", nama: "Keluarga", tipe: "spending" },
  { id: "survey", nama: "Survey", tipe: "spending" },
  { id: "dana_main", nama: "Dana Main", tipe: "spending" },
  { id: "tak_terduga", nama: "Tak Terduga", tipe: "spending" },
  { id: "investasi_emas", nama: "Investasi Emas", tipe: "target" },
  { id: "dana_darurat", nama: "Dana Darurat", tipe: "target" },
  { id: "tabungan", nama: "Tabungan", tipe: "target" },
];

test("aturan default boleh dipakai memakai dompet pengeluaran, bukan kategori", () => {
  const danaDarurat = { id: "g1", nama: "Dana Darurat", walletId: "dana_darurat" };
  const tabunganUmum = { id: "g2", nama: "Tabungan Umum", walletId: "tabungan" };
  const emas = { id: "g3", nama: "Investasi Emas", walletId: "investasi_emas" };

  assert.deepEqual(
    dompetDiizinkanGoal(danaDarurat, DOMPET_SPENDING).map((d) => d.id),
    ["tak_terduga"]
  );
  assert.equal(
    dompetDiizinkanGoal(tabunganUmum, DOMPET_SPENDING).length,
    DOMPET_SPENDING.filter((d) => d.tipe === "spending").length
  );
  assert.equal(dompetDiizinkanGoal(emas, DOMPET_SPENDING).length, 0);

  // Pengaturan sendiri menggantikan tebakan nama goal.
  assert.deepEqual(
    dompetDiizinkanGoal(
      { ...emas, dompetBoleh: ["operasional"] },
      DOMPET_SPENDING
    ).map((d) => d.id),
    ["operasional"]
  );

  // Pengaturan kosong yang tersimpan = sengaja tidak boleh dipakai dompet mana pun.
  assert.equal(
    dompetDiizinkanGoal({ ...danaDarurat, dompetBoleh: [] }, DOMPET_SPENDING).length,
    0
  );
});

test("budget dompet pengeluaran ikut menghitung pakai tabungan yang memilih dompet itu", () => {
  const trx = {
    "2026-12-02": [{ id: "s1", jenis: "tabungan", nominal: 500000, walletId: "bayar_hutang" }],
    "2026-12-03": [
      { id: "k1", jenis: "keluar", nominal: 50000, walletId: "operasional" },
      {
        id: "p1",
        jenis: "pakai_tabungan",
        nominal: 200000,
        walletId: "bayar_hutang",
        dompetKeluar: "operasional",
        kategoriId: "kat_operasional",
      },
    ],
  };
  const operasional = {
    id: "operasional",
    nama: "Operasional",
    tipe: "spending",
    periode: "bulanan",
    budget: 500000,
  };
  assert.equal(hitungProgressWallet(operasional, trx, "2026-12-10").realisasi, 250000);

  // Transaksi lama tanpa dompetKeluar tidak mengubah budget dompet mana pun.
  const lama = {
    "2026-12-03": [
      {
        id: "p2",
        jenis: "pakai_tabungan",
        nominal: 100000,
        walletId: "bayar_hutang",
        kategoriId: "kat_operasional",
      },
    ],
  };
  assert.equal(hitungProgressWallet(operasional, lama, "2026-12-10").realisasi, 0);
});

test("pemakaian tabungan yang tidak sesuai tujuan terdeteksi di daftar dan penjelasan", () => {
  const goals = [
    { id: "g1", nama: "Dana Darurat", walletId: "dana_darurat" },
    { id: "g2", nama: "Tabungan Umum", walletId: "tabungan" },
    { id: "g3", nama: "Investasi Emas", walletId: "investasi_emas" },
  ];
  const pelanggar = {
    id: "p1",
    jenis: "pakai_tabungan",
    nominal: 2000,
    walletId: "investasi_emas",
    kategoriId: "kat_operasional",
    dompetKeluar: "operasional",
    catatan: "",
  };
  const sesuai = {
    ...pelanggar,
    id: "p2",
    walletId: "dana_darurat",
    kategoriId: "kat_darurat",
    dompetKeluar: "tak_terduga",
  };

  const infoPelanggar = infoPakaiTabungan(pelanggar, goals, DOMPET_SPENDING, DEFAULT_KATEGORI);
  assert.equal(infoPelanggar.dicek, true);
  assert.equal(infoPelanggar.sesuai, false);
  assert.equal(infoPelanggar.namaDompet, "Investasi Emas");
  assert.equal(infoPelanggar.namaKategori, "Operasional");
  assert.equal(infoPelanggar.dompetUntukId, "operasional");
  assert.equal(infoPelanggar.namaUntuk, "Operasional");
  assert.equal(
    infoPakaiTabungan(sesuai, goals, DOMPET_SPENDING, DEFAULT_KATEGORI).sesuai,
    true
  );

  // Transaksi lama tanpa dompetKeluar: dompet pengeluaran ditebak dari kategori.
  const lama = { ...pelanggar, id: "p3", dompetKeluar: undefined };
  const infoLama = infoPakaiTabungan(lama, goals, DOMPET_SPENDING, DEFAULT_KATEGORI);
  assert.equal(infoLama.dicek, true);
  assert.equal(infoLama.namaUntuk, "Operasional");
  assert.equal(infoLama.sesuai, false);

  const pelanggaran = pelanggaranPakaiTabungan(
    [pelanggar, sesuai],
    goals,
    DOMPET_SPENDING,
    DEFAULT_KATEGORI
  );
  assert.equal(pelanggaran.length, 1);
  assert.match(
    pelanggaran[0].pesan,
    /Rp 2\.000 dari tabungan Investasi Emas dipakai untuk Operasional\. Sebaiknya Investasi Emas tidak dipakai untuk Operasional\./
  );

  const daftar = daftarPemakaianTabungan(
    { "2026-12-23": [pelanggar] },
    { walletId: "investasi_emas", kategoriList: DEFAULT_KATEGORI, dompetList: DOMPET_SPENDING }
  );
  assert.equal(daftar.length, 1);
  assert.equal(daftar[0].namaDompet, "Investasi Emas");
  assert.equal(daftar[0].namaKategori, "Operasional");
  assert.equal(daftar[0].namaUntuk, "Operasional");

  const hasil = analisisRiwayat(
    { "2026-12-23": [pelanggar] },
    "bulan",
    {
      kategoriList: DEFAULT_KATEGORI,
      dompetList: DOMPET_SPENDING,
      goalsList: goals,
      hariIni: "2026-12-24",
    }
  );
  assert.equal(hasil.pelanggaranTabungan.length, 1);
  assert.equal(hasil.penjelasan.pelanggaranTabungan.length, 1);
});

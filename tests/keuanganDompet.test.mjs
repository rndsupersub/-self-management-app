// tests/keuanganDompet.test.mjs
// Tes logika dompet pemasukan, tabungan ke goals, dan migrasi data lama.
// Jalankan:
//   node --test tests/keuanganDompet.test.mjs

import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_DOMPET,
  DEFAULT_GOALS,
  DEFAULT_KATEGORI,
  deriveWalletId,
  lengkapiDompetGoals,
  hitungProgressGoal,
  hitungProgressWallet,
  buatTransaksiRutin,
  tanggalJatuhTempoSumber,
  lengkapiSumberPemasukan,
  jadwalSumberBerubah,
  mulaiSumberSetelahEdit,
} from "../lib/keuanganData.js";

test("semua goal bawaan punya dompet target di dompet default", () => {
  DEFAULT_GOALS.forEach((g) => {
    const dompet = DEFAULT_DOMPET.find((d) => d.id === g.walletId);
    assert.ok(dompet, `wallet ${g.walletId} untuk ${g.nama} harus ada`);
    assert.equal(dompet.tipe, "target");
  });
});

test("uang masuk diarahkan ke dompet pemasukan, bukan dompet pengeluaran", () => {
  assert.equal(
    deriveWalletId(DEFAULT_KATEGORI, "masuk", "kat_gaji_senin", DEFAULT_DOMPET),
    "gaji_harian"
  );
  assert.equal(
    deriveWalletId(DEFAULT_KATEGORI, "masuk", "kat_gaji_sabtu", DEFAULT_DOMPET),
    "gaji_mingguan"
  );
  assert.equal(
    deriveWalletId(DEFAULT_KATEGORI, "masuk", "kat_gaji_25", DEFAULT_DOMPET),
    "gaji_bulanan"
  );
  // Kategori custom bernama "Gaji" tetap ke dompet pemasukan.
  const kategoriCustom = {
    masuk: [{ id: "kat_custom", nama: "Gaji" }],
  };
  assert.equal(
    deriveWalletId(kategoriCustom, "masuk", "kat_custom", DEFAULT_DOMPET),
    "gaji_bulanan"
  );
});

test("kategori tabungan diarahkan ke dompet goal masing-masing", () => {
  const kasus = [
    ["kat_laptop", "laptop"],
    ["kat_mobil", "mobil"],
    ["kat_rumah", "rumah"],
    ["kat_kurban", "kurban"],
    ["kat_investasi_emas", "investasi_emas"],
    ["kat_modal_bisnis", "modal_bisnis"],
  ];
  kasus.forEach(([kategoriId, walletId]) => {
    assert.equal(
      deriveWalletId(DEFAULT_KATEGORI, "tabungan", kategoriId, DEFAULT_DOMPET),
      walletId
    );
  });
});

test("migrasi data lama menambah dompet pemasukan dan dompet goals tanpa menghapus data", () => {
  const dompetLama = [
    { id: "operasional", nama: "Operasional", tipe: "spending", periode: "mingguan", budget: 500000, warna: "blue" },
    { id: "dana_darurat", nama: "Dana Darurat", tipe: "target", periode: "alltime", budget: 2000000, warna: "red" },
    { id: "tabungan", nama: "Tabungan", tipe: "target", periode: "alltime", budget: 5000000, warna: "teal" },
  ];
  const goalsLama = [
    { id: "goal_tabungan_umum", nama: "Tabungan Umum", target: 5000000, walletId: "tabungan" },
    { id: "goal_kurban", nama: "Kurban", target: 3000000, walletId: "kurban" },
    { id: "goal_laptop", nama: "Laptop", target: 20000000, walletId: "tabungan" },
    { id: "goal_rumah", nama: "Rumah", target: 35000000000, walletId: "tabungan" },
    { id: "goal_custom_mobil", nama: "Beli Mobil", target: 100000000, walletId: "tabungan" },
  ];

  const hasil = lengkapiDompetGoals(dompetLama, goalsLama);
  assert.equal(hasil.berubah, true);

  // Dompet lama tetap utuh (budget dan isinya tidak berubah).
  const operasional = hasil.dompetList.find((d) => d.id === "operasional");
  assert.equal(operasional.budget, 500000);

  // Dompet pemasukan dan dompet goal yang belum ada ditambahkan.
  ["gaji_harian", "gaji_mingguan", "gaji_bulanan", "kurban", "laptop", "rumah"].forEach((id) => {
    assert.ok(hasil.dompetList.some((d) => d.id === id), `dompet ${id} harus dibuat`);
  });

  // Goal Laptop/Rumah pindah dari Tabungan bersama ke dompet sendiri;
  // Tabungan Umum tetap di dompet Tabungan.
  const laptop = hasil.goalsList.find((g) => g.id === "goal_laptop");
  const rumah = hasil.goalsList.find((g) => g.id === "goal_rumah");
  const umum = hasil.goalsList.find((g) => g.id === "goal_tabungan_umum");
  assert.equal(laptop.walletId, "laptop");
  assert.equal(rumah.walletId, "rumah");
  assert.equal(hasil.goalsList.find((g) => g.id === "goal_custom_mobil").walletId, "mobil");
  assert.equal(umum.walletId, "tabungan");

  // Migrasi kedua tidak mengubah apa-apa.
  const ulang = lengkapiDompetGoals(hasil.dompetList, hasil.goalsList);
  assert.equal(ulang.berubah, false);
});

test("tabungan masuk ke dompet goal menambah progress goal", () => {
  const transaksi = {
    "2026-12-10": [{ jenis: "tabungan", nominal: 1500000, walletId: "laptop" }],
    "2026-12-11": [{ jenis: "tabungan", nominal: 500000, walletId: "kurban" }],
  };
  const goalLaptop = { id: "goal_laptop", nama: "Laptop", target: 20000000, walletId: "laptop" };
  const goalKurban = { id: "goal_kurban", nama: "Kurban", target: 3000000, walletId: "kurban" };
  assert.equal(hitungProgressGoal(goalLaptop, DEFAULT_DOMPET, transaksi).saldo, 1500000);
  assert.equal(hitungProgressGoal(goalKurban, DEFAULT_DOMPET, transaksi).saldo, 500000);
});

test("dompet pemasukan menghitung uang masuk, bukan pengeluaran", () => {
  const transaksi = {
    "2026-12-10": [
      { jenis: "masuk", nominal: 90000, walletId: "gaji_harian" },
      { jenis: "keluar", nominal: 40000, walletId: "gaji_harian" },
    ],
  };
  const dompet = { id: "gaji_harian", nama: "Gaji Harian", tipe: "pemasukan", periode: "alltime", budget: 0 };
  const progress = hitungProgressWallet(dompet, transaksi);
  assert.equal(progress.realisasi, 90000);
});

test("target dompet target diambil dari goal pasangannya", () => {
  const transaksi = {
    "2026-12-10": [{ jenis: "tabungan", nominal: 1500000, walletId: "kurban" }],
  };
  const dompet = { id: "kurban", nama: "Kurban", tipe: "target", periode: "alltime", budget: 0 };
  const goal = { id: "goal_kurban", nama: "Kurban", target: 3000000, walletId: "kurban" };
  const progress = hitungProgressWallet(dompet, transaksi, "2026-12-16", null, [goal]);
  assert.equal(progress.budget, 3000000);
  assert.equal(progress.persen, 50);
});

test("sumber pemasukan mingguan dan bulanan punya tanggal jatuh tempo", () => {
  const senin = { id: "gaji_senin", nama: "Gaji Senin", nominal: 90000, hari: 1 };
  const tanggal25 = { id: "gaji_25", nama: "Gaji Tanggal 25", nominal: 2000000, tanggal: 25 };
  // 1–14 Des 2026: Senin jatuh tanggal 7 dan 14 Des 2026.
  assert.deepEqual(tanggalJatuhTempoSumber(senin, "2026-12-01", "2026-12-14"), [
    "2026-12-07",
    "2026-12-14",
  ]);
  assert.deepEqual(tanggalJatuhTempoSumber(tanggal25, "2026-12-01", "2026-12-31"), [
    "2026-12-25",
  ]);
});

test("transaksi pemasukan rutin dibuat otomatis dan tidak dobel", () => {
  const sumber = [
    { id: "gaji_senin", nama: "Gaji Senin", nominal: 90000, hari: 1, walletId: "gaji_harian", mulai: "2026-12-01" },
    { id: "gaji_25", nama: "Gaji Tanggal 25", nominal: 2000000, tanggal: 25, walletId: "gaji_bulanan", mulai: "2026-12-01" },
  ];
  const hasil = buatTransaksiRutin({
    sumberList: sumber,
    dompetList: DEFAULT_DOMPET,
    kategoriList: DEFAULT_KATEGORI,
    keuanganTransaksi: {},
    sampaiTanggal: "2026-12-25",
    kunciDibuat: [],
  });
  // Senin: 7, 14, 21 Des + tanggal 25 = 4 transaksi.
  assert.equal(hasil.jumlah, 4);
  assert.equal(hasil.keuanganTransaksi["2026-12-21"].length, 1);
  assert.equal(hasil.keuanganTransaksi["2026-12-25"].length, 1);
  const senin = hasil.keuanganTransaksi["2026-12-14"][0];
  assert.equal(senin.jenis, "masuk");
  assert.equal(senin.walletId, "gaji_harian");
  assert.equal(senin.nominal, 90000);
  assert.equal(senin.otomatis, true);

  // Jalankan lagi: tidak ada transaksi baru (tidak dobel).
  const ulang = buatTransaksiRutin({
    sumberList: sumber,
    dompetList: DEFAULT_DOMPET,
    kategoriList: DEFAULT_KATEGORI,
    keuanganTransaksi: hasil.keuanganTransaksi,
    sampaiTanggal: "2026-12-25",
    kunciDibuat: hasil.kunciDibuat,
  });
  assert.equal(ulang.jumlah, 0);
});

test("edit nominal sumber menyamakan transaksi rutin yang sudah ada tanpa dobel", () => {
  const sumberAwal = [
    { id: "gaji_senin", nama: "Gaji Senin", nominal: 90000, periode: "mingguan", hari: 1, walletId: "gaji_harian", mulai: "2026-12-01" },
  ];
  const awal = buatTransaksiRutin({
    sumberList: sumberAwal,
    dompetList: DEFAULT_DOMPET,
    kategoriList: DEFAULT_KATEGORI,
    keuanganTransaksi: {
      "2026-12-07": [{ id: "manual-1", jenis: "masuk", nominal: 50000, walletId: "gaji_harian", catatan: "Manual" }],
    },
    sampaiTanggal: "2026-12-14",
    kunciDibuat: [],
  });
  assert.equal(awal.jumlah, 2); // Senin 7 dan 14 Des 2026
 
  const sumberNaik = [{ ...sumberAwal[0], nominal: 120000 }];
  const naik = buatTransaksiRutin({
    sumberList: sumberNaik,
    dompetList: DEFAULT_DOMPET,
    kategoriList: DEFAULT_KATEGORI,
    keuanganTransaksi: awal.keuanganTransaksi,
    sampaiTanggal: "2026-12-14",
    kunciDibuat: awal.kunciDibuat,
  });
  assert.equal(naik.jumlah, 0);
  assert.equal(naik.berubah, true);
  const otomatis = naik.keuanganTransaksi["2026-12-07"].filter((t) => t.otomatis);
  assert.equal(otomatis.length, 1);
  assert.equal(otomatis[0].nominal, 120000);
  // Transaksi manual tidak ikut berubah.
  const manual = naik.keuanganTransaksi["2026-12-07"].find((t) => t.id === "manual-1");
  assert.equal(manual.nominal, 50000);

  const ulang = buatTransaksiRutin({
    sumberList: sumberNaik,
    dompetList: DEFAULT_DOMPET,
    kategoriList: DEFAULT_KATEGORI,
    keuanganTransaksi: naik.keuanganTransaksi,
    sampaiTanggal: "2026-12-14",
    kunciDibuat: naik.kunciDibuat,
  });
  assert.equal(ulang.jumlah, 0);
  assert.equal(ulang.berubah, false);
});

test("transaksi rutin dobel dirapikan walau daftar kunci hilang", () => {
  const sumber = [
    { id: "gaji_senin", nama: "Gaji Senin", nominal: 90000, periode: "mingguan", hari: 1, walletId: "gaji_harian", mulai: "2026-12-01" },
  ];
  const trxOtomatis = {
    id: "trx_1",
    jenis: "masuk",
    kategoriId: "kat_gaji_senin",
    nominal: 90000,
    walletId: "gaji_harian",
    sumberId: "gaji_senin",
    tanggalRutin: "2026-12-07",
    otomatis: true,
  };
  const hasil = buatTransaksiRutin({
    sumberList: sumber,
    dompetList: DEFAULT_DOMPET,
    kategoriList: DEFAULT_KATEGORI,
    keuanganTransaksi: {
      "2026-12-07": [trxOtomatis, { ...trxOtomatis, id: "trx_2" }],
    },
    sampaiTanggal: "2026-12-07",
    kunciDibuat: [], // kunci hilang
  });
  assert.equal(hasil.jumlahDuplikatDihapus, 1);
  assert.equal(hasil.jumlah, 0); // tidak membuat transaksi baru
  assert.equal(hasil.keuanganTransaksi["2026-12-07"].length, 1);
  assert.ok(hasil.kunciDibuat.includes("gaji_senin|2026-12-07"));
});

test("transaksi rutin yang diedit manual tidak ditimpa saat sumber diedit", () => {
  const sumber = [
    { id: "gaji_senin", nama: "Gaji Senin", nominal: 150000, periode: "mingguan", hari: 1, walletId: "gaji_harian", mulai: "2026-12-01" },
  ];
  const trxManualEdit = {
    id: "trx_1",
    jenis: "masuk",
    kategoriId: "kat_gaji_senin",
    nominal: 100000,
    walletId: "gaji_harian",
    sumberId: "gaji_senin",
    tanggalRutin: "2026-12-07",
    otomatis: true,
    dieditManual: true,
  };
  const hasil = buatTransaksiRutin({
    sumberList: sumber,
    dompetList: DEFAULT_DOMPET,
    kategoriList: DEFAULT_KATEGORI,
    keuanganTransaksi: { "2026-12-07": [trxManualEdit] },
    sampaiTanggal: "2026-12-07",
    kunciDibuat: ["gaji_senin|2026-12-07"],
  });
  assert.equal(hasil.jumlah, 0);
  assert.equal(hasil.keuanganTransaksi["2026-12-07"][0].nominal, 100000);
});

test("ubah jadwal sumber memindah tanggal mulai ke hari ini supaya tidak dobel", () => {
  const lama = { id: "gaji_senin", nama: "Gaji Senin", nominal: 90000, periode: "mingguan", hari: 1, mulai: "2026-12-01" };
  const baru = { ...lama, hari: 2 };
  assert.equal(jadwalSumberBerubah(lama, baru), true);
  assert.equal(jadwalSumberBerubah(lama, { ...lama, nominal: 120000 }), false);
  assert.equal(mulaiSumberSetelahEdit(lama, baru, "2026-12-01", "2026-12-16"), "2026-12-16");
  // Tanggal mulai yang sengaja dipilih user tetap dipakai.
  assert.equal(mulaiSumberSetelahEdit(lama, baru, "2026-12-10", "2026-12-16"), "2026-12-10");
  // Edit nominal tidak mengubah tanggal mulai.
  assert.equal(mulaiSumberSetelahEdit(lama, { ...lama, nominal: 120000 }, "2026-12-01", "2026-12-16"), "2026-12-01");
});

test("sumber pemasukan lama dilengkapi jadwal dan tanggal mulai", () => {
  const hasil = lengkapiSumberPemasukan(
    [
      { id: "gaji_senin", nama: "Gaji Senin", nominal: 90000, hari: 1 },
      { id: "gaji_25", nama: "Gaji Tanggal 25", nominal: 2000000, tanggal: 25 },
    ],
    DEFAULT_DOMPET,
    "2026-12-16"
  );
  assert.equal(hasil.berubah, true);
  assert.equal(hasil.sumberList[0].periode, "mingguan");
  assert.equal(hasil.sumberList[0].mulai, "2026-12-16");
  assert.equal(hasil.sumberList[1].periode, "bulanan");
  assert.equal(hasil.sumberList[1].tanggal, 25);
  assert.equal(hasil.sumberList[1].hari, undefined);
});

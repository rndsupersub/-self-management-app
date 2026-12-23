// tests/pakaiTabungan.test.mjs
// Tes aturan "Pakai Tabungan": uang keluar dari dompet target tanpa mengubah
// cash, saldo target berkurang, dan pemakaian tidak boleh melebihi saldo.
// Jalankan:
//   node --test tests/pakaiTabungan.test.mjs

import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_KATEGORI_BARU,
  cekPakaiTabungan,
  daftarKategori,
  deriveWalletId,
  hitungCash,
  hitungPemakaianWallet,
  hitungPengeluaranBulanIni,
  hitungProgressGoal,
  hitungSaldoWallet,
  saldoTabunganTersedia,
} from "../lib/keuanganData.js";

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

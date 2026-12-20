import test from "node:test";
import assert from "node:assert/strict";
import {
  PERAN_PENGGUNA,
  TEMPLATE_SUMBER_PER_PERAN,
  TEMPLATE_KATEGORI_PER_PERAN,
  TEMPLATE_SECTIONS_PER_PERAN,
  cariPeran,
  templateKategoriPeran,
  templatePekerjaanPeran,
} from "../lib/peranPengguna.js";
import {
  TAB_PER_PERAN,
  TAB_REGISTRY,
  DAFTAR_PUSTAKA,
  defaultTabIds,
  statusTabBrand,
  tabTampilUntukBrand,
  normalisasiTabConfig,
  normalisasiKolom,
  tambahTabPustaka,
  lepasTabPustaka,
  sembunyikanTab,
  tampilkanTab,
  aturUrutanTab,
  buatTabCustom,
  hapusTabCustom,
  papanAwal,
  normalisasiPapan,
  parseCsvTabel,
  csvDariTabel,
  hitungArusKas,
  hitungSisaTagihan,
  hitungSelisihRekonsiliasi,
  hitungCapaian,
  hitungTabDaftar,
} from "../lib/tabPekerjaan.js";

test("peran Wirausaha sudah hilang sampai ke akar", () => {
  assert.equal(cariPeran("wirausaha"), null);
  assert.equal(PERAN_PENGGUNA.some((p) => p.id === "wirausaha"), false);
  for (const [nama, daftar] of Object.entries(TAB_PER_PERAN)) {
    assert.notEqual(nama, "wirausaha");
    assert.equal(JSON.stringify(daftar).includes("wirausaha"), false);
  }
  assert.equal("wirausaha" in TEMPLATE_SUMBER_PER_PERAN, false);
  assert.equal("wirausaha" in TEMPLATE_KATEGORI_PER_PERAN, false);
  assert.equal("wirausaha" in TEMPLATE_SECTIONS_PER_PERAN, false);
});

test("setiap peran punya daftar tab dan semua id ada di registry", () => {
  for (const peran of PERAN_PENGGUNA) {
    const daftar = TAB_PER_PERAN[peran.id];
    assert.ok(Array.isArray(daftar) && daftar.length > 0, `${peran.id} harus punya tab`);
    for (const id of daftar) {
      assert.ok(TAB_REGISTRY[id], `${peran.id}: tab ${id} tidak dikenal`);
    }
    assert.ok(daftar.includes("kalender"), `${peran.id}: harus ada Kalender`);
    assert.ok(daftar.includes("evaluasi"), `${peran.id}: harus ada Evaluasi`);
  }
  assert.equal(Object.keys(TAB_PER_PERAN).length, PERAN_PENGGUNA.length);
});

test("R&D tidak berubah, peran lain tidak dapat tab R&D secara bawaan", () => {
  assert.deepEqual(defaultTabIds("profesional"), [
    "kalender", "vendor", "laporan", "evaluasi", "ide", "buku",
  ]);
  assert.deepEqual(defaultTabIds("", true), defaultTabIds("profesional"));
  // Akun non-R&D tanpa peran tidak lagi jatuh ke susunan R&D.
  assert.deepEqual(defaultTabIds(""), ["kalender", "evaluasi"]);
  assert.deepEqual(defaultTabIds("", false), ["kalender", "evaluasi"]);
  assert.deepEqual(defaultTabIds("teknisi", false), defaultTabIds("teknisi"));
  assert.deepEqual(defaultTabIds(undefined, false), ["kalender", "evaluasi"]);
  for (const peran of PERAN_PENGGUNA.filter((p) => p.id !== "profesional")) {
    const ids = defaultTabIds(peran.id);
    assert.ok(ids.includes("kalender") && ids.includes("evaluasi"));
    for (const khusus of ["vendor", "ide", "buku", "laporan"]) {
      assert.equal(ids.includes(khusus), false, `${peran.id}: ${khusus} hanya untuk R&D`);
    }
  }
  assert.deepEqual(defaultTabIds("akuntansi"), [
    "kalender", "arus-kas", "akun", "forecast", "tagihan", "rekonsiliasi", "pajak", "dokumen-akuntansi", "evaluasi",
  ]);
  assert.deepEqual(defaultTabIds("teknisi"), ["kalender", "kunjungan", "work-order", "material", "absensi", "evaluasi"]);
  assert.deepEqual(defaultTabIds("k3"), ["kalender", "insiden", "inspeksi", "checklist-apd", "sertifikat", "evaluasi"]);
  assert.deepEqual(defaultTabIds("general-manager"), ["kalender", "kpi", "anggaran", "risiko", "keputusan", "ringkasan-tim", "evaluasi"]);
  assert.deepEqual(defaultTabIds("content-creator"), ["kalender", "kalender-konten", "gudang-ide", "aset-konten", "performa-konten", "evaluasi"]);
  assert.deepEqual(defaultTabIds("lainnya"), ["kalender", "evaluasi"]);

  for (const peranId of Object.keys(TAB_PER_PERAN)) {
    for (const id of defaultTabIds(peranId)) {
      const def = TAB_REGISTRY[id];
      assert.ok(def, `${peranId}: ${id} tidak ada`);
      if (def.bentuk === "daftar") {
        assert.ok(Array.isArray(def.kolom) && def.kolom.length > 0, `${peranId}: ${id} harus punya kolom`);
        for (const kolom of def.kolom) {
          assert.ok(kolom.id && kolom.nama && kolom.tipe, `${peranId}: kolom ${id} belum lengkap`);
        }
      }
    }
  }
  for (const id of ["arus-kas", "forecast", "tagihan", "work-order", "material", "absensi", "inspeksi", "pengiriman", "insiden", "kpi", "tugas", "program", "kalender-konten"]) {
    assert.equal(TAB_REGISTRY[id].siap, true, `${id} harus siap`);
    assert.equal(TAB_REGISTRY[id].komponen, "daftar");
  }
});

test("peran lama yang tidak dikenal tidak mendapat tab R&D", () => {
  assert.deepEqual(defaultTabIds("wirausaha"), ["kalender", "evaluasi"]);
});

test("Arus Kas: saldo berjalan dan total masuk/keluar per bulan dihitung otomatis", () => {
  const baris = [
    { id: "a", nilai: { tanggal: "2026-12-05", jenis: "Keluar", jumlah: 200000 } },
    { id: "b", nilai: { tanggal: "2026-12-01", jenis: "Masuk", jumlah: 500000 } },
    { id: "c", nilai: { tanggal: "2027-01-02", jenis: "Masuk", jumlah: 100000 } },
    { id: "d", nilai: { tanggal: "2027-01-03", jenis: "Keluar", jumlah: 50000 } },
  ];
  const h = hitungArusKas(baris);
  assert.equal(h.masuk, 600000);
  assert.equal(h.keluar, 250000);
  assert.equal(h.saldo, 350000);
  assert.equal(h.nilai.b.saldo, 500000);
  assert.equal(h.nilai.a.saldo, 300000);
  assert.equal(h.nilai.c.saldo, 400000);
  assert.equal(h.nilai.d.saldo, 350000);
  assert.deepEqual(h.bulanan, [
    { bulan: "2026-12", masuk: 500000, keluar: 200000, penyesuaian: 0, selisih: 300000, saldoAkhir: 300000 },
    { bulan: "2027-01", masuk: 100000, keluar: 50000, penyesuaian: 0, selisih: 50000, saldoAkhir: 350000 },
  ]);
  assert.equal(h.adaAkun, false);
  assert.equal(hitungTabDaftar(TAB_REGISTRY["arus-kas"], baris).catatan.length, 1);
  assert.equal(TAB_REGISTRY["arus-kas"].kolom.find((k) => k.id === "saldo").otomatis, true);
  const ui = hitungTabDaftar(TAB_REGISTRY["arus-kas"], baris);
  assert.equal(ui.kartu.length, 3);
  assert.equal(ui.bulanan[0].label, "Des 2026");
});

test("Tagihan: sisa dihitung otomatis dari jumlah dikurangi sudah dibayar", () => {
  const baris = [
    { id: "a", nilai: { jenis: "Tagihan", jumlah: 1000000, dibayar: 400000 } },
    { id: "b", nilai: { jenis: "Hutang", jumlah: 500000, dibayar: 700000 } },
    { id: "c", nilai: { jenis: "Tagihan", jumlah: 300000 } },
  ];
  const h = hitungSisaTagihan(baris);
  assert.equal(h.nilai.a.sisa, 600000);
  assert.equal(h.nilai.b.sisa, 0);
  assert.equal(h.nilai.c.sisa, 300000);
  assert.equal(h.totalTagihan, 1300000);
  assert.equal(h.totalHutang, 500000);
  assert.equal(h.totalDibayar, 900000);
  assert.equal(h.totalSisa, 900000);
  assert.equal(TAB_REGISTRY.tagihan.kolom.find((k) => k.id === "sisa").otomatis, true);
  const ui = hitungTabDaftar(TAB_REGISTRY.tagihan, baris);
  assert.equal(ui.kartu.length, 4);
});

test("Capaian: persentase dihitung otomatis dari hasil dibagi target", () => {
  const baris = [
    { id: "a", nilai: { target: 100, hasil: 80 } },
    { id: "b", nilai: { target: 200, hasil: 250 } },
    { id: "c", nilai: { target: 0, hasil: 50 } },
    { id: "d", nilai: { target: 100 } },
  ];
  const h = hitungCapaian(baris);
  assert.equal(h.nilai.a.capaian, 80);
  assert.equal(h.nilai.b.capaian, 125);
  assert.equal(h.nilai.c, undefined);
  assert.equal(h.nilai.d, undefined);
  assert.equal(h.rata, 102.5);
  assert.equal(h.tercapai, 1);
  assert.equal(h.jumlah, 2);
  for (const id of ["target-hasil", "kpi"]) {
    assert.equal(TAB_REGISTRY[id].kolom.find((k) => k.id === "capaian").otomatis, true);
    assert.equal(hitungTabDaftar(TAB_REGISTRY[id], baris).jenis, "capaian");
  }
});

test("susunan tab menghormati sembunyi dan urutan", () => {
  let cfg = normalisasiTabConfig({});
  assert.deepEqual(tabTampilUntukBrand({ peran: "profesional", tabConfig: cfg }).map((t) => t.id), [
    "kalender", "vendor", "laporan", "evaluasi", "ide", "buku",
  ]);

  cfg = sembunyikanTab(cfg, "vendor");
  const tampil = tabTampilUntukBrand({ peran: "profesional", tabConfig: cfg });
  assert.equal(tampil.some((t) => t.id === "vendor"), false);
  assert.equal(statusTabBrand({ peran: "profesional", tabConfig: cfg }).tersembunyi[0].id, "vendor");

  cfg = aturUrutanTab(cfg, ["buku", "kalender"]);
  const urut = tabTampilUntukBrand({ peran: "profesional", tabConfig: cfg }).map((t) => t.id);
  assert.equal(urut[0], "buku");
  assert.equal(urut.includes("vendor"), false);

  cfg = tampilkanTab(cfg, "vendor");
  assert.ok(tabTampilUntukBrand({ peran: "profesional", tabConfig: cfg }).some((t) => t.id === "vendor"));
});

test("pustaka bisa ditambah dan dilepas tanpa mengubah tab lain", () => {
  let cfg = tambahTabPustaka({}, "pipeline");
  cfg = tambahTabPustaka(cfg, "bmc");
  const ids = tabTampilUntukBrand({ peran: "akuntansi", tabConfig: cfg }).map((t) => t.id);
  assert.deepEqual(ids, [
    "kalender", "arus-kas", "akun", "forecast", "tagihan", "rekonsiliasi", "pajak", "dokumen-akuntansi", "evaluasi", "pipeline", "bmc",
  ]);
  const pipeline = tabTampilUntukBrand({ peran: "akuntansi", tabConfig: cfg }).find((t) => t.id === "pipeline");
  assert.equal(pipeline.bentuk, "daftar");
  assert.ok(pipeline.kolom.length > 0);

  cfg = lepasTabPustaka(cfg, "pipeline");
  assert.deepEqual(tabTampilUntukBrand({ peran: "akuntansi", tabConfig: cfg }).map((t) => t.id), [
    "kalender", "arus-kas", "akun", "forecast", "tagihan", "rekonsiliasi", "pajak", "dokumen-akuntansi", "evaluasi", "bmc",
  ]);
  // Lainnya bisa memilih tab R&D dari pustaka.
  const lainnya = tabTampilUntukBrand({ peran: "lainnya", tabConfig: tambahTabPustaka({}, "vendor") });
  assert.ok(lainnya.some((t) => t.id === "vendor"));
  assert.ok(DAFTAR_PUSTAKA.some((t) => t.id === "ide"));
  assert.ok(DAFTAR_PUSTAKA.some((t) => t.id === "bmc"));
});

test("tab daftar buatan sendiri: validasi, simpan, dan hapus", () => {
  const gagalNama = buatTabCustom({}, { nama: "  ", bentuk: "daftar", kolom: [{ nama: "A" }] });
  assert.equal(gagalNama.ok, false);
  const gagalKolom = buatTabCustom({}, { nama: "Aset", bentuk: "daftar", kolom: [{ nama: "" }] });
  assert.equal(gagalKolom.ok, false);

  const hasil = buatTabCustom({}, {
    id: "tab_aset",
    nama: "Aset Tetap",
    bentuk: "daftar",
    kolom: [
      { nama: "Nama aset", tipe: "teks", wajib: true },
      { nama: "Harga beli", tipe: "angka" },
      { nama: "Jenis", tipe: "pilihan", opsi: "Laptop, Mesin, Kendaraan" },
    ],
    ringkasan: { kolomId: "k2", mode: "total" },
  });
  assert.equal(hasil.ok, true);
  assert.equal(hasil.tab.id, "tab_aset");
  assert.equal(hasil.tab.kolom.length, 3);
  assert.deepEqual(hasil.tab.kolom[2].opsi, ["Laptop", "Mesin", "Kendaraan"]);
  assert.deepEqual(hasil.tab.ringkasan, { kolomId: "k2", mode: "total" });

  const tampil = tabTampilUntukBrand({ peran: "lainnya", tabConfig: hasil.config });
  assert.ok(tampil.some((t) => t.id === "tab_aset" && t.label === "Aset Tetap" && t.komponen === "daftar"));

  const kosong = hapusTabCustom(hasil.config, "tab_aset");
  assert.equal(tabTampilUntukBrand({ peran: "lainnya", tabConfig: kosong }).some((t) => t.id === "tab_aset"), false);
  assert.equal(tampil.some((t) => t.id === "tab_aset"), true);
});

test("tab papan dan template awal", () => {
  const papan = buatTabCustom({}, { id: "tab_ide", nama: "Ide", bentuk: "papan", template: "bmc" });
  assert.equal(papan.ok, true);
  assert.equal(papan.tab.template, "bmc");
  assert.equal(papan.tab.bentuk, "papan");
  assert.equal(papanAwal("bmc").nodes.length, 9);
  assert.equal(papanAwal("swot").nodes.length, 4);
  assert.equal(papanAwal("mindmap").nodes.length, 5);
  assert.equal(papanAwal("mindmap").links.length, 4);
  assert.equal(papanAwal("ide-bisnis").nodes.length, 5);
  assert.deepEqual(papanAwal("kosong"), { nodes: [], links: [] });
  assert.deepEqual(papanAwal("ngawur"), { nodes: [], links: [] });

  const awal = normalisasiPapan(null, "swot");
  assert.equal(awal.nodes.length, 4);
  const simpan = {
    nodes: [{ id: "n1", judul: "A", isi: "", x: 2000, y: -5, warna: "ngawur" }],
    links: [{ dari: "n1", ke: "n9" }],
  };
  const rapi = normalisasiPapan(simpan, "swot");
  assert.equal(rapi.nodes.length, 1);
  assert.equal(rapi.nodes[0].x, 1200 - 220);
  assert.equal(rapi.nodes[0].y, 0);
  assert.equal(rapi.nodes[0].warna, "biru");
  assert.equal(rapi.links.length, 0);

  const target = "n2";
  const withLinks = normalisasiPapan({
    nodes: [
      { id: "n1", judul: "A", x: 0, y: 0 },
      { id: "n2", judul: "B", x: 400, y: 0 },
    ],
    links: [{ dari: "n1", ke: target }, { dari: "n1", ke: "n1" }],
  });
  assert.equal(withLinks.links.length, 1);
});

test("normalisasi kolom dan config tahan data rusak", () => {
  assert.deepEqual(normalisasiTabConfig(null), { urutan: [], sembunyi: [], tambahan: [], custom: [] });
  assert.deepEqual(
    normalisasiTabConfig({ urutan: ["a", "a", 3], sembunyi: "x", tambahan: ["b"], custom: [null, { id: "t1", nama: "T" }] }),
    {
      urutan: ["a"],
      sembunyi: [],
      tambahan: ["b"],
      custom: [{ id: "t1", nama: "T", bentuk: "daftar", kolom: [], ringkasan: null, template: "", dibuat: "" }],
    }
  );
  const kolom = normalisasiKolom([
    { id: "sama", nama: "A", tipe: "angka" },
    { id: "sama", nama: "B", tipe: "ngawur" },
    { nama: "C", tipe: "pilihan", opsi: [] },
  ]);
  assert.equal(kolom.length, 3);
  assert.equal(kolom[1].id === "sama", false);
  assert.equal(kolom[1].tipe, "teks");
  assert.deepEqual(kolom[2].opsi, ["Ya", "Tidak"]);
});

test("impor dan ekspor CSV tab daftar", () => {
  const kolom = [
    { id: "nama", nama: "Nama aset", tipe: "teks", wajib: true },
    { id: "harga", nama: "Harga beli", tipe: "angka" },
    { id: "aktif", nama: "Aktif", tipe: "centang" },
  ];
  const csv = "Nama aset;Harga beli;Aktif\nLaptop;1.500.000;Ya\nMeja;750000;tidak\n;100;Ya";
  const hasil = parseCsvTabel(kolom, csv);
  assert.equal(hasil.ok, true);
  assert.equal(hasil.rows.length, 2);
  assert.equal(hasil.rows[0].nilai.nama, "Laptop");
  assert.equal(hasil.rows[0].nilai.harga, 1500000);
  assert.equal(hasil.rows[0].nilai.aktif, true);
  assert.equal(hasil.rows[1].nilai.aktif, false);

  assert.equal(parseCsvTabel(kolom, "").ok, false);
  assert.equal(parseCsvTabel(kolom, "Salah;Kolom\na;b").ok, false);
  assert.equal(parseCsvTabel(kolom, "Nama aset;Harga beli;Aktif\n;10;Ya").ok, false);

  const keluar = csvDariTabel(kolom, hasil.rows);
  assert.ok(keluar.startsWith("Nama aset,Harga beli,Aktif"));
  assert.ok(keluar.includes("Laptop,1500000,Ya"));
  assert.ok(keluar.includes("Meja,750000,Tidak"));
  assert.equal(parseCsvTabel(kolom, keluar).rows.length, 2);
});

test("Arus Kas per akun: saldo awal, tanggal mulai catat, dan penyesuaian", () => {
  const akun = [
    { id: "ak1", nilai: { nama: "BCA", jenis: "Bank", saldo_awal: 10000000, mulai: "2026-01-01" } },
    { id: "ak2", nilai: { nama: "Kas", jenis: "Kas", saldo_awal: 500000 } },
  ];
  const baris = [
    { id: "a", nilai: { tanggal: "2026-01-05", jenis: "Masuk", jumlah: 2000000, akun: "BCA" } },
    { id: "b", nilai: { tanggal: "2026-01-07", jenis: "Keluar", jumlah: 500000, akun: "BCA" } },
    { id: "c", nilai: { tanggal: "2025-12-20", jenis: "Masuk", jumlah: 999999, akun: "BCA" } },
    { id: "d", nilai: { tanggal: "2026-01-08", jenis: "Penyesuaian", jumlah: -100000, akun: "BCA" } },
    { id: "e", nilai: { tanggal: "2026-01-09", jenis: "Masuk", jumlah: 250000, akun: "Kas" } },
  ];
  const h = hitungArusKas(baris, {}, akun);
  assert.equal(h.adaAkun, true);
  assert.equal(h.nilai.a.saldo, 12000000);
  assert.equal(h.nilai.b.saldo, 11500000);
  assert.equal(h.nilai.c.saldo, 10000000);
  assert.equal(h.nilai.d.saldo, 11400000);
  assert.equal(h.nilai.e.saldo, 750000);
  assert.equal(h.saldoAwalTotal, 10500000);
  assert.equal(h.masuk, 2250000);
  assert.equal(h.keluar, 500000);
  assert.equal(h.penyesuaian, -100000);
  assert.equal(h.saldo, 10500000 + 2250000 - 500000 - 100000);
  const bca = h.saldoAkun.find((x) => x.nama === "BCA");
  const kas = h.saldoAkun.find((x) => x.nama === "Kas");
  assert.equal(bca.saldo, 11400000);
  assert.equal(kas.saldo, 750000);
  assert.equal(h.bulanan.length, 1);
  assert.equal(h.bulanan[0].bulan, "2026-01");
  assert.equal(h.bulanan[0].saldoAkhir, 10500000 + 2250000 - 500000 - 100000);

  const ui = hitungTabDaftar(TAB_REGISTRY["arus-kas"], baris, { akun });
  assert.equal(ui.kartu.length, 4);
  assert.equal(ui.barisAkun.length, 2);
  assert.equal(ui.catatan.length, 0);
  assert.equal(ui.adaPenyesuaian, true);
  assert.equal(TAB_REGISTRY["arus-kas"].kolom.find((k) => k.id === "jenis").opsi.includes("Penyesuaian"), true);
  assert.equal(TAB_REGISTRY["arus-kas"].kolom.find((k) => k.id === "akun").opsiDari, "akun");
});

test("Tagihan: pembayaran masuk mengurangi sisa dan mengubah status otomatis", () => {
  const baris = [
    { id: "a", nilai: { jenis: "Tagihan", jumlah: 1000000 }, bayar: [{ id: "p1", tanggal: "2026-01-05", jumlah: 400000, akun: "BCA" }] },
    { id: "b", nilai: { jenis: "Hutang", jumlah: 500000 }, bayar: [{ id: "p2", jumlah: 500000 }] },
    { id: "c", nilai: { jenis: "Tagihan", jumlah: 300000 } },
  ];
  const h = hitungSisaTagihan(baris);
  assert.equal(h.nilai.a.dibayar, 400000);
  assert.equal(h.nilai.a.sisa, 600000);
  assert.equal(h.nilai.a.status, "Sebagian");
  assert.equal(h.nilai.b.dibayar, 500000);
  assert.equal(h.nilai.b.sisa, 0);
  assert.equal(h.nilai.b.status, "Lunas");
  assert.equal(h.nilai.c.status, "Belum");
  const def = TAB_REGISTRY.tagihan;
  assert.equal(def.kolom.find((k) => k.id === "status").otomatis, true);
  assert.equal(def.kolom.find((k) => k.id === "dibayar").otomatis, true);
});

test("Rekonsiliasi: selisih dihitung otomatis dari saldo buku dikurangi saldo bank", () => {
  const baris = [
    { id: "a", nilai: { saldo_buku: 1000000, saldo_bank: 900000 } },
    { id: "b", nilai: { saldo_buku: 500000, saldo_bank: 500000 } },
    { id: "c", nilai: { catatan: "kosong" } },
  ];
  const h = hitungSelisihRekonsiliasi(baris);
  assert.equal(h.nilai.a.selisih, 100000);
  assert.equal(h.nilai.b.selisih, 0);
  assert.equal(h.nilai.c, undefined);
  assert.equal(h.dicek, 2);
  assert.equal(h.beres, 1);
  assert.equal(h.belum, 1);
  const ui = hitungTabDaftar(TAB_REGISTRY.rekonsiliasi, baris);
  assert.equal(ui.jenis, "selisih");
  assert.equal(ui.kartu.length, 3);
});

test("Tab Akun: total saldo semua akun dan saldo per akun dihitung dari Arus Kas", () => {
  const akun = [
    { id: "ak1", nilai: { nama: "BCA", jenis: "Bank", saldo_awal: 1000000 } },
    { id: "ak2", nilai: { nama: "Kas", jenis: "Kas", saldo_awal: 200000 } },
  ];
  const arus = [
    { id: "t1", nilai: { tanggal: "2026-01-02", jenis: "Masuk", jumlah: 300000, akun: "BCA" } },
    { id: "t2", nilai: { tanggal: "2026-01-03", jenis: "Keluar", jumlah: 100000, akun: "Kas" } },
  ];
  assert.equal(TAB_REGISTRY.akun.siap, true);
  assert.equal(TAB_REGISTRY.akun.bentuk, "daftar");
  assert.ok(DAFTAR_PUSTAKA.some((t) => t.id === "akun"));
  const ui = hitungTabDaftar(TAB_REGISTRY.akun, akun, { "arus-kas": arus });
  assert.equal(ui.jenis, "akun");
  assert.equal(ui.kartu[0].nilai, 1400000);
  assert.equal(ui.barisAkun.find((a) => a.nama === "BCA").saldo, 1300000);
  assert.equal(ui.barisAkun.find((a) => a.nama === "Kas").saldo, 100000);
});

test("template peran tetap jalan tanpa Wirausaha", () => {
  for (const peran of PERAN_PENGGUNA) {
    const { sections, sumberList } = templatePekerjaanPeran(peran.id);
    assert.ok(sections.length > 0);
    assert.ok(sumberList.length > 0);
    assert.ok(templateKategoriPeran(peran.id).length > 0);
  }
});

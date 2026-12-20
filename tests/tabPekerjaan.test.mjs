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
  for (const peran of PERAN_PENGGUNA.filter((p) => p.id !== "profesional")) {
    const ids = defaultTabIds(peran.id);
    assert.ok(ids.includes("kalender") && ids.includes("evaluasi"));
    for (const khusus of ["vendor", "ide", "buku", "laporan"]) {
      assert.equal(ids.includes(khusus), false, `${peran.id}: ${khusus} hanya untuk R&D`);
    }
  }
  // Tab peran yang belum siap (tahap berikutnya) tidak ditampilkan dulu.
  assert.deepEqual(defaultTabIds("akuntansi"), ["kalender", "evaluasi"]);
  assert.deepEqual(defaultTabIds("lainnya"), ["kalender", "evaluasi"]);
  assert.ok(TAB_PER_PERAN.akuntansi.includes("arus-kas"));
  assert.ok(TAB_PER_PERAN["general-manager"].includes("ringkasan-tim"));
});

test("peran lama yang tidak dikenal tidak mendapat tab R&D", () => {
  assert.deepEqual(defaultTabIds("wirausaha"), ["kalender", "evaluasi"]);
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
  assert.deepEqual(ids, ["kalender", "evaluasi", "pipeline", "bmc"]);
  const pipeline = tabTampilUntukBrand({ peran: "akuntansi", tabConfig: cfg }).find((t) => t.id === "pipeline");
  assert.equal(pipeline.bentuk, "daftar");
  assert.ok(pipeline.kolom.length > 0);

  cfg = lepasTabPustaka(cfg, "pipeline");
  assert.deepEqual(tabTampilUntukBrand({ peran: "akuntansi", tabConfig: cfg }).map((t) => t.id), [
    "kalender", "evaluasi", "bmc",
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

  const tampil = tabTampilUntukBrand({ peran: "akuntansi", tabConfig: hasil.config });
  assert.ok(tampil.some((t) => t.id === "tab_aset" && t.label === "Aset Tetap" && t.komponen === "daftar"));

  const kosong = hapusTabCustom(hasil.config, "tab_aset");
  assert.equal(tabTampilUntukBrand({ peran: "akuntansi", tabConfig: kosong }).some((t) => t.id === "tab_aset"), false);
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

test("template peran tetap jalan tanpa Wirausaha", () => {
  for (const peran of PERAN_PENGGUNA) {
    const { sections, sumberList } = templatePekerjaanPeran(peran.id);
    assert.ok(sections.length > 0);
    assert.ok(sumberList.length > 0);
    assert.ok(templateKategoriPeran(peran.id).length > 0);
  }
});

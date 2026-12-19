import test from "node:test";
import assert from "node:assert/strict";
import {
  PERAN_PENGGUNA,
  bagianTemplatePeranKurang,
  gantiKategoriRndLama,
  gantiTemplateRndLama,
  kategoriPeranSetelahGanti,
  lengkapiSectionDariTemplate,
  templateKategoriPeran,
  templatePekerjaanPeran,
} from "../lib/peranPengguna.js";
import { normalisasiKategoriKegiatanList } from "../lib/pekerjaanData.js";
import {
  normalisasiTipeSection,
  parseAlur,
  parseTabel,
  teksTabel,
  itemCukup,
  itemDariDraft,
} from "../lib/sectionData.js";

const tipeValid = new Set(["teks", "daftar", "file", "gambar", "tabel", "kalender", "diagram"]);

test("setiap peran punya template section yang berisi", () => {
  for (const peran of PERAN_PENGGUNA) {
    const { sections, sumberList } = templatePekerjaanPeran(peran.id);
    assert.ok(sections.length > 0, `${peran.id} harus punya section`);
    assert.ok(sumberList.length > 0, `${peran.id} harus punya sumber`);
    for (const s of sections) {
      assert.ok(s.id && s.label, `${peran.id}: section harus punya id dan label`);
      assert.ok(tipeValid.has(s.tipe), `${peran.id}: tipe section tidak valid`);
    }
    for (const s of sumberList) {
      assert.ok(s.id && s.label, `${peran.id}: sumber harus punya id dan label`);
      assert.equal("tipe" in s, false, `${peran.id}: sumber tidak boleh punya tipe section`);
    }
    if (!["profesional", "lainnya"].includes(peran.id)) {
      assert.ok(sections.every((s) => Array.isArray(s.contoh) && s.contoh.length > 0), `${peran.id}: contoh belum ada`);
      assert.ok(sections.some((s) => s.tipe !== "teks"), `${peran.id}: belum ada tipe section lanjutan`);
    }
  }
});

test("setiap peran punya kategori kalender sendiri tanpa duplikat dan tanpa Vendor", () => {
  for (const peran of PERAN_PENGGUNA) {
    const kategori = templateKategoriPeran(peran.id);
    assert.ok(kategori.length > 0, `${peran.id} harus punya kategori`);
    const id = kategori.map((k) => k.id);
    const label = kategori.map((k) => k.label.toLowerCase());
    assert.equal(new Set(id).size, id.length, `${peran.id}: id kategori dobel`);
    assert.equal(new Set(label).size, label.length, `${peran.id}: label kategori dobel`);
    assert.ok(kategori.every((k) => k.id && k.label && k.warna), `${peran.id}: kategori belum lengkap`);
    if (peran.id !== "profesional") {
      assert.equal(kategori.some((k) => k.label.toLowerCase() === "vendor"), false, `${peran.id}: Vendor tidak boleh ada`);
    }
    assert.ok(kategori.filter((k) => k.label.toLowerCase() === "pembayaran").length <= 1, `${peran.id}: Pembayaran dobel`);
  }
});

test("K3 dan Akuntansi memakai kategori perannya, bukan kategori R&D", () => {
  const k3 = templateKategoriPeran("k3").map((k) => k.label);
  assert.ok(k3.includes("Inspeksi") && k3.includes("APD") && k3.includes("Insiden"));
  assert.equal(k3.includes("Vendor"), false);
  assert.equal(k3.includes("Pembayaran"), false);
  const akun = templateKategoriPeran("akuntansi").map((k) => k.label);
  assert.ok(akun.includes("Arus kas") && akun.includes("Pajak"));
  assert.equal(akun.includes("Vendor"), false);
});

test("kategori peran Lainnya digabung tanpa duplikat", () => {
  const kategori = templateKategoriPeran("lainnya", ["k3", "akuntansi", "profesional"]);
  const id = kategori.map((k) => k.id);
  const label = kategori.map((k) => k.label.toLowerCase());
  assert.equal(new Set(id).size, id.length);
  assert.equal(new Set(label).size, label.length);
  assert.ok(label.includes("apd") && label.includes("arus kas") && label.includes("analisis"));
  const netral = templateKategoriPeran("lainnya");
  assert.deepEqual(netral.map((k) => k.label), ["Umum", "Lainnya"]);
});

test("kategori akun lama R&D diganti untuk peran lain dan kategori kustom aman", () => {
  const lama = [
    { id: "analisis", label: "Analisis", warna: "green", customHex: "" },
    { id: "design", label: "Design", warna: "purple", customHex: "" },
    { id: "vendor", label: "Vendor", warna: "gray", customHex: "" },
    { id: "rapat", label: "Rapat", warna: "blue", customHex: "" },
    { id: "pembayaran", label: "Pembayaran", warna: "yellow", customHex: "" },
    { id: "lainnya", label: "Lainnya", warna: "orange", customHex: "" },
  ];
  assert.equal(gantiKategoriRndLama({ peran: "k3", kategoriPekerjaanList: lama }), true);
  assert.equal(gantiKategoriRndLama({ peran: "profesional", kategoriPekerjaanList: lama }), false);
  assert.equal(gantiKategoriRndLama({ peran: "k3", kategoriPekerjaanList: [{ id: "analisis", label: "Analisis saya" }] }), false);

  const hasil = kategoriPeranSetelahGanti(lama, "profesional", [], "k3", []);
  assert.ok(hasil.some((k) => k.label === "Inspeksi"));
  assert.equal(hasil.some((k) => k.label === "Vendor"), false);
  assert.equal(hasil.some((k) => k.label === "Pembayaran"), false);

  const denganCustom = [...lama, { id: "custom_saya", label: "Kategori saya", warna: "pink", customHex: "" }];
  const hasilCustom = kategoriPeranSetelahGanti(denganCustom, "profesional", [], "akuntansi", []);
  assert.ok(hasilCustom.some((k) => k.id === "custom_saya" && k.label === "Kategori saya"));
  assert.ok(hasilCustom.some((k) => k.label === "Arus kas"));
  assert.equal(hasilCustom.some((k) => k.label === "Vendor"), false);
  const rapi = normalisasiKategoriKegiatanList(hasilCustom);
  assert.equal(rapi.filter((k) => k.label.toLowerCase() === "pembayaran").length, 0);
});

test("peran Lainnya menggabungkan section dan sumber tanpa duplikat", () => {
  const { sections, sumberList } = templatePekerjaanPeran("lainnya", ["teknisi", "k3", "profesional"]);
  const idSection = sections.map((s) => s.id);
  assert.equal(new Set(idSection).size, idSection.length);
  assert.ok(idSection.includes("absensi"));
  assert.ok(idSection.includes("apd"));
  assert.ok(idSection.includes("analisis"));
  const idSumber = sumberList.map((s) => s.id);
  assert.equal(new Set(idSumber).size, idSumber.length);
  assert.ok(idSumber.includes("bos"));
  assert.ok(idSumber.includes("atasan"));
});

test("template per peran mengembalikan salinan baru", () => {
  const a = templatePekerjaanPeran("teknisi");
  a.sections[0].label = "Diubah";
  a.sumberList[0].label = "Diubah";
  const b = templatePekerjaanPeran("teknisi");
  assert.notEqual(b.sections[0].label, "Diubah");
  assert.notEqual(b.sumberList[0].label, "Diubah");
});

test("kekurangan template peran hanya menandai bagian yang kosong", () => {
  assert.deepEqual(bagianTemplatePeranKurang({}), { sections: true, sumberList: true });
  assert.deepEqual(
    bagianTemplatePeranKurang({ sections: [{ id: "a", label: "A" }], sumberList: [] }),
    { sections: false, sumberList: true }
  );
  assert.deepEqual(
    bagianTemplatePeranKurang({ sections: [{ id: "a", label: "A" }], sumberList: [{ id: "s", label: "S" }] }),
    { sections: false, sumberList: false }
  );
});

test("akun peran lain yang masih memakai template R&D lama diganti template perannya", () => {
  const dataLama = {
    peran: "teknisi",
    sections: [
      { id: "analisis", label: "Analisis", deskripsi: "Riset pasar, kompetitor, harga, dan spesifikasi produk.", tipe: "teks" },
      { id: "desain", label: "Desain", deskripsi: "Brief, revisi, file desain, kemasan, dan mockup.", tipe: "teks" },
      { id: "vendor", label: "Vendor", deskripsi: "Kontak vendor, MOQ, harga, sample, dan nego.", tipe: "teks" },
      { id: "lainnya", label: "Lainnya", deskripsi: "Rapat, arahan bos, dan catatan di luar 3 tahap di atas.", tipe: "teks" },
    ],
    sumberList: [
      { id: "bos", label: "Bos" }, { id: "gua", label: "Gua" }, { id: "marketing", label: "Marketing" },
      { id: "supervisor", label: "Supervisor" }, { id: "vendor", label: "Vendor" }, { id: "tim", label: "Tim" },
      { id: "lainnya", label: "Lainnya" },
    ],
  };
  assert.deepEqual(gantiTemplateRndLama(dataLama), { sections: true, sumberList: true });
  // R&D tidak diganti.
  assert.deepEqual(gantiTemplateRndLama({ ...dataLama, peran: "profesional" }), { sections: false, sumberList: false });
  // Section yang sudah diubah pengguna tidak diganti.
  const dataCustom = {
    ...dataLama,
    sections: dataLama.sections.map((s) => (s.id === "analisis" ? { ...s, label: "Analisis saya" } : s)),
  };
  assert.deepEqual(gantiTemplateRndLama(dataCustom), { sections: false, sumberList: true });
});

test("section lama dilengkapi tipe dan contoh tanpa menimpa buatan pengguna", () => {
  const lama = [
    { id: "absensi", label: "Absen saya", deskripsi: "Custom" },
    { id: "custom_saya", label: "Section saya", deskripsi: "Tetap" },
  ];
  const hasil = lengkapiSectionDariTemplate(lama, "teknisi");
  assert.ok(Array.isArray(hasil));
  assert.equal(hasil[0].label, "Absen saya");
  assert.equal(hasil[0].deskripsi, "Custom");
  assert.equal(hasil[0].tipe, "daftar");
  assert.ok(hasil[0].contoh.length > 0);
  assert.equal(hasil[1].tipe, undefined);
  assert.equal(hasil[1].label, "Section saya");
  assert.equal(lengkapiSectionDariTemplate(hasil, "teknisi"), null);
});

test("tipe section lama tanpa tipe dianggap teks", () => {
  assert.equal(normalisasiTipeSection(undefined), "teks");
  assert.equal(normalisasiTipeSection("tabel"), "tabel");
  assert.equal(normalisasiTipeSection("ngawur"), "teks");
});

test("tabel dan diagram diproses dengan benar", () => {
  assert.deepEqual(parseTabel("Nama | Harga\nOli | 120000"), [
    ["Nama", "Harga"],
    ["Oli", "120000"],
  ]);
  assert.equal(teksTabel([["Nama", "Harga"], ["Oli", "120000"]]), "Nama | Harga\nOli | 120000");
  assert.deepEqual(parseAlur("Riset -> Produksi → Uji"), [["Riset", "Produksi", "Uji"]]);
});

test("validasi dan bentuk item mengikuti tipe section", () => {
  assert.equal(itemCukup("teks", { teks: "catatan" }), true);
  assert.equal(itemCukup("teks", { teks: "   " }), false);
  assert.equal(itemCukup("gambar", { url: "https://contoh.test/a.png" }), true);
  assert.equal(itemCukup("gambar", { url: "" }), false);
  assert.equal(itemCukup("kalender", { teks: "Rapat", tanggal: "2026-12-20" }), true);
  assert.equal(itemCukup("tabel", { barisTeks: "A | B" }), true);
  assert.equal(itemCukup("diagram", { teks: "A -> B" }), true);
  assert.deepEqual(itemDariDraft("daftar", { teks: "Cek stok" }), { teks: "Cek stok", selesai: false });
  assert.deepEqual(itemDariDraft("tabel", { barisTeks: "A | B" }), { baris: [["A", "B"]] });
});

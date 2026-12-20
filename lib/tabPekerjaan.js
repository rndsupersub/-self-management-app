// lib/tabPekerjaan.js
// Daftar tab Pekerjaan per peran, pustaka tab, dan tab buatan pengguna.
// Data tiap tab disimpan di brand pada kolomnya sendiri, jadi tab yang tidak
// dipakai tidak mengubah data tab lain.
//
// Tahap 0: daftar tab per peran + kolom data.
// Tahap 2: Atur Tab (sembunyi, urut, tab Daftar/Catatan buatan sendiri, pustaka).
// Tahap 3: Papan bebas (mindmap, BMC, SWOT, Ide Bisnis).

// ========== TIPE KOLOM TAB DAFTAR ==========
export const TIPE_KOLOM = [
  { id: "teks", label: "Teks singkat" },
  { id: "panjang", label: "Teks panjang" },
  { id: "angka", label: "Angka" },
  { id: "tanggal", label: "Tanggal" },
  { id: "pilihan", label: "Pilihan" },
  { id: "centang", label: "Centang (ya/tidak)" },
  { id: "tautan", label: "Tautan" },
];

const TIPE_KOLOM_VALID = new Set(TIPE_KOLOM.map((t) => t.id));

// ========== BENTUK TAB ==========
export const BENTUK_TAB = [
  { id: "daftar", label: "Daftar", deskripsi: "Tabel dengan kolom yang Anda tentukan." },
  { id: "papan", label: "Papan", deskripsi: "Kanvas bebas: kartu bisa digeser dan dihubungkan." },
  { id: "catatan", label: "Catatan", deskripsi: "Kumpulan catatan bebas." },
];

export const TEMPLATE_PAPAN = [
  { id: "kosong", label: "Kosong" },
  { id: "mindmap", label: "Mindmap" },
  { id: "bmc", label: "BMC" },
  { id: "swot", label: "SWOT" },
  { id: "ide-bisnis", label: "Ide Bisnis" },
];

// ========== TAB BAWAAN YANG SUDAH ADA ==========
// `komponen` menentukan tampilan yang dipakai halaman Brand.
const TAB_DASAR = {
  kalender: {
    id: "kalender",
    label: "Kalender",
    ikon: "kalender",
    komponen: "kalender",
    deskripsi: "Kalender kegiatan.",
    siap: true,
  },
  vendor: {
    id: "vendor",
    label: "Vendor",
    ikon: "vendor",
    komponen: "vendor",
    deskripsi: "Daftar vendor, kontak, dan kunjungan.",
    pustaka: true,
    siap: true,
  },
  laporan: {
    id: "laporan",
    label: "Laporan",
    ikon: "laporan",
    komponen: "laporan",
    deskripsi: "Laporan kegiatan per periode.",
    pustaka: true,
    siap: true,
  },
  evaluasi: {
    id: "evaluasi",
    label: "Evaluasi",
    ikon: "evaluasi",
    komponen: "evaluasi",
    deskripsi: "Evaluasi hasil dan capaian.",
    siap: true,
  },
  ide: {
    id: "ide",
    label: "Dump Ideas",
    ikon: "ide",
    komponen: "dumpIdeas",
    deskripsi: "Catatan ide bebas, mindmap, papan gambar, slide.",
    pustaka: true,
    siap: true,
  },
  buku: {
    id: "buku",
    label: "Buku Proyek",
    ikon: "buku",
    komponen: "buku",
    deskripsi: "Catatan proyek riset.",
    pustaka: true,
    siap: true,
  },
};

// ========== PUSTAKA TAB SIAP PAKAI ==========
// Tab yang bisa dicentang siapa saja lewat Atur Tab.
const TAB_PUSTAKA = {
  pipeline: {
    id: "pipeline",
    label: "Pipeline Prospek",
    ikon: "daftar",
    komponen: "daftar",
    bentuk: "daftar",
    deskripsi: "Daftar prospek penjualan dan tahapannya.",
    pustaka: true,
    siap: true,
    kolom: [
      { id: "prospek", nama: "Nama prospek", tipe: "teks", wajib: true },
      { id: "perusahaan", nama: "Perusahaan", tipe: "teks", wajib: false },
      { id: "tahap", nama: "Tahap", tipe: "pilihan", wajib: false, opsi: ["Prospek", "Kontak", "Presentasi", "Negosiasi", "Deal", "Batal"] },
      { id: "nilai", nama: "Nilai", tipe: "angka", wajib: false },
      { id: "tanggal", nama: "Tanggal", tipe: "tanggal", wajib: false },
      { id: "catatan", nama: "Catatan", tipe: "panjang", wajib: false },
    ],
    ringkasan: { kolomId: "nilai", mode: "total" },
  },
  kontak: {
    id: "kontak",
    label: "Kontak",
    ikon: "kontak",
    komponen: "daftar",
    bentuk: "daftar",
    deskripsi: "Buku alamat kontak.",
    pustaka: true,
    siap: true,
    kolom: [
      { id: "nama", nama: "Nama", tipe: "teks", wajib: true },
      { id: "jabatan", nama: "Jabatan / peran", tipe: "teks", wajib: false },
      { id: "perusahaan", nama: "Perusahaan", tipe: "teks", wajib: false },
      { id: "telepon", nama: "Telepon", tipe: "teks", wajib: false },
      { id: "email", nama: "Email", tipe: "teks", wajib: false },
      { id: "alamat", nama: "Alamat", tipe: "panjang", wajib: false },
      { id: "catatan", nama: "Catatan", tipe: "panjang", wajib: false },
    ],
    ringkasan: null,
  },
  "catatan-rapat": {
    id: "catatan-rapat",
    label: "Catatan Rapat",
    ikon: "catatan",
    komponen: "catatan",
    bentuk: "catatan",
    deskripsi: "Catatan hasil rapat bebas.",
    pustaka: true,
    siap: true,
  },
  mindmap: {
    id: "mindmap",
    label: "Mindmap",
    ikon: "papan",
    komponen: "papan",
    bentuk: "papan",
    template: "mindmap",
    deskripsi: "Papan kartu yang bisa digeser dan dihubungkan.",
    pustaka: true,
    siap: true,
  },
  bmc: {
    id: "bmc",
    label: "BMC",
    ikon: "papan",
    komponen: "papan",
    bentuk: "papan",
    template: "bmc",
    deskripsi: "Business Model Canvas: 9 kotak model bisnis.",
    pustaka: true,
    siap: true,
  },
  swot: {
    id: "swot",
    label: "SWOT",
    ikon: "papan",
    komponen: "papan",
    bentuk: "papan",
    template: "swot",
    deskripsi: "Papan SWOT: kekuatan, kelemahan, peluang, ancaman.",
    pustaka: true,
    siap: true,
  },
  "ide-bisnis": {
    id: "ide-bisnis",
    label: "Ide Bisnis",
    ikon: "papan",
    komponen: "papan",
    bentuk: "papan",
    template: "ide-bisnis",
    deskripsi: "Papan ide bisnis: masalah, solusi, pasar, pendapatan.",
    pustaka: true,
    siap: true,
  },
};

// ========== TAB PER PERAN YANG BELUM SIAP ==========
// Tempat daftarnya sudah ada. Tab baru tampil setelah tahapnya dikerjakan.
const TAB_PERAN_MENDATANG = [
  ["arus-kas", "Arus Kas", ["akuntansi"]],
  ["forecast", "Forecast", ["akuntansi"]],
  ["tagihan", "Tagihan & Hutang", ["akuntansi"]],
  ["rekonsiliasi", "Rekonsiliasi", ["akuntansi"]],
  ["pajak", "Pajak & Tenggat", ["akuntansi"]],
  ["dokumen-akuntansi", "Dokumen", ["akuntansi"]],
  ["kunjungan", "Kunjungan & Rute", ["teknisi"]],
  ["work-order", "Work Order", ["teknisi", "industri"]],
  ["material", "Material", ["teknisi", "industri"]],
  ["absensi", "Absensi", ["teknisi", "karyawan"]],
  ["checklist", "Checklist Harian", ["karyawan"]],
  ["target-hasil", "Target & Hasil", ["karyawan"]],
  ["laporan-masalah", "Laporan Masalah", ["karyawan"]],
  ["jadwal-produksi", "Jadwal Produksi", ["industri"]],
  ["inspeksi", "Inspeksi & Temuan", ["industri", "k3"]],
  ["pengiriman", "Pengiriman", ["logistik"]],
  ["rute", "Rute", ["logistik"]],
  ["dokumen-logistik", "Dokumen", ["logistik"]],
  ["stok-gudang", "Stok Gudang", ["logistik"]],
  ["insiden", "Insiden", ["k3"]],
  ["checklist-apd", "Checklist APD", ["k3"]],
  ["sertifikat", "Pelatihan & Sertifikat", ["k3"]],
  ["kpi", "KPI & Target", ["general-manager"]],
  ["anggaran", "Anggaran", ["general-manager"]],
  ["risiko", "Risiko", ["general-manager"]],
  ["keputusan", "Keputusan", ["general-manager"]],
  ["ringkasan-tim", "Ringkasan Tim", ["general-manager"]],
  ["tugas", "Tugas & Tenggat", ["pelajar"]],
  ["jadwal-kuliah", "Jadwal Kuliah", ["pelajar"]],
  ["catatan-materi", "Catatan Materi", ["pelajar"]],
  ["nilai", "Nilai & Kuis", ["pelajar"]],
  ["program", "Program & Acara", ["organisasi"]],
  ["anggota", "Anggota & Divisi", ["organisasi"]],
  ["tugas-panitia", "Tugas Panitia", ["organisasi"]],
  ["kas-organisasi", "Kas Organisasi", ["organisasi"]],
  ["kalender-konten", "Kalender Konten", ["content-creator"]],
  ["gudang-ide", "Gudang Ide", ["content-creator"]],
  ["aset-konten", "Aset & Naskah", ["content-creator"]],
  ["performa-konten", "Performa Konten", ["content-creator"]],
];

const TAB_MENDATANG = {};
TAB_PERAN_MENDATANG.forEach(([id, label]) => {
  TAB_MENDATANG[id] = {
    id,
    label,
    ikon: "daftar",
    komponen: "segera",
    deskripsi: "Tahap berikutnya.",
    pustaka: true,
    siap: false,
  };
});

// Semua definisi tab ada di satu tempat.
export const TAB_REGISTRY = {
  ...TAB_DASAR,
  ...TAB_PUSTAKA,
  ...TAB_MENDATANG,
};

// Urutan bawaan tab per peran (sebelum tab yang belum siap disaring).
export const TAB_PER_PERAN = {
  profesional: ["kalender", "vendor", "laporan", "evaluasi", "ide", "buku"],
  akuntansi: ["kalender", "arus-kas", "forecast", "tagihan", "rekonsiliasi", "pajak", "dokumen-akuntansi", "evaluasi"],
  teknisi: ["kalender", "kunjungan", "work-order", "material", "absensi", "evaluasi"],
  karyawan: ["kalender", "absensi", "checklist", "target-hasil", "laporan-masalah", "evaluasi"],
  industri: ["kalender", "jadwal-produksi", "work-order", "material", "inspeksi", "evaluasi"],
  logistik: ["kalender", "pengiriman", "rute", "dokumen-logistik", "stok-gudang", "evaluasi"],
  k3: ["kalender", "insiden", "inspeksi", "checklist-apd", "sertifikat", "evaluasi"],
  "general-manager": ["kalender", "kpi", "anggaran", "risiko", "keputusan", "ringkasan-tim", "evaluasi"],
  pelajar: ["kalender", "tugas", "jadwal-kuliah", "catatan-materi", "nilai", "evaluasi"],
  organisasi: ["kalender", "program", "anggota", "tugas-panitia", "kas-organisasi", "evaluasi"],
  "content-creator": ["kalender", "kalender-konten", "gudang-ide", "aset-konten", "performa-konten", "evaluasi"],
  lainnya: ["kalender", "evaluasi"],
};

// Daftar tab pustaka yang bisa ditambahkan (hanya yang sudah siap).
export const DAFTAR_PUSTAKA = Object.values(TAB_REGISTRY).filter(
  (t) => t.pustaka && t.siap !== false
);

// ID bawaan yang aktif untuk peran ini. Pemilik dan akun tanpa peran memakai
// susunan R&D seperti sebelumnya. Peran yang tidak dikenal (mis. sisa peran
// lama) mendapat susunan netral, bukan susunan R&D.
export function defaultTabIds(peran, pemilik = false) {
  let pid = peran;
  if (pemilik || !peran) pid = "profesional";
  else if (!TAB_PER_PERAN[pid]) pid = "lainnya";
  return (TAB_PER_PERAN[pid] || []).filter((id) => TAB_REGISTRY[id]?.siap !== false);
}

function idAcak(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function rapikanOpsi(opsi) {
  if (Array.isArray(opsi)) {
    return opsi.map((o) => String(o || "").trim()).filter(Boolean);
  }
  return String(opsi || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

export function normalisasiKolom(kolom) {
  const hasil = [];
  const idSet = new Set();
  (Array.isArray(kolom) ? kolom : []).forEach((k, i) => {
    const nama = String(k?.nama || "").trim();
    if (!nama) return;
    const tipe = TIPE_KOLOM_VALID.has(k?.tipe) ? k.tipe : "teks";
    let id = String(k?.id || `k${i + 1}`).replace(/[^a-zA-Z0-9_]/g, "") || `k${i + 1}`;
    while (idSet.has(id)) id = `${id}_${i + 1}`;
    idSet.add(id);
    const item = { id, nama, tipe, wajib: Boolean(k?.wajib) };
    if (tipe === "pilihan") {
      const opsi = rapikanOpsi(k?.opsi);
      item.opsi = opsi.length > 0 ? opsi : ["Ya", "Tidak"];
    }
    hasil.push(item);
  });
  return hasil;
}

function rapikanRingkasan(ringkasan, kolom) {
  if (!ringkasan?.kolomId) return null;
  const k = (kolom || []).find((x) => x.id === ringkasan.kolomId);
  if (!k || k.tipe !== "angka") return null;
  const mode = ringkasan.mode === "rata" ? "rata" : "total";
  return { kolomId: k.id, mode };
}

function rapikanCustom(tab) {
  if (!tab || !tab.id || !tab.nama) return null;
  const bentuk = ["daftar", "papan", "catatan"].includes(tab.bentuk) ? tab.bentuk : "daftar";
  const kolom = bentuk === "daftar" ? normalisasiKolom(tab.kolom) : [];
  return {
    id: String(tab.id),
    nama: String(tab.nama).trim(),
    bentuk,
    kolom,
    ringkasan: bentuk === "daftar" ? rapikanRingkasan(tab.ringkasan, kolom) : null,
    template: bentuk === "papan" ? String(tab.template || "kosong") : "",
    dibuat: tab.dibuat || "",
  };
}

export function normalisasiTabConfig(config) {
  const c = config && typeof config === "object" && !Array.isArray(config) ? config : {};
  const stringList = (v) =>
    Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === "string" && x))] : [];
  return {
    urutan: stringList(c.urutan),
    sembunyi: stringList(c.sembunyi),
    tambahan: stringList(c.tambahan),
    custom: (Array.isArray(c.custom) ? c.custom : []).map(rapikanCustom).filter(Boolean),
  };
}

function defDariCustom(c) {
  const ikon = c.bentuk === "papan" ? "papan" : c.bentuk === "catatan" ? "catatan" : "daftar";
  return {
    id: c.id,
    label: c.nama,
    ikon,
    komponen: c.bentuk,
    bentuk: c.bentuk,
    kolom: c.kolom,
    ringkasan: c.ringkasan,
    template: c.template,
    deskripsi: "Tab buatan sendiri.",
    buatan: true,
    siap: true,
  };
}

// Susunan lengkap tab sebuah brand: bawaan peran + tambahan pustaka + buatan.
// Mengembalikan semua tab (termasuk yang disembunyikan) dalam urutan akhir.
export function statusTabBrand({ peran = "", pemilik = false, tabConfig } = {}) {
  const config = normalisasiTabConfig(tabConfig);
  const defaultIds = defaultTabIds(peran, pemilik);
  const defs = new Map();

  defaultIds.forEach((id) => {
    if (TAB_REGISTRY[id]) defs.set(id, TAB_REGISTRY[id]);
  });
  config.tambahan.forEach((id) => {
    const def = TAB_REGISTRY[id];
    if (def && def.siap !== false) defs.set(id, def);
  });
  config.custom.forEach((c) => defs.set(c.id, defDariCustom(c)));

  const urutan = [];
  const lihat = (id) => {
    if (defs.has(id) && !urutan.includes(id)) urutan.push(id);
  };
  defaultIds.forEach(lihat);
  config.tambahan.forEach(lihat);
  config.custom.forEach((c) => lihat(c.id));
  if (config.urutan.length > 0) {
    const urutManual = [];
    const lihatManual = (id) => {
      if (defs.has(id) && !urutManual.includes(id)) urutManual.push(id);
    };
    config.urutan.forEach(lihatManual);
    urutan.forEach(lihatManual);
    urutan.length = 0;
    urutManual.forEach((id) => urutan.push(id));
  }

  const sembunyi = new Set(config.sembunyi);
  return {
    config,
    defaultIds,
    urutan,
    semua: urutan.map((id) => defs.get(id)),
    aktif: urutan.filter((id) => !sembunyi.has(id)).map((id) => defs.get(id)),
    tersembunyi: urutan.filter((id) => sembunyi.has(id)).map((id) => defs.get(id)),
  };
}

export function tabTampilUntukBrand(opsi) {
  return statusTabBrand(opsi).aktif;
}

// ========== OPERASI ATUR TAB ==========
export function tambahTabPustaka(config, tabId) {
  const c = normalisasiTabConfig(config);
  const def = TAB_REGISTRY[tabId];
  if (!def || def.siap === false) return c;
  if (!c.tambahan.includes(tabId)) c.tambahan.push(tabId);
  if (c.urutan.length > 0 && !c.urutan.includes(tabId)) c.urutan.push(tabId);
  c.sembunyi = c.sembunyi.filter((id) => id !== tabId);
  return c;
}

export function lepasTabPustaka(config, tabId) {
  const c = normalisasiTabConfig(config);
  return {
    ...c,
    tambahan: c.tambahan.filter((id) => id !== tabId),
    urutan: c.urutan.filter((id) => id !== tabId),
    sembunyi: c.sembunyi.filter((id) => id !== tabId),
  };
}

export function sembunyikanTab(config, tabId) {
  const c = normalisasiTabConfig(config);
  if (!c.sembunyi.includes(tabId)) c.sembunyi.push(tabId);
  return c;
}

export function tampilkanTab(config, tabId) {
  const c = normalisasiTabConfig(config);
  return { ...c, sembunyi: c.sembunyi.filter((id) => id !== tabId) };
}

export function aturUrutanTab(config, ids) {
  const c = normalisasiTabConfig(config);
  return {
    ...c,
    urutan: [...new Set((Array.isArray(ids) ? ids : []).filter((x) => typeof x === "string" && x))],
  };
}

export function buatTabCustom(config, input = {}) {
  const c = normalisasiTabConfig(config);
  const nama = String(input.nama || "").trim();
  if (!nama) return { ok: false, error: "Nama tab wajib diisi.", config: c };
  const bentuk = BENTUK_TAB.some((b) => b.id === input.bentuk) ? input.bentuk : "daftar";
  let kolom = [];
  if (bentuk === "daftar") {
    kolom = normalisasiKolom(input.kolom);
    if (kolom.length === 0) {
      return { ok: false, error: "Tab Daftar butuh minimal satu kolom.", config: c };
    }
  }
  const template = bentuk === "papan" && TEMPLATE_PAPAN.some((t) => t.id === input.template)
    ? input.template
    : "kosong";
  const tab = rapikanCustom({
    id: input.id || idAcak("tab"),
    nama,
    bentuk,
    kolom,
    ringkasan: input.ringkasan,
    template,
    dibuat: new Date().toISOString(),
  });
  return {
    ok: true,
    config: {
      ...c,
      custom: [...c.custom, tab],
      urutan: c.urutan.length > 0 && !c.urutan.includes(tab.id) ? [...c.urutan, tab.id] : c.urutan,
    },
    tab,
  };
}

export function hapusTabCustom(config, tabId) {
  const c = normalisasiTabConfig(config);
  return {
    ...c,
    custom: c.custom.filter((t) => t.id !== tabId),
    urutan: c.urutan.filter((id) => id !== tabId),
    sembunyi: c.sembunyi.filter((id) => id !== tabId),
  };
}

export function ubahTabCustom(config, tabId, patch = {}) {
  const c = normalisasiTabConfig(config);
  const lama = c.custom.find((t) => t.id === tabId);
  if (!lama) return c;
  const gabung = rapikanCustom({
    ...lama,
    ...patch,
    id: lama.id,
    bentuk: lama.bentuk,
  });
  if (!gabung) return c;
  return { ...c, custom: c.custom.map((t) => (t.id === tabId ? gabung : t)) };
}

// ========== PAPAN ==========
export const UKURAN_KANVAS = { lebar: 1200, tinggi: 800 };
export const UKURAN_KARTU = { lebar: 220, tinggi: 120 };

export const WARNA_KARTU = [
  { id: "kuning", label: "Kuning", bg: "#fef3c7", border: "#fcd34d" },
  { id: "biru", label: "Biru", bg: "#dbeafe", border: "#93c5fd" },
  { id: "hijau", label: "Hijau", bg: "#dcfce7", border: "#86efac" },
  { id: "merah", label: "Merah", bg: "#fee2e2", border: "#fca5a5" },
  { id: "ungu", label: "Ungu", bg: "#ede9fe", border: "#c4b5fd" },
  { id: "abu", label: "Abu", bg: "#f1f5f9", border: "#cbd5e1" },
  { id: "putih", label: "Putih", bg: "#ffffff", border: "#d6d3d1" },
];

const kartu = (id, judul, x, y, warna = "biru", isi = "") => ({
  id,
  judul,
  isi,
  x,
  y,
  warna,
});

export function papanAwal(template = "kosong") {
  const nodes = [];
  const links = [];
  const hubung = (dari, ke) => links.push({ id: `l${links.length + 1}`, dari, ke });

  if (template === "bmc") {
    const judul = [
      "Key Partners",
      "Key Activities",
      "Value Propositions",
      "Customer Relationships",
      "Customer Segments",
      "Key Resources",
      "Channels",
      "Cost Structure",
      "Revenue Streams",
    ];
    const xs = [60, 460, 860];
    const ys = [40, 310, 580];
    judul.forEach((t, i) => {
      nodes.push(kartu(`n${i + 1}`, t, xs[i % 3], ys[Math.floor(i / 3)], "biru"));
    });
    return { nodes, links };
  }

  if (template === "swot") {
    nodes.push(
      kartu("n1", "Strengths (Kekuatan)", 120, 80, "hijau"),
      kartu("n2", "Weaknesses (Kelemahan)", 840, 80, "merah"),
      kartu("n3", "Opportunities (Peluang)", 120, 420, "biru"),
      kartu("n4", "Threats (Ancaman)", 840, 420, "kuning")
    );
    return { nodes, links };
  }

  if (template === "mindmap") {
    nodes.push(
      kartu("n1", "Ide Utama", 490, 330, "kuning"),
      kartu("n2", "Cabang 1", 80, 80, "biru"),
      kartu("n3", "Cabang 2", 880, 80, "hijau"),
      kartu("n4", "Cabang 3", 80, 580, "ungu"),
      kartu("n5", "Cabang 4", 880, 580, "merah")
    );
    hubung("n1", "n2");
    hubung("n1", "n3");
    hubung("n1", "n4");
    hubung("n1", "n5");
    return { nodes, links };
  }

  if (template === "ide-bisnis") {
    nodes.push(
      kartu("n1", "Ide Bisnis", 490, 330, "kuning"),
      kartu("n2", "Masalah", 80, 80, "merah"),
      kartu("n3", "Solusi", 880, 80, "hijau"),
      kartu("n4", "Pasar", 80, 580, "biru"),
      kartu("n5", "Model Pendapatan", 880, 580, "ungu")
    );
    hubung("n1", "n2");
    hubung("n1", "n3");
    hubung("n1", "n4");
    hubung("n1", "n5");
    return { nodes, links };
  }

  return { nodes, links };
}

function rapikanKartu(n, i) {
  if (!n || !n.id) return null;
  const warna = WARNA_KARTU.some((w) => w.id === n.warna) ? n.warna : "biru";
  return {
    id: String(n.id),
    judul: String(n.judul || ""),
    isi: String(n.isi || ""),
    x: Math.max(0, Math.min(UKURAN_KANVAS.lebar - UKURAN_KARTU.lebar, Number(n.x) || 0)),
    y: Math.max(0, Math.min(UKURAN_KANVAS.tinggi - UKURAN_KARTU.tinggi, Number(n.y) || 0)),
    warna,
  };
}

export function normalisasiPapan(data, template = "kosong") {
  if (Array.isArray(data?.nodes) && data.nodes.length > 0) {
    const nodes = data.nodes.map(rapikanKartu).filter(Boolean);
    const ids = new Set(nodes.map((n) => n.id));
    const links = (Array.isArray(data?.links) ? data.links : [])
      .filter((l) => l && ids.has(l.dari) && ids.has(l.ke) && l.dari !== l.ke)
      .map((l, i) => ({ id: l.id || `l${i + 1}`, dari: l.dari, ke: l.ke }));
    return { nodes, links };
  }
  return papanAwal(template);
}

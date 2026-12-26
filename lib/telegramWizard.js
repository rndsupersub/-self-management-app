// lib/telegramWizard.js
// Config wizard per menu — buat Telegram Bot.
// Versi: 3.0 (sub-menu + Vendor dengan CRUD pertanyaan dinamis)

import {
  DEFAULT_PRIORITAS,
  DEFAULT_SUMBER,
  DEFAULT_KATEGORI_KEGIATAN,
  normalisasiKategoriKegiatanList,
} from "./pekerjaanData";
import {
  DEFAULT_KATEGORI_VENDOR,
  DEFAULT_PERTANYAAN_VENDOR,
  SATUAN_MOQ,
} from "./vendorData";
import {
  DEFAULT_BISNIS_VENDOR_KATEGORI,
  DEFAULT_BISNIS_VENDOR_PERTANYAAN,
  DEFAULT_BISNIS_VENDOR_SATUAN_MOQ,
} from "./bisnisData";
import { daftarKategori, ARAH_UANG } from "./keuanganData";
import { templateKategoriPeran } from "./peranPengguna";
import { statusVendorEfektif } from "./vendorStatus.js";
import { getJuzListDari, getSuratListDari } from "./hafalanData.js";

// Setting vendor kepisah antara Pekerjaan & Bisnis (prefix bisnis… di web).
// Fallback-nya juga harus kepisah: dulu Bisnis jatuh ke daftar milik Pekerjaan
// kalau user belum pernah nyimpen setting vendor Bisnis di web.
export function vendorLists(ud, menuId) {
  const isBisnis = String(menuId || "").startsWith("bisnis");
  return {
    isBisnis,
    kategori:
      (isBisnis ? ud?.bisnisVendorKategoriList : ud?.vendorKategoriList) ||
      (isBisnis ? DEFAULT_BISNIS_VENDOR_KATEGORI : DEFAULT_KATEGORI_VENDOR),
    pertanyaan:
      (isBisnis ? ud?.bisnisVendorPertanyaanList : ud?.vendorPertanyaanList) ||
      (isBisnis ? DEFAULT_BISNIS_VENDOR_PERTANYAAN : DEFAULT_PERTANYAAN_VENDOR),
    satuan:
      (isBisnis ? ud?.bisnisVendorSatuanMoqList : ud?.vendorSatuanMoqList) ||
      (isBisnis ? DEFAULT_BISNIS_VENDOR_SATUAN_MOQ : SATUAN_MOQ),
    keyPertanyaan: isBisnis ? "bisnisVendorPertanyaanList" : "vendorPertanyaanList",
  };
}

// Fallback kalau user belum pernah buka halaman web-nya
// (field setting belum ketulis ke Firestore).
const PRIORITAS_PEKERJAAN = (ud) => ud.prioritasList || DEFAULT_PRIORITAS;
const SUMBER_PEKERJAAN = (ud) => ud.sumberList || DEFAULT_SUMBER;
const KATEGORI_PEKERJAAN = (ud) =>
  normalisasiKategoriKegiatanList(
    ud.kategoriPekerjaanList ||
      ud.kategoriKegiatanList ||
      (ud.peran ? templateKategoriPeran(ud.peran, ud.peranTambahan) : DEFAULT_KATEGORI_KEGIATAN)
  );

const PRIORITAS_BISNIS = (ud) => ud.bisnisPrioritasList || DEFAULT_PRIORITAS;
const SUMBER_BISNIS = (ud) => ud.bisnisSumberList || DEFAULT_SUMBER;
const KATEGORI_BISNIS = (ud) =>
  normalisasiKategoriKegiatanList(ud.bisnisKategoriList || DEFAULT_KATEGORI_KEGIATAN);

// ========== HELPER: NORMALIZE ==========
export function norm(s) {
  return (s || "").toLowerCase().trim().replace(/\s+/g, "");
}

// ========== HELPER: FORMAT TANGGAL ==========
// Semua tanggal bot pakai WIB (Asia/Jakarta), bukan UTC.
// Bug lama: toISOString() bikin transaksi jam 00:00–06:59 WIB masuk tanggal kemarin.
const ZONA_WIB = "Asia/Jakarta";

function tanggalWIB(offsetHari = 0) {
  const d = new Date(Date.now() + offsetHari * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_WIB,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function today() {
  return tanggalWIB(0);
}

export function besok() {
  return tanggalWIB(1);
}

export function kemarin() {
  return tanggalWIB(-1);
}

// ========== HELPER: TRUNCATE ==========
export function trunc(str, max = 40) {
  if (!str) return "";
  return str.length > max ? str.slice(0, max - 1) + "…" : str;
}

// ========== HELPER: GENERATE ID ==========
export function generateWizardId(prefix = "q") {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
}

// ========== SUB-MENU CONFIG ==========
export const SUB_MENU_CONFIG = {
  pekerjaan: [
    { id: "kalender", label: "📅 Kalender" },
    { id: "vendor", label: "🏪 Vendor" },
    { id: "laporan", label: "📊 Laporan" },
    { id: "evaluasi", label: "📝 Evaluasi" },
  ],
  bisnis: [
    { id: "kalender", label: "📅 Kalender" },
    { id: "vendor", label: "🏪 Vendor" },
    { id: "laporan", label: "📊 Laporan" },
    { id: "evaluasi", label: "📝 Evaluasi" },
  ],
};

// ========== WIZARD CONFIG (STATIS) ==========
// Untuk wizard yang steps-nya fixed (bukan dinamis).
// NOTE: pekerjaan_vendor & bisnis_vendor DIHAPUS dari sini.
// Vendor sekarang pakai function-based: getVendorFieldsSteps().
export const WIZARD_CONFIG = {
  // ==========================================================
  // PEKERJAAN → KALENDER
  // ==========================================================
  pekerjaan: {
    label: "💼 Pekerjaan → 📅 Kalender",
    steps: [
      { key: "ptId", label: "🏢 Pilih PT", type: "choice", required: true, source: (ud) => (ud.pekerjaan || []).map((p) => ({ id: p.id, label: p.nama })) },
      { key: "brandId", label: "🏷️ Pilih Brand", type: "choice", required: true, source: (ud, st) => { const pt = (ud.pekerjaan || []).find((p) => p.id === st.fields.ptId); return (pt?.brands || []).map((b) => ({ id: b.id, label: b.nama })); } },
      { key: "judul", label: "📝 Judul Kegiatan", type: "text", required: true, hint: "Ketik judul kegiatan lo" },
      { key: "kategoriId", label: "📊 Kategori", type: "choice", required: false, source: (ud) => KATEGORI_PEKERJAAN(ud).map((k) => ({ id: k.id, label: k.label })) },
      { key: "prioritasId", label: "🔥 Prioritas", type: "choice", required: false, default: "utama", source: (ud) => PRIORITAS_PEKERJAAN(ud).map((p) => ({ id: p.id, label: p.label })) },
      { key: "sumberId", label: "👔 Sumber", type: "choice", required: false, default: "bos", source: (ud) => SUMBER_PEKERJAAN(ud).map((s) => ({ id: s.id, label: s.label })) },
      { key: "tanggalMulai", label: "📅 Tanggal Mulai", type: "date", required: false, default: "today" },
      { key: "tanggalSelesai", label: "📅 Tanggal Selesai (opsional)", type: "date", required: false },
      { key: "catatan", label: "📝 Catatan", type: "optional-text", required: false, hint: 'Ketik catatan (atau "-")' },
      { key: "gdriveUrl", label: "📁 Link GDrive (opsional)", type: "optional-text", required: false, hint: 'Paste link GDrive (atau "-")' },
    ],
  },

  // ==========================================================
  // PEKERJAAN → LAPORAN
  // ==========================================================
  "pekerjaan_laporan": {
    label: "💼 Pekerjaan → 📊 Laporan",
    steps: [
      { key: "ptId", label: "🏢 Pilih PT", type: "choice", required: true, source: (ud) => (ud.pekerjaan || []).map((p) => ({ id: p.id, label: p.nama })) },
      { key: "brandId", label: "🏷️ Pilih Brand", type: "choice", required: true, source: (ud, st) => { const pt = (ud.pekerjaan || []).find((p) => p.id === st.fields.ptId); return (pt?.brands || []).map((b) => ({ id: b.id, label: b.nama })); } },
      { key: "periode", label: "📆 Periode Laporan", type: "choice", required: true, source: () => [{ id: "harian", label: "📅 Harian" }, { id: "mingguan", label: "📅 Mingguan" }, { id: "bulanan", label: "📆 Bulanan" }] },
      { key: "tanggal", label: "📅 Tanggal", type: "date", required: true, default: "today" },
      { key: "konten", label: "📝 Isi Laporan", type: "text", required: true, hint: "Ketik isi laporan" },
    ],
  },

  // ==========================================================
  // PEKERJAAN → EVALUASI
  // ==========================================================
  "pekerjaan_evaluasi": {
    label: "💼 Pekerjaan → 📝 Evaluasi",
    steps: [
      { key: "ptId", label: "🏢 Pilih PT", type: "choice", required: true, source: (ud) => (ud.pekerjaan || []).map((p) => ({ id: p.id, label: p.nama })) },
      { key: "brandId", label: "🏷️ Pilih Brand", type: "choice", required: true, source: (ud, st) => { const pt = (ud.pekerjaan || []).find((p) => p.id === st.fields.ptId); return (pt?.brands || []).map((b) => ({ id: b.id, label: b.nama })); } },
      { key: "periode", label: "📆 Periode Evaluasi", type: "choice", required: true, source: () => [{ id: "bulanan", label: "📆 Bulanan" }, { id: "triwulan", label: "📅 Triwulan" }, { id: "semester", label: "📆 Semester" }, { id: "tahunan", label: "📅 Tahunan" }] },
      { key: "tanggal", label: "📅 Tanggal Acuan", type: "date", required: true, default: "today" },
      { key: "efektivitas", label: "🎯 Efektivitas", type: "optional-text", required: false, hint: 'Ketik efektivitas (atau "-")' },
      { key: "efisiensi", label: "⚡ Efisiensi", type: "optional-text", required: false, hint: 'Ketik efisiensi (atau "-")' },
      { key: "kendala", label: "🚧 Kendala", type: "optional-text", required: false, hint: 'Ketik kendala (atau "-")' },
      { key: "solusi", label: "💡 Solusi", type: "optional-text", required: false, hint: 'Ketik solusi (atau "-")' },
      { key: "energi", label: "🔋 Energi (1-10)", type: "number", required: false, default: 5 },
      { key: "mood", label: "😊 Mood", type: "optional-text", required: false, hint: 'Ketik mood (atau "-")' },
      { key: "catatanBebas", label: "📝 Catatan Bebas", type: "optional-text", required: false, hint: 'Ketik catatan (atau "-")' },
    ],
  },

  // ==========================================================
  // BISNIS → KALENDER
  // ==========================================================
  bisnis: {
    label: "💼 Bisnis → 📅 Kalender",
    steps: [
      { key: "brandId", label: "🏷️ Pilih Brand", type: "choice", required: true, source: (ud) => (ud.bisnisBrands || []).map((b) => ({ id: b.id, label: b.nama })) },
      { key: "judul", label: "📝 Judul Kegiatan", type: "text", required: true, hint: "Ketik judul kegiatan lo" },
      { key: "tanggalMulai", label: "📅 Tanggal Mulai", type: "date", required: true, default: "today" },
      { key: "tanggalSelesai", label: "📅 Tanggal Selesai (opsional)", type: "date", required: false },
      { key: "kategoriId", label: "📊 Kategori", type: "choice", required: false, source: (ud) => KATEGORI_BISNIS(ud).map((k) => ({ id: k.id, label: k.label })) },
      { key: "prioritasId", label: "🔥 Prioritas", type: "choice", required: false, source: (ud) => PRIORITAS_BISNIS(ud).map((p) => ({ id: p.id, label: p.label })) },
      { key: "sumberId", label: "👔 Sumber", type: "choice", required: false, source: (ud) => SUMBER_BISNIS(ud).map((s) => ({ id: s.id, label: s.label })) },
      { key: "catatan", label: "📝 Catatan", type: "optional-text", required: false, hint: 'Ketik catatan (atau "-")' },
      { key: "gdriveUrl", label: "📁 Link GDrive (opsional)", type: "optional-text", required: false, hint: 'Paste link (atau "-")' },
    ],
  },

  // ==========================================================
  // BISNIS → LAPORAN
  // ==========================================================
  "bisnis_laporan": {
    label: "💼 Bisnis → 📊 Laporan",
    steps: [
      { key: "brandId", label: "🏷️ Pilih Brand", type: "choice", required: true, source: (ud) => (ud.bisnisBrands || []).map((b) => ({ id: b.id, label: b.nama })) },
      { key: "periode", label: "📆 Periode Laporan", type: "choice", required: true, source: () => [{ id: "harian", label: "📅 Harian" }, { id: "mingguan", label: "📅 Mingguan" }, { id: "bulanan", label: "📆 Bulanan" }] },
      { key: "tanggal", label: "📅 Tanggal", type: "date", required: true, default: "today" },
      { key: "konten", label: "📝 Isi Laporan", type: "text", required: true, hint: "Ketik isi laporan" },
    ],
  },

  // ==========================================================
  // BISNIS → EVALUASI
  // ==========================================================
  "bisnis_evaluasi": {
    label: "💼 Bisnis → 📝 Evaluasi",
    steps: [
      { key: "brandId", label: "🏷️ Pilih Brand", type: "choice", required: true, source: (ud) => (ud.bisnisBrands || []).map((b) => ({ id: b.id, label: b.nama })) },
      { key: "periode", label: "📆 Periode Evaluasi", type: "choice", required: true, source: () => [{ id: "bulanan", label: "📆 Bulanan" }, { id: "triwulan", label: "📅 Triwulan" }, { id: "semester", label: "📆 Semester" }, { id: "tahunan", label: "📅 Tahunan" }] },
      { key: "tanggal", label: "📅 Tanggal Acuan", type: "date", required: true, default: "today" },
      { key: "efektivitas", label: "🎯 Efektivitas", type: "optional-text", required: false, hint: 'Ketik efektivitas (atau "-")' },
      { key: "efisiensi", label: "⚡ Efisiensi", type: "optional-text", required: false, hint: 'Ketik efisiensi (atau "-")' },
      { key: "kendala", label: "🚧 Kendala", type: "optional-text", required: false, hint: 'Ketik kendala (atau "-")' },
      { key: "solusi", label: "💡 Solusi", type: "optional-text", required: false, hint: 'Ketik solusi (atau "-")' },
      { key: "energi", label: "🔋 Energi (1-10)", type: "number", required: false, default: 5 },
      { key: "mood", label: "😊 Mood", type: "optional-text", required: false, hint: 'Ketik mood (atau "-")' },
      { key: "catatanBebas", label: "📝 Catatan Bebas", type: "optional-text", required: false, hint: 'Ketik catatan (atau "-")' },
    ],
  },

  // ==========================================================
  // BELAJAR
  // ==========================================================
  belajar: {
    label: "📚 Belajar",
    steps: [
      { key: "kategoriId", label: "📚 Pilih Kategori", type: "choice", required: true, source: (ud) => (ud.belajar?.kategori || []).map((k) => ({ id: k.id, label: k.nama })) },
      { key: "subKategoriId", label: "🎨 Pilih Sub-Kategori", type: "choice", required: true, source: (ud, st) => { const kat = (ud.belajar?.kategori || []).find((k) => k.id === st.fields.kategoriId); return (kat?.subKategori || []).map((s) => ({ id: s.id, label: s.nama })); } },
      { key: "toolId", label: "🛠️ Pilih Tool", type: "choice", required: true, source: (ud, st) => { const kat = (ud.belajar?.kategori || []).find((k) => k.id === st.fields.kategoriId); const sub = (kat?.subKategori || []).find((s) => s.id === st.fields.subKategoriId); return (sub?.tools || []).map((t) => ({ id: t.id, label: t.nama })); } },
      { key: "fiturId", label: "📹 Pilih Fitur", type: "choice", required: false, source: (ud, st) => { const kat = (ud.belajar?.kategori || []).find((k) => k.id === st.fields.kategoriId); const sub = (kat?.subKategori || []).find((s) => s.id === st.fields.subKategoriId); const tool = (sub?.tools || []).find((t) => t.id === st.fields.toolId); return (tool?.fitur || []).map((f) => ({ id: f.id, label: f.nama })); }, skipLabel: "⏭️ Skip (tool aja)" },
      { key: "partId", label: "📄 Pilih Part", type: "choice", required: false, source: (ud, st) => { const kat = (ud.belajar?.kategori || []).find((k) => k.id === st.fields.kategoriId); const sub = (kat?.subKategori || []).find((s) => s.id === st.fields.subKategoriId); const tool = (sub?.tools || []).find((t) => t.id === st.fields.toolId); const fitur = (tool?.fitur || []).find((f) => f.id === st.fields.fiturId); return (fitur?.parts || []).map((p) => ({ id: p.id, label: p.nama })); }, skipLabel: "⏭️ Skip (fitur aja)" },
      { key: "catatan", label: "📝 Catatan", type: "text", required: true, hint: "Ketik catatan belajar lo" },
      { key: "gdriveUrl", label: "📁 Link GDrive (opsional)", type: "optional-text", required: false, hint: 'Paste link (atau "-")' },
    ],
  },

  // ==========================================================
  // OLAHRAGA
  // ==========================================================
  olahraga: {
    label: "🏃 Olahraga",
    steps: [
      { key: "jenis", label: "🏃 Pilih Jenis", type: "choice", required: true, source: () => [{ id: "jogging", label: "🏃 Jogging" }, { id: "push-up", label: "💪 Push-up" }, { id: "leg-raise", label: "🦵 Leg Raise" }, { id: "plank", label: "🧘 Plank" }] },
      { key: "jumlah", label: "🔢 Jumlah", type: "text", required: true, hint: "Ketik jumlah (contoh: 7 km, 20 reps)" },
      { key: "catatan", label: "📝 Catatan", type: "optional-text", required: false, hint: 'Ketik catatan (atau "-")' },
    ],
  },

  // ==========================================================
  // KEUANGAN
  // ==========================================================
  keuangan: {
    label: "💰 Keuangan",
    steps: [
      { key: "jenis", label: "💱 Jenis Transaksi", type: "choice", required: true, source: () => [{ id: "masuk", label: "📥 Masuk" }, { id: "keluar", label: "📤 Keluar" }, { id: "tabungan", label: "🏦 Tabungan" }, { id: "pakai_tabungan", label: "🏧 Pakai Tabungan" }, { id: "sedekah", label: "🤲 Sedekah" }] },
      { key: "kategoriId", label: "📊 Kategori", type: "choice", required: true, source: (ud, st) => { const jenis = st.fields.jenis || "keluar"; return daftarKategori(ud.keuanganKategori, jenis).map((k) => ({ id: k.id, label: k.nama })); } },
      { key: "walletId", label: "👛 Dompet", type: "choice", required: true, hint: "Pilih dompet untuk transaksi ini.", source: (ud, st) => { const jenis = st.fields.jenis || "keluar"; const tipe = ARAH_UANG[jenis]?.tipeDompet || "spending"; const dompet = Array.isArray(ud.keuanganDompet) ? ud.keuanganDompet : []; return dompet.filter((d) => d && d.tipe === tipe).map((d) => ({ id: d.id, label: d.nama || d.id })); } },
      // Khusus Pakai Tabungan: uang keluar dari dompet target, tapi budget yang
      // terpakai ada di dompet pengeluaran pilihan user (sama seperti form web).
      { key: "dompetKeluar", label: "👛 Dompet Pengeluaran", type: "choice", required: true, hint: "Pilih dompet pengeluaran yang budgetnya terpakai.", when: (st) => st?.fields?.jenis === "pakai_tabungan", source: (ud) => (Array.isArray(ud.keuanganDompet) ? ud.keuanganDompet : []).filter((d) => d && d.tipe === "spending").map((d) => ({ id: d.id, label: d.nama || d.id })) },
      { key: "nominal", label: "💵 Nominal", type: "number", required: true, min: 1, minMessage: "Nominal harus lebih dari 0.", hint: "Ketik nominal (contoh: 50000)" },
      { key: "metode", label: "💳 Metode Bayar", type: "choice", required: false, default: "Cash", source: () => [{ id: "Cash", label: "💵 Cash" }, { id: "Transfer", label: "🏦 Transfer" }, { id: "E-Wallet", label: "📱 E-Wallet" }, { id: "QRIS", label: "🔳 QRIS" }] },
      { key: "catatan", label: "📝 Catatan", type: "optional-text", required: false, hint: 'Ketik catatan (atau "-")' },
      { key: "tanggal", label: "📅 Tanggal Transaksi", type: "date", required: false, default: "today", hint: "Default hari ini (WIB)" },
    ],
  },

  // ==========================================================
  // HAFALAN
  // ==========================================================
  // ==========================================================
  // HAFALAN
  // ==========================================================
  hafalan: {
    label: "📖 Hafalan Qur'an",
    steps: [
      { key: "juzId", label: "📚 Pilih Juz", type: "choice", required: true, hint: "Pilih Juz dulu. Setelah tersimpan, bot bakal minta 🎙️ voice note.", source: (ud) => getJuzListDari(ud.activities).map((j) => ({ id: j.id, label: j.label })) },
      { key: "suratId", label: "📖 Mulai dari bagian", type: "choice", required: true, hint: "Daftar & urutan ini sama dengan halaman Hafalan di web.", source: (ud, st) => getSuratListDari(ud.activities, st.fields.juzId).map((s) => ({ id: s.id, label: s.label })) },
      { key: "jumlahBagian", label: "📄 Jumlah bagian", type: "number", required: true, default: 1, hint: "1 bagian = satu potongan yang sama seperti di web (umumnya 5 ayat). Otomatis berhenti di akhir Juz." },
      { key: "catatan", label: "📝 Catatan", type: "optional-text", required: false, hint: 'Ketik catatan (atau "-")' },
    ],
  },

  // ==========================================================
  // YOUTUBE
  // ==========================================================
  youtube: {
    label: "📺 YouTube",
    steps: [
      { key: "channel", label: "📺 Pilih Channel", type: "choice", required: true, source: (ud) => (ud.youtube?.channels || []).map((c) => ({ id: c.id, label: c.nama })) },
      { key: "tipe", label: "🎬 Tipe Konten", type: "choice", required: true, source: () => [{ id: "short", label: "📱 Short" }, { id: "video", label: "🖥️ Video" }] },
      { key: "judul", label: "📝 Judul Konten", type: "text", required: true, hint: "Ketik judul konten" },
      { key: "status", label: "🏷️ Status", type: "choice", required: true, default: "idea", source: () => [{ id: "idea", label: "💡 Ide" }, { id: "recording", label: "🎙️ Recording" }, { id: "editing", label: "✂️ Editing" }, { id: "ready", label: "📦 Ready to Upload" }, { id: "publish", label: "✅ Published" }] },
      { key: "linkYoutube", label: "🔗 Link YouTube (opsional)", type: "optional-text", required: false, hint: 'Paste link YouTube (atau "-")' },
      { key: "gdriveUrl", label: "📁 Link GDrive (opsional)", type: "optional-text", required: false, hint: 'Paste link GDrive (atau "-")' },
      { key: "catatan", label: "📝 Catatan", type: "optional-text", required: false, hint: 'Ketik catatan (atau "-")' },
    ],
  },

  // ==========================================================
  // BEDAH BUKU
  // ==========================================================
  "bedah-buku": {
    label: "📚 Bedah Buku",
    steps: [
      { key: "bukuId", label: "📖 Pilih Buku", type: "choice", required: true, source: (ud) => (ud.bedahBuku?.buku || []).map((b) => ({ id: b.id, label: b.judul })) },
      { key: "halamanMulai", label: "📄 Halaman Mulai", type: "number", required: true },
      { key: "halamanSelesai", label: "📄 Halaman Selesai", type: "number", required: true },
      { key: "catatan", label: "📝 Catatan", type: "optional-text", required: false, hint: 'Ketik catatan (atau "-")' },
    ],
  },
};

// ========== HELPER: STEP AKTIF ==========
// Wizard biasa memakai `when` untuk melewati step yang tidak berlaku, mis.
// "Dompet Pengeluaran" hanya muncul saat jenis transaksi = Pakai Tabungan.
// Semua indeks step (render, pilih, kembali, ringkasan) harus lewat sini.
export function stepsWizard(menuId, state) {
  const config = WIZARD_CONFIG[menuId] || CUSTOM_MENU_WIZARD;
  const steps = config.steps || [];
  return steps.filter((s) => (typeof s.when === "function" ? !!s.when(state || {}) : true));
}

// ========== WIZARD DINAMIS: VENDOR ==========
// Wizard Vendor punya step dinamis: setelah field Vendor diisi,
// loop pertanyaan awal dari userData.vendorPertanyaanList.
//
// Struktur state:
// {
//   menuId: "pekerjaan_vendor" | "bisnis_vendor",
//   phase: "fields" | "questions" | "manage_questions" | "add_question_type" | "edit_question_pick" | "edit_question_text" | "edit_question_type" | "delete_question_pick" | "summary",
//   currentStep: number (untuk phase "fields"),
//   fields: {...},  // field vendor
//   questions: [...],  // snapshot pertanyaan saat wizard mulai
//   answers: {...},  // { [questionId]: jawaban }
//   currentQuestionIdx: number,  // untuk phase "questions"
//   newQuestionTemp: {...},  // temporary untuk tambah/edit pertanyaan
//   messageId: number
// }

// Step field Vendor (sebelum pertanyaan awal).
export function getVendorFieldsSteps(menuId) {
  const isPekerjaan = menuId === "pekerjaan_vendor";
  const baseSteps = [];
  if (isPekerjaan) {
    baseSteps.push({ key: "ptId", label: "🏢 Pilih PT", type: "choice", required: true, source: (ud) => (ud.pekerjaan || []).map((p) => ({ id: p.id, label: p.nama })) });
  }
  baseSteps.push(
    { key: "brandId", label: "🏷️ Pilih Brand", type: "choice", required: true, source: (ud, st) => {
      if (isPekerjaan) {
        const pt = (ud.pekerjaan || []).find((p) => p.id === st.fields.ptId);
        return (pt?.brands || []).map((b) => ({ id: b.id, label: b.nama }));
      }
      return (ud.bisnisBrands || []).map((b) => ({ id: b.id, label: b.nama }));
    } },
    { key: "nama", label: "🏭 Nama Vendor", type: "text", required: true, hint: "Ketik nama vendor" },
    { key: "kategoriId", label: "🏷️ Kategori Vendor", type: "choice", required: true, source: (ud) => vendorLists(ud, menuId).kategori.map((k) => ({ id: k.id, label: k.label })) },
    { key: "kontakNama", label: "👤 Nama Kontak", type: "optional-text", required: false, hint: 'Ketik nama (atau "-")' },
    { key: "kontakTelp", label: "📱 No. Telp / WA", type: "optional-text", required: false, hint: 'Ketik telp (atau "-")' },
    { key: "kontakEmail", label: "✉️ Email", type: "optional-text", required: false, hint: 'Ketik email (atau "-")' },
    { key: "alamat", label: "📍 Alamat", type: "optional-text", required: false, hint: 'Ketik alamat (atau "-")' },
    { key: "moqNilai", label: "📦 MOQ (Nilai)", type: "optional-number", required: false, hint: 'Ketik MOQ atau "-"' },
    { key: "moqSatuan", label: "📐 Satuan MOQ", type: "choice", required: false, default: "pcs", source: (ud) => vendorLists(ud, menuId).satuan.map((s) => ({ id: s.id, label: s.label })) },
    { key: "hpp", label: "💰 HPP (Rp)", type: "optional-number", required: false, hint: 'Ketik HPP atau "-"' },
    { key: "status", label: "🏅 Status Vendor", type: "choice", required: true, default: "otomatis", source: () => [{ id: "otomatis", label: "🤖 Otomatis (dari pertanyaan & kunjungan)" }, { id: "gold", label: "🥇 Gold (manual)" }, { id: "silver", label: "🥈 Silver (manual)" }, { id: "bronze", label: "🥉 Bronze (manual)" }, { id: "blacklist", label: "🔴 Blacklist (manual)" }] },
    { key: "catatan", label: "📝 Catatan", type: "optional-text", required: false, hint: 'Ketik catatan (atau "-")' },
  );
  return baseSteps;
}

// ========== WIZARD UNTUK MENU CUSTOM ==========
export const CUSTOM_MENU_WIZARD = {
  label: "📓 Menu Custom",
  steps: [
    { key: "catatan", label: "📝 Catatan", type: "text", required: true, hint: "Ketik catatan lo" },
    { key: "gdriveUrl", label: "📁 Link GDrive (opsional)", type: "optional-text", required: false, hint: 'Paste link (atau "-")' },
  ],
};

// ========== HELPER: BUILD RINGKASAN ==========
export function buildRingkasan(menuId, steps, fields, userData) {
  const config = WIZARD_CONFIG[menuId] || CUSTOM_MENU_WIZARD;
  const lines = [`<b>📋 Ringkasan</b>`, ``];
  lines.push(`Menu: <b>${config.label}</b>`);
  lines.push(``);

  const fakeState = { menuId, fields };

  steps.forEach((step) => {
    const val = fields[step.key];
    if (val === undefined || val === null || val === "") return;
    let displayVal = val;
    if (step.type === "choice" && step.source) {
      try {
        const opts = step.source(userData, fakeState) || [];
        const found = opts.find((o) => o.id === val);
        if (found) displayVal = found.label;
      } catch (e) {
        console.error("[buildRingkasan] source error:", e.message);
      }
    }
    lines.push(`${step.label}: <b>${displayVal}</b>`);
  });

  lines.push(``);
  lines.push(`Simpen?`);
  return lines.join("\n");
}

// ========== HELPER: BUILD RINGKASAN VENDOR ==========
export function buildRingkasanVendor(menuId, fields, questions, answers, userData) {
  const config = WIZARD_CONFIG[menuId] || { label: "🏪 Vendor" };
  const lines = [`<b>📋 Ringkasan Vendor</b>`, ``];
  lines.push(`Menu: <b>${config.label}</b>`);
  lines.push(``);
  lines.push(`🏭 <b>${fields.nama || "-"}</b>`);
  if (fields.kategoriId) {
    const kat = vendorLists(userData, menuId).kategori.find((k) => k.id === fields.kategoriId);
    if (kat) lines.push(`🏷️ Kategori: ${kat.label}`);
  }
  if (fields.kontakNama) lines.push(`👤 Kontak: ${fields.kontakNama}`);
  if (fields.kontakTelp) lines.push(`📱 Telp: ${fields.kontakTelp}`);
  if (fields.kontakEmail) lines.push(`✉️ Email: ${fields.kontakEmail}`);
  if (fields.alamat) lines.push(`📍 Alamat: ${fields.alamat}`);
  if (fields.moqNilai) lines.push(`📦 MOQ: ${fields.moqNilai} ${fields.moqSatuan || ""}`);
  if (fields.hpp) lines.push(`💰 HPP: Rp ${parseInt(fields.hpp).toLocaleString("id-ID")}`);
  if (fields.status) {
    // Tampilkan status EFEKTIF, bukan pilihan mentah. Vendor baru yang belum
    // punya jawaban/kunjungan harus kelihatan "Belum ada status", sama seperti
    // di web — jangan seolah sudah dinilai hanya karena pilihan default.
    const pilihanManual = ["gold", "silver", "bronze", "blacklist"].includes(fields.status);
    const info = statusVendorEfektif({
      status: pilihanManual ? fields.status : "belum",
      statusMode: pilihanManual ? "manual" : "otomatis",
      pertanyaanAwal: questions.map((q) => ({ ...q, jawaban: answers[q.id] })),
      logKunjungan: [],
    });
    const modeLabel = pilihanManual ? "manual" : "otomatis";
    lines.push(`🏅 Status: ${info.label} (${modeLabel})`);
  }
  if (fields.catatan) lines.push(`📝 Catatan: ${fields.catatan}`);
  lines.push(``);
  lines.push(`<b>📋 Pertanyaan Awal (${questions.length}):</b>`);
  questions.forEach((q, idx) => {
    const jawaban = answers[q.id];
    let displayJawaban = "(kosong)";
    if (q.tipe === "checkbox") {
      if (jawaban === true) displayJawaban = "✅ Ya";
      else if (jawaban === false) displayJawaban = "❌ Tidak";
      else displayJawaban = "(kosong)";
    } else {
      displayJawaban = jawaban || "(kosong)";
    }
    lines.push(`${idx + 1}. ${q.pertanyaan} → <b>${displayJawaban}</b>`);
  });
  lines.push(``);
  lines.push(`Simpen?`);
  return lines.join("\n");
}

// ========== HELPER: PROGRESS LABEL ==========
export function progressLabel(stepIdx, totalSteps) {
  return `Step ${stepIdx + 1}/${totalSteps}`;
}
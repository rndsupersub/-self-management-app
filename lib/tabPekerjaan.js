// lib/tabPekerjaan.js
// Daftar tab Pekerjaan per peran, pustaka tab, dan tab buatan pengguna.
// Data tiap tab disimpan di brand pada kolomnya sendiri, jadi tab yang tidak
// dipakai tidak mengubah data tab lain.
//
// Tahap 0: daftar tab per peran + kolom data.
// Tahap 2: Atur Tab (sembunyi, urut, tab Daftar/Catatan buatan sendiri, pustaka).
// Tahap 3: Papan bebas (mindmap, BMC, SWOT, Ide Bisnis).

import { parseCsv } from "./imporData.js";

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

// ========== TAB PER PERAN ==========
// Tiap tab peran memakai bentuk Daftar dengan kolom siap pakai.
const k = (id, nama, tipe, extra = {}) => ({ id, nama, tipe, wajib: false, ...extra });
const pilih = (opsi) => ({ tipe: "pilihan", opsi });
const total = (kolomId) => ({ kolomId, mode: "total" });
const rata = (kolomId) => ({ kolomId, mode: "rata" });
const tabDaftar = (id, label, deskripsi, kolom, ringkasan = null) => ({
  id,
  label,
  ikon: "daftar",
  komponen: "daftar",
  bentuk: "daftar",
  deskripsi,
  pustaka: true,
  siap: true,
  kolom,
  ringkasan,
});

const TAB_PERAN = {
  // Akuntansi
  "arus-kas": tabDaftar("arus-kas", "Arus Kas", "Catat uang masuk dan keluar.", [
    k("tanggal", "Tanggal", "tanggal", { wajib: true }),
    k("jenis", "Jenis", "pilihan", { wajib: true, ...pilih(["Masuk", "Keluar"]) }),
    k("kategori", "Kategori", "teks"),
    k("keterangan", "Keterangan", "teks"),
    k("jumlah", "Jumlah", "angka", { wajib: true }),
    k("metode", "Metode", "teks"),
    k("bukti", "Tautan bukti", "tautan"),
  ]),
  forecast: tabDaftar("forecast", "Forecast", "Perkiraan kas bulan depan.", [
    k("bulan", "Bulan", "teks", { wajib: true }),
    k("kategori", "Kategori", "teks"),
    k("keterangan", "Keterangan", "teks"),
    k("masuk", "Perkiraan masuk", "angka"),
    k("keluar", "Perkiraan keluar", "angka"),
    k("catatan", "Catatan", "panjang"),
  ]),
  tagihan: tabDaftar("tagihan", "Tagihan & Hutang", "Piutang dan hutang beserta statusnya.", [
    k("jenis", "Jenis", "pilihan", { wajib: true, ...pilih(["Tagihan", "Hutang"]) }),
    k("pihak", "Nama pihak", "teks", { wajib: true }),
    k("nomor", "Nomor", "teks"),
    k("tanggal", "Tanggal", "tanggal"),
    k("jatuh_tempo", "Jatuh tempo", "tanggal"),
    k("jumlah", "Jumlah", "angka"),
    k("dibayar", "Sudah dibayar", "angka"),
    k("sisa", "Sisa", "angka"),
    k("status", "Status", "pilihan", { ...pilih(["Belum", "Sebagian", "Lunas"]) }),
    k("catatan", "Catatan", "panjang"),
  ], total("sisa")),
  rekonsiliasi: tabDaftar("rekonsiliasi", "Rekonsiliasi", "Cocokkan catatan buku dengan mutasi bank.", [
    k("tanggal", "Tanggal", "tanggal"),
    k("akun", "Akun", "teks"),
    k("saldo_buku", "Saldo buku", "angka"),
    k("saldo_bank", "Saldo bank", "angka"),
    k("selisih", "Selisih", "angka"),
    k("penyebab", "Penyebab", "teks"),
    k("status", "Status", "pilihan", { ...pilih(["Beres", "Belum"]) }),
    k("catatan", "Catatan", "panjang"),
  ]),
  pajak: tabDaftar("pajak", "Pajak & Tenggat", "Tenggat pajak dan statusnya.", [
    k("jenis", "Jenis", "pilihan", { ...pilih(["PPh", "SPT", "Lainnya"]) }),
    k("periode", "Periode", "teks"),
    k("tenggat", "Tenggat", "tanggal"),
    k("jumlah", "Jumlah", "angka"),
    k("status", "Status", "pilihan", { ...pilih(["Belum", "Proses", "Selesai"]) }),
    k("bukti", "Tautan bukti", "tautan"),
    k("catatan", "Catatan", "panjang"),
  ]),
  "dokumen-akuntansi": tabDaftar("dokumen-akuntansi", "Dokumen", "Kumpulan tautan bukti dan dokumen.", [
    k("nama", "Nama", "teks", { wajib: true }),
    k("jenis", "Jenis", "pilihan", { ...pilih(["Invoice", "Faktur", "Bukti bayar", "Lain"]) }),
    k("nomor", "Nomor", "teks"),
    k("tanggal", "Tanggal", "tanggal"),
    k("tautan", "Tautan file", "tautan"),
    k("catatan", "Catatan", "panjang"),
  ]),

  // Teknisi & Karyawan
  kunjungan: tabDaftar("kunjungan", "Kunjungan & Rute", "Daftar tempat yang harus dikunjungi.", [
    k("pelanggan", "Pelanggan", "teks", { wajib: true }),
    k("alamat", "Alamat", "panjang"),
    k("tanggal", "Tanggal", "tanggal"),
    k("jam_mulai", "Jam mulai", "teks"),
    k("jam_selesai", "Jam selesai", "teks"),
    k("urutan", "Urutan", "angka"),
    k("status", "Status", "pilihan", { ...pilih(["Rencana", "Jalan", "Selesai", "Batal"]) }),
    k("catatan", "Catatan", "panjang"),
  ]),
  "work-order": tabDaftar("work-order", "Work Order", "Tiket perbaikan dan perawatan.", [
    k("nomor", "Nomor", "teks"),
    k("pelanggan_mesin", "Pelanggan / mesin", "teks", { wajib: true }),
    k("keluhan", "Keluhan / kerusakan", "panjang"),
    k("prioritas", "Prioritas", "pilihan", { ...pilih(["Rendah", "Sedang", "Tinggi"]) }),
    k("status", "Status", "pilihan", { ...pilih(["Baru", "Dikerjakan", "Selesai"]) }),
    k("teknisi", "Teknisi", "teks"),
    k("tanggal", "Tanggal", "tanggal"),
    k("komponen", "Komponen terpakai", "panjang"),
    k("biaya", "Biaya", "angka"),
    k("catatan", "Catatan", "panjang"),
  ]),
  material: tabDaftar("material", "Material", "Stok suku cadang atau bahan baku.", [
    k("nama", "Nama", "teks", { wajib: true }),
    k("satuan", "Satuan", "teks"),
    k("stok", "Stok", "angka"),
    k("minimum", "Stok minimum", "angka"),
    k("lokasi", "Lokasi", "teks"),
    k("catatan", "Catatan", "panjang"),
  ]),
  absensi: tabDaftar("absensi", "Absensi", "Catat jam kerja dan shift.", [
    k("tanggal", "Tanggal", "tanggal", { wajib: true }),
    k("shift", "Shift", "pilihan", { ...pilih(["Pagi", "Siang", "Malam"]) }),
    k("jam_masuk", "Jam masuk", "teks"),
    k("jam_pulang", "Jam pulang", "teks"),
    k("lembur", "Lembur (jam)", "angka"),
    k("lokasi", "Lokasi", "teks"),
    k("catatan", "Catatan", "panjang"),
  ]),
  checklist: tabDaftar("checklist", "Checklist Harian", "Daftar periksa harian mesin atau area.", [
    k("tanggal", "Tanggal", "tanggal", { wajib: true }),
    k("area", "Area / mesin", "teks"),
    k("butir", "Butir yang dicek", "panjang"),
    k("temuan", "Temuan", "panjang"),
    k("status", "Status", "pilihan", { ...pilih(["Beres", "Belum"]) }),
    k("catatan", "Catatan", "panjang"),
  ]),
  "target-hasil": tabDaftar("target-hasil", "Target & Hasil", "Bandingkan target dan hasil kerja.", [
    k("tanggal", "Tanggal", "tanggal", { wajib: true }),
    k("shift", "Shift", "pilihan", { ...pilih(["Pagi", "Siang", "Malam"]) }),
    k("target", "Target", "angka"),
    k("hasil", "Hasil", "angka"),
    k("cacat", "Cacat", "angka"),
    k("capaian", "Capaian (%)", "angka"),
    k("catatan", "Catatan", "panjang"),
  ], rata("capaian")),
  "laporan-masalah": tabDaftar("laporan-masalah", "Laporan Masalah", "Laporkan gangguan mesin atau area.", [
    k("tanggal", "Tanggal", "tanggal"),
    k("mesin", "Mesin / area", "teks", { wajib: true }),
    k("masalah", "Masalah", "panjang"),
    k("foto", "Tautan foto", "tautan"),
    k("status", "Status", "pilihan", { ...pilih(["Terbuka", "Ditangani", "Selesai"]) }),
    k("tindak_lanjut", "Tindak lanjut", "panjang"),
    k("catatan", "Catatan", "panjang"),
  ]),

  // Industri & K3
  "jadwal-produksi": tabDaftar("jadwal-produksi", "Jadwal Produksi", "Jadwal produksi per mesin.", [
    k("tanggal", "Tanggal", "tanggal", { wajib: true }),
    k("mesin", "Mesin", "teks"),
    k("produk", "Produk", "teks"),
    k("batch", "Nomor batch", "teks"),
    k("rencana", "Jumlah rencana", "angka"),
    k("jadi", "Jumlah jadi", "angka"),
    k("status", "Status", "pilihan", { ...pilih(["Rencana", "Jalan", "Selesai", "Tertunda"]) }),
    k("catatan", "Catatan", "panjang"),
  ]),
  inspeksi: tabDaftar("inspeksi", "Inspeksi & Temuan", "Temuan inspeksi mutu, mesin, atau bahaya.", [
    k("tanggal", "Tanggal", "tanggal", { wajib: true }),
    k("area", "Area / mesin", "teks"),
    k("temuan", "Temuan", "panjang"),
    k("foto", "Tautan foto", "tautan"),
    k("tindakan", "Tindakan", "panjang"),
    k("penanggung_jawab", "Penanggung jawab", "teks"),
    k("tenggat", "Tenggat", "tanggal"),
    k("status", "Status", "pilihan", { ...pilih(["Terbuka", "Proses", "Selesai"]) }),
  ]),

  // Logistik
  pengiriman: tabDaftar("pengiriman", "Pengiriman", "Daftar kiriman barang.", [
    k("tanggal_kirim", "Tanggal kirim", "tanggal", { wajib: true }),
    k("pelanggan", "Pelanggan", "teks"),
    k("tujuan", "Tujuan", "teks"),
    k("ekspedisi", "Ekspedisi", "teks"),
    k("resi", "Nomor resi", "teks"),
    k("jumlah", "Jumlah barang", "angka"),
    k("status", "Status", "pilihan", { ...pilih(["Disiapkan", "Dikirim", "Diterima", "Gagal"]) }),
    k("tanggal_terima", "Tanggal terima", "tanggal"),
    k("catatan", "Catatan", "panjang"),
  ]),
  rute: tabDaftar("rute", "Rute", "Urutan tujuan pengiriman.", [
    k("tanggal", "Tanggal", "tanggal", { wajib: true }),
    k("kendaraan", "Kendaraan / driver", "teks"),
    k("tujuan", "Tujuan berurutan", "panjang"),
    k("catatan", "Catatan", "panjang"),
  ]),
  "dokumen-logistik": tabDaftar("dokumen-logistik", "Dokumen", "Dokumen kiriman.", [
    k("jenis", "Jenis", "pilihan", { ...pilih(["Invoice", "Packing list", "Kepabeanan", "Lain"]) }),
    k("nomor", "Nomor", "teks"),
    k("kiriman", "Kiriman terkait", "teks"),
    k("tanggal", "Tanggal", "tanggal"),
    k("tautan", "Tautan file", "tautan"),
    k("status", "Status", "pilihan", { ...pilih(["Lengkap", "Kurang"]) }),
    k("catatan", "Catatan", "panjang"),
  ]),
  "stok-gudang": tabDaftar("stok-gudang", "Stok Gudang", "Stok barang di gudang.", [
    k("nama", "Nama barang", "teks", { wajib: true }),
    k("stok", "Stok", "angka"),
    k("satuan", "Satuan", "teks"),
    k("lokasi", "Lokasi rak", "teks"),
    k("minimum", "Stok minimum", "angka"),
    k("masuk_terakhir", "Tanggal masuk terakhir", "tanggal"),
    k("catatan", "Catatan", "panjang"),
  ]),

  // K3
  insiden: tabDaftar("insiden", "Insiden", "Catat kecelakaan dan kejadian nyaris celaka.", [
    k("tanggal", "Tanggal", "tanggal", { wajib: true }),
    k("lokasi", "Lokasi", "teks"),
    k("jenis", "Jenis", "pilihan", { ...pilih(["Kecelakaan", "Nyaris celaka", "Kerusakan"]) }),
    k("kronologi", "Kronologi", "panjang"),
    k("dampak", "Dampak", "panjang"),
    k("tingkat", "Tingkat", "pilihan", { ...pilih(["Ringan", "Sedang", "Berat"]) }),
    k("tindak_lanjut", "Tindak lanjut", "panjang"),
    k("status", "Status", "pilihan", { ...pilih(["Terbuka", "Proses", "Selesai"]) }),
    k("foto", "Tautan foto", "tautan"),
  ]),
  "checklist-apd": tabDaftar("checklist-apd", "Checklist APD", "Periksa alat pelindung diri.", [
    k("tanggal", "Tanggal", "tanggal", { wajib: true }),
    k("pekerja", "Pekerja / area", "teks"),
    k("apd", "Daftar APD", "panjang"),
    k("status", "Status", "pilihan", { ...pilih(["Lengkap", "Tidak lengkap"]) }),
    k("catatan", "Catatan", "panjang"),
  ]),
  sertifikat: tabDaftar("sertifikat", "Pelatihan & Sertifikat", "Pelatihan dan masa berlaku sertifikat.", [
    k("nama", "Nama", "teks", { wajib: true }),
    k("jenis", "Jenis", "pilihan", { ...pilih(["Sertifikat", "Pelatihan"]) }),
    k("pemegang", "Pemegang", "teks"),
    k("mulai", "Tanggal mulai", "tanggal"),
    k("berlaku", "Berlaku sampai", "tanggal"),
    k("tautan", "Tautan file", "tautan"),
    k("catatan", "Catatan", "panjang"),
  ]),

  // General manager
  kpi: tabDaftar("kpi", "KPI & Target", "Target dan hasil per divisi.", [
    k("periode", "Periode", "teks", { wajib: true }),
    k("divisi", "Divisi", "teks"),
    k("indikator", "Indikator", "teks"),
    k("satuan", "Satuan", "teks"),
    k("target", "Target", "angka"),
    k("hasil", "Hasil", "angka"),
    k("capaian", "Capaian (%)", "angka"),
    k("catatan", "Catatan", "panjang"),
  ], rata("capaian")),
  anggaran: tabDaftar("anggaran", "Anggaran", "Rencana dan realisasi biaya.", [
    k("periode", "Periode", "teks"),
    k("pos", "Pos", "teks", { wajib: true }),
    k("anggaran", "Anggaran", "angka"),
    k("realisasi", "Realisasi", "angka"),
    k("selisih", "Selisih", "angka"),
    k("catatan", "Catatan", "panjang"),
  ]),
  risiko: tabDaftar("risiko", "Risiko", "Daftar risiko dan tindakannya.", [
    k("risiko", "Risiko", "teks", { wajib: true }),
    k("dampak", "Dampak", "teks"),
    k("kemungkinan", "Kemungkinan", "pilihan", { ...pilih(["Rendah", "Sedang", "Tinggi"]) }),
    k("skor", "Skor", "angka"),
    k("tindakan", "Tindakan", "panjang"),
    k("penanggung_jawab", "Penanggung jawab", "teks"),
    k("status", "Status", "pilihan", { ...pilih(["Terbuka", "Selesai"]) }),
  ]),
  keputusan: tabDaftar("keputusan", "Keputusan", "Hasil rapat dan tindak lanjut.", [
    k("tanggal", "Tanggal", "tanggal"),
    k("keputusan", "Keputusan", "panjang", { wajib: true }),
    k("penanggung_jawab", "Penanggung jawab", "teks"),
    k("tenggat", "Tenggat", "tanggal"),
    k("status", "Status", "pilihan", { ...pilih(["Belum", "Proses", "Selesai"]) }),
    k("catatan", "Catatan", "panjang"),
  ]),
  "ringkasan-tim": tabDaftar("ringkasan-tim", "Ringkasan Tim", "Catat angka penting dari brand bawahan yang dibagikan ke Anda.", [
    k("periode", "Periode", "teks"),
    k("brand", "Brand / tim", "teks", { wajib: true }),
    k("indikator", "Indikator", "teks"),
    k("nilai", "Nilai", "angka"),
    k("catatan", "Catatan", "panjang"),
  ]),

  // Pelajar
  tugas: tabDaftar("tugas", "Tugas & Tenggat", "Daftar tugas sekolah atau kuliah.", [
    k("mapel", "Mata pelajaran", "teks", { wajib: true }),
    k("tugas", "Tugas", "teks"),
    k("tenggat", "Tenggat", "tanggal"),
    k("status", "Status", "pilihan", { ...pilih(["Belum", "Proses", "Selesai"]) }),
    k("nilai", "Nilai", "angka"),
    k("catatan", "Catatan", "panjang"),
  ]),
  "jadwal-kuliah": tabDaftar("jadwal-kuliah", "Jadwal Kuliah", "Jadwal pelajaran mingguan.", [
    k("hari", "Hari", "pilihan", { ...pilih(["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]) }),
    k("jam_mulai", "Jam mulai", "teks"),
    k("jam_selesai", "Jam selesai", "teks"),
    k("mapel", "Mata pelajaran", "teks", { wajib: true }),
    k("ruang", "Ruang", "teks"),
    k("guru", "Guru / dosen", "teks"),
  ]),
  "catatan-materi": tabDaftar("catatan-materi", "Catatan Materi", "Catatan belajar per mata pelajaran.", [
    k("mapel", "Mata pelajaran", "teks"),
    k("judul", "Judul", "teks", { wajib: true }),
    k("isi", "Isi catatan", "panjang"),
    k("tautan", "Tautan file", "tautan"),
    k("tanggal", "Tanggal", "tanggal"),
  ]),
  nilai: tabDaftar("nilai", "Nilai & Kuis", "Catat nilai kuis, ujian, dan tugas.", [
    k("tanggal", "Tanggal", "tanggal"),
    k("mapel", "Mata pelajaran", "teks", { wajib: true }),
    k("jenis", "Jenis", "pilihan", { ...pilih(["Kuis", "Ujian", "Tugas"]) }),
    k("nilai", "Nilai", "angka"),
    k("target", "Target", "angka"),
    k("catatan", "Catatan", "panjang"),
  ], rata("nilai")),

  // Organisasi
  program: tabDaftar("program", "Program & Acara", "Rencana acara organisasi.", [
    k("nama", "Nama acara", "teks", { wajib: true }),
    k("tanggal", "Tanggal", "tanggal"),
    k("lokasi", "Lokasi", "teks"),
    k("panitia", "Panitia", "teks"),
    k("anggaran", "Anggaran", "angka"),
    k("status", "Status", "pilihan", { ...pilih(["Rencana", "Jalan", "Selesai"]) }),
    k("catatan", "Catatan", "panjang"),
  ]),
  anggota: tabDaftar("anggota", "Anggota & Divisi", "Daftar anggota organisasi.", [
    k("nama", "Nama", "teks", { wajib: true }),
    k("kontak", "Kontak", "teks"),
    k("divisi", "Divisi", "teks"),
    k("peran", "Peran / jabatan", "teks"),
    k("status", "Status", "pilihan", { ...pilih(["Aktif", "Tidak aktif"]) }),
    k("catatan", "Catatan", "panjang"),
  ]),
  "tugas-panitia": tabDaftar("tugas-panitia", "Tugas Panitia", "Pembagian tugas acara.", [
    k("acara", "Acara terkait", "teks"),
    k("tugas", "Tugas", "teks", { wajib: true }),
    k("penanggung_jawab", "Penanggung jawab", "teks"),
    k("tenggat", "Tenggat", "tanggal"),
    k("status", "Status", "pilihan", { ...pilih(["Belum", "Proses", "Selesai"]) }),
    k("catatan", "Catatan", "panjang"),
  ]),
  "kas-organisasi": tabDaftar("kas-organisasi", "Kas Organisasi", "Uang masuk dan keluar organisasi.", [
    k("tanggal", "Tanggal", "tanggal", { wajib: true }),
    k("jenis", "Jenis", "pilihan", { ...pilih(["Masuk", "Keluar"]) }),
    k("keterangan", "Keterangan", "teks"),
    k("jumlah", "Jumlah", "angka"),
    k("catatan", "Catatan", "panjang"),
  ]),

  // Content creator
  "kalender-konten": tabDaftar("kalender-konten", "Kalender Konten", "Rencana tayang konten.", [
    k("judul", "Judul", "teks", { wajib: true }),
    k("kanal", "Kanal", "pilihan", { ...pilih(["Instagram", "TikTok", "YouTube", "Lainnya"]) }),
    k("format", "Format", "pilihan", { ...pilih(["Video", "Gambar", "Tulisan"]) }),
    k("tanggal_tayang", "Tanggal tayang", "tanggal"),
    k("status", "Status", "pilihan", { ...pilih(["Ide", "Produksi", "Siap", "Tayang"]) }),
    k("penanggung_jawab", "Penanggung jawab", "teks"),
    k("tautan", "Tautan", "tautan"),
  ]),
  "gudang-ide": tabDaftar("gudang-ide", "Gudang Ide", "Simpan ide konten.", [
    k("ide", "Ide", "teks", { wajib: true }),
    k("referensi", "Referensi", "teks"),
    k("audiens", "Audiens", "teks"),
    k("prioritas", "Prioritas", "pilihan", { ...pilih(["Tinggi", "Sedang", "Rendah"]) }),
    k("status", "Status", "pilihan", { ...pilih(["Ide", "Diambil"]) }),
    k("catatan", "Catatan", "panjang"),
  ]),
  "aset-konten": tabDaftar("aset-konten", "Aset & Naskah", "Tautan file dan status naskah.", [
    k("judul", "Judul", "teks", { wajib: true }),
    k("konten", "Konten terkait", "teks"),
    k("tautan", "Tautan file", "tautan"),
    k("versi", "Versi / revisi", "teks"),
    k("status", "Status", "pilihan", { ...pilih(["Draft", "Revisi", "Disetujui"]) }),
    k("catatan", "Catatan", "panjang"),
  ]),
  "performa-konten": tabDaftar("performa-konten", "Performa Konten", "Hasil konten: view, like, klik.", [
    k("konten", "Konten", "teks", { wajib: true }),
    k("tanggal", "Tanggal", "tanggal"),
    k("kanal", "Kanal", "teks"),
    k("view", "View", "angka"),
    k("like", "Like", "angka"),
    k("komentar", "Komentar", "angka"),
    k("klik", "Klik", "angka"),
    k("catatan", "Catatan", "panjang"),
  ], total("view")),
};

// Semua definisi tab ada di satu tempat.
export const TAB_REGISTRY = {
  ...TAB_DASAR,
  ...TAB_PUSTAKA,
  ...TAB_PERAN,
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

// ========== IMPOR / EKSPOR CSV TAB DAFTAR ==========
function kunciHeader(teks) {
  return String(teks || "").trim().toLowerCase();
}

function nilaiCsvSel(teks) {
  const s = String(teks ?? "");
  return /[";,\n\r"]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function angkaDariTeks(teks) {
  const bersih = String(teks ?? "").trim().replace(/\s/g, "");
  if (bersih === "") return "";
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(bersih)) {
    return Number(bersih.replace(/\./g, "").replace(",", "."));
  }
  const n = Number(bersih.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

// Baca CSV untuk tab Daftar. Baris pertama = nama kolom (sama dengan nama
// kolom tab). Baris yang tidak memenuhi kolom wajib dilewati.
export function parseCsvTabel(kolom, teks) {
  const daftar = Array.isArray(kolom) ? kolom : [];
  const baris = parseCsv(teks);
  if (baris.length < 2) {
    return { ok: false, error: "File CSV harus berisi judul kolom dan minimal satu baris data.", rows: [] };
  }
  const header = baris[0].map(kunciHeader);
  const indeks = new Map();
  daftar.forEach((k) => {
    const i = header.indexOf(kunciHeader(k.nama));
    if (i >= 0) indeks.set(k.id, i);
  });
  if (indeks.size === 0) {
    return { ok: false, error: "Judul kolom tidak cocok dengan kolom tab ini.", rows: [] };
  }
  const rows = [];
  baris.slice(1).forEach((sel) => {
    if (!sel.some((x) => String(x).trim() !== "")) return;
    const nilai = {};
    daftar.forEach((k) => {
      const mentah = indeks.has(k.id) ? String(sel[indeks.get(k.id)] ?? "").trim() : "";
      if (k.tipe === "angka") nilai[k.id] = angkaDariTeks(mentah);
      else if (k.tipe === "centang") nilai[k.id] = ["ya", "true", "1", "yes", "v"].includes(mentah.toLowerCase());
      else nilai[k.id] = mentah;
    });
    if (daftar.some((k) => k.wajib && (nilai[k.id] === "" || nilai[k.id] === undefined))) return;
    rows.push({ id: idAcak("row"), nilai, dibuat: new Date().toISOString() });
  });
  if (rows.length === 0) {
    return { ok: false, error: "Tidak ada baris valid untuk diimpor.", rows: [] };
  }
  return { ok: true, error: "", rows };
}

export function csvDariTabel(kolom, data) {
  const daftar = Array.isArray(kolom) ? kolom : [];
  const baris = Array.isArray(data) ? data : [];
  const kepala = daftar.map((k) => nilaiCsvSel(k.nama)).join(",");
  const isi = baris.map((r) => daftar.map((k) => {
    const v = r?.nilai?.[k.id];
    if (k.tipe === "centang") return v ? "Ya" : "Tidak";
    return nilaiCsvSel(v ?? "");
  }).join(","));
  return [kepala, ...isi].join("\n");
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

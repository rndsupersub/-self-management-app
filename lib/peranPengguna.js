// lib/peranPengguna.js
// Pilihan peran saat pertama masuk. Peran hanya mengatur menu mana yang
// tampil di awal. User tetap bisa mengubahnya kapan saja di Kelola Menu.

import { DEFAULT_MENUS } from "./defaultData.js";
import { DEFAULT_SECTIONS, DEFAULT_SUMBER, DEFAULT_KATEGORI_KEGIATAN } from "./pekerjaanData.js";

// Template netral untuk peran non-R&D: tanpa bagian vendor dan dump ideas.
export const DEFAULT_SECTIONS_NETRAL = [
  {
    id: "umum",
    label: "Umum",
    deskripsi: "Catatan umum pekerjaan.",
    tipe: "teks",
    contoh: ["Tugas utama hari ini", "Catatan penting"],
  },
];
export const DEFAULT_SUMBER_NETRAL = [
  { id: "umum", label: "Umum", warna: "gray" },
];

// Sumber kegiatan per peran. Semua peran juga bisa menambah sumber sendiri
// lewat Kelola Prioritas & Sumber.
export const TEMPLATE_SUMBER_PER_PERAN = {
  profesional: DEFAULT_SUMBER,
  teknisi: [
    { id: "atasan", label: "Atasan", warna: "blue" },
    { id: "pelanggan", label: "Pelanggan", warna: "orange" },
    { id: "tim", label: "Tim", warna: "pink" },
    { id: "diri", label: "Diri sendiri", warna: "green" },
    { id: "lainnya", label: "Lainnya", warna: "gray" },
  ],
  karyawan: [
    { id: "atasan", label: "Atasan", warna: "blue" },
    { id: "rekan", label: "Rekan kerja", warna: "pink" },
    { id: "diri", label: "Diri sendiri", warna: "green" },
    { id: "lainnya", label: "Lainnya", warna: "gray" },
  ],
  akuntansi: [
    { id: "atasan", label: "Atasan", warna: "blue" },
    { id: "klien", label: "Klien", warna: "orange" },
    { id: "sistem", label: "Sistem & bukti", warna: "purple" },
    { id: "diri", label: "Diri sendiri", warna: "green" },
    { id: "lainnya", label: "Lainnya", warna: "gray" },
  ],
  "content-creator": [
    { id: "audiens", label: "Audiens", warna: "orange" },
    { id: "tren", label: "Tren & riset", warna: "purple" },
    { id: "tim", label: "Tim", warna: "pink" },
    { id: "diri", label: "Diri sendiri", warna: "green" },
    { id: "lainnya", label: "Lainnya", warna: "gray" },
  ],
  wirausaha: [
    { id: "pelanggan", label: "Pelanggan", warna: "orange" },
    { id: "mitra", label: "Mitra", warna: "blue" },
    { id: "pasar", label: "Pasar", warna: "yellow" },
    { id: "diri", label: "Diri sendiri", warna: "green" },
    { id: "lainnya", label: "Lainnya", warna: "gray" },
  ],
  pelajar: [
    { id: "guru", label: "Guru / dosen", warna: "blue" },
    { id: "teman", label: "Teman", warna: "pink" },
    { id: "referensi", label: "Referensi", warna: "purple" },
    { id: "diri", label: "Diri sendiri", warna: "green" },
    { id: "lainnya", label: "Lainnya", warna: "gray" },
  ],
  organisasi: [
    { id: "pengurus", label: "Pengurus", warna: "blue" },
    { id: "anggota", label: "Anggota", warna: "pink" },
    { id: "mitra", label: "Mitra", warna: "orange" },
    { id: "diri", label: "Diri sendiri", warna: "green" },
    { id: "lainnya", label: "Lainnya", warna: "gray" },
  ],
  "general-manager": [
    { id: "direksi", label: "Direksi", warna: "purple" },
    { id: "tim", label: "Tim", warna: "pink" },
    { id: "klien", label: "Klien", warna: "orange" },
    { id: "diri", label: "Diri sendiri", warna: "green" },
    { id: "lainnya", label: "Lainnya", warna: "gray" },
  ],
  industri: [
    { id: "produksi", label: "Produksi", warna: "yellow" },
    { id: "supervisor", label: "Supervisor", warna: "blue" },
    { id: "maintenance", label: "Maintenance", warna: "brown" },
    { id: "diri", label: "Diri sendiri", warna: "green" },
    { id: "lainnya", label: "Lainnya", warna: "gray" },
  ],
  logistik: [
    { id: "pelanggan", label: "Pelanggan", warna: "orange" },
    { id: "vendor", label: "Vendor", warna: "brown" },
    { id: "gudang", label: "Gudang", warna: "yellow" },
    { id: "diri", label: "Diri sendiri", warna: "green" },
    { id: "lainnya", label: "Lainnya", warna: "gray" },
  ],
  k3: [
    { id: "supervisor", label: "Supervisor", warna: "blue" },
    { id: "pekerja", label: "Pekerja", warna: "orange" },
    { id: "regulasi", label: "Regulasi", warna: "purple" },
    { id: "diri", label: "Diri sendiri", warna: "green" },
    { id: "lainnya", label: "Lainnya", warna: "gray" },
  ],
  lainnya: DEFAULT_SUMBER_NETRAL,
};

// Template kategori kalender per peran. R&D tetap memakai kategori lama.
// `customHex` kosong berarti warna diambil dari palet `warna`.
export const TEMPLATE_KATEGORI_PER_PERAN = {
  profesional: null, // memakai DEFAULT_KATEGORI_KEGIATAN (R&D)
  teknisi: [
    { id: "teknisi_absensi", label: "Absensi & lokasi", warna: "green", customHex: "" },
    { id: "teknisi_jadwal", label: "Jadwal & rute", warna: "blue", customHex: "" },
    { id: "teknisi_workorder", label: "Work order", warna: "purple", customHex: "" },
    { id: "teknisi_inspeksi", label: "Inspeksi & diagnosis", warna: "orange", customHex: "" },
    { id: "teknisi_perbaikan", label: "Perbaikan & material", warna: "yellow", customHex: "" },
    { id: "teknisi_keselamatan", label: "Keselamatan", warna: "red", customHex: "" },
    { id: "teknisi_laporan", label: "Laporan & serah-terima", warna: "teal", customHex: "" },
    { id: "teknisi_rapat", label: "Rapat", warna: "indigo", customHex: "" },
    { id: "teknisi_lainnya", label: "Lainnya", warna: "gray", customHex: "" },
  ],
  wirausaha: [
    { id: "wirausaha_operasional", label: "Tugas & operasional", warna: "blue", customHex: "" },
    { id: "wirausaha_penjualan", label: "Penjualan", warna: "green", customHex: "" },
    { id: "wirausaha_brand", label: "Brand & produk", warna: "purple", customHex: "" },
    { id: "wirausaha_keuangan", label: "Keuangan", warna: "yellow", customHex: "" },
    { id: "wirausaha_rapat", label: "Rapat", warna: "indigo", customHex: "" },
    { id: "wirausaha_pembayaran", label: "Pembayaran", warna: "red", customHex: "" },
    { id: "wirausaha_lainnya", label: "Lainnya", warna: "gray", customHex: "" },
  ],
  pelajar: [
    { id: "pelajar_tugas", label: "Tugas & PR", warna: "orange", customHex: "" },
    { id: "pelajar_materi", label: "Materi & catatan", warna: "blue", customHex: "" },
    { id: "pelajar_jadwal", label: "Jadwal kuliah", warna: "purple", customHex: "" },
    { id: "pelajar_riset", label: "Riset", warna: "teal", customHex: "" },
    { id: "pelajar_rapat", label: "Rapat", warna: "indigo", customHex: "" },
    { id: "pelajar_lainnya", label: "Lainnya", warna: "gray", customHex: "" },
  ],
  organisasi: [
    { id: "org_program", label: "Program & kegiatan", warna: "blue", customHex: "" },
    { id: "org_rapat", label: "Rapat & koordinasi", warna: "indigo", customHex: "" },
    { id: "org_tugas", label: "Tugas anggota", warna: "orange", customHex: "" },
    { id: "org_laporan", label: "Laporan", warna: "teal", customHex: "" },
    { id: "org_lainnya", label: "Lainnya", warna: "gray", customHex: "" },
  ],
  "general-manager": [
    { id: "gm_rencana", label: "Rencana & prioritas", warna: "blue", customHex: "" },
    { id: "gm_koordinasi", label: "Koordinasi tim", warna: "indigo", customHex: "" },
    { id: "gm_kpi", label: "KPI & dashboard", warna: "green", customHex: "" },
    { id: "gm_laporan", label: "Laporan operasional/keuangan", warna: "teal", customHex: "" },
    { id: "gm_anggaran", label: "Anggaran & sumber daya", warna: "yellow", customHex: "" },
    { id: "gm_risiko", label: "Risiko & hambatan", warna: "orange", customHex: "" },
    { id: "gm_evaluasi", label: "Evaluasi & keputusan", warna: "purple", customHex: "" },
    { id: "gm_rapat", label: "Rapat", warna: "pink", customHex: "" },
    { id: "gm_pembayaran", label: "Pembayaran", warna: "red", customHex: "" },
    { id: "gm_lainnya", label: "Lainnya", warna: "gray", customHex: "" },
  ],
  industri: [
    { id: "industri_jadwal", label: "Jadwal produksi", warna: "blue", customHex: "" },
    { id: "industri_workorder", label: "Work order", warna: "purple", customHex: "" },
    { id: "industri_inspeksi", label: "Inspeksi", warna: "orange", customHex: "" },
    { id: "industri_perbaikan", label: "Perbaikan", warna: "yellow", customHex: "" },
    { id: "industri_material", label: "Material", warna: "teal", customHex: "" },
    { id: "industri_keselamatan", label: "Keselamatan", warna: "red", customHex: "" },
    { id: "industri_laporan", label: "Laporan", warna: "green", customHex: "" },
    { id: "industri_rapat", label: "Rapat", warna: "indigo", customHex: "" },
    { id: "industri_lainnya", label: "Lainnya", warna: "gray", customHex: "" },
  ],
  logistik: [
    { id: "log_jadwal", label: "Jadwal pengiriman", warna: "blue", customHex: "" },
    { id: "log_rute", label: "Rute", warna: "teal", customHex: "" },
    { id: "log_dokumen", label: "Dokumen ekspor-impor", warna: "purple", customHex: "" },
    { id: "log_gudang", label: "Gudang", warna: "yellow", customHex: "" },
    { id: "log_status", label: "Status kargo", warna: "orange", customHex: "" },
    { id: "log_laporan", label: "Laporan", warna: "green", customHex: "" },
    { id: "log_rapat", label: "Rapat", warna: "indigo", customHex: "" },
    { id: "log_pembayaran", label: "Pembayaran", warna: "red", customHex: "" },
    { id: "log_lainnya", label: "Lainnya", warna: "gray", customHex: "" },
  ],
  k3: [
    { id: "k3_inspeksi", label: "Inspeksi", warna: "green", customHex: "" },
    { id: "k3_apd", label: "APD", warna: "blue", customHex: "" },
    { id: "k3_insiden", label: "Insiden", warna: "red", customHex: "" },
    { id: "k3_tindaklanjut", label: "Tindak lanjut", warna: "orange", customHex: "" },
    { id: "k3_dokumentasi", label: "Dokumentasi", warna: "purple", customHex: "" },
    { id: "k3_rapat", label: "Rapat", warna: "indigo", customHex: "" },
    { id: "k3_lainnya", label: "Lainnya", warna: "gray", customHex: "" },
  ],
  karyawan: [
    { id: "karyawan_absensi", label: "Absensi & shift", warna: "green", customHex: "" },
    { id: "karyawan_target", label: "Tugas/target produksi", warna: "blue", customHex: "" },
    { id: "karyawan_checklist", label: "Checklist mesin & area", warna: "purple", customHex: "" },
    { id: "karyawan_kualitas", label: "Kualitas", warna: "teal", customHex: "" },
    { id: "karyawan_keselamatan", label: "Keselamatan", warna: "red", customHex: "" },
    { id: "karyawan_gangguan", label: "Gangguan & bantuan", warna: "orange", customHex: "" },
    { id: "karyawan_hasil", label: "Hasil shift", warna: "yellow", customHex: "" },
    { id: "karyawan_rapat", label: "Rapat", warna: "indigo", customHex: "" },
    { id: "karyawan_lainnya", label: "Lainnya", warna: "gray", customHex: "" },
  ],
  akuntansi: [
    { id: "akun_aruskas", label: "Arus kas", warna: "green", customHex: "" },
    { id: "akun_rekonsiliasi", label: "Rekonsiliasi", warna: "blue", customHex: "" },
    { id: "akun_laporan", label: "Laporan", warna: "teal", customHex: "" },
    { id: "akun_pajak", label: "Pajak", warna: "red", customHex: "" },
    { id: "akun_dokumen", label: "Dokumen", warna: "purple", customHex: "" },
    { id: "akun_rapat", label: "Rapat", warna: "indigo", customHex: "" },
    { id: "akun_lainnya", label: "Lainnya", warna: "gray", customHex: "" },
  ],
  "content-creator": [
    { id: "konten_kalender", label: "Kalender konten", warna: "blue", customHex: "" },
    { id: "konten_ide", label: "Gudang ide", warna: "yellow", customHex: "" },
    { id: "konten_produksi", label: "Produksi konten", warna: "purple", customHex: "" },
    { id: "konten_publikasi", label: "Publikasi", warna: "green", customHex: "" },
    { id: "konten_benchmark", label: "Benchmark & tren", warna: "orange", customHex: "" },
    { id: "konten_performa", label: "Performa", warna: "teal", customHex: "" },
    { id: "konten_kolaborasi", label: "Kolaborasi & aset", warna: "pink", customHex: "" },
    { id: "konten_rapat", label: "Rapat", warna: "indigo", customHex: "" },
    { id: "konten_lainnya", label: "Lainnya", warna: "gray", customHex: "" },
  ],
  lainnya: null, // netral; bisa digabung dari peran dasar
};

export const DEFAULT_KATEGORI_NETRAL = [
  { id: "umum", label: "Umum", warna: "blue", customHex: "" },
  { id: "lainnya", label: "Lainnya", warna: "gray", customHex: "" },
];

// Template section per peran (titik mulai; pengguna bisa mengubahnya).
// `tipe` mengatur bentuk isian section. `contoh` hanya petunjuk saat kosong.
export const TEMPLATE_SECTIONS_PER_PERAN = {
  profesional: null, // memakai DEFAULT_SECTIONS (R&D)
  teknisi: [
    { id: "absensi", label: "Absensi & lokasi", deskripsi: "Mulai/selesai shift atau kunjungan.", tipe: "daftar", contoh: ["Absen masuk pukul 08.00", "Lokasi kunjungan"] },
    { id: "jadwal", label: "Jadwal & rute", deskripsi: "Lokasi, prioritas, estimasi, kontak.", tipe: "kalender", contoh: ["Kunjungan pelanggan A", "Servis rutin"] },
    { id: "workorder", label: "Work order", deskripsi: "Keluhan, instruksi, checklist pekerjaan.", tipe: "file", contoh: ["Tautan work order", "Instruksi dari atasan"] },
    { id: "inspeksi", label: "Inspeksi & diagnosis", deskripsi: "Kondisi awal, temuan, foto.", tipe: "gambar", contoh: ["Foto kondisi awal", "Foto temuan kerusakan"] },
    { id: "perbaikan", label: "Perbaikan & material", deskripsi: "Tindakan, suku cadang, waktu kerja.", tipe: "tabel", contoh: ["Komponen | Jumlah | Harga", "Oli | 2 liter | 120000"] },
    { id: "keselamatan", label: "Keselamatan", deskripsi: "Pemeriksaan alat/APD, bahaya, insiden.", tipe: "daftar", contoh: ["APD lengkap", "Area kerja aman"] },
    { id: "laporan", label: "Laporan & serah-terima", deskripsi: "Hasil, bukti kerja, tindak lanjut.", tipe: "teks", contoh: ["Hasil pekerjaan", "Tindak lanjut untuk shift berikutnya"] },
  ],
  karyawan: [
    { id: "absensi", label: "Absensi & shift", deskripsi: "Jam masuk, istirahat, pergantian shift.", tipe: "daftar", contoh: ["Absen masuk", "Serah terima shift"] },
    { id: "target", label: "Tugas/target produksi", deskripsi: "Instruksi kerja, kuantitas, prioritas.", tipe: "tabel", contoh: ["Target | Aktual | Selisih", "50 pcs | 48 pcs | -2"] },
    { id: "checklist", label: "Checklist mesin & area", deskripsi: "Kondisi awal, kebersihan, temuan.", tipe: "daftar", contoh: ["Mesin bersih", "Area rapi"] },
    { id: "kualitas", label: "Kualitas", deskripsi: "Pemeriksaan hasil dan produk cacat.", tipe: "teks", contoh: ["Jumlah produk cacat", "Penyebab cacat"] },
    { id: "keselamatan", label: "Keselamatan", deskripsi: "Checklist APD, bahaya, insiden.", tipe: "gambar", contoh: ["Foto area kerja", "Foto kondisi APD"] },
    { id: "gangguan", label: "Gangguan & bantuan", deskripsi: "Mesin bermasalah, bahan kurang, bantuan.", tipe: "teks", contoh: ["Mesin berhenti 10 menit", "Minta bantuan teknisi"] },
    { id: "hasil", label: "Hasil shift", deskripsi: "Output, kendala, catatan shift berikutnya.", tipe: "teks", contoh: ["Total output shift", "Catatan untuk shift berikutnya"] },
  ],
  akuntansi: [
    { id: "tugas", label: "Tugas hari ini", deskripsi: "Tagihan, pencatatan, rekonsiliasi, tindak lanjut.", tipe: "daftar", contoh: ["Catat transaksi", "Tagih invoice jatuh tempo"] },
    { id: "aruskas", label: "Arus kas", deskripsi: "Kas masuk/keluar, saldo, jatuh tempo.", tipe: "tabel", contoh: ["Tanggal | Masuk | Keluar", "20 Des | 5000000 | 1200000"] },
    { id: "forecast", label: "Forecast & anggaran", deskripsi: "Proyeksi keuangan dan asumsi.", tipe: "teks", contoh: ["Proyeksi bulan depan", "Asumsi yang dipakai"] },
    { id: "rekonsiliasi", label: "Rekonsiliasi & pengecekan", deskripsi: "Selisih akun, transaksi belum cocok.", tipe: "tabel", contoh: ["Akun | Buku | Bank", "Kas | 1000000 | 950000"] },
    { id: "laporan", label: "Laporan", deskripsi: "Status laporan, periode, tenggat, persetujuan.", tipe: "file", contoh: ["Tautan file laporan", "Status persetujuan"] },
    { id: "pajak", label: "Pajak & kepatuhan", deskripsi: "Kewajiban dan kalender tenggat.", tipe: "kalender", contoh: ["Setor PPh", "Lapor SPT"] },
    { id: "dokumen", label: "Dokumen & catatan", deskripsi: "Bukti transaksi, jurnal, catatan audit.", tipe: "file", contoh: ["Tautan bukti transaksi", "Catatan audit"] },
  ],
  "content-creator": [
    { id: "kalender", label: "Kalender konten", deskripsi: "Kanal, tanggal, status, penanggung jawab.", tipe: "kalender", contoh: ["Upload video utama", "Posting carousel"] },
    { id: "ide", label: "Gudang ide", deskripsi: "Ide, referensi, audiens, format, prioritas.", tipe: "daftar", contoh: ["Ide konten minggu depan", "Referensi dari kompetitor"] },
    { id: "produksi", label: "Produksi konten", deskripsi: "Brief, naskah, aset, revisi, persetujuan.", tipe: "file", contoh: ["Tautan naskah", "Tautan aset video"] },
    { id: "publikasi", label: "Publikasi", deskripsi: "Jadwal unggah, tautan, checklist sebelum tayang.", tipe: "file", contoh: ["Tautan konten tayang", "Checklist sebelum upload"] },
    { id: "benchmark", label: "Benchmark & tren", deskripsi: "Konten pesaing, topik populer, inspirasi.", tipe: "gambar", contoh: ["Tangkapan layar konten pesaing", "Topik yang sedang naik"] },
    { id: "performa", label: "Performa", deskripsi: "Jangkauan, interaksi, klik, pembelajaran.", tipe: "tabel", contoh: ["Konten | View | Like", "Video A | 12000 | 850"] },
    { id: "kolaborasi", label: "Kolaborasi & aset", deskripsi: "Tugas tim, file, izin penggunaan.", tipe: "daftar", contoh: ["Tunggu persetujuan klien", "Minta aset dari tim"] },
  ],
  wirausaha: [
    { id: "tugas", label: "Tugas & operasional", deskripsi: "Tugas harian usaha.", tipe: "daftar", contoh: ["Cek stok", "Balas pesan pelanggan"] },
    { id: "penjualan", label: "Penjualan", deskripsi: "Order, pelanggan, pengiriman.", tipe: "tabel", contoh: ["Pelanggan | Produk | Nilai", "Toko A | Produk B | 250000"] },
    { id: "brand", label: "Brand & produk", deskripsi: "Produk, brand, pengembangan.", tipe: "gambar", contoh: ["Desain kemasan", "Mockup produk baru"] },
    { id: "keuangan", label: "Keuangan", deskripsi: "Pemasukan, pengeluaran, anggaran.", tipe: "tabel", contoh: ["Kategori | Pemasukan | Pengeluaran", "Penjualan | 3000000 | 0"] },
    { id: "laporan", label: "Laporan", deskripsi: "Ringkasan usaha.", tipe: "teks", contoh: ["Ringkasan minggu ini", "Kendala dan rencana"] },
  ],
  pelajar: [
    { id: "tugas", label: "Tugas & PR", deskripsi: "Tugas sekolah/kuliah.", tipe: "daftar", contoh: ["Kerjakan tugas A", "Kumpul PR B"] },
    { id: "materi", label: "Materi & catatan", deskripsi: "Catatan belajar, referensi.", tipe: "file", contoh: ["Tautan slide materi", "Catatan kuliah"] },
    { id: "jadwal", label: "Jadwal kuliah", deskripsi: "Jadwal kelas, ujian.", tipe: "kalender", contoh: ["Kelas pagi", "Ujian tengah semester"] },
    { id: "riset", label: "Riset", deskripsi: "Riset dan tugas akhir.", tipe: "teks", contoh: ["Judul riset", "Sumber referensi"] },
  ],
  organisasi: [
    { id: "program", label: "Program & kegiatan", deskripsi: "Program kerja, kegiatan.", tipe: "daftar", contoh: ["Rapat bulanan", "Acara bakti sosial"] },
    { id: "rapat", label: "Rapat & koordinasi", deskripsi: "Agenda, keputusan, tindak lanjut.", tipe: "kalender", contoh: ["Rapat pengurus", "Evaluasi program"] },
    { id: "tugas", label: "Tugas anggota", deskripsi: "Pembagian tugas.", tipe: "daftar", contoh: ["Anggota A: konsumsi", "Anggota B: publikasi"] },
    { id: "laporan", label: "Laporan", deskripsi: "Laporan kegiatan.", tipe: "file", contoh: ["Tautan laporan kegiatan", "Dokumentasi acara"] },
  ],
  "general-manager": [
    { id: "rencana", label: "Rencana & prioritas", deskripsi: "Sasaran, inisiatif, tenggat, pemilik.", tipe: "daftar", contoh: ["Prioritas kuartal", "Pemilik inisiatif"] },
    { id: "koordinasi", label: "Koordinasi tim", deskripsi: "Agenda, keputusan, dependensi, tindak lanjut.", tipe: "kalender", contoh: ["Rapat manajemen", "Koordinasi lintas tim"] },
    { id: "kpi", label: "KPI & dashboard", deskripsi: "Target vs aktual, tren, indikator bermasalah.", tipe: "tabel", contoh: ["KPI | Target | Aktual", "Penjualan | 100 | 85"] },
    { id: "laporan", label: "Laporan operasional/keuangan", deskripsi: "Ringkasan lintas fungsi.", tipe: "file", contoh: ["Tautan laporan operasional", "Laporan keuangan bulanan"] },
    { id: "anggaran", label: "Anggaran & sumber daya", deskripsi: "Biaya, kebutuhan staf, kapasitas.", tipe: "tabel", contoh: ["Pos | Anggaran | Realisasi", "Operasional | 5000000 | 4200000"] },
    { id: "risiko", label: "Risiko & hambatan", deskripsi: "Isu, dampak, tindakan, penanggung jawab.", tipe: "teks", contoh: ["Risiko keterlambatan", "Rencana mitigasi"] },
    { id: "evaluasi", label: "Evaluasi & keputusan", deskripsi: "Catatan keputusan dan progres.", tipe: "teks", contoh: ["Keputusan rapat", "Progres tindak lanjut"] },
  ],
  industri: [
    { id: "jadwal", label: "Jadwal produksi", deskripsi: "Jadwal mesin dan produksi.", tipe: "kalender", contoh: ["Produksi batch A", "Maintenance mesin"] },
    { id: "workorder", label: "Work order", deskripsi: "Instruksi kerja.", tipe: "file", contoh: ["Tautan work order", "Instruksi kerja"] },
    { id: "inspeksi", label: "Inspeksi", deskripsi: "Pemeriksaan mesin/area.", tipe: "gambar", contoh: ["Foto kondisi mesin", "Foto temuan"] },
    { id: "perbaikan", label: "Perbaikan", deskripsi: "Perbaikan dan maintenance.", tipe: "tabel", contoh: ["Mesin | Masalah | Tindakan", "Mesin A | Aus | Ganti part"] },
    { id: "material", label: "Material", deskripsi: "Bahan baku, stok.", tipe: "tabel", contoh: ["Material | Stok | Kebutuhan", "Bahan A | 100 kg | 80 kg"] },
    { id: "keselamatan", label: "Keselamatan", deskripsi: "K3, APD, insiden.", tipe: "daftar", contoh: ["APD lengkap", "Area aman"] },
    { id: "laporan", label: "Laporan", deskripsi: "Laporan produksi.", tipe: "teks", contoh: ["Output produksi", "Kendala produksi"] },
  ],
  logistik: [
    { id: "jadwal", label: "Jadwal pengiriman", deskripsi: "Jadwal kirim.", tipe: "kalender", contoh: ["Kirim ke pelanggan A", "Pengiriman batch B"] },
    { id: "rute", label: "Rute", deskripsi: "Rute pengiriman.", tipe: "diagram", contoh: ["Gudang -> Pelanggan A -> Pelanggan B", "Rute pulang"] },
    { id: "dokumen", label: "Dokumen ekspor-impor", deskripsi: "Dokumen kepabeanan.", tipe: "file", contoh: ["Tautan invoice", "Tautan dokumen kepabeanan"] },
    { id: "gudang", label: "Gudang", deskripsi: "Stok, lokasi barang.", tipe: "tabel", contoh: ["Barang | Stok | Lokasi", "Barang A | 50 | Rak 2"] },
    { id: "status", label: "Status kargo", deskripsi: "Status pengiriman.", tipe: "teks", contoh: ["Status kiriman", "Kendala di jalan"] },
    { id: "laporan", label: "Laporan", deskripsi: "Laporan logistik.", tipe: "tabel", contoh: ["Tanggal | Jumlah kirim | Kendala", "20 Des | 12 | 0"] },
  ],
  k3: [
    { id: "apd", label: "Checklist APD", deskripsi: "Pemeriksaan APD.", tipe: "daftar", contoh: ["Helm lengkap", "Sarung tangan lengkap"] },
    { id: "inspeksi", label: "Inspeksi area", deskripsi: "Inspeksi area kerja.", tipe: "gambar", contoh: ["Foto area kerja", "Foto temuan bahaya"] },
    { id: "insiden", label: "Laporan insiden", deskripsi: "Laporan kecelakaan.", tipe: "teks", contoh: ["Kronologi insiden", "Korban dan dampak"] },
    { id: "tindaklanjut", label: "Tindak lanjut", deskripsi: "Tindak lanjut perbaikan.", tipe: "daftar", contoh: ["Perbaiki rambu", "Pelatihan ulang pekerja"] },
    { id: "dokumentasi", label: "Dokumentasi", deskripsi: "Dokumen K3.", tipe: "file", contoh: ["Tautan laporan K3", "Tautan sertifikat"] },
  ],
  lainnya: null, // netral; bisa dikustomisasi
};

function salinSections(sections) {
  return (Array.isArray(sections) ? sections : []).map((s) => ({
    ...s,
    tipe: s.tipe || "teks",
    ...(Array.isArray(s.contoh) ? { contoh: [...s.contoh] } : {}),
  }));
}

function salinDaftar(daftar) {
  return (Array.isArray(daftar) ? daftar : []).map((item) => ({ ...item }));
}

function sumberUntukPeran(pid) {
  if (pid === "profesional") return DEFAULT_SUMBER;
  if (Array.isArray(TEMPLATE_SUMBER_PER_PERAN[pid])) return TEMPLATE_SUMBER_PER_PERAN[pid];
  return DEFAULT_SUMBER_NETRAL;
}

function salinKategori(daftar) {
  return (Array.isArray(daftar) ? daftar : []).map((k) => ({
    id: k.id,
    label: k.label,
    warna: k.warna || "gray",
    customHex: k.customHex || "",
  }));
}

function rapikanLabelKategori(k) {
  return String(k?.label || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function gabungKategoriUnik(...daftar) {
  const hasil = [];
  const idSet = new Set();
  const labelSet = new Set();
  daftar.flat().forEach((k) => {
    if (!k || !k.id || !k.label) return;
    const label = rapikanLabelKategori(k);
    if (idSet.has(k.id) || labelSet.has(label)) return;
    idSet.add(k.id);
    labelSet.add(label);
    hasil.push(k);
  });
  return hasil;
}

function kategoriDasarPeran(pid) {
  if (pid === "profesional") return salinKategori(DEFAULT_KATEGORI_KEGIATAN);
  if (Array.isArray(TEMPLATE_KATEGORI_PER_PERAN[pid])) {
    return salinKategori(TEMPLATE_KATEGORI_PER_PERAN[pid]);
  }
  return salinKategori(DEFAULT_KATEGORI_NETRAL);
}

export function templateKategoriPeran(peran, peranTambahan = []) {
  if (peran === "profesional") return salinKategori(DEFAULT_KATEGORI_KEGIATAN);
  if (peran === "lainnya" && Array.isArray(peranTambahan) && peranTambahan.length > 0) {
    const gabung = gabungKategoriUnik(
      ...peranTambahan
        .filter((pid) => pid && pid !== "lainnya")
        .map((pid) => kategoriDasarPeran(pid))
    );
    return gabung.length > 0 ? salinKategori(gabung) : salinKategori(DEFAULT_KATEGORI_NETRAL);
  }
  if (Array.isArray(TEMPLATE_KATEGORI_PER_PERAN[peran])) {
    return salinKategori(TEMPLATE_KATEGORI_PER_PERAN[peran]);
  }
  return salinKategori(DEFAULT_KATEGORI_NETRAL);
}

// Kategori bawaan lama tetap diganti, kategori buatan/ubahan pengguna dipertahankan.
export function kategoriPeranSetelahGanti(
  kategoriLama,
  peranLama,
  tambahanLama = [],
  peranBaru,
  tambahanBaru = []
) {
  const target = salinKategori(templateKategoriPeran(peranBaru, tambahanBaru));
  const bawaanLama = gabungKategoriUnik(
    templateKategoriPeran(peranLama, tambahanLama),
    salinKategori(DEFAULT_KATEGORI_KEGIATAN)
  );
  const kunciBawaan = new Set(
    bawaanLama.map((k) => `${k.id}|${rapikanLabelKategori(k)}`)
  );
  const custom = (Array.isArray(kategoriLama) ? kategoriLama : [])
    .filter((k) => k && k.id && k.label)
    .filter((k) => !kunciBawaan.has(`${k.id}|${rapikanLabelKategori(k)}`))
    .map((k) => salinKategori([k])[0]);
  const idCustom = new Set(custom.map((k) => k.id));
  const labelCustom = new Set(custom.map((k) => rapikanLabelKategori(k)));
  const hasil = target.filter(
    (k) => !idCustom.has(k.id) && !labelCustom.has(rapikanLabelKategori(k))
  );
  custom.forEach((k) => {
    if (hasil.some((x) => x.id === k.id || rapikanLabelKategori(x) === rapikanLabelKategori(k))) return;
    hasil.push(k);
  });
  return gabungKategoriUnik(hasil);
}

export function templatePekerjaanPeran(peran, peranTambahan = []) {
  if (peran === "profesional") {
    return { sections: salinSections(DEFAULT_SECTIONS), sumberList: salinDaftar(DEFAULT_SUMBER) };
  }
  if (peran === "lainnya" && Array.isArray(peranTambahan) && peranTambahan.length > 0) {
    const gabung = [];
    const idSet = new Set();
    const sumberGabung = [];
    const sumberSet = new Set();
    peranTambahan.forEach((pid) => {
      const secs = pid === "profesional" ? DEFAULT_SECTIONS : TEMPLATE_SECTIONS_PER_PERAN[pid];
      salinSections(secs).forEach((s) => {
        if (!idSet.has(s.id)) {
          idSet.add(s.id);
          gabung.push(s);
        }
      });
      sumberUntukPeran(pid).forEach((s) => {
        if (s && !sumberSet.has(s.id)) {
          sumberSet.add(s.id);
          sumberGabung.push({ ...s });
        }
      });
    });
    return {
      sections: gabung.length > 0 ? gabung : salinSections(DEFAULT_SECTIONS_NETRAL),
      sumberList: sumberGabung.length > 0 ? sumberGabung : salinDaftar(DEFAULT_SUMBER_NETRAL),
    };
  }
  const sections = TEMPLATE_SECTIONS_PER_PERAN[peran];
  if (Array.isArray(sections)) {
    return { sections: salinSections(sections), sumberList: salinDaftar(sumberUntukPeran(peran)) };
  }
  return {
    sections: salinSections(DEFAULT_SECTIONS_NETRAL),
    sumberList: salinDaftar(DEFAULT_SUMBER_NETRAL),
  };
}

// Bagian template yang belum ada di akun. Bagian yang sudah ada tidak
// ditimpa, supaya section dan sumber buatan pengguna tetap aman.
export function bagianTemplatePeranKurang(data) {
  return {
    sections: !Array.isArray(data?.sections) || data.sections.length === 0,
    sumberList: !Array.isArray(data?.sumberList) || data.sumberList.length === 0,
  };
}

// Dua daftar dianggap sama bila jumlah dan isi field kuncinya sama.
function daftarSama(daftar, acuan, fields) {
  if (!Array.isArray(daftar) || daftar.length !== acuan.length) return false;
  const kunci = (item) => fields.map((f) => String(item?.[f] ?? "")).join("|");
  const set = new Set(acuan.map(kunci));
  return daftar.every((item) => set.has(kunci(item)));
}

// Akun lama yang belum pernah mengubah section/sumber masih memakai template
// R&D bawaan walaupun perannya sudah bukan R&D. Ganti dengan template peran
// yang benar. Section/sumber yang sudah diubah pengguna tidak disentuh.
export function gantiTemplateRndLama(data) {
  if (!data?.peran || data.peran === "profesional") {
    return { sections: false, sumberList: false };
  }
  const target = templatePekerjaanPeran(data.peran, data.peranTambahan);
  const fieldsSection = ["id", "label", "deskripsi"];
  const fieldsSumber = ["id", "label"];
  return {
    sections:
      daftarSama(data.sections, DEFAULT_SECTIONS, fieldsSection) &&
      !daftarSama(data.sections, target.sections, fieldsSection),
    sumberList:
      daftarSama(data.sumberList, DEFAULT_SUMBER, fieldsSumber) &&
      !daftarSama(data.sumberList, target.sumberList, fieldsSumber),
  };
}

// Kategori akun lama yang masih sama dengan default R&D dan perannya bukan R&D
// perlu diganti dengan kategori perannya.
export function gantiKategoriRndLama(data) {
  if (!data?.peran || data.peran === "profesional") return false;
  const lama = Array.isArray(data.kategoriPekerjaanList)
    ? data.kategoriPekerjaanList
    : Array.isArray(data.kategoriKegiatanList)
      ? data.kategoriKegiatanList
      : [];
  if (lama.length === 0) return false;
  const target = templateKategoriPeran(data.peran, data.peranTambahan);
  const fields = ["id", "label"];
  return (
    daftarSama(lama, DEFAULT_KATEGORI_KEGIATAN, fields) &&
    !daftarSama(lama, target, fields)
  );
}

// Lengkapi section lama dengan tipe/contoh dari template peran tanpa mengubah
// label, deskripsi, atau section buatan pengguna. Kembalikan null bila tidak ada
// yang perlu ditambah.
export function lengkapiSectionDariTemplate(sections, peran, peranTambahan = []) {
  if (!Array.isArray(sections) || !peran) return null;
  const peta = new Map(
    templatePekerjaanPeran(peran, peranTambahan).sections.map((s) => [s.id, s])
  );
  let berubah = false;
  const hasil = sections.map((s) => {
    const t = peta.get(s?.id);
    if (!t) return s;
    const baru = { ...s };
    if (!baru.tipe && t.tipe) {
      baru.tipe = t.tipe;
      berubah = true;
    }
    if (!Array.isArray(baru.contoh) && Array.isArray(t.contoh)) {
      baru.contoh = [...t.contoh];
      berubah = true;
    }
    return baru;
  });
  return berubah ? hasil : null;
}

export const PERAN_PENGGUNA = [
  {
    id: "profesional",
    label: "R&D",
    deskripsi: "Pekerjaan R&D.",
    menu: ["dashboard", "pekerjaan", "belajar", "keuangan", "portofolio"],
  },
  {
    id: "teknisi",
    label: "Teknisi / lapangan",
    deskripsi: "Teknisi, operator, pekerja proyek.",
    menu: ["dashboard", "pekerjaan", "belajar", "keuangan", "portofolio"],
  },
  {
    id: "wirausaha",
    label: "Wirausaha / bisnis",
    deskripsi: "Usaha sendiri, penjualan, brand.",
    menu: ["dashboard", "pekerjaan", "bisnis", "keuangan", "portofolio"],
  },
  {
    id: "pelajar",
    label: "Pelajar / mahasiswa",
    deskripsi: "Sekolah, kuliah, riset.",
    menu: ["dashboard", "belajar", "bedah-buku", "keuangan", "olahraga"],
  },
  {
    id: "organisasi",
    label: "Organisasi / publik",
    deskripsi: "Politik, komunitas, yayasan.",
    menu: ["dashboard", "pekerjaan", "belajar", "keuangan", "portofolio"],
  },
  {
    id: "general-manager",
    label: "General manager",
    deskripsi: "Manajemen umum, koordinasi, KPI.",
    menu: ["dashboard", "pekerjaan", "bisnis", "keuangan", "portofolio", "belajar"],
  },
  {
    id: "industri",
    label: "Industri / mekanikal",
    deskripsi: "Produksi, mesin, maintenance.",
    menu: ["dashboard", "pekerjaan", "keuangan", "portofolio"],
  },
  {
    id: "logistik",
    label: "Logistik / rantai pasok",
    deskripsi: "Pengiriman, gudang, ekspor-impor.",
    menu: ["dashboard", "pekerjaan", "keuangan"],
  },
  {
    id: "k3",
    label: "K3 & keselamatan",
    deskripsi: "Keselamatan kerja, inspeksi, insiden.",
    menu: ["dashboard", "pekerjaan", "keuangan"],
  },
  {
    id: "karyawan",
    label: "Karyawan",
    deskripsi: "Pegawai, staf, administrasi.",
    menu: ["dashboard", "pekerjaan", "belajar", "keuangan", "portofolio"],
  },
  {
    id: "akuntansi",
    label: "Akuntansi / keuangan",
    deskripsi: "Pembukuan, pajak, laporan keuangan.",
    menu: ["dashboard", "keuangan", "portofolio", "belajar"],
  },
  {
    id: "content-creator",
    label: "Content creator",
    deskripsi: "Konten, media sosial, video.",
    menu: ["dashboard", "belajar", "bedah-buku", "youtube", "keuangan"],
  },
  {
    id: "lainnya",
    label: "Lainnya",
    deskripsi: "Tampilkan semua menu. Atur sendiri di Kelola Menu.",
    menu: DEFAULT_MENUS.map((m) => m.id),
  },
];

export function cariPeran(id) {
  return PERAN_PENGGUNA.find((p) => p.id === id) || null;
}

// Menu yang sudah diubah manual oleh user (ganti nama, sembunyikan, atau
// buat custom) tidak boleh tertimpa saat peran diganti.
export function inferMenusManual(menus, menusManual, peran = "") {
  if (Array.isArray(menusManual)) return menusManual;
  const daftar = Array.isArray(menus) ? menus : [];
  const bawaan = new Map(DEFAULT_MENUS.map((m) => [m.id, m]));
  const hasil = [];
  daftar.forEach((menu) => {
    const asli = bawaan.get(menu.id);
    if (!asli) {
      if (menu.type === "custom") hasil.push(menu.id);
      return;
    }
    // Akun yang belum punya peran: sembunyi menu dianggap manual.
    // Akun yang sudah punya peran: visibilitas diatur peran, jadi tidak
    // dianggap manual (supaya ganti peran bisa mengubahnya).
    const sembunyiManual = !peran && menu.visible === false;
    if (menu.label !== asli.label || sembunyiManual) hasil.push(menu.id);
  });
  return hasil;
}

export function terapkanPeranKeMenus(menus, peranId, menusManual = [], peranTambahan = []) {
  const dasar = Array.isArray(menus) && menus.length > 0 ? menus : DEFAULT_MENUS;
  let tampil;
  if (peranId === "lainnya" && Array.isArray(peranTambahan) && peranTambahan.length > 0) {
    tampil = new Set();
    peranTambahan.forEach((id) => {
      const p = cariPeran(id);
      if (p?.menu) p.menu.forEach((m) => tampil.add(m));
    });
  } else {
    const peran = cariPeran(peranId);
    if (peranId === "lainnya") {
      tampil = new Set(DEFAULT_MENUS.map((m) => m.id));
    } else {
      tampil = new Set(peran ? peran.menu : DEFAULT_MENUS.map((m) => m.id));
    }
  }
  const idBawaan = new Set(DEFAULT_MENUS.map((m) => m.id));
  const manual = new Set(Array.isArray(menusManual) ? menusManual : []);

  return dasar.map((menu) => {
    if (manual.has(menu.id)) {
      // Perubahan manual dipertahankan apa adanya.
      return { ...menu };
    }
    return {
      ...menu,
      // Menu custom buatan user tetap tampil. Menu bawaan lain mengikuti peran.
      visible: idBawaan.has(menu.id) ? tampil.has(menu.id) : menu.visible !== false,
    };
  });
}

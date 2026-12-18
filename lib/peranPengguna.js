// lib/peranPengguna.js
// Pilihan peran saat pertama masuk. Peran hanya mengatur menu mana yang
// tampil di awal. User tetap bisa mengubahnya kapan saja di Kelola Menu.

import { DEFAULT_MENUS } from "./defaultData.js";
import { DEFAULT_SECTIONS, DEFAULT_SUMBER } from "./pekerjaanData.js";

// Template netral untuk peran non-R&D: tanpa bagian vendor dan dump ideas.
export const DEFAULT_SECTIONS_NETRAL = [
  { id: "umum", label: "Umum", deskripsi: "Catatan umum pekerjaan." },
];
export const DEFAULT_SUMBER_NETRAL = [
  { id: "umum", label: "Umum", warna: "gray" },
];

// Template section per peran (titik mulai; pengguna bisa mengubahnya).
export const TEMPLATE_SECTIONS_PER_PERAN = {
  profesional: null, // memakai DEFAULT_SECTIONS (R&D)
  teknisi: [
    { id: "absensi", label: "Absensi & lokasi", deskripsi: "Mulai/selesai shift atau kunjungan." },
    { id: "jadwal", label: "Jadwal & rute", deskripsi: "Lokasi, prioritas, estimasi, kontak." },
    { id: "workorder", label: "Work order", deskripsi: "Keluhan, instruksi, checklist pekerjaan." },
    { id: "inspeksi", label: "Inspeksi & diagnosis", deskripsi: "Kondisi awal, temuan, foto." },
    { id: "perbaikan", label: "Perbaikan & material", deskripsi: "Tindakan, suku cadang, waktu kerja." },
    { id: "keselamatan", label: "Keselamatan", deskripsi: "Pemeriksaan alat/APD, bahaya, insiden." },
    { id: "laporan", label: "Laporan & serah-terima", deskripsi: "Hasil, bukti kerja, tindak lanjut." },
  ],
  karyawan: [
    { id: "absensi", label: "Absensi & shift", deskripsi: "Jam masuk, istirahat, pergantian shift." },
    { id: "target", label: "Tugas/target produksi", deskripsi: "Instruksi kerja, kuantitas, prioritas." },
    { id: "checklist", label: "Checklist mesin & area", deskripsi: "Kondisi awal, kebersihan, temuan." },
    { id: "kualitas", label: "Kualitas", deskripsi: "Pemeriksaan hasil dan produk cacat." },
    { id: "keselamatan", label: "Keselamatan", deskripsi: "Checklist APD, bahaya, insiden." },
    { id: "gangguan", label: "Gangguan & bantuan", deskripsi: "Mesin bermasalah, bahan kurang, bantuan." },
    { id: "hasil", label: "Hasil shift", deskripsi: "Output, kendala, catatan shift berikutnya." },
  ],
  akuntansi: [
    { id: "tugas", label: "Tugas hari ini", deskripsi: "Tagihan, pencatatan, rekonsiliasi, tindak lanjut." },
    { id: "aruskas", label: "Arus kas", deskripsi: "Kas masuk/keluar, saldo, jatuh tempo." },
    { id: "forecast", label: "Forecast & anggaran", deskripsi: "Proyeksi keuangan dan asumsi." },
    { id: "rekonsiliasi", label: "Rekonsiliasi & pengecekan", deskripsi: "Selisih akun, transaksi belum cocok." },
    { id: "laporan", label: "Laporan", deskripsi: "Status laporan, periode, tenggat, persetujuan." },
    { id: "pajak", label: "Pajak & kepatuhan", deskripsi: "Kewajiban dan kalender tenggat." },
    { id: "dokumen", label: "Dokumen & catatan", deskripsi: "Bukti transaksi, jurnal, catatan audit." },
  ],
  "content-creator": [
    { id: "kalender", label: "Kalender konten", deskripsi: "Kanal, tanggal, status, penanggung jawab." },
    { id: "ide", label: "Gudang ide", deskripsi: "Ide, referensi, audiens, format, prioritas." },
    { id: "produksi", label: "Produksi konten", deskripsi: "Brief, naskah, aset, revisi, persetujuan." },
    { id: "publikasi", label: "Publikasi", deskripsi: "Jadwal unggah, tautan, checklist sebelum tayang." },
    { id: "benchmark", label: "Benchmark & tren", deskripsi: "Konten pesaing, topik populer, inspirasi." },
    { id: "performa", label: "Performa", deskripsi: "Jangkauan, interaksi, klik, pembelajaran." },
    { id: "kolaborasi", label: "Kolaborasi & aset", deskripsi: "Tugas tim, file, izin penggunaan." },
  ],
  wirausaha: [
    { id: "tugas", label: "Tugas & operasional", deskripsi: "Tugas harian usaha." },
    { id: "penjualan", label: "Penjualan", deskripsi: "Order, pelanggan, pengiriman." },
    { id: "brand", label: "Brand & produk", deskripsi: "Produk, brand, pengembangan." },
    { id: "keuangan", label: "Keuangan", deskripsi: "Pemasukan, pengeluaran, anggaran." },
    { id: "laporan", label: "Laporan", deskripsi: "Ringkasan usaha." },
  ],
  pelajar: [
    { id: "tugas", label: "Tugas & PR", deskripsi: "Tugas sekolah/kuliah." },
    { id: "materi", label: "Materi & catatan", deskripsi: "Catatan belajar, referensi." },
    { id: "jadwal", label: "Jadwal kuliah", deskripsi: "Jadwal kelas, ujian." },
    { id: "riset", label: "Riset", deskripsi: "Riset dan tugas akhir." },
  ],
  organisasi: [
    { id: "program", label: "Program & kegiatan", deskripsi: "Program kerja, kegiatan." },
    { id: "rapat", label: "Rapat & koordinasi", deskripsi: "Agenda, keputusan, tindak lanjut." },
    { id: "tugas", label: "Tugas anggota", deskripsi: "Pembagian tugas." },
    { id: "laporan", label: "Laporan", deskripsi: "Laporan kegiatan." },
  ],
  "general-manager": [
    { id: "rencana", label: "Rencana & prioritas", deskripsi: "Sasaran, inisiatif, tenggat, pemilik." },
    { id: "koordinasi", label: "Koordinasi tim", deskripsi: "Agenda, keputusan, dependensi, tindak lanjut." },
    { id: "kpi", label: "KPI & dashboard", deskripsi: "Target vs aktual, tren, indikator bermasalah." },
    { id: "laporan", label: "Laporan operasional/keuangan", deskripsi: "Ringkasan lintas fungsi." },
    { id: "anggaran", label: "Anggaran & sumber daya", deskripsi: "Biaya, kebutuhan staf, kapasitas." },
    { id: "risiko", label: "Risiko & hambatan", deskripsi: "Isu, dampak, tindakan, penanggung jawab." },
    { id: "evaluasi", label: "Evaluasi & keputusan", deskripsi: "Catatan keputusan dan progres." },
  ],
  industri: [
    { id: "jadwal", label: "Jadwal produksi", deskripsi: "Jadwal mesin dan produksi." },
    { id: "workorder", label: "Work order", deskripsi: "Instruksi kerja." },
    { id: "inspeksi", label: "Inspeksi", deskripsi: "Pemeriksaan mesin/area." },
    { id: "perbaikan", label: "Perbaikan", deskripsi: "Perbaikan dan maintenance." },
    { id: "material", label: "Material", deskripsi: "Bahan baku, stok." },
    { id: "keselamatan", label: "Keselamatan", deskripsi: "K3, APD, insiden." },
    { id: "laporan", label: "Laporan", deskripsi: "Laporan produksi." },
  ],
  logistik: [
    { id: "jadwal", label: "Jadwal pengiriman", deskripsi: "Jadwal kirim." },
    { id: "rute", label: "Rute", deskripsi: "Rute pengiriman." },
    { id: "dokumen", label: "Dokumen ekspor-impor", deskripsi: "Dokumen kepabeanan." },
    { id: "gudang", label: "Gudang", deskripsi: "Stok, lokasi barang." },
    { id: "status", label: "Status kargo", deskripsi: "Status pengiriman." },
    { id: "laporan", label: "Laporan", deskripsi: "Laporan logistik." },
  ],
  k3: [
    { id: "apd", label: "Checklist APD", deskripsi: "Pemeriksaan APD." },
    { id: "inspeksi", label: "Inspeksi area", deskripsi: "Inspeksi area kerja." },
    { id: "insiden", label: "Laporan insiden", deskripsi: "Laporan kecelakaan." },
    { id: "tindaklanjut", label: "Tindak lanjut", deskripsi: "Tindak lanjut perbaikan." },
    { id: "dokumentasi", label: "Dokumentasi", deskripsi: "Dokumen K3." },
  ],
  lainnya: null, // netral; bisa dikustomisasi
};

export function templatePekerjaanPeran(peran, peranTambahan = []) {
  if (peran === "profesional") {
    return { sections: DEFAULT_SECTIONS, sumberList: DEFAULT_SUMBER };
  }
  if (peran === "lainnya" && Array.isArray(peranTambahan) && peranTambahan.length > 0) {
    const gabung = [];
    const idSet = new Set();
    let pakaiRnd = false;
    peranTambahan.forEach((pid) => {
      if (pid === "profesional") pakaiRnd = true;
      const secs = pid === "profesional" ? DEFAULT_SECTIONS : TEMPLATE_SECTIONS_PER_PERAN[pid];
      if (Array.isArray(secs)) {
        secs.forEach((s) => {
          if (!idSet.has(s.id)) {
            idSet.add(s.id);
            gabung.push(s);
          }
        });
      }
    });
    if (pakaiRnd && !idSet.has("analisis")) {
      // pastikan bagian R&D tersedia bila R&D dipilih
    }
    return {
      sections: gabung.length > 0 ? gabung : DEFAULT_SECTIONS_NETRAL,
      sumberList: pakaiRnd ? DEFAULT_SUMBER : DEFAULT_SUMBER_NETRAL,
    };
  }
  const sections = TEMPLATE_SECTIONS_PER_PERAN[peran];
  if (Array.isArray(sections)) {
    return { sections, sumberList: DEFAULT_SUMBER_NETRAL };
  }
  return { sections: DEFAULT_SECTIONS_NETRAL, sumberList: DEFAULT_SUMBER_NETRAL };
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

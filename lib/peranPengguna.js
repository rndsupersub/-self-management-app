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

// Pekerjaan pemilik (R&D) memakai template R&D penuh; peran lain memakai
// template netral supaya tidak memaksa proses R&D.
export function templatePekerjaanPeran(peran) {
  const rnd = !peran || peran === "profesional" || peran === "lainnya";
  return rnd
    ? { sections: DEFAULT_SECTIONS, sumberList: DEFAULT_SUMBER }
    : { sections: DEFAULT_SECTIONS_NETRAL, sumberList: DEFAULT_SUMBER_NETRAL };
}

export const PERAN_PENGGUNA = [
  {
    id: "profesional",
    label: "R&D / Profesional",
    deskripsi: "Pekerjaan R&D, manajer, pegawai, konsultan.",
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

export function terapkanPeranKeMenus(menus, peranId, menusManual = []) {
  const peran = cariPeran(peranId);
  const dasar = Array.isArray(menus) && menus.length > 0 ? menus : DEFAULT_MENUS;
  const tampil = new Set(peran ? peran.menu : DEFAULT_MENUS.map((m) => m.id));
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

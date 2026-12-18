// lib/templateAkun.js
// Aturan pemilihan template:
// - Pemilik (UID_PEMILIK) memakai template lama dan datanya tidak disentuh.
// - Akun lain memakai template netral. Kalau masih ada salinan template lama
//   milik pemilik (dari versi sebelumnya), salinan itu diganti ke template netral.
// - Data yang sudah dibuat/diedit user sendiri tidak ditimpa.

import { isAkunBaru } from "./akunBaru.js";
import { samaData } from "./sama.js";
import { tanpaEmoji } from "./teks.js";

const ID_JADWAL_PEMILIK = new Set([
  "hafalan", "olahraga", "persiapan", "perjalanan_pagi", "dzuhur", "transisi",
  "bedah-buku", "blender_solidworks", "desain", "mandarin", "agama", "bisnis",
  "youtube", "teknik", "fikih", "keuangan", "tidur",
]);

const ID_AKTIVITAS_PEMILIK = new Set(["npd", "olahraga", "hafalan", "bisnis", "teknik"]);

const ID_BELAJAR_PEMILIK = new Set([
  "design", "bahasa", "agama", "review_mesin", "mekanika_termofluida",
  "manufaktur_produksi", "desain_gambar", "kontrol_elektronika", "umum_manajemen",
]);
const NAMA_BELAJAR_PEMILIK = new Set([
  "belajar design", "belajar bahasa", "belajar agama", "review teknik mesin",
  "mekanika & termofluida", "manufaktur & produksi", "desain & gambar",
  "kontrol & elektronika", "umum & manajemen",
]);

const ID_DOMPET_PEMILIK = new Set([
  "operasional", "lifestyle", "keluarga", "survey", "dana_main", "dana_darurat",
  "tabungan", "gaji_harian", "gaji_mingguan", "gaji_bulanan", "kurban",
  "investasi_emas", "modal_bisnis", "laptop", "mobil", "rumah",
]);
const ID_DOMPET_KHAS = new Set([
  "operasional", "lifestyle", "keluarga", "survey", "dana_main", "dana_darurat",
  "kurban", "investasi_emas", "modal_bisnis", "laptop", "mobil", "rumah",
]);

const TARGET_GOAL_PEMILIK = {
  goal_dana_darurat: 2000000,
  goal_tabungan_umum: 5000000,
  goal_kurban: 3000000,
  goal_investasi_emas: 5000000,
  goal_modal_bisnis: 5000000,
  goal_laptop: 20000000,
  goal_mobil: 10000000000,
  goal_rumah: 35000000000,
};

const NOMINAL_SUMBER_PEMILIK = {
  gaji_senin: 90000,
  gaji_sabtu: 450000,
  gaji_25: 2000000,
};

const ID_KATEGORI_KEUANGAN_PEMILIK = new Set([
  "kat_gaji_senin", "kat_gaji_sabtu", "kat_gaji_25", "kat_bonus", "kat_thr",
  "kat_lainnya_masuk", "kat_operasional", "kat_lifestyle", "kat_keluarga",
  "kat_survey", "kat_dana_main", "kat_darurat", "kat_tak_terduga",
  "kat_lainnya_keluar", "kat_dana_darurat", "kat_tabungan_umum", "kat_kurban",
  "kat_investasi_emas", "kat_modal_bisnis", "kat_laptop", "kat_mobil", "kat_rumah",
  "kat_sedekah_rutin", "kat_sedekah_lainnya",
]);
const ID_KATEGORI_KEUANGAN_KHAS = new Set([
  "kat_gaji_senin", "kat_gaji_sabtu", "kat_gaji_25", "kat_thr", "kat_lifestyle",
  "kat_keluarga", "kat_survey", "kat_dana_main", "kat_darurat", "kat_tak_terduga",
  "kat_dana_darurat", "kat_tabungan_umum", "kat_kurban", "kat_investasi_emas",
  "kat_modal_bisnis", "kat_laptop", "kat_mobil", "kat_rumah", "kat_sedekah_rutin",
  "kat_sedekah_lainnya",
]);

const ID_TARGET_HARIAN_PEMILIK = new Set(["design", "bahasa", "agama", "review_mesin"]);

function idDari(item) {
  return String(item?.id || "").toLowerCase();
}

function teksBersih(nilai) {
  return tanpaEmoji(nilai).toLowerCase();
}

function dataBersih(nilai) {
  if (typeof nilai === "string") return tanpaEmoji(nilai);
  if (Array.isArray(nilai)) return nilai.map(dataBersih);
  if (nilai && typeof nilai === "object") {
    const hasil = {};
    Object.keys(nilai).forEach((kunci) => {
      if (kunci === "createdAt" || kunci === "updatedAt") return;
      hasil[kunci] = dataBersih(nilai[kunci]);
    });
    return hasil;
  }
  return nilai;
}

function jadwalPemilik(v) {
  if (!v || typeof v !== "object" || !Array.isArray(v.kerja) || !Array.isArray(v.minggu)) return false;
  const ids = new Set([...v.kerja, ...v.minggu].map(idDari).filter(Boolean));
  let kena = 0;
  ids.forEach((id) => {
    if (ID_JADWAL_PEMILIK.has(id)) kena += 1;
  });
  return kena >= 2;
}

function idAktivitas(item) {
  const id = idDari(item);
  if (id) return id;
  const label = teksBersih(item?.label || item?.nama || "");
  if (label.includes("hafalan")) return "hafalan";
  if (label.includes("olahraga")) return "olahraga";
  if (label.includes("bisnis")) return "bisnis";
  if (label.includes("review") || label.includes("teknik")) return "teknik";
  if (label.includes("npd")) return "npd";
  return "";
}

function aktivitasPemilik(v) {
  if (!Array.isArray(v) || v.length === 0) return false;
  const ids = v.map(idAktivitas);
  if (ids.some((id) => !id)) return false;
  if (!ids.every((id) => ID_AKTIVITAS_PEMILIK.has(id))) return false;
  const adaHafalan = v.some((item) => idAktivitas(item) === "hafalan" && Array.isArray(item.children) && item.children.length > 0);
  const adaKhas = ids.some((id) => id === "npd" || id === "bisnis");
  return adaHafalan || adaKhas;
}

function ptPemilik(v) {
  if (!Array.isArray(v) || v.length !== 1) return false;
  const pt = v[0];
  if (idDari(pt) !== "elfiqa" && teksBersih(pt?.nama) !== "pt elfiqa") return false;
  const brands = Array.isArray(pt.brands) ? pt.brands : [];
  if (brands.length === 0 || brands.length > 2) return false;
  const semuaBrand = brands.every((b) => {
    const id = idDari(b);
    const nama = teksBersih(b?.nama);
    const dikenal = ["supersub", "velqo"].includes(id) || ["supersub", "velqo"].includes(nama);
    const kosong = (b?.kegiatan || []).length === 0 && (b?.vendorList || []).length === 0;
    return dikenal && kosong;
  });
  return semuaBrand && (pt.kegiatan || []).length === 0;
}

function bisnisPemilik(v) {
  if (!Array.isArray(v) || v.length !== 1) return false;
  const brand = v[0];
  const id = idDari(brand);
  const nama = teksBersih(brand?.nama);
  if (id !== "level-up" && nama !== "level up") return false;
  return (brand?.kegiatan || []).length === 0 && (brand?.vendorList || []).length === 0;
}

function belajarPemilik(v) {
  if (!Array.isArray(v) || v.length === 0) return false;
  let adaKhas = false;
  const semua = v.every((item) => {
    const id = idDari(item);
    const nama = teksBersih(item?.nama);
    const kena = ID_BELAJAR_PEMILIK.has(id) || NAMA_BELAJAR_PEMILIK.has(nama);
    if (kena) adaKhas = true;
    return kena;
  });
  return semua && adaKhas;
}

function youtubePemilik(v) {
  if (!Array.isArray(v) || v.length === 0) return false;
  return v.every((ch) => {
    const id = idDari(ch);
    const nama = teksBersih(ch?.nama);
    return ["gua", "adik"].includes(id) || ["channel gua", "channel adik"].includes(nama);
  });
}

function dompetPemilik(v) {
  if (!Array.isArray(v) || v.length === 0) return false;
  const ids = v.map(idDari);
  if (ids.some((id) => !ID_DOMPET_PEMILIK.has(id))) return false;
  if (!ids.some((id) => ID_DOMPET_KHAS.has(id))) return false;
  return v.every((d) => !Number(d?.budget) && !Number(d?.saldo));
}

function goalsPemilik(v) {
  if (!Array.isArray(v) || v.length === 0) return false;
  return v.every((g) => {
    const id = String(g?.id || "");
    const target = TARGET_GOAL_PEMILIK[id];
    return Boolean(target) && Number(g?.target) === target;
  });
}

function sumberPemilik(v) {
  if (!Array.isArray(v) || v.length === 0) return false;
  return v.every((s) => {
    const id = String(s?.id || "");
    const nominal = NOMINAL_SUMBER_PEMILIK[id];
    return Boolean(nominal) && Number(s?.nominal) === nominal;
  });
}

function kategoriKeuanganPemilik(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const keys = ["masuk", "keluar", "tabungan", "sedekah"];
  if (!keys.some((k) => Array.isArray(v[k]))) return false;
  const ids = keys.flatMap((k) => (Array.isArray(v[k]) ? v[k] : [])).map((item) => String(item?.id || ""));
  if (ids.length === 0) return false;
  if (ids.some((id) => !ID_KATEGORI_KEUANGAN_PEMILIK.has(id))) return false;
  return ids.some((id) => ID_KATEGORI_KEUANGAN_KHAS.has(id));
}

function bedahBukuPemilik(v) {
  if (!v || typeof v !== "object" || Array.isArray(v) || !Array.isArray(v.buku) || v.buku.length === 0) return false;
  const semuaPdma = v.buku.every(
    (b) => idDari(b) === "pdma" || /product development and management/i.test(String(b?.judul || ""))
  );
  if (!semuaPdma) return false;
  return v.buku.every(
    (b) =>
      (b?.halamanSelesai || []).length === 0 &&
      Object.keys(b?.progressHarian || {}).length === 0 &&
      (b?.mingguan || []).length === 0 &&
      !b?.kesimpulan
  );
}

function targetHarianPemilik(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const keys = Object.keys(v);
  return keys.length > 0 && keys.every((k) => ID_TARGET_HARIAN_PEMILIK.has(k));
}

export function cocokTemplateLama(sekarang, lama) {
  if (sekarang === undefined || sekarang === null) return false;

  if (Array.isArray(sekarang)) {
    if (
      aktivitasPemilik(sekarang) ||
      ptPemilik(sekarang) ||
      bisnisPemilik(sekarang) ||
      belajarPemilik(sekarang) ||
      youtubePemilik(sekarang) ||
      dompetPemilik(sekarang) ||
      goalsPemilik(sekarang) ||
      sumberPemilik(sekarang)
    ) {
      return true;
    }
    return lama !== undefined && samaData(dataBersih(sekarang), dataBersih(lama));
  }

  if (typeof sekarang === "object") {
    if (
      jadwalPemilik(sekarang) ||
      bedahBukuPemilik(sekarang) ||
      kategoriKeuanganPemilik(sekarang) ||
      targetHarianPemilik(sekarang)
    ) {
      return true;
    }
    return lama !== undefined && samaData(dataBersih(sekarang), dataBersih(lama));
  }

  return lama !== undefined && samaData(sekarang, lama);
}

export function pakaiTemplate(data, nilaiSekarang, nilaiLama, nilaiBaru, uid = data?._uid) {
  const akunBaru = isAkunBaru(data, uid);
  if (nilaiSekarang === undefined || nilaiSekarang === null) {
    return akunBaru ? nilaiBaru : nilaiLama;
  }
  if (akunBaru && cocokTemplateLama(nilaiSekarang, nilaiLama)) {
    return nilaiBaru;
  }
  return nilaiSekarang;
}

export function perluTulisTemplate(data, nilaiSekarang, nilaiLama, uid = data?._uid) {
  if (!isAkunBaru(data, uid)) return false;
  if (nilaiSekarang === undefined || nilaiSekarang === null) return true;
  return cocokTemplateLama(nilaiSekarang, nilaiLama);
}

// lib/akunBaru.js
// Penanda akun yang memakai template netral.
//
// templateVersion 3 = template netral (tanpa data contoh milik pemilik).
// Pemilik (UID_PEMILIK) tetap memakai template lama; akun lain selalu memakai
// template netral untuk data yang belum ada.

import { DEFAULT_PT } from "./pekerjaanData.js";

export const TEMPLATE_VERSION = 3;

export const UID_PEMILIK = "wZtx5bO93yYamNiKZhFFmpvdiE52";

// Waktu deploy template netral pertama (6 Des 2026, sekitar 12:15 UTC).
export const TEMPLATE_MULAI = "2026-12-06T12:15:00.000Z";

export function adalahPemilik(uid) {
  return String(uid || "") === UID_PEMILIK;
}

function kegiatanKosong(daftarBrand) {
  return (Array.isArray(daftarBrand) ? daftarBrand : []).every(
    (brand) => !Array.isArray(brand?.kegiatan) || brand.kegiatan.length === 0
  );
}

function ptMasihTemplate(pt) {
  if (!Array.isArray(pt) || pt.length !== 1) return false;
  const template = DEFAULT_PT[0];
  const sekarang = pt[0];
  if (sekarang?.id !== template.id || sekarang?.nama !== template.nama) return false;
  const brandSekarang = Array.isArray(sekarang.brands) ? sekarang.brands : [];
  if (brandSekarang.length !== template.brands.length) return false;
  return template.brands.every((brand) =>
    brandSekarang.some((item) => item.id === brand.id && item.nama === brand.nama)
  );
}

// Akun yang isinya masih persis template lama dan belum punya kegiatan apa pun.
// Ini menangkap akun uji yang dibuat sebelum penanda templateVersion ada.
export function isAkunPristine(data) {
  if (!data) return false;

  const pt = data.pekerjaan;
  const bisnis = data.bisnisBrands;
  const adaIsiTemplate =
    (Array.isArray(pt) && pt.length > 0) ||
    (Array.isArray(bisnis) && bisnis.length > 0);
  const ptTemplate =
    pt === undefined || pt === null || ptMasihTemplate(pt);
  const bisnisTemplate =
    bisnis === undefined ||
    bisnis === null ||
    (Array.isArray(bisnis) &&
      (bisnis.length === 0 ||
        (bisnis.length === 1 &&
          bisnis[0]?.id === "level-up" &&
          bisnis[0]?.nama === "Level Up")));

  return (
    adaIsiTemplate &&
    ptTemplate &&
    bisnisTemplate &&
    kegiatanKosong(pt) &&
    kegiatanKosong(bisnis)
  );
}

export function isAkunBaru(data, uid = data?._uid) {
  if (!data) return true;

  // Pemilik adalah satu-satunya akun yang tetap memakai template lama.
  if (uid) return !adalahPemilik(uid);

  // Cadangan untuk pemanggil tanpa uid: pemilik sudah punya templateVersion 2,
  // sedangkan akun baru/ter-migrasi memakai versi 3.
  const versi = Number(data.templateVersion);
  if (Number.isFinite(versi) && versi >= TEMPLATE_VERSION) return true;
  if (data.templateVersion !== undefined && data.templateVersion !== null) return false;

  if (isAkunPristine(data)) return true;

  const dibuat = Date.parse(data.createdAt || "");
  return Number.isFinite(dibuat) && dibuat >= Date.parse(TEMPLATE_MULAI);
}

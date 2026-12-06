// lib/akunBaru.js
// Penanda akun yang memakai template netral.
//
// templateVersion 2 = template netral (tanpa data contoh milik pemilik).
// Akun lama tidak punya penanda ini dan tetap memakai template lama.
// Akun yang dibuat setelah template netral pertama tayang juga dianggap baru,
// supaya akun uji yang sudah terlanjur dibuat tetap dibersihkan.

import { DEFAULT_PT } from "./pekerjaanData";
import { samaData } from "./sama";

export const TEMPLATE_VERSION = 2;

// Waktu deploy template netral pertama (6 Des 2026, sekitar 12:15 UTC).
export const TEMPLATE_MULAI = "2026-12-06T12:15:00.000Z";

function kegiatanKosong(daftarBrand) {
  return (Array.isArray(daftarBrand) ? daftarBrand : []).every(
    (brand) => !Array.isArray(brand?.kegiatan) || brand.kegiatan.length === 0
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
    pt === undefined || pt === null || samaData(pt, DEFAULT_PT);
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

export function isAkunBaru(data) {
  if (!data) return true;

  const versi = Number(data.templateVersion);
  if (Number.isFinite(versi) && versi >= TEMPLATE_VERSION) return true;
  if (data.templateVersion !== undefined && data.templateVersion !== null) return false;

  if (isAkunPristine(data)) return true;

  const dibuat = Date.parse(data.createdAt || "");
  return Number.isFinite(dibuat) && dibuat >= Date.parse(TEMPLATE_MULAI);
}

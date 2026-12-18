// lib/templateAkun.js
// Aturan pemilihan template:
// - Akun baru (templateVersion 2 atau dibuat setelah template netral tayang)
//   memakai template netral.
// - Akun lama memakai template lama, dan data yang sudah ada tidak disentuh.
// - Kalau akun baru masih menyimpan salinan template lama (mis. dari versi
//   sebelumnya), salinan itu diganti ke template netral.

import { isAkunBaru, TEMPLATE_VERSION } from "./akunBaru";
import { samaData } from "./sama";

// Akun yang penandanya sudah versi template terbaru berarti sudah pernah
// dimigrasi. Data yang kebetulan sama dengan template lama TIDAK diganti lagi,
// supaya data yang sengaja dipakai/disimpan user tidak hilang.
function sudahPakaiTemplate(data) {
  return Number(data?.templateVersion) >= TEMPLATE_VERSION;
}

export function pakaiTemplate(data, nilaiSekarang, nilaiLama, nilaiBaru) {
  if (nilaiSekarang === undefined || nilaiSekarang === null) {
    return isAkunBaru(data) ? nilaiBaru : nilaiLama;
  }
  if (!sudahPakaiTemplate(data) && isAkunBaru(data) && samaData(nilaiSekarang, nilaiLama)) {
    return nilaiBaru;
  }
  return nilaiSekarang;
}

export function perluTulisTemplate(data, nilaiSekarang, nilaiLama) {
  if (!isAkunBaru(data)) return false;
  if (nilaiSekarang === undefined || nilaiSekarang === null) return true;
  if (sudahPakaiTemplate(data)) return false;
  return samaData(nilaiSekarang, nilaiLama);
}

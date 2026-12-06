// lib/templateAkun.js
// Aturan pemilihan template:
// - Akun baru (templateVersion 2 atau dibuat setelah template netral tayang)
//   memakai template netral.
// - Akun lama memakai template lama, dan data yang sudah ada tidak disentuh.
// - Kalau akun baru masih menyimpan salinan template lama (mis. dari versi
//   sebelumnya), salinan itu diganti ke template netral.

import { isAkunBaru } from "./akunBaru";
import { samaData } from "./sama";

export function pakaiTemplate(data, nilaiSekarang, nilaiLama, nilaiBaru) {
  if (nilaiSekarang === undefined || nilaiSekarang === null) {
    return isAkunBaru(data) ? nilaiBaru : nilaiLama;
  }
  if (isAkunBaru(data) && samaData(nilaiSekarang, nilaiLama)) return nilaiBaru;
  return nilaiSekarang;
}

export function perluTulisTemplate(data, nilaiSekarang, nilaiLama) {
  if (!isAkunBaru(data)) return false;
  if (nilaiSekarang === undefined || nilaiSekarang === null) return true;
  return samaData(nilaiSekarang, nilaiLama);
}

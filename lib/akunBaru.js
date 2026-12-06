// lib/akunBaru.js
// Penanda akun yang memakai template netral.
//
// templateVersion 2 = template netral (tanpa data contoh milik pemilik).
// Akun lama tidak punya penanda ini dan tetap memakai template lama.
// Akun yang dibuat setelah template netral pertama tayang juga dianggap baru,
// supaya akun uji yang sudah terlanjur dibuat tetap dibersihkan.

export const TEMPLATE_VERSION = 2;

// Waktu deploy template netral pertama (6 Des 2026, sekitar 12:15 UTC).
export const TEMPLATE_MULAI = "2026-12-06T12:15:00.000Z";

export function isAkunBaru(data) {
  if (!data) return true;

  const versi = Number(data.templateVersion);
  if (Number.isFinite(versi) && versi >= TEMPLATE_VERSION) return true;
  if (data.templateVersion !== undefined && data.templateVersion !== null) return false;

  const dibuat = Date.parse(data.createdAt || "");
  return Number.isFinite(dibuat) && dibuat >= Date.parse(TEMPLATE_MULAI);
}

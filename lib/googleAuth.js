// lib/googleAuth.js
// Pengganti kalau login lewat popup Google gagal. Penyebab yang pernah
// terjadi: skrip apis.google.com tidak bisa dimuat (diblokir DNS/jaringan),
// sehingga Firebase melempar auth/internal-error. Login lewat pengalihan
// halaman (signInWithRedirect) tidak butuh skrip itu, jadi dicoba sebagai
// cadangan.
export const KODE_REDIRECT_GOOGLE = new Set([
  "auth/internal-error",
  "auth/network-request-failed",
  "auth/operation-not-supported-in-this-environment",
  "auth/popup-blocked",
  "auth/web-storage-unsupported",
  "auth/timeout",
]);

export function perluRedirectGoogle(err) {
  return KODE_REDIRECT_GOOGLE.has(err?.code);
}

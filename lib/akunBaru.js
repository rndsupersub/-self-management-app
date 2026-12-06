// lib/akunBaru.js
// Penanda "akun ini belum pernah mengisi apa pun".
// Dipakai supaya template netral HANYA diberikan ke akun baru, dan akun yang
// sudah pernah login (termasuk akun pemilik) tidak tersentuh.

export function isAkunBaru(data) {
  if (!data) return true;
  return (
    !data.activities &&
    !data.jadwalUser &&
    !data.pekerjaan &&
    !data.bisnisBrands &&
    !data.keuanganDompet &&
    !data.dailyProgress
  );
}

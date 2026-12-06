// lib/sama.js
// Pembanding data dalam (array/objek) tanpa peduli urutan key.
// Dipakai untuk mengenali data template lama yang belum diubah user.

export function samaData(a, b) {
  if (a === b) return true;
  if (a === null || b === null) return false;
  if (typeof a !== typeof b) return false;

  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((nilai, i) => samaData(nilai, b[i]));
  }

  if (typeof a === "object") {
    const kunciA = Object.keys(a);
    const kunciB = Object.keys(b);
    if (kunciA.length !== kunciB.length) return false;
    return kunciA.every(
      (kunci) =>
        Object.prototype.hasOwnProperty.call(b, kunci) &&
        samaData(a[kunci], b[kunci])
    );
  }

  return false;
}

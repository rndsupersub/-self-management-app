// lib/teks.js
// Pembersih teks tampilan: buang emoji dan rapikan spasi.
// Dipakai di tampilan saja; data asli di database tidak diubah.

const POLA_EMOJI =
  /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu;

export function tanpaEmoji(nilai) {
  return String(nilai ?? "")
    .replace(POLA_EMOJI, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Rapikan daftar opsi yang punya field label/nama (mis. prioritas, sumber,
// kategori, field evaluasi) tanpa mengubah id atau data lain.
export function rapikanLabelList(daftar, field = "label") {
  if (!Array.isArray(daftar)) return daftar;
  return daftar.map((item) => {
    if (!item || typeof item !== "object" || typeof item[field] !== "string") {
      return item;
    }
    const bersih = tanpaEmoji(item[field]);
    return bersih === item[field] ? item : { ...item, [field]: bersih };
  });
}

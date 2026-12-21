// lib/bentrokJadwal.js
// Deteksi jadwal bentrok. Dipakai web (kalender & detail kegiatan) dan bot
// Telegram, supaya aturannya cuma satu.
//
// Dua kegiatan dianggap bentrok kalau tanggalnya tumpang tindih DAN:
// - berada di brand yang sama, atau
// - penanggung jawab (PIC) yang sama.
// Kegiatan yang sudah selesai tidak dihitung.

export function rentangKegiatan(keg) {
  const mulai = String(keg?.tanggalMulai || keg?.tanggal || "");
  const selesai = String(keg?.tanggalSelesai || keg?.tanggal || mulai);
  return { mulai, selesai: selesai || mulai };
}

// Kunci PIC yang bisa dibandingkan antar kegiatan.
// Vendor diutamakan; mode tanpa vendor (R&D / belum ada / produksi) juga
// dianggap PIC yang sama. Mode "otomatis" belum tahu vendornya, jadi kosong.
export function picKeyKegiatan(keg) {
  if (keg?.vendorId) return `vendor:${keg.vendorId}`;
  const mode = String(keg?.vendorMode || "");
  if (mode === "rnd" || mode === "belum" || mode === "produksi" || mode === "internal") {
    return `mode:${mode}`;
  }
  return "";
}

export function cariBentrok(target, daftar = []) {
  // Kegiatan yang sudah selesai tidak dihitung bentrok, baik sebagai target
  // maupun sebagai kegiatan lain yang dibandingkan.
  if (!target || target.status === "selesai") return [];
  const a = rentangKegiatan(target);
  if (!a.mulai) return [];
  const picA = target.picKey || picKeyKegiatan(target);
  const hasil = [];

  (daftar || []).forEach((lain) => {
    if (!lain) return;
    if (lain.id !== undefined && lain.id === target.id) return;
    if (lain.status === "selesai") return;
    const b = rentangKegiatan(lain);
    if (!b.mulai) return;
    if (!(a.mulai <= b.selesai && a.selesai >= b.mulai)) return;

    const alasan = [];
    if (target.brandId && lain.brandId && target.brandId === lain.brandId) alasan.push("brand");
    const picB = lain.picKey || picKeyKegiatan(lain);
    if (picA && picB && picA === picB) alasan.push("PIC");
    if (alasan.length > 0) hasil.push({ ...lain, alasan, mulai: b.mulai, selesai: b.selesai });
  });

  return hasil;
}

// Map id kegiatan -> daftar kegiatan yang bentrok.
export function hitungBentrokSemua(daftar = []) {
  const map = new Map();
  (daftar || []).forEach((keg) => {
    if (!keg || !keg.id) return;
    const bentrok = cariBentrok(keg, daftar);
    if (bentrok.length > 0) map.set(keg.id, bentrok);
  });
  return map;
}

export function labelAlasan(alasan = []) {
  const bagian = [];
  if (alasan.includes("brand")) bagian.push("brand sama");
  if (alasan.includes("PIC")) bagian.push("PIC sama");
  return bagian.join(" + ");
}

export function pesanBentrok(bentrok = [], maks = 3) {
  return (bentrok || [])
    .slice(0, maks)
    .map((b) => {
      const brand = b.brandNama && b.alasan?.includes("PIC") ? ` (${b.brandNama})` : "";
      return `${b.judul || "Tanpa nama"}${brand}${labelAlasan(b.alasan) ? ` · ${labelAlasan(b.alasan)}` : ""}`;
    })
    .join("; ");
}

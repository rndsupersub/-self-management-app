// lib/pembayaranVendor.js
// Data + helper "Pembayaran Vendor" di satu kegiatan.
// Satu kegiatan bisa punya rencana pembayaran:
//   pembayaran: {
//     total, dpPersen (30/50/70 — pilih satu sesuai perjanjian),
//     tanggalDp, tanggalPelunasan, dpLunas, pelunasanLunas,
//     tanggalBayarDp, tanggalBayarPelunasan
//   }
// Kalau belum diisi, kegiatan tetap dikenali sebagai pembayaran dari judulnya
// (mis. "Down Payment ...", "Pelunasan ...") supaya data lama ikut terbaca.

export const PILIHAN_DP = [30, 50, 70];

const POLA_PELUNASAN = /\b(pelunasan|pelunasi|lunas\s*akhir|lunas)\b/i;
const POLA_DP = /\b(down\s*payment|uang\s*muka|dp)\b/i;
const POLA_BAYAR = /\b(pembayaran|bayar|tagihan|termin)\b/i;

export function formatRupiah(angka) {
  const n = Number(angka) || 0;
  if (n === 0) return "Rp 0";
  return `Rp ${n.toLocaleString("id-ID")}`;
}

// Normalisasi data pembayaran. Null kalau kegiatan belum punya rencana bayar.
export function normalisasiPembayaran(kegiatan) {
  const p = kegiatan?.pembayaran;
  if (!p || typeof p !== "object") return null;
  const total = Math.max(0, Math.round(Number(p.total) || 0));
  if (total <= 0) return null;

  const persenMentah = Number(p.dpPersen);
  // Pilihan DP berlaku satu saja sesuai perjanjian. Data lama tanpa pilihan
  // valid memakai 50% supaya nominal tetap bisa ditampilkan.
  const dpPersen = PILIHAN_DP.includes(persenMentah) ? persenMentah : 50;
  const dpNominal = Math.round((total * dpPersen) / 100);

  return {
    total,
    dpPersen,
    dpNominal,
    pelunasanNominal: total - dpNominal,
    tanggalDp: p.tanggalDp || "",
    tanggalPelunasan: p.tanggalPelunasan || "",
    dpLunas: !!p.dpLunas,
    pelunasanLunas: !!p.pelunasanLunas,
    tanggalBayarDp: p.tanggalBayarDp || "",
    tanggalBayarPelunasan: p.tanggalBayarPelunasan || "",
  };
}

// Jenis pembayaran yang tertulis di judul kegiatan.
export function jenisPembayaran(kegiatan) {
  const judul = String(kegiatan?.judul || "");
  if (POLA_PELUNASAN.test(judul)) return "pelunasan";
  if (POLA_DP.test(judul)) return "dp";
  return "";
}

// Kegiatan dianggap pembayaran kalau punya rencana pembayaran atau judulnya
// menyebut pembayaran/DP/pelunasan.
export function adalahKegiatanPembayaran(kegiatan) {
  if (normalisasiPembayaran(kegiatan)) return true;
  const judul = String(kegiatan?.judul || "");
  return POLA_PELUNASAN.test(judul) || POLA_DP.test(judul) || POLA_BAYAR.test(judul);
}

export function labelJenisPembayaran(kegiatan, pembayaran = normalisasiPembayaran(kegiatan)) {
  const jenis = jenisPembayaran(kegiatan);
  if (jenis === "dp") return pembayaran ? `DP ${pembayaran.dpPersen}%` : "Down Payment";
  if (jenis === "pelunasan") return "Pelunasan";
  return "Pembayaran";
}

// Nominal yang dibayar pada kegiatan ini (kalau rencana pembayaran sudah diisi).
export function nominalKegiatanPembayaran(kegiatan, pembayaran = normalisasiPembayaran(kegiatan)) {
  if (!pembayaran) return 0;
  const jenis = jenisPembayaran(kegiatan);
  if (jenis === "dp") return pembayaran.dpNominal;
  if (jenis === "pelunasan") return pembayaran.pelunasanNominal;
  return pembayaran.total;
}

export function statusLunasPembayaran(kegiatan, pembayaran = normalisasiPembayaran(kegiatan)) {
  if (!pembayaran) return false;
  const jenis = jenisPembayaran(kegiatan);
  if (jenis === "dp") return pembayaran.dpLunas;
  if (jenis === "pelunasan") return pembayaran.pelunasanLunas;
  return pembayaran.dpLunas && pembayaran.pelunasanLunas;
}

// Ringkasan pendek untuk chip di web.
export function ringkasPembayaran(kegiatan, pembayaran = normalisasiPembayaran(kegiatan)) {
  const jenis = jenisPembayaran(kegiatan);
  if (!pembayaran) return jenis ? labelJenisPembayaran(kegiatan) : "";
  if (jenis === "dp") return `DP ${pembayaran.dpPersen}% · ${formatRupiah(pembayaran.dpNominal)}`;
  if (jenis === "pelunasan") return `Pelunasan · ${formatRupiah(pembayaran.pelunasanNominal)}`;
  return `Total ${formatRupiah(pembayaran.total)} · DP ${pembayaran.dpPersen}%`;
}

// Rincian satu kegiatan untuk pesan Telegram. Hanya bagian yang relevan
// dengan kegiatan itu (DP atau pelunasan), jadi rencana yang sama di kegiatan
// DP + pelunasan tidak tampil dobel.
export function rincianPembayaranKegiatan(kegiatan, pembayaran = normalisasiPembayaran(kegiatan)) {
  if (!pembayaran) return labelJenisPembayaran(kegiatan);
  const jenis = jenisPembayaran(kegiatan);
  if (jenis === "dp") return `DP ${pembayaran.dpPersen}% · ${formatRupiah(pembayaran.dpNominal)}`;
  if (jenis === "pelunasan") return `Pelunasan · ${formatRupiah(pembayaran.pelunasanNominal)}`;
  return `Total ${formatRupiah(pembayaran.total)} · DP ${pembayaran.dpPersen}% (${formatRupiah(pembayaran.dpNominal)}) · Pelunasan ${formatRupiah(pembayaran.pelunasanNominal)}`;
}

// Total nilai pembayaran tanpa dobel. Kegiatan DP dan pelunasan yang memakai
// rencana yang sama (brand, total, DP) dihitung satu kali. Rencana yang hanya
// punya kegiatan DP dihitung sebesar DP-nya, dan sebaliknya untuk pelunasan.
export function hitungTotalPembayaran(daftar = []) {
  const peta = new Map();
  (Array.isArray(daftar) ? daftar : []).forEach((keg) => {
    const pb = normalisasiPembayaran(keg);
    if (!pb) return;
    const jenis = jenisPembayaran(keg);
    const kunci = [
      keg?._ptId || keg?.ptId || "",
      keg?._brandId || keg?.brandId || "",
      pb.total,
      pb.dpPersen,
    ].join("|");
    const info = peta.get(kunci) || {
      total: pb.total,
      dpNominal: pb.dpNominal,
      pelunasanNominal: pb.pelunasanNominal,
      jenis: new Set(),
    };
    if (jenis) info.jenis.add(jenis);
    peta.set(kunci, info);
  });

  let total = 0;
  peta.forEach((info) => {
    const adaDp = info.jenis.has("dp");
    const adaPelunasan = info.jenis.has("pelunasan");
    if (adaDp && adaPelunasan) total += info.total;
    else if (adaDp) total += info.dpNominal;
    else if (adaPelunasan) total += info.pelunasanNominal;
    else total += info.total;
  });
  return total;
}

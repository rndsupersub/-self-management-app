// lib/ringkasanPortofolio.js
// Ringkasan semua PT & brand untuk halaman Portofolio.
// Hanya membaca data yang sudah ada (pekerjaan + bisnisBrands), tidak menulis
// apa pun. Semua hitungan memakai helper yang sama dengan fitur lain.

import { hitungBentrokSemua } from "./bentrokJadwal";
import { normalisasiPembayaran, sisaHarusDibayar } from "./pembayaranVendor";

function rentang(keg) {
  const mulai = keg?.tanggalMulai || keg?.tanggal || "";
  const selesai = keg?.tanggalSelesai || keg?.tanggal || mulai;
  return { mulai, selesai };
}

function labelPt(nama) {
  const teks = String(nama || "").trim();
  if (!teks) return "PT";
  return /^pt\b/i.test(teks) ? teks : `PT ${teks}`;
}

// Status satu kegiatan pada tanggal tertentu. Aturan sama dengan FokusProyek:
// selesai = status "selesai"; lewat = tanggal selesai sudah lewat tapi belum
// selesai; jalan = hari ini di dalam rentang; belum = mulai setelah hari ini.
export function statusKegiatan(keg, hariIni) {
  if (!keg) return "belum";
  const { mulai, selesai } = rentang(keg);
  if (keg.status === "selesai") return "selesai";
  if (!mulai) return "belum";
  if (selesai && selesai < hariIni) return "lewat";
  if (mulai <= hariIni) return "jalan";
  return "belum";
}

function ringkasBrand({
  brand,
  jalur,
  ptId = null,
  ptNama = "",
  hariIni,
}) {
  const kegiatan = Array.isArray(brand?.kegiatan) ? brand.kegiatan : [];
  const hitung = { jalan: 0, belum: 0, selesai: 0, lewat: 0 };
  const belumLunas = [];
  let totalBelumLunas = 0;
  const vendorList = Array.isArray(brand?.vendorList) ? brand.vendorList : [];

  kegiatan.forEach((keg) => {
    hitung[statusKegiatan(keg, hariIni)] += 1;
    const pembayaran = normalisasiPembayaran(keg);
    if (!pembayaran) return;
    const sisa = sisaHarusDibayar(pembayaran);
    if (sisa > 0) {
      belumLunas.push({ id: keg.id, judul: keg.judul || "Tanpa nama", sisa });
      totalBelumLunas += sisa;
    }
  });

  // Aturan bentrok tetap memakai lib/bentrokJadwal (brand atau PIC sama).
  const denganBrand = kegiatan.map((k) => ({
    ...k,
    brandId: brand?.id || "",
    brandNama: brand?.nama || "",
    ptId: ptId || "",
    jalur,
  }));

  return {
    id: brand?.id || "",
    nama: brand?.nama || "Tanpa nama",
    jalur,
    ptId,
    ptNama,
    href: jalur === "bisnis" ? `/dashboard/bisnis/${brand?.id}` : `/dashboard/pekerjaan/${ptId}/${brand?.id}`,
    totalKegiatan: kegiatan.length,
    totalVendor: vendorList.length,
    ...hitung,
    belumLunas,
    jumlahBelumLunas: belumLunas.length,
    totalBelumLunas,
    bentrok: 0,
    _kegiatan: denganBrand,
  };
}

// Hitung semua ringkasan. `pekerjaan` = array PT (berisi brands),
// `bisnisBrands` = array brand bisnis.
export function ringkasanPortofolio({ pekerjaan = [], bisnisBrands = [], hariIni }) {
  const today = hariIni || new Date().toLocaleDateString("sv-SE");

  const daftarPt = (Array.isArray(pekerjaan) ? pekerjaan : []).map((pt) => {
    const brands = (Array.isArray(pt?.brands) ? pt.brands : []).map((brand) =>
      ringkasBrand({
        brand,
        jalur: "pekerjaan",
        ptId: pt?.id || "",
        ptNama: labelPt(pt?.nama),
        hariIni: today,
      })
    );
    return {
      id: pt?.id || "",
      nama: labelPt(pt?.nama),
      href: `/dashboard/pekerjaan/${pt?.id}`,
      brands,
    };
  });

  const brandsBisnis = (Array.isArray(bisnisBrands) ? bisnisBrands : []).map((brand) =>
    ringkasBrand({ brand, jalur: "bisnis", ptNama: "Bisnis", hariIni: today })
  );

  // Bentrok dihitung per PT (pekerjaan) dan per brand (bisnis), memakai
  // hitungBentrokSemua supaya aturannya persis sama dengan kalender.
  const semuaBrand = [...daftarPt.flatMap((pt) => pt.brands), ...brandsBisnis];
  const petaBentrok = new Map();
  daftarPt.forEach((pt) => {
    const semua = pt.brands.flatMap((b) => b._kegiatan);
    hitungBentrokSemua(semua).forEach((_, id) => {
      const brand = pt.brands.find((b) => b._kegiatan.some((k) => String(k.id) === String(id)));
      if (brand) petaBentrok.set(`${brand.jalur}:${brand.id}:${id}`, brand);
    });
  });
  brandsBisnis.forEach((b) => {
    hitungBentrokSemua(b._kegiatan).forEach((_, id) => {
      petaBentrok.set(`${b.jalur}:${b.id}:${id}`, b);
    });
  });
  const bentrokPerBrand = new Map();
  petaBentrok.forEach((brand, kunci) => {
    const kunciBrand = `${brand.jalur}:${brand.id}`;
    if (!bentrokPerBrand.has(kunciBrand)) bentrokPerBrand.set(kunciBrand, new Set());
    bentrokPerBrand.get(kunciBrand).add(kunci);
  });
  semuaBrand.forEach((b) => {
    b.bentrok = (bentrokPerBrand.get(`${b.jalur}:${b.id}`) || new Set()).size;
  });

  // Angka total lintas brand.
  const total = { brand: 0, kegiatan: 0, jalan: 0, belum: 0, selesai: 0, lewat: 0, bentrok: 0, belumLunas: 0, totalBelumLunas: 0 };
  semuaBrand.forEach((b) => {
    total.brand += 1;
    total.kegiatan += b.totalKegiatan;
    total.jalan += b.jalan;
    total.belum += b.belum;
    total.selesai += b.selesai;
    total.lewat += b.lewat;
    total.bentrok += b.bentrok;
    total.belumLunas += b.jumlahBelumLunas;
    total.totalBelumLunas += b.totalBelumLunas;
  });

  // Buang data internal sebelum dikirim ke tampilan.
  const bersihkan = (b) => {
    const { _kegiatan, ...sisa } = b;
    void _kegiatan;
    return sisa;
  };
  const ptBersih = daftarPt.map((pt) => ({ ...pt, brands: pt.brands.map(bersihkan) }));
  const bisnisBersih = brandsBisnis.map(bersihkan);

  return { pt: ptBersih, bisnis: bisnisBersih, total };
}

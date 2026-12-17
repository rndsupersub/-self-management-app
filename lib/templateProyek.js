// lib/templateProyek.js
// Template proyek: simpan satu brand (kategori, vendor, kegiatan rutin) jadi
// cetakan, lalu pakai lagi untuk brand baru. Isi template tetap data biasa:
// bisa diedit dan dihapus.

import { generateId } from "./pekerjaanData";

function keTanggal(str) {
  if (!str) return null;
  const [y, m, d] = String(str).split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function keStr(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function selisihHari(a, b) {
  return Math.round((a - b) / (1000 * 60 * 60 * 24));
}

function geserHari(tanggal, hari) {
  const d = keTanggal(tanggal);
  if (!d) return "";
  d.setDate(d.getDate() + hari);
  return keStr(d);
}

function salin(obj) {
  return JSON.parse(JSON.stringify(obj ?? null));
}

// Susun template dari satu brand. Kegiatan disimpan sebagai "hari ke-N dari
// awal proyek" supaya tanggalnya bisa mengikuti waktu brand baru dibuat.
export function buatTemplateDariBrand({
  nama,
  brand,
  kategoriList = [],
  sertakanVendor = true,
  sertakanKegiatan = true,
}) {
  const namaBersih = String(nama || "").trim();
  if (!namaBersih) throw new Error("Nama template wajib diisi.");

  const kegiatanSumber = sertakanKegiatan && Array.isArray(brand?.kegiatan) ? brand.kegiatan : [];
  const tanggalAwal = kegiatanSumber
    .map((k) => k?.tanggalMulai || k?.tanggal || "")
    .filter(Boolean)
    .sort()[0];

  const kegiatan = kegiatanSumber.map((k) => {
    const mulai = k?.tanggalMulai || k?.tanggal || "";
    const selesai = k?.tanggalSelesai || k?.tanggal || mulai;
    const offsetHari = tanggalAwal && mulai ? selisihHari(keTanggal(mulai), keTanggal(tanggalAwal)) : 0;
    const durasiHari =
      mulai && selesai && keTanggal(selesai) >= keTanggal(mulai)
        ? selisihHari(keTanggal(selesai), keTanggal(mulai))
        : 0;
    return {
      judul: k?.judul || "Tanpa nama",
      kategori: k?.kategori || "",
      prioritas: k?.prioritas || "",
      sumber: k?.sumber || "",
      vendorId: k?.vendorId || "",
      vendorMode: k?.vendorMode || "otomatis",
      catatan: k?.catatan || "",
      offsetHari,
      durasiHari,
      sections: salin(k?.sections) || {},
    };
  });

  const vendorList = sertakanVendor && Array.isArray(brand?.vendorList)
    ? brand.vendorList.map((v) => {
        const salinan = salin(v) || {};
        // Riwayat kunjungan & evaluasi milik brand lama, bukan bagian cetakan.
        salinan.logKunjungan = [];
        return salinan;
      })
    : [];

  const kategori = (Array.isArray(kategoriList) ? kategoriList : []).map((k) => ({
    id: k.id,
    label: k.label,
    warna: k.warna || "gray",
    customHex: k.customHex || "",
  }));

  return {
    id: generateId("tmpl"),
    nama: namaBersih,
    dibuat: new Date().toISOString(),
    kategori,
    vendorList,
    kegiatan,
    jumlahVendor: vendorList.length,
    jumlahKegiatan: kegiatan.length,
  };
}

// Gabungkan kategori template ke kategori milik user tanpa menghapus yang lama.
export function gabungKategoriTemplate(kategoriSekarang, kategoriTemplate) {
  const hasil = Array.isArray(kategoriSekarang) ? [...kategoriSekarang] : [];
  (Array.isArray(kategoriTemplate) ? kategoriTemplate : []).forEach((k) => {
    if (!k?.id) return;
    if (!hasil.some((x) => x.id === k.id)) hasil.push({ ...k });
  });
  return hasil;
}

// Buat objek brand baru dari template. Tanggal kegiatan dimulai dari
// `tanggalMulai` (default hari ini), jadi kegiatan rutin langsung punya jadwal.
export function terapkanTemplateKeBrand({
  template,
  namaBrand,
  tanggalMulai = new Date().toLocaleDateString("sv-SE"),
}) {
  const nama = String(namaBrand || "").trim();
  if (!nama) throw new Error("Nama brand wajib diisi.");
  const daftarVendor = Array.isArray(template?.vendorList) ? salin(template.vendorList) : [];
  const vendorIdAda = new Set(daftarVendor.map((v) => v?.id).filter(Boolean));

  const kegiatan = (Array.isArray(template?.kegiatan) ? template.kegiatan : []).map((k) => {
    const mulai = geserHari(tanggalMulai, Number(k.offsetHari) || 0) || tanggalMulai;
    const selesai = geserHari(mulai, Math.max(0, Number(k.durasiHari) || 0)) || mulai;
    const vendorId = k.vendorId && vendorIdAda.has(k.vendorId) ? k.vendorId : "";
    return {
      id: generateId("keg"),
      judul: k.judul || "Tanpa nama",
      kategori: k.kategori || "",
      prioritas: k.prioritas || "",
      sumber: k.sumber || "",
      vendorId,
      vendorMode: vendorId ? k.vendorMode || "manual" : k.vendorMode || "otomatis",
      catatan: k.catatan || "",
      tanggalMulai: mulai,
      tanggalSelesai: selesai,
      tanggal: mulai,
      status: "belum",
      sections: salin(k.sections) || {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  });

  return {
    id: generateId("brand"),
    nama,
    kegiatan,
    vendorList: daftarVendor,
  };
}

// Ganti template dengan nama yang sama (edit), atau tambah baru.
export function simpanTemplate(templateProyekSekarang, templateBaru) {
  const daftar = Array.isArray(templateProyekSekarang) ? templateProyekSekarang : [];
  const ada = daftar.some((t) => String(t.nama).toLowerCase() === String(templateBaru.nama).toLowerCase());
  if (ada) {
    return daftar.map((t) =>
      String(t.nama).toLowerCase() === String(templateBaru.nama).toLowerCase()
        ? { ...templateBaru, id: t.id || templateBaru.id }
        : t
    );
  }
  return [...daftar, templateBaru];
}

export function hapusTemplate(templateProyekSekarang, id) {
  const daftar = Array.isArray(templateProyekSekarang) ? templateProyekSekarang : [];
  return daftar.filter((t) => t.id !== id);
}

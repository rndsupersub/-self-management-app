// lib/imporData.js
// Impor data dari CSV (bisa dibuat dari Excel: Simpan Sebagai → CSV).
// Alur: unduh contoh → isi → unggah → pratinjau (benar/salah) → Simpan.
// Parsing dan validasi murni di sini, tanpa server dan tanpa biaya.

import { generateId, DEFAULT_KATEGORI_KEGIATAN, DEFAULT_PRIORITAS, DEFAULT_SUMBER } from "./pekerjaanData";
import { DEFAULT_KATEGORI_VENDOR, generateId as idVendor } from "./vendorData";
import { deriveWalletId } from "./keuanganData";

export const JENIS_IMPOR = {
  kegiatan: {
    id: "kegiatan",
    label: "Daftar Kegiatan",
    kolom: ["judul", "tanggalMulai", "tanggalSelesai", "kategori", "prioritas", "sumber", "pic", "catatan"],
    judulKolom: {
      judul: "Judul",
      tanggalMulai: "Tanggal Mulai",
      tanggalSelesai: "Tanggal Selesai",
      kategori: "Kategori",
      prioritas: "Prioritas",
      sumber: "Sumber",
      pic: "PIC / Vendor",
      catatan: "Catatan",
    },
    contoh: [
      ["Contoh: Riset kemasan", "2026-01-10", "2026-01-15", "Analisis", "Utama", "Gua", "", "Contoh baris, hapus sebelum impor"],
      ["Contoh: Sample vendor", "2026-01-16", "2026-01-20", "Vendor", "Sedang", "Tim", "PT Contoh", ""],
    ],
  },
  vendor: {
    id: "vendor",
    label: "Daftar Vendor",
    kolom: ["nama", "kategori", "kontakNama", "kontakTelp", "kontakEmail", "alamat", "catatan"],
    judulKolom: {
      nama: "Nama",
      kategori: "Kategori",
      kontakNama: "Nama Kontak",
      kontakTelp: "No Telp",
      kontakEmail: "Email",
      alamat: "Alamat",
      catatan: "Catatan",
    },
    contoh: [
      ["Contoh: PT Kemasan Jaya", "Bahan Baku", "Budi", "0812xxxx", "budi@contoh.com", "Bandung", "Contoh baris, hapus sebelum impor"],
    ],
  },
  transaksi: {
    id: "transaksi",
    label: "Transaksi Keuangan",
    kolom: ["tanggal", "jenis", "nominal", "kategori", "dompet", "catatan"],
    judulKolom: {
      tanggal: "Tanggal",
      jenis: "Jenis",
      nominal: "Nominal",
      kategori: "Kategori",
      dompet: "Dompet",
      catatan: "Catatan",
    },
    contoh: [
      ["2026-01-10", "keluar", "25000", "Makan", "", "Contoh baris, hapus sebelum impor"],
      ["2026-01-11", "masuk", "100000", "Gaji", "Gaji Harian", ""],
    ],
  },
};

function tebakPemisah(baris) {
  const kandidat = [";", ",", "\t"];
  let terbaik = ",";
  let jumlah = 0;
  kandidat.forEach((p) => {
    const n = (baris.match(new RegExp(p === "\t" ? "\\t" : p, "g")) || []).length;
    if (n > jumlah) {
      jumlah = n;
      terbaik = p;
    }
  });
  return terbaik;
}

// Parser CSV sederhana yang mendukung tanda kutip dan baris baru di dalam
// kutip. Mengembalikan array baris (array sel).
export function parseCsv(teks) {
  const bersih = String(teks || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (!bersih.trim()) return [];
  const pemisah = tebakPemisah(bersih.split("\n")[0]);
  const hasil = [];
  let baris = [];
  let sel = "";
  let dalamKutip = false;

  for (let i = 0; i < bersih.length; i += 1) {
    const c = bersih[i];
    if (dalamKutip) {
      if (c === '"') {
        if (bersih[i + 1] === '"') {
          sel += '"';
          i += 1;
        } else {
          dalamKutip = false;
        }
      } else {
        sel += c;
      }
      continue;
    }
    if (c === '"') {
      dalamKutip = true;
    } else if (c === pemisah) {
      baris.push(sel.trim());
      sel = "";
    } else if (c === "\n") {
      baris.push(sel.trim());
      if (baris.some((x) => x !== "")) hasil.push(baris);
      baris = [];
      sel = "";
    } else {
      sel += c;
    }
  }
  baris.push(sel.trim());
  if (baris.some((x) => x !== "")) hasil.push(baris);
  return hasil;
}

function normalTeks(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Cocokkan teks bebas ke item daftar (id atau label, tanpa emoji/tanda baca).
export function cocokItem(daftar, teks) {
  const cari = normalTeks(teks);
  if (!cari) return null;
  return (
    (daftar || []).find((item) => normalTeks(item?.id) === cari) ||
    (daftar || []).find((item) => normalTeks(String(item?.label || item?.nama || "").replace(/^[^\w\s]+\s/, "")) === cari) ||
    (daftar || []).find((item) => {
      const label = normalTeks(String(item?.label || item?.nama || "").replace(/^[^\w\s]+\s/, ""));
      return label && (label.includes(cari) || cari.includes(label));
    }) ||
    null
  );
}

// Terima YYYY-MM-DD, YYYY/MM/DD, DD/MM/YYYY, atau DD-MM-YYYY.
export function normalTanggal(teks) {
  const s = String(teks || "").trim();
  if (!s) return "";
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) return `${m[1]}-${String(m[2]).padStart(2, "0")}-${String(m[3]).padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) return `${m[3]}-${String(m[2]).padStart(2, "0")}-${String(m[1]).padStart(2, "0")}`;
  return "";
}

function tanggalValid(str) {
  const m = String(str || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
}

function nominalDari(teks) {
  const s = String(teks || "").trim();
  if (!s) return 0;
  // Format Indonesia: 25.000 = 25000. Format polos: 25000.
  const rapi = s.replace(/rp/gi, "").replace(/\s/g, "");
  const tanpaTitik = rapi.replace(/\.(?=\d{3}\b)/g, "");
  const angka = Number(tanpaTitik.replace(",", "."));
  return Number.isFinite(angka) ? Math.round(angka) : 0;
}

function buatPratinjau(jenis, teks, konteks = {}) {
  const def = JENIS_IMPOR[jenis];
  if (!def) throw new Error("Jenis impor tidak dikenal.");
  const semua = parseCsv(teks);
  if (semua.length === 0) return { headers: [], baris: [], jumlahValid: 0, jumlahSalah: 0 };

  // Baris pertama dianggap judul kolom. Cocokkan lewat judul kolom atau nama kolom.
  const mentahHeader = semua[0].map((h) => normalTeks(h));
  const headers = def.kolom.map((kunci) => {
    const judul = normalTeks(def.judulKolom[kunci]);
    const idx = mentahHeader.findIndex((h) => h === judul || h === normalTeks(kunci));
    return idx;
  });
  const adaHeaderDikenal = headers.some((i) => i >= 0);
  const dataRows = adaHeaderDikenal ? semua.slice(1) : semua;
  const indeks = adaHeaderDikenal
    ? headers
    : def.kolom.map((_, i) => i);

  const baris = dataRows
    .filter((r) => r.some((sel) => String(sel || "").trim() !== ""))
    .map((r, i) => {
      const sel = {};
      def.kolom.forEach((kunci, ki) => {
        sel[kunci] = String(r[indeks[ki]] ?? "").trim();
      });
      const galat = validasiBaris(jenis, sel, konteks);
      return { no: i + 1, sel, galat };
    });

  return {
    headers: def.kolom,
    baris,
    jumlahValid: baris.filter((b) => b.galat.length === 0).length,
    jumlahSalah: baris.filter((b) => b.galat.length > 0).length,
  };
}

function validasiBaris(jenis, sel, konteks = {}) {
  const galat = [];
  if (jenis === "kegiatan") {
    if (!sel.judul) galat.push("Judul wajib diisi.");
    const mulai = sel.tanggalMulai ? normalTanggal(sel.tanggalMulai) : "";
    const selesai = sel.tanggalSelesai ? normalTanggal(sel.tanggalSelesai) : "";
    if (!mulai) galat.push("Tanggal mulai harus format YYYY-MM-DD.");
    else if (!tanggalValid(mulai)) galat.push("Tanggal mulai tidak valid.");
    if (sel.tanggalSelesai && !selesai) galat.push("Tanggal selesai harus format YYYY-MM-DD.");
    else if (selesai && !tanggalValid(selesai)) galat.push("Tanggal selesai tidak valid.");
    if (mulai && selesai && selesai < mulai) galat.push("Tanggal selesai lebih awal dari tanggal mulai.");
  } else if (jenis === "vendor") {
    if (!sel.nama) galat.push("Nama vendor wajib diisi.");
    if (sel.kontakEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sel.kontakEmail)) {
      galat.push("Email tidak valid.");
    }
  } else if (jenis === "transaksi") {
    if (!sel.tanggal) galat.push("Tanggal wajib diisi.");
    else if (!tanggalValid(normalTanggal(sel.tanggal))) galat.push("Tanggal tidak valid.");
    const jenisTrx = normalTeks(sel.jenis);
    if (!["masuk", "keluar", "sedekah"].includes(jenisTrx)) {
      galat.push("Jenis harus masuk, keluar, atau sedekah.");
    }
    if (!(nominalDari(sel.nominal) > 0)) galat.push("Nominal harus lebih dari 0.");
    void konteks;
  }
  return galat;
}

export function pratinjauImpor(jenis, teks, konteks = {}) {
  return buatPratinjau(jenis, teks, konteks);
}

// Ubah satu baris pratinjau menjadi data siap simpan. Mengembalikan null kalau
// baris tidak valid.
export function buatItemImpor(jenis, sel, konteks = {}) {
  if (!sel || validasiBaris(jenis, sel, konteks).length > 0) return null;

  if (jenis === "kegiatan") {
    const kategoriList = [ ...DEFAULT_KATEGORI_KEGIATAN, ...(konteks.kategoriList || []) ];
    const prioritasList = [ ...DEFAULT_PRIORITAS, ...(konteks.prioritasList || []) ];
    const sumberList = [ ...DEFAULT_SUMBER, ...(konteks.sumberList || []) ];
    const vendorList = konteks.vendorList || [];

    const mulai = normalTanggal(sel.tanggalMulai);
    const selesai = sel.tanggalSelesai ? normalTanggal(sel.tanggalSelesai) : mulai;
    const kat = cocokItem(kategoriList, sel.kategori) || kategoriList[0];
    const pri = cocokItem(prioritasList, sel.prioritas) || prioritasList[0];
    const sum = cocokItem(sumberList, sel.sumber) || sumberList[0];
    const vendor = cocokItem(vendorList, sel.pic);

    const sekarang = new Date().toISOString();
    return {
      id: generateId("keg"),
      judul: sel.judul,
      kategori: kat?.id || "lainnya",
      prioritas: pri?.id || "utama",
      sumber: sum?.id || "gua",
      vendorId: vendor?.id || "",
      vendorMode: vendor ? "manual" : "otomatis",
      catatan: sel.catatan || "",
      tanggalMulai: mulai,
      tanggalSelesai: selesai || mulai,
      tanggal: mulai,
      status: "belum",
      sections: {},
      createdAt: sekarang,
      updatedAt: sekarang,
    };
  }

  if (jenis === "vendor") {
    const kategoriList = [ ...DEFAULT_KATEGORI_VENDOR, ...(konteks.vendorKategoriList || []) ];
    const kat = cocokItem(kategoriList, sel.kategori) || cocokItem(kategoriList, "Lainnya") || kategoriList[0];
    const sekarang = new Date().toISOString();
    return {
      id: idVendor("vendor"),
      nama: sel.nama,
      kategoriId: kat?.id || "lainnya",
      kontak: { nama: sel.kontakNama || "", telp: sel.kontakTelp || "", email: sel.kontakEmail || "" },
      alamat: sel.alamat || "",
      penawaran: [],
      moq: { nilai: 0, satuan: "pcs" },
      hpp: 0,
      status: "",
      statusMode: "otomatis",
      catatan: sel.catatan || "",
      pertanyaanAwal: [],
      logKunjungan: [],
      createdAt: sekarang,
      updatedAt: sekarang,
    };
  }

  if (jenis === "transaksi") {
    const kategoriList = konteks.kategoriList || {};
    const dompetList = konteks.dompetList || [];
    const tanggal = normalTanggal(sel.tanggal);
    const jenisTrx = normalTeks(sel.jenis);
    const nominal = nominalDari(sel.nominal);

    // Cocokkan kategori + dompet dari nama.
    const daftarKat = [...(kategoriList[jenisTrx] || [])];
    const kat = cocokItem(daftarKat, sel.kategori);
    const dompet = cocokItem(dompetList.map((d) => ({ ...d, label: d.nama })), sel.dompet);
    const walletId = dompet?.id || deriveWalletId(kategoriList, jenisTrx, kat?.id || "", dompetList) || "";

    return {
      tanggal,
      jenis: jenisTrx,
      trx: {
        id: generateId("trx"),
        jenis: jenisTrx,
        kategoriId: kat?.id || "",
        nominal,
        metode: "Cash",
        catatan: sel.catatan || "",
        walletId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    };
  }

  return null;
}

// Teks contoh CSV yang bisa langsung diunduh dan dibuka di Excel.
export function contohCsv(jenis) {
  const def = JENIS_IMPOR[jenis];
  if (!def) return "";
  const escape = (v) => {
    const s = String(v ?? "");
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const judul = def.kolom.map((k) => escape(def.judulKolom[k])).join(";");
  const isi = def.contoh.map((baris) => baris.map(escape).join(";"));
  return [judul, ...isi].join("\n");
}

// lib/imporData.js
// Parser CSV, validasi, dan pembuat item untuk fitur impor.
// Berkas Excel/Word/PowerPoint/PDF dibaca oleh lib/imporBerkas.js lalu
// dicocokkan tabelnya oleh lib/imporTabel.js. Semua tanpa server dan biaya.

import { generateId, DEFAULT_KATEGORI_KEGIATAN, DEFAULT_PRIORITAS, DEFAULT_SUMBER } from "./pekerjaanData.js";
import { DEFAULT_KATEGORI_VENDOR, generateId as idVendor } from "./vendorData.js";
import { deriveWalletId, daftarKategori } from "./keuanganData.js";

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

// Jenis transaksi boleh ditulis dengan spasi atau garis bawah.
function normalJenisTransaksi(teks) {
  return normalTeks(teks).replace(/\s+/g, "_");
}

const JENIS_TRANSAKSI_IMPOR = ["masuk", "keluar", "tabungan", "pakai_tabungan", "sedekah"];

// ===== Pencocokan nama vendor =====
// Nama vendor sering ditulis beda: huruf besar/kecil, spasi ganda, enter,
// tanda baca, "PT", atau salah ketik sedikit. Semua variasi itu dianggap
// vendor yang sama supaya impor tidak membuat data ganda.
const KATA_PERUSAHAAN = new Set(["pt", "cv", "tbk", "persero", "ud", "fa", "the", "dan", "and", "co", "ltd", "inc"]);

function normalNamaVendor(teks) {
  return String(teks || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function bentukVendor(teks) {
  const normal = normalNamaVendor(teks);
  const tokens = normal.split(" ").filter(Boolean);
  const inti = tokens.filter((t) => !KATA_PERUSAHAAN.has(t));
  const pilih = inti.length > 0 ? inti : tokens;
  return {
    normal,
    rapat: normal.replace(/\s/g, ""),
    urut: [...tokens].sort().join(" "),
    inti: pilih.join(" "),
    intiRapat: pilih.join(""),
    badan: tokens[0] && KATA_PERUSAHAAN.has(tokens[0]) ? tokens[0] : "",
  };
}

// Jarak Damerau-Levenshtein (transposisi huruf dihitung 1).
function jarakEdit(a, b) {
  const s = String(a || "");
  const t = String(b || "");
  const m = s.length;
  const n = t.length;
  if (!m) return n;
  if (!n) return m;
  const d = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) d[i][0] = i;
  for (let j = 0; j <= n; j += 1) d[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const biaya = s[i - 1] === t[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + biaya);
      if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[m][n];
}

export function skorVendor(a, b) {
  const A = bentukVendor(a);
  const B = bentukVendor(b);
  if (!A.normal || !B.normal) return 0;
  if (A.normal === B.normal) return 1;
  if (A.rapat === B.rapat || A.urut === B.urut) return 1;
  // "PT ABC" dan "CV ABC" adalah badan berbeda, jangan disamakan.
  const bedaBadan = Boolean(A.badan && B.badan && A.badan !== B.badan);
  if (!bedaBadan && A.intiRapat && A.intiRapat === B.intiRapat) return 1;

  const pasangan = [
    [A.rapat, B.rapat],
  ];
  if (!bedaBadan) {
    pasangan.push([A.intiRapat || A.rapat, B.intiRapat || B.rapat]);
  }
  let terbaik = 0;
  pasangan.forEach(([x, y]) => {
    const panjang = Math.max(x.length, y.length);
    if (!panjang) return;
    const skor = 1 - jarakEdit(x, y) / panjang;
    if (skor > terbaik) terbaik = skor;
  });
  return terbaik;
}

// Cari vendor yang sudah ada dari nama. Mengembalikan vendor terbaik atau null.
export function cariVendorCocok(vendorList, nama) {
  const daftar = Array.isArray(vendorList) ? vendorList : [];
  const dicari = normalNamaVendor(nama);
  if (!dicari) return null;
  // Nama sangat pendek harus sama persis supaya tidak salah cocok.
  const batas = dicari.replace(/\s/g, "").length <= 3 ? 1 : 0.8;
  let terbaik = null;
  let skorTerbaik = 0;
  daftar.forEach((item) => {
    const skor = skorVendor(item?.nama || "", nama);
    if (skor >= batas && skor > skorTerbaik) {
      skorTerbaik = skor;
      terbaik = item;
    }
  });
  return terbaik;
}

function gabungKontak(lama = {}, baru = {}) {
  const hasil = { ...lama };
  ["nama", "telp", "email"].forEach((k) => {
    if (!hasil[k] && baru[k]) hasil[k] = baru[k];
  });
  return hasil;
}

// Gabungkan vendor hasil impor ke daftar vendor yang sudah ada. Nama yang
// cocok tidak ditambah sebagai baris baru; hanya kolom kosong yang diisi.
export function gabungVendorImpor(vendorList = [], items = []) {
  const hasil = [...(Array.isArray(vendorList) ? vendorList : [])];
  (Array.isArray(items) ? items : []).forEach((item) => {
    if (!item) return;
    const cocok = cariVendorCocok(hasil, item.nama);
    if (!cocok) {
      hasil.push(item);
      return;
    }
    const idx = hasil.findIndex((v) => v.id === cocok.id);
    if (idx < 0) {
      hasil.push(item);
      return;
    }
    const lama = hasil[idx];
    hasil[idx] = {
      ...lama,
      kategoriId: lama.kategoriId || item.kategoriId,
      kontak: gabungKontak(lama.kontak, item.kontak),
      alamat: lama.alamat || item.alamat || "",
      catatan: lama.catatan || item.catatan || "",
      updatedAt: item.updatedAt || new Date().toISOString(),
    };
  });
  return hasil;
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

export function validasiBaris(jenis, sel, konteks = {}) {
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
    const jenisTrx = normalJenisTransaksi(sel.jenis);
    if (!JENIS_TRANSAKSI_IMPOR.includes(jenisTrx)) {
      galat.push("Jenis harus masuk, keluar, tabungan, pakai_tabungan, atau sedekah.");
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
    const kategoriList = Array.isArray(konteks.kategoriList) && konteks.kategoriList.length > 0
      ? konteks.kategoriList
      : DEFAULT_KATEGORI_KEGIATAN;
    const prioritasList = [ ...DEFAULT_PRIORITAS, ...(konteks.prioritasList || []) ];
    const sumberList = [ ...DEFAULT_SUMBER, ...(konteks.sumberList || []) ];
    const vendorList = konteks.vendorList || [];

    const mulai = normalTanggal(sel.tanggalMulai);
    const selesai = sel.tanggalSelesai ? normalTanggal(sel.tanggalSelesai) : mulai;
    const kat = cocokItem(kategoriList, sel.kategori) || kategoriList[0];
    const pri = cocokItem(prioritasList, sel.prioritas) || prioritasList[0];
    const sum = cocokItem(sumberList, sel.sumber) || sumberList[0];
    const vendor = cariVendorCocok(vendorList, sel.pic);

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
    // Kategori vendor wajib dikenali. Jangan pernah diisi "Lainnya" diam-diam.
    const kat = cocokItem(kategoriList, sel.kategori);
    if (!kat) return null;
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
    const jenisTrx = normalJenisTransaksi(sel.jenis);
    const nominal = nominalDari(sel.nominal);

    // Cocokkan kategori + dompet dari nama. Kategori "pakai_tabungan" memakai
    // daftar Keluar yang sama. Pakai tabungan wajib menyebut dompet target.
    const daftarKat = [...daftarKategori(kategoriList, jenisTrx)];
    const kat = cocokItem(daftarKat, sel.kategori);
    const dompet = cocokItem(dompetList.map((d) => ({ ...d, label: d.nama })), sel.dompet);
    if (jenisTrx === "pakai_tabungan" && (!dompet || dompet.tipe !== "target")) return null;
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

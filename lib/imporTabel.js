// lib/imporTabel.js
// Menemukan tabel yang cocok dengan jenis impor yang dipilih pengguna, lalu
// menebak pemetaan kolomnya. Semua murni (tanpa server), sehingga bisa diuji.

import { JENIS_IMPOR, cariVendorCocok, skorVendor, validasiBaris } from "./imporData.js";

// Kata kunci untuk mengenali judul kolom dari berbagai penamaan.
// Semua dibandingkan setelah dinormalkan (huruf kecil, tanda baca → spasi).
const KATA_KUNCI = {
  judul: ["judul", "nama kegiatan", "kegiatan", "nama pekerjaan", "pekerjaan", "tugas", "agenda", "nama"],
  nama: ["nama", "nama perusahaan", "nama vendor", "nama perusahaan vendor", "perusahaan", "vendor", "nama pt", "nama cv", "nama toko", "nama usaha", "penyedia", "supplier", "pemasok"],
  kategori: ["kategori", "kategori vendor", "kategori kegiatan", "kategori transaksi", "golongan", "kelompok"],
  prioritas: ["prioritas", "tingkat prioritas", "urgency", "urgensi"],
  sumber: ["sumber", "sumber pekerjaan", "asal", "pemberi kerja", "requestor", "peminta"],
  pic: ["pic", "pic vendor", "penanggung jawab", "pj", "vendor", "nama vendor"],
  catatan: ["catatan", "keterangan", "note", "notes", "deskripsi", "info", "informasi tambahan"],
  kontakNama: ["nama kontak", "kontak", "contact person", "cp", "nama pic", "pic", "narahubung", "nama orang"],
  kontakTelp: ["no telp", "no telepon", "nomor telepon", "nomor telp", "telepon", "telp", "telpon", "hp", "wa", "whatsapp", "phone", "no hp", "no wa", "kontak telepon", "telepon kontak"],
  kontakEmail: ["email", "e mail", "surel", "mail", "alamat email", "email kontak"],
  alamat: ["alamat", "alamat lengkap", "alamat kantor", "alamat pabrik", "lokasi", "address", "alamat perusahaan"],
  tanggalMulai: ["tanggal mulai", "mulai", "tgl mulai", "tanggal awal", "awal", "start", "tanggal", "tgl"],
  tanggalSelesai: ["tanggal selesai", "selesai", "tgl selesai", "tanggal akhir", "akhir", "deadline", "due", "tenggat", "tanggal berakhir"],
  tanggal: ["tanggal", "tgl", "date", "tanggal transaksi", "hari"],
  jenis: ["jenis", "tipe", "jenis transaksi", "tipe transaksi", "masuk keluar", "arus"],
  nominal: ["nominal", "jumlah", "amount", "nilai", "harga", "total", "nilai rupiah", "rp", "biaya"],
  dompet: ["dompet", "wallet", "akun", "rekening", "sumber dana", "kantong"],
};

export function normalHeader(teks) {
  return String(teks ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function kandidatKunci(bidang) {
  const hasil = new Set();
  if (bidang?.label) {
    const n = normalHeader(bidang.label);
    if (n) hasil.add(n);
  }
  (KATA_KUNCI[bidang?.id] || []).forEach((k) => {
    const n = normalHeader(k);
    if (n) hasil.add(n);
  });
  return [...hasil];
}

function skorJudul(header, bidang) {
  const h = normalHeader(header);
  if (!h || !bidang) return 0;
  let skor = 0;
  for (const k of kandidatKunci(bidang)) {
    if (h === k) return 1;
    if (h.includes(k) && k.length >= 3) skor = Math.max(skor, 0.8);
    else if (k.includes(h) && h.length >= 4) skor = Math.max(skor, 0.6);
  }
  return skor;
}

export function bidangDariJenis(jenis) {
  const def = JENIS_IMPOR[jenis];
  if (!def) return [];
  return def.kolom.map((k) => ({ id: k, label: def.judulKolom?.[k] || k }));
}

export function bidangDariKolom(kolom) {
  return (Array.isArray(kolom) ? kolom : [])
    .filter((k) => k && !k.otomatis && k.id)
    .map((k) => ({ id: k.id, label: k.nama || k.id, wajib: Boolean(k.wajib), tipe: k.tipe || "teks" }));
}

// Tebak kolom mana dipakai untuk field mana. Satu field bisa mendapat lebih
// dari satu kolom (mis. alamat + alamat pabrik digabung). Kolom yang tidak
// cocok dibiarkan "" (diabaikan).
export function tebakPemetaan(bidang, headers) {
  const peta = new Array(headers.length).fill("");
  const dipakai = new Set();
  const nilai = new Map();
  const idAda = new Set(bidang.map((b) => b.id));

  for (const b of bidang) {
    let pilihan = -1;
    let skor = 0;
    headers.forEach((h, i) => {
      if (dipakai.has(i)) return;
      const s = skorJudul(h, b);
      if (s > skor) {
        skor = s;
        pilihan = i;
      }
    });
    if (pilihan >= 0 && skor >= 0.75) {
      peta[pilihan] = b.id;
      dipakai.add(pilihan);
      nilai.set(b.id, Math.max(nilai.get(b.id) || 0, skor));
    }
  }

  // Kolom sisa: gabungkan alamat lain ke alamat; nomor kontak tambahan ke catatan.
  headers.forEach((h, i) => {
    if (dipakai.has(i) || !String(h ?? "").trim()) return;
    let terbaik = null;
    let skor = 0;
    for (const b of bidang) {
      const s = skorJudul(h, b);
      if (s > skor) {
        skor = s;
        terbaik = b;
      }
    }
    const hn = normalHeader(h);
    if (terbaik && skor >= 0.75) {
      if (terbaik.id === "alamat") {
        peta[i] = "alamat";
        dipakai.add(i);
        nilai.set("alamat", Math.max(nilai.get("alamat") || 0, skor));
        return;
      }
      if (["kontakTelp", "kontakEmail", "kontakNama"].includes(terbaik.id) && idAda.has("catatan")) {
        peta[i] = "catatan";
        dipakai.add(i);
        nilai.set("catatan", Math.max(nilai.get("catatan") || 0, skor * 0.8));
        return;
      }
      if (terbaik.id === "catatan") {
        peta[i] = "catatan";
        dipakai.add(i);
        nilai.set("catatan", Math.max(nilai.get("catatan") || 0, skor));
        return;
      }
    }
    if (idAda.has("catatan") && /(catatan|keterangan|keterang|note|notes|deskripsi)/.test(hn)) {
      peta[i] = "catatan";
      dipakai.add(i);
      nilai.set("catatan", Math.max(nilai.get("catatan") || 0, 0.7));
    }
  });

  const skorTotal = [...nilai.values()].reduce((a, b) => a + b, 0);
  return { peta, skor: skorTotal };
}

const JUDUL_CATATAN = /^(catatan|keterangan|note|notes|deskripsi|info)$/;

function gabungNilai(field, bagian) {
  if (bagian.length === 0) return "";
  if (field === "alamat") return bagian.map((b) => b.nilai).join("\n");
  if (field === "catatan") {
    return bagian
      .map((b) => {
        const judul = String(b.judul || "").trim();
        if (judul && !JUDUL_CATATAN.test(normalHeader(judul))) return `${judul}: ${b.nilai}`;
        return b.nilai;
      })
      .join("\n");
  }
  if (bagian.length === 1) return bagian[0].nilai;
  return bagian.map((b) => b.nilai).join(" · ");
}

// Ambil baris data di bawah baris judul dan ubah menjadi objek { field: teks }.
export function buatSelDariTabel(bidang, rows, headerRow, peta) {
  const headers = rows[headerRow] || [];
  const hasil = [];
  for (let i = headerRow + 1; i < rows.length; i += 1) {
    const row = rows[i] || [];
    if (!row.some((c) => String(c ?? "").trim() !== "")) continue;
    const sel = {};
    bidang.forEach((b) => {
      sel[b.id] = "";
    });
    const kumpul = new Map();
    peta.forEach((field, col) => {
      if (!field) return;
      const isi = String(row[col] ?? "").trim();
      if (!isi) return;
      if (!kumpul.has(field)) kumpul.set(field, []);
      kumpul.get(field).push({ nilai: isi, judul: headers[col] ?? "" });
    });
    for (const [field, bagian] of kumpul.entries()) sel[field] = gabungNilai(field, bagian);
    hasil.push(sel);
  }
  return hasil;
}

// Pratinjau baris untuk jenis impor bawaan (kegiatan, vendor, transaksi).
export function pratinjauTabelImpor(jenis, rows, headerRow, peta, konteks = {}) {
  const def = JENIS_IMPOR[jenis];
  if (!def) throw new Error("Jenis impor tidak dikenal.");
  const bidang = bidangDariJenis(jenis);
  const semua = buatSelDariTabel(bidang, rows, headerRow, peta);
  const baris = semua.map((sel, i) => ({ no: i + 1, sel, galat: validasiBaris(jenis, sel, konteks) }));
  return {
    baris,
    jumlahValid: baris.filter((b) => b.galat.length === 0).length,
    jumlahSalah: baris.filter((b) => b.galat.length > 0).length,
  };
}

// Cari baris judul terbaik di satu tabel untuk jenis impor bawaan.
export function analisisTabelImpor(jenis, rows, konteks = {}) {
  const bidang = bidangDariJenis(jenis);
  if (!bidang.length || !Array.isArray(rows) || rows.length < 2) return null;
  const anchor = bidang[0].id;
  let terbaik = null;
  const batas = Math.min(rows.length - 1, 40);
  for (let r = 0; r < batas; r += 1) {
    const t = tebakPemetaan(bidang, rows[r] || []);
    if (!t.peta.includes(anchor) || t.skor < 0.75) continue;
    const pratinjau = pratinjauTabelImpor(jenis, rows, r, t.peta, konteks);
    // Jangan menawarkan tabel yang tidak menghasilkan satu baris valid pun.
    if (pratinjau.baris.length === 0 || pratinjau.jumlahValid === 0) continue;
    const nilai = t.skor * 100 + Math.min(pratinjau.jumlahValid, 30);
    if (!terbaik || nilai > terbaik.nilai) {
      terbaik = { headerRow: r, peta: t.peta, skor: t.skor, nilai, ...pratinjau };
    }
  }
  if (terbaik) delete terbaik.nilai;
  return terbaik;
}

// Cari kandidat terbaik di semua tabel/lembar berkas.
export function cariKandidatTabel(jenis, tabel, konteks = {}) {
  let terbaik = null;
  (tabel || []).forEach((t, index) => {
    const a = analisisTabelImpor(jenis, t.baris, konteks);
    if (!a) return;
    const nilai = a.skor * 100 + Math.min(a.jumlahValid, 30);
    if (!terbaik || nilai > terbaik.nilai) terbaik = { index, ...a, nilai };
  });
  if (terbaik) delete terbaik.nilai;
  return terbaik;
}

// Versi umum untuk tab Daftar (kolomnya ditentukan pengguna).
export function analisisTabelBidang(rows, bidang) {
  if (!bidang?.length || !Array.isArray(rows) || rows.length < 2) return null;
  let terbaik = null;
  const batas = Math.min(rows.length - 1, 40);
  for (let r = 0; r < batas; r += 1) {
    const t = tebakPemetaan(bidang, rows[r] || []);
    if (t.skor < 0.75) continue;
    const jumlahBaris = rows.slice(r + 1).filter((row) => row.some((c) => String(c ?? "").trim() !== "")).length;
    if (jumlahBaris === 0) continue;
    const nilai = t.skor * 100 + Math.min(jumlahBaris, 30);
    if (!terbaik || nilai > terbaik.nilai) terbaik = { headerRow: r, peta: t.peta, skor: t.skor, jumlahData: jumlahBaris, nilai };
  }
  if (terbaik) delete terbaik.nilai;
  return terbaik;
}

export function cariKandidatTabelBidang(tabel, bidang) {
  let terbaik = null;
  (tabel || []).forEach((t, index) => {
    const a = analisisTabelBidang(t.baris, bidang);
    if (!a) return;
    const nilai = a.skor * 100 + Math.min(a.jumlahData, 30);
    if (!terbaik || nilai > terbaik.nilai) terbaik = { index, ...a, nilai };
  });
  if (terbaik) delete terbaik.nilai;
  return terbaik;
}

const BADAN_USAHA = new Set(["pt", "cv", "tbk", "ud", "fa", "persero", "ltd", "inc", "co"]);

function tokenInti(nama) {
  return normalHeader(nama)
    .split(" ")
    .filter((t) => t && !BADAN_USAHA.has(t));
}

// Periksa apakah nama vendor yang akan diimpor sudah ada atau mirip dengan
// vendor yang sudah tersimpan.
// - yakin: lolos aturan penggabungan yang dipakai saat menyimpan.
// - belum yakin (skor 0.52–0.8): "mungkin sama", pengguna yang memutuskan.
export function cariDugaanVendorMirip(nama, vendorList = []) {
  if (!String(nama || "").trim()) return null;
  const yakin = cariVendorCocok(vendorList, nama);
  if (yakin) return { yakin: true, vendor: yakin, skor: 1 };
  const inti = tokenInti(nama);
  let terbaik = null;
  for (const vendor of Array.isArray(vendorList) ? vendorList : []) {
    if (!vendor?.nama) continue;
    const skorMentah = skorVendor(vendor.nama, nama);
    if (skorMentah < 0.52) continue;
    const tokenVendor = tokenInti(vendor.nama);
    const kataPertamaSama = inti.length > 0 && tokenVendor.length > 0 && inti[0] === tokenVendor[0];
    const nilai = skorMentah + (kataPertamaSama ? 0.1 : 0);
    if (!terbaik || nilai > terbaik.nilai) terbaik = { nilai, vendor, skor: skorMentah };
  }
  if (!terbaik) return null;
  return { yakin: false, vendor: terbaik.vendor, skor: terbaik.skor };
}

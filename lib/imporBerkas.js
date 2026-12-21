// lib/imporBerkas.js
// Pembaca berkas untuk fitur Impor (berjalan di browser, tanpa server & biaya).
// Jenis berkas dikenali dari isinya, bukan hanya dari nama belakangnya.
// Hasil akhirnya selalu daftar "tabel": { nama, asal, baris: string[][] }.

import { parseCsv } from "./imporData.js";

export const EKSTENSI_DIDUKUNG = [".xlsx", ".xls", ".xlsm", ".ods", ".csv", ".tsv", ".txt", ".docx", ".pptx", ".pdf"];
export const ATRIBUT_ACCEPT = [...EKSTENSI_DIDUKUNG, "text/csv", "text/plain", "application/pdf"].join(",");
export const FORMAT_DIDUKUNG = "Excel (.xlsx/.xls/.xlsm), OpenDocument (.ods), CSV/TSV/TXT, Word (.docx), PowerPoint (.pptx), dan PDF";

const ZIP = [0x50, 0x4b, 0x03, 0x04];
const ZIP_KOSONG = [0x50, 0x4b, 0x05, 0x06];
const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const PDF = [0x25, 0x50, 0x44, 0x46];

function diawali(bytes, pola) {
  if (!bytes || bytes.length < pola.length) return false;
  for (let i = 0; i < pola.length; i += 1) if (bytes[i] !== pola[i]) return false;
  return true;
}

function teksDariBytes(buffer) {
  const b = new Uint8Array(buffer);
  let enc = "utf-8";
  if (b[0] === 0xff && b[1] === 0xfe) enc = "utf-16le";
  else if (b[0] === 0xfe && b[1] === 0xff) enc = "utf-16be";
  let teks;
  try {
    teks = new TextDecoder(enc).decode(b);
  } catch {
    return null;
  }
  // Berkas biner kalau dibaca sebagai teks akan punya banyak karakter kendali.
  const contoh = teks.slice(0, 4000);
  let kendali = 0;
  for (let i = 0; i < contoh.length; i += 1) {
    const k = contoh.charCodeAt(i);
    if (k === 0 || (k < 32 && k !== 9 && k !== 10 && k !== 13)) kendali += 1;
  }
  if (contoh.length === 0 || kendali > contoh.length * 0.02) return null;
  return teks.replace(/^\uFEFF/, "");
}

function rapikanBaris(rows) {
  const keluar = (rows || []).map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? "")) : []));
  while (keluar.length > 0 && !keluar[keluar.length - 1].some((c) => c.trim() !== "")) keluar.pop();
  let lebar = 0;
  for (const r of keluar) {
    for (let i = r.length - 1; i >= 0; i -= 1) {
      if (r[i].trim() !== "") {
        if (i + 1 > lebar) lebar = i + 1;
        break;
      }
    }
  }
  if (lebar === 0) return [];
  return keluar.map((r) => {
    const rapi = r.slice(0, lebar);
    while (rapi.length < lebar) rapi.push("");
    return rapi;
  });
}

function nilaiSelXlsx(cell, XLSX) {
  if (!cell) return "";
  if (cell.t === "b") return cell.v ? "Ya" : "Tidak";
  if (cell.t === "n") {
    try {
      if (cell.z && XLSX.SSF && typeof XLSX.SSF.is_date === "function" && XLSX.SSF.is_date(cell.z)) {
        const p = XLSX.SSF.parse_date_code(cell.v);
        if (p && p.y) {
          const jam = p.H || p.M || p.S;
          const tanggal = `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
          if (jam) {
            return `${tanggal} ${String(p.H).padStart(2, "0")}:${String(p.M).padStart(2, "0")}`;
          }
          return tanggal;
        }
      }
    } catch {
      // biarkan jatuh ke nilai mentah di bawah
    }
    return String(cell.v ?? "");
  }
  if (cell.t === "d" && cell.v instanceof Date) {
    const d = cell.v;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  if (cell.v === null || cell.v === undefined) return "";
  return String(cell.v);
}

async function bacaXlsx(buffer, namaFile) {
  let XLSX;
  try {
    XLSX = await import("xlsx");
  } catch {
    throw new Error("Pembaca Excel gagal dimuat. Periksa koneksi lalu coba lagi.");
  }
  const api = XLSX.default && typeof XLSX.default.read === "function" ? XLSX.default : XLSX;
  let wb;
  try {
    wb = api.read(new Uint8Array(buffer), { type: "array", cellDates: false, cellNF: true, cellText: true });
  } catch {
    throw new Error("Berkas Excel ini tidak bisa dibaca. Pastikan file tidak rusak dan bukan berkas lama yang terkunci.");
  }
  const tabel = [];
  (wb.SheetNames || []).forEach((nama) => {
    const ws = wb.Sheets[nama];
    if (!ws || !ws["!ref"]) return;
    const range = api.utils.decode_range(ws["!ref"]);
    const baris = [];
    for (let r = range.s.r; r <= range.e.r; r += 1) {
      const sel = [];
      for (let c = range.s.c; c <= range.e.c; c += 1) {
        const alamat = api.utils.encode_cell({ r, c });
        sel.push(nilaiSelXlsx(ws[alamat], api));
      }
      baris.push(sel);
    }
    const rapi = rapikanBaris(baris);
    if (rapi.length > 0) tabel.push({ nama, asal: `Lembar "${nama}"`, baris: rapi });
  });
  if (tabel.length === 0) throw new Error("Berkas Excel ini tidak berisi data yang bisa dibaca.");
  return { jenisFile: "xlsx", namaFile, tabel };
}

function teksBersih(s) {
  return String(s || "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

async function bacaDocx(buffer, namaFile) {
  let mammoth;
  try {
    const mod = await import("mammoth");
    mammoth = mod.default && typeof mod.default.convertToHtml === "function" ? mod.default : mod;
  } catch {
    throw new Error("Pembaca Word gagal dimuat. Periksa koneksi lalu coba lagi.");
  }
  let html = "";
  try {
    const hasil = await mammoth.convertToHtml({ arrayBuffer: buffer });
    html = hasil?.value || "";
  } catch {
    throw new Error("Berkas Word ini tidak bisa dibaca. Pastikan file tidak rusak. (Format lama .doc belum didukung — simpan dulu sebagai .docx.)");
  }
  const tabel = [];
  if (typeof DOMParser === "undefined") throw new Error("Pembaca Word hanya bisa berjalan di browser.");
  const doc = new DOMParser().parseFromString(html, "text/html");
  const semuaTabel = Array.from(doc.querySelectorAll("table"));
  semuaTabel.forEach((tbl, i) => {
    const baris = Array.from(tbl.rows).map((tr) => Array.from(tr.cells).map((td) => teksBersih(td.textContent)));
    const rapi = rapikanBaris(baris);
    if (rapi.length > 0) tabel.push({ nama: `Tabel ${i + 1}`, asal: `Word — tabel ${i + 1}`, baris: rapi });
  });
  // Tidak berupa tabel? Coba baris teks berdelimiter (mis. hasil tempelan yang dipisah tab/koma).
  if (tabel.length === 0) {
    const paragraf = Array.from(doc.querySelectorAll("p, li"))
      .map((el) => teksBersih(el.textContent))
      .filter(Boolean);
    if (paragraf.length >= 2) {
      const rapi = rapikanBaris(parseCsv(paragraf.join("\n")));
      if (rapi.length >= 2 && rapi[0].length > 1) tabel.push({ nama: "Isi dokumen", asal: "Word — isi dokumen", baris: rapi });
    }
  }
  if (tabel.length === 0) throw new Error("Tidak ditemukan tabel atau daftar berkolom di berkas Word ini.");
  return { jenisFile: "docx", namaFile, tabel };
}

async function bacaPptx(zip, namaFile) {
  const tabel = [];
  const namaSlide = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/(\d+)\.xml$/)[1]) - Number(b.match(/(\d+)\.xml$/)[1]));
  if (namaSlide.length === 0) throw new Error("Berkas PowerPoint ini tidak berisi slide yang bisa dibaca.");
  if (typeof DOMParser === "undefined") throw new Error("Pembaca PowerPoint hanya bisa berjalan di browser.");
  for (const [i, nama] of namaSlide.entries()) {
    const xml = await zip.files[nama].async("string");
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    const semuaTabel = Array.from(doc.getElementsByTagNameNS("*", "tbl"));
    semuaTabel.forEach((tbl, j) => {
      const baris = Array.from(tbl.getElementsByTagNameNS("*", "tr")).map((tr) =>
        Array.from(tr.getElementsByTagNameNS("*", "tc")).map((tc) => {
          const bagian = Array.from(tc.getElementsByTagNameNS("*", "p")).map((p) =>
            Array.from(p.getElementsByTagNameNS("*", "t")).map((t) => t.textContent).join("")
          );
          return teksBersih(bagian.filter(Boolean).join(" "));
        })
      );
      const rapi = rapikanBaris(baris);
      if (rapi.length > 0) {
        tabel.push({ nama: `Slide ${i + 1} — Tabel ${j + 1}`, asal: `PowerPoint slide ${i + 1}, tabel ${j + 1}`, baris: rapi });
      }
    });
  }
  if (tabel.length === 0) throw new Error("Tidak ditemukan tabel di berkas PowerPoint ini.");
  return { jenisFile: "pptx", namaFile, tabel };
}

function barisPdfDariTextContent(isi) {
  const potong = (isi.items || [])
    .filter((it) => it && typeof it.str === "string" && it.str.trim() !== "")
    .map((it) => ({
      teks: it.str,
      x: Number(it.transform?.[4] || 0),
      y: Number(it.transform?.[5] || 0),
      lebar: Number(it.width || 0),
      tinggi: Math.max(1, Number(it.height || 10)),
    }));
  if (potong.length === 0) return [];
  potong.sort((a, b) => b.y - a.y || a.x - b.x);
  const kelompok = [];
  for (const it of potong) {
    const akhir = kelompok[kelompok.length - 1];
    if (akhir && Math.abs(akhir.y - it.y) <= Math.max(2, it.tinggi * 0.45)) akhir.items.push(it);
    else kelompok.push({ y: it.y, tinggi: it.tinggi, items: [it] });
  }

  // Tiap baris: gabungkan potongan teks yang berdekatan menjadi sel, dan
  // simpan posisi kiri sel supaya bisa diselaraskan dengan kolom judul.
  const baris = kelompok.map((g) => {
    const isiBaris = [...g.items].sort((a, b) => a.x - b.x);
    const sel = [];
    let kanan = null;
    for (const it of isiBaris) {
      const batas = Math.max(2, it.tinggi * 0.65);
      const terakhir = sel[sel.length - 1];
      if (terakhir && it.x - kanan <= batas) {
        const sambung = /\s$/.test(terakhir.teks) || /^\s/.test(it.teks) ? "" : " ";
        terakhir.teks = teksBersih(terakhir.teks + sambung + it.teks);
      } else {
        sel.push({ teks: teksBersih(it.teks), x: it.x });
      }
      kanan = Math.max(kanan ?? it.x + it.lebar, it.x + it.lebar);
    }
    return sel;
  });

  // PDF tidak menyimpan sel kosong. Cari baris yang paling banyak selnya
  // ( biasanya baris judul kolom), lalu tempatkan sel baris lain berdasarkan
  // posisi x-nya supaya kolom yang kosong tidak menggeser kolom berikutnya.
  let kepala = -1;
  let terbanyak = 0;
  for (let i = 0; i < Math.min(baris.length, 40); i += 1) {
    if (baris[i].length > terbanyak) {
      terbanyak = baris[i].length;
      kepala = i;
    }
  }
  if (kepala < 0 || terbanyak < 2) return baris.map((b) => b.map((s) => s.teks));
  const acuan = baris[kepala];
  const hasil = [acuan.map((s) => s.teks)];
  for (let i = kepala + 1; i < baris.length; i += 1) {
    const row = Array(acuan.length).fill("");
    baris[i].forEach((s) => {
      let terdekat = 0;
      let jarak = Infinity;
      acuan.forEach((k, ki) => {
        const d = Math.abs(s.x - k.x);
        if (d < jarak) {
          jarak = d;
          terdekat = ki;
        }
      });
      row[terdekat] = row[terdekat] ? `${row[terdekat]} ${s.teks}` : s.teks;
    });
    hasil.push(row);
  }
  return hasil;
}

async function bacaPdf(buffer, namaFile) {
  let pdfjs;
  try {
    pdfjs = await import("pdfjs-dist");
  } catch {
    throw new Error("Pembaca PDF gagal dimuat. Periksa koneksi lalu coba lagi.");
  }
  try {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  } catch {
    // sebagian versi menamai modulnya berbeda; getDocument tetap dicoba
  }
  let pdf = null;
  try {
    const tugas = pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false, useSystemFonts: true });
    pdf = await tugas.promise;
    const tabel = [];
    const jumlah = Math.min(pdf.numPages, 300);
    for (let i = 1; i <= jumlah; i += 1) {
      const halaman = await pdf.getPage(i);
      const isi = await halaman.getTextContent();
      const rapi = rapikanBaris(barisPdfDariTextContent(isi));
      if (rapi.length > 0) tabel.push({ nama: `Halaman ${i}`, asal: `PDF halaman ${i}`, baris: rapi });
    }
    if (tabel.length === 0) {
      throw new Error("PDF ini tidak berisi teks yang bisa dibaca (kemungkinan hasil pindai/foto).");
    }
    return { jenisFile: "pdf", namaFile, tabel };
  } catch (err) {
    if (err && err.message && /tidak berisi teks/.test(err.message)) throw err;
    throw new Error("Berkas PDF ini tidak bisa dibaca. Pastikan file tidak rusak atau terkunci kata sandi.");
  } finally {
    try {
      await pdf?.destroy();
    } catch {
      // abaikan
    }
  }
}

// Baca berkas pilihan pengguna. Mengembalikan:
// { namaFile, jenisFile, tabel: [{ nama, asal, baris }] }
export async function bacaBerkasImpor(file) {
  if (!file) throw new Error("Belum ada berkas yang dipilih.");
  let buffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    throw new Error("Berkas tidak bisa dibuka dari perangkat. Coba pilih ulang filenya.");
  }
  if (!buffer || buffer.byteLength === 0) throw new Error("Berkas ini kosong (0 byte).");
  const bytes = new Uint8Array(buffer);
  const namaFile = file.name || "Berkas";

  if (diawali(bytes, PDF)) return bacaPdf(buffer, namaFile);

  if (diawali(bytes, ZIP) || diawali(bytes, ZIP_KOSONG)) {
    let zip;
    try {
      const mod = await import("jszip");
      const JSZip = mod.default || mod;
      zip = await JSZip.loadAsync(buffer);
    } catch {
      throw new Error("Berkas ini rusak atau tidak bisa dibuka sebagai dokumen Office.");
    }
    const daftar = Object.keys(zip.files);
    const ada = (n) => daftar.includes(n);
    if (ada("xl/workbook.xml") || ada("xl/workbook.bin")) return bacaXlsx(buffer, namaFile);
    if (ada("word/document.xml")) return bacaDocx(buffer, namaFile);
    if (ada("ppt/presentation.xml")) return bacaPptx(zip, namaFile);
    if (ada("content.xml") && daftar.some((n) => /^mimetype$|^content\.xml$/.test(n))) {
      // OpenDocument Spreadsheet
      try {
        return { ...(await bacaXlsx(buffer, namaFile)), jenisFile: "ods" };
      } catch {
        throw new Error("Berkas OpenDocument ini tidak bisa dibaca.");
      }
    }
    throw new Error("Berkas ini berupa arsip ZIP yang bukan dokumen Office yang didukung.");
  }

  if (diawali(bytes, OLE)) {
    // .xls lama memakai format OLE. Coba baca sebagai Excel lama.
    try {
      const hasil = await bacaXlsx(buffer, namaFile);
      return { ...hasil, jenisFile: "xls" };
    } catch {
      throw new Error("Berkas Excel/Word/PowerPoint format lama (.xls, .doc, .ppt) ini belum didukung. Simpan dulu sebagai .xlsx / .docx / .pptx.");
    }
  }

  const teks = teksDariBytes(buffer);
  if (teks === null) {
    throw new Error(`Jenis berkas tidak dikenali. Format yang didukung: ${FORMAT_DIDUKUNG}.`);
  }
  const baris = rapikanBaris(parseCsv(teks));
  if (baris.length === 0) throw new Error("Berkas ini kosong — tidak ada data yang bisa dibaca.");
  return {
    jenisFile: "teks",
    namaFile,
    tabel: [{ nama: namaFile.replace(/\.[^.]+$/, "") || "Isi berkas", asal: `Berkas "${namaFile}"`, baris }],
  };
}

// lib/telegramPekerjaan.js
// Katalog data Pekerjaan untuk bot Telegram. Semua sumber (laporan, evaluasi,
// ide, buku, tab) dibaca tanpa mengubah data dan dibentuk menjadi item yang
// sama supaya bisa disaring waktu, entitas, status, dan dicari.

import { ROLE_BOT_PROYEK, roleProyekUntukBrand } from "./telegramBots.js";
import { adalahPemilik } from "./akunBaru.js";
import { statusTabBrand } from "./tabPekerjaan.js";
import { normalizeLaporanData } from "./laporanData.js";
import { normalizeEvaluasiData } from "./evaluasiData.js";
import { normalisasiIde } from "./dumpIdeas.js";
import { normalisasiBuku } from "./bukuProyek.js";

function bersihkanHtml(teks) {
  return String(teks || "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function teksDariFields(fields) {
  if (fields === null || fields === undefined) return "";
  if (typeof fields === "string" || typeof fields === "number") return String(fields);
  if (Array.isArray(fields)) return fields.map(teksDariFields).filter(Boolean).join(" ");
  if (typeof fields !== "object") return "";
  return Object.entries(fields)
    .map(([kunci, nilai]) => {
      if (nilai === null || nilai === undefined || typeof nilai === "object") return "";
      const isi = bersihkanHtml(nilai);
      return isi ? `${kunci}: ${isi}` : "";
    })
    .filter(Boolean)
    .join(" ");
}

function tanggalDariNilai(nilai) {
  const cocok = String(nilai || "").match(/^(\d{4}-\d{2}-\d{2})/);
  return cocok ? cocok[1] : "";
}

function pad(n) {
  return String(n).padStart(2, "0");
}

function akhirBulanDariTanggal(tanggal) {
  const c = String(tanggal || "").match(/^(\d{4})-(\d{2})/);
  if (!c) return "";
  const d = new Date(Number(c[1]), Number(c[2]), 0);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function rentangDariEntry(tipe, key, entry, laporan = true) {
  let mulai = tanggalDariNilai(
    entry?.periodeMulai || entry?.tanggalMulai || entry?.tanggal || ""
  );
  let selesai = tanggalDariNilai(
    entry?.periodeSelesai || entry?.tanggalSelesai || ""
  );
  const kunci = String(key || "");
  if (!mulai) {
    if (/^\d{4}-\d{2}-\d{2}/.test(kunci)) mulai = kunci.slice(0, 10);
    else if (/^\d{4}-\d{2}$/.test(kunci)) mulai = `${kunci}-01`;
    else if (/^\d{4}$/.test(kunci)) {
      mulai = `${kunci}-01-01`;
      selesai = `${kunci}-12-31`;
    }
  }
  if (!mulai) {
    const daftar = Array.isArray(entry?.reports) ? entry.reports : [];
    for (const rep of daftar) {
      mulai = tanggalDariNilai(rep?.tanggal || rep?.tanggalMulai || "");
      if (mulai) {
        selesai = tanggalDariNilai(rep?.tanggalSelesai || rep?.tanggal || "");
        break;
      }
    }
  }
  if (mulai && !selesai) {
    if (laporan && (tipe === "bulanan" || /^\d{4}-\d{2}$/.test(kunci))) {
      selesai = akhirBulanDariTanggal(mulai);
    } else {
      selesai = mulai;
    }
  }
  if (!mulai) return null;
  return { mulai, selesai: selesai || mulai };
}

function labelTanggalRange(mulai, selesai) {
  if (!mulai) return "";
  if (!selesai || selesai === mulai) return mulai;
  return `${mulai} sampai ${selesai}`;
}

function cocokRole(role, pt, brand) {
  if (!ROLE_BOT_PROYEK.includes(role)) return true;
  return roleProyekUntukBrand({ brandId: brand.id, brandNama: brand.nama, ptNama: pt.nama }) === role;
}

function daftarBrand(userData, role) {
  const hasil = [];
  (userData.pekerjaan || []).forEach((pt) => {
    (pt.brands || []).forEach((brand) => {
      if (cocokRole(role, pt, brand)) hasil.push({ pt, brand });
    });
  });
  return hasil;
}

function tambahParamDariFields(fields) {
  if (!fields || typeof fields !== "object") return "";
  return Object.values(fields)
    .filter((v) => typeof v === "string" || typeof v === "number")
    .map((v) => bersihkanHtml(v))
    .filter(Boolean)
    .join(" ");
}

// ========== LAPORAN ==========
function kumpulkanLaporan(brand, sumber) {
  const hasil = [];
  const norm = normalizeLaporanData(brand.laporanData || {});
  const tipeList = [
    ["harian", "Laporan Harian"],
    ["mingguan", "Laporan Mingguan"],
    ["bulanan", "Laporan Bulanan"],
  ];
  tipeList.forEach(([tipe, label]) => {
    Object.entries(norm[tipe] || {}).forEach(([key, entry]) => {
      if (!entry || typeof entry !== "object") return;
      const range = rentangDariEntry(tipe, key, entry);
      const reports = Array.isArray(entry.reports) ? entry.reports : [];
      const daftarRep = reports.length > 0 ? reports : [entry];
      daftarRep.forEach((rep, i) => {
        const fields = rep?.fields || entry.fields || null;
        const teks = [
          rep?.judul || entry.judul || "",
          teksDariFields(fields),
          rep?.ringkasan || "",
          rep?.kendala || "",
          rep?.solusi || "",
        ].filter(Boolean).join(" ");
        if (!teks.trim()) return;
        const periodLabel = entry.label || labelTanggalRange(range?.mulai, range?.selesai) || key;
        hasil.push({
          jenis: "laporan",
          sumberId: "laporan",
          sumber,
          judul: rep?.judul || entry.judul || label,
          subjudul: `${label} · ${periodLabel}`,
          mulai: range?.mulai || "",
          selesai: range?.selesai || "",
          tanggal: range?.mulai || "",
          status: "",
          teks,
          kunci: `laporan|${brand.id}|${tipe}|${key}|${rep?.id || i}`,
        });
      });
    });
  });
  return hasil;
}

// ========== EVALUASI PEKERJAAN ==========
function kumpulkanEvaluasi(brand, sumber) {
  const hasil = [];
  const norm = normalizeEvaluasiData(brand.evaluasiData || {});
  Object.entries(norm).forEach(([tipe, entries]) => {
    if (!entries || typeof entries !== "object") return;
    Object.entries(entries).forEach(([key, entry]) => {
      if (!entry || typeof entry !== "object") return;
      const range = rentangDariEntry(tipe, key, entry, false);
      const reports = Array.isArray(entry.reports) ? entry.reports : [];
      const daftarRep = reports.length > 0 ? reports : [entry];
      daftarRep.forEach((rep, i) => {
        const fields = rep?.fields || entry.fields || null;
        const teks = [
          rep?.judul || entry.judul || "",
          teksDariFields(fields),
          rep?.ringkasan || "",
          rep?.kendala || "",
          rep?.solusi || "",
        ].filter(Boolean).join(" ");
        if (!teks.trim()) return;
        const periodLabel = entry.label || labelTanggalRange(range?.mulai, range?.selesai) || key;
        hasil.push({
          jenis: "evaluasi",
          sumberId: "evaluasi",
          sumber,
          judul: rep?.judul || entry.judul || `Evaluasi ${tipe}`,
          subjudul: `${labelTanggalRange(range?.mulai, range?.selesai) || periodLabel}${tipe ? ` · ${tipe}` : ""}`,
          mulai: range?.mulai || "",
          selesai: range?.selesai || "",
          tanggal: range?.mulai || "",
          status: "",
          teks,
          kunci: `evaluasi|${brand.id}|${tipe}|${key}|${rep?.id || i}`,
        });
      });
    });
  });
  return hasil;
}

// ========== DUMP IDEAS ==========
function kumpulkanTeksIde(nilai, hasil = [], kedalaman = 0) {
  if (kedalaman > 8 || nilai === null || nilai === undefined) return hasil;
  if (typeof nilai === "string") {
    const isi = bersihkanHtml(nilai);
    if (isi) hasil.push(isi);
    return hasil;
  }
  if (Array.isArray(nilai)) {
    nilai.forEach((n) => kumpulkanTeksIde(n, hasil, kedalaman + 1));
    return hasil;
  }
  if (typeof nilai !== "object") return hasil;
  const lewati = new Set([
    "id", "warna", "warnaJudul", "warnaBentuk", "latar", "gradien", "bentuk",
    "bentukList", "ukuranJudul", "ukuranTeks", "perataan", "posisiJudul", "posisiIsi",
    "zJudul", "zIsi", "dataUrl", "coretan", "tautan", "createdAt", "updatedAt",
  ]);
  Object.entries(nilai).forEach(([kunci, isi]) => {
    if (lewati.has(kunci)) return;
    kumpulkanTeksIde(isi, hasil, kedalaman + 1);
  });
  return hasil;
}

function kumpulkanIde(brand, sumber) {
  return (brand.dumpIdeas || []).map((ide, i) => {
    const data = normalisasiIde(ide);
    const isi = kumpulkanTeksIde(data.isi).join(" ");
    return {
      jenis: "ide",
      sumberId: "ide",
      sumber,
      judul: data.judul || "Ide Baru",
      subjudul: `Dump Ideas · ${data.tipe || "ide"}`,
      tanggal: tanggalDariNilai(data.updatedAt || data.createdAt),
      mulai: "",
      selesai: "",
      status: data.disembunyikan ? "disembunyikan" : "",
      teks: `${data.judul || ""} ${isi}`,
      kunci: `ide|${brand.id}|${data.id || i}`,
    };
  });
}

// ========== BUKU PROYEK ==========
function kumpulkanBuku(brand, sumber) {
  return (brand.bukuList || []).map((buku, i) => {
    const data = normalisasiBuku(buku);
    const isi = [
      data.ringkasan || "",
      ...(data.bab || []).map((b) => `${b.judul || ""}: ${bersihkanHtml(b.isi || "")}`),
      ...(data.checklist || []).map((c) => c.teks || ""),
    ].join(" ");
    return {
      jenis: "buku",
      sumberId: "buku",
      sumber,
      judul: data.judul || "Buku Proyek",
      subjudul: `Buku Proyek · ${data.status === "selesai" ? "selesai" : "draf"}`,
      tanggal: tanggalDariNilai(data.updatedAt || data.createdAt),
      mulai: "",
      selesai: "",
      status: data.status || "",
      teks: `${data.judul || ""} ${data.produk || ""} ${isi}`,
      kunci: `buku|${brand.id}|${data.id || i}`,
    };
  });
}

// ========== VENDOR: PROFIL, KONTAK, RIWAYAT EVALUASI ==========
function kumpulkanVendor(brand, sumber) {
  const hasil = [];
  (brand.vendorList || []).forEach((vendor, i) => {
    if (!vendor || typeof vendor !== "object") return;
    const kontak = vendor.kontak || {};
    const nama = vendor.nama || "Vendor";
    const isiKontak = [kontak.nama, kontak.telp, kontak.email].filter(Boolean).join(" · ");
    const teksProfil = [
      nama, "Vendor", vendor.kategoriId || "", vendor.alamat || "", vendor.catatan || "",
      isiKontak, "kontak", kontak.nama || "", kontak.telp || "", kontak.email || "",
      Array.isArray(vendor.penawaran) ? JSON.stringify(vendor.penawaran) : "",
    ].join(" ");
    const tanggal = tanggalDariNilai(vendor.updatedAt || vendor.createdAt);
    hasil.push({
      jenis: "vendor",
      sumberId: "vendor",
      sumber,
      judul: nama,
      subjudul: `Vendor${vendor.kategoriId ? ` · ${vendor.kategoriId}` : ""}`,
      tanggal,
      mulai: tanggal,
      selesai: tanggal,
      status: vendor.status || "",
      teks: teksProfil,
      kunci: `vendor|${brand.id}|${vendor.id || i}`,
    });

    const evaluasi = vendor.evaluasi && typeof vendor.evaluasi === "object" ? vendor.evaluasi : {};
    Object.entries(evaluasi).forEach(([tipe, entries]) => {
      if (!entries || typeof entries !== "object") return;
      Object.entries(entries).forEach(([key, entry]) => {
        if (!entry || typeof entry !== "object") return;
        const range = rentangDariEntry(tipe, key, entry, false);
        const teks = [
          nama, "evaluasi vendor", teksDariFields(entry.fields || entry),
          Array.isArray(entry.kotak) ? teksDariFields(entry.kotak) : "",
        ].join(" ");
        if (!teks.replace(/evaluasi vendor/i, "").trim()) return;
        const periodLabel = entry.label || labelTanggalRange(range?.mulai, range?.selesai) || key;
        hasil.push({
          jenis: "evaluasi",
          sumberId: "evaluasi",
          sumber,
          judul: `Evaluasi ${nama}`,
          subjudul: `Evaluasi Vendor · ${periodLabel}`,
          tanggal: range?.mulai || "",
          mulai: range?.mulai || "",
          selesai: range?.selesai || "",
          status: "",
          teks,
          kunci: `evaluasi-vendor|${brand.id}|${vendor.id || i}|${tipe}|${key}`,
        });
      });
    });
  });
  return hasil;
}

// Insight yang pernah disimpan di halaman Evaluasi Vendor (snapshot laporan).
function kumpulkanInsightTersimpan(brand, sumber) {
  return (brand.insightData || []).map((it, i) => {
    const ringkasan = Array.isArray(it.ringkasan)
      ? it.ringkasan
          .map((r) => `${r.nama || "Vendor"}: ${r.total || 0} kunjungan. ${r.kesimpulan || ""}`)
          .join(" ")
      : "";
    return {
      jenis: "insight",
      sumberId: "insight",
      sumber,
      judul: it.nama || "Insight Vendor",
      subjudul: `Insight tersimpan${it.rentangLabel ? ` · ${it.rentangLabel}` : ""}`,
      tanggal: tanggalDariNilai(it.mulai) || tanggalDariNilai(it.diperbarui),
      mulai: tanggalDariNilai(it.mulai),
      selesai: tanggalDariNilai(it.selesai),
      status: "",
      teks: `${it.nama || ""} ${it.kataKunci || ""} ${ringkasan}`,
      kunci: `insight|${brand.id}|${it.id || i}`,
    };
  });
}

// ========== TAB PERAN / TAB BUATAN PENGGUNA ==========
function ambilNilaiSel(nilai) {
  if (nilai === null || nilai === undefined) return "";
  if (Array.isArray(nilai)) return nilai.map(ambilNilaiSel).filter(Boolean).join(", ");
  if (typeof nilai === "object") return teksDariFields(nilai);
  if (nilai === true) return "Ya";
  if (nilai === false) return "Tidak";
  return bersihkanHtml(nilai);
}

function kumpulkanTab(brand, userData, role) {
  const aktif = statusTabBrand({
    peran: userData.peran || "",
    pemilik: adalahPemilik(userData._uid),
    tabConfig: brand.tabConfig,
  }).aktif;
  const hasil = [];

  (aktif || []).forEach((def) => {
    if (!["daftar", "catatan", "papan"].includes(def.komponen)) return;
    const data = brand.tabData?.[def.id];
    if (data === null || data === undefined) return;
    const sumber = `Tab ${def.label || def.id}`;
    const sumberId = `tab:${def.id}`;
    const namaTab = def.label || def.id;

    if (def.komponen === "daftar" && Array.isArray(data)) {
      const kolom = Array.isArray(def.kolom) ? def.kolom : [];
      data.forEach((baris, i) => {
        if (!baris || typeof baris !== "object") return;
        const isiKolom = kolom
          .map((k) => ({ k, nilai: ambilNilaiSel(baris[k.id]) }))
          .filter((x) => x.nilai);
        const teksKolom = isiKolom.map((x) => `${x.k?.nama || x.k?.id || ""}: ${x.nilai}`).join(" · ");
        const kolomStatus = kolom.find((k) => /status|tahap|hasil/i.test(`${k.id} ${k.nama || ""}`));
        const kolomTanggal = kolom.find((k) => k.tipe === "tanggal");
        const tanggal = tanggalDariNilai(kolomTanggal ? baris[kolomTanggal.id] : baris.tanggal);
        const judul =
          baris.judul || baris.nama || baris.prospek || baris.produk ||
          isiKolom.find((x) => typeof baris[x.k.id] === "string")?.nilai ||
          `Baris ${namaTab}`;
        hasil.push({
          jenis: "tabel",
          sumberId,
          sumber,
          judul,
          subjudul: `${sumber}${tanggal ? ` · ${tanggal}` : ""}`,
          tanggal,
          mulai: tanggal,
          selesai: tanggal,
          status: kolomStatus ? ambilNilaiSel(baris[kolomStatus.id]) : "",
          teks: `${namaTab} ${judul} ${teksKolom}`,
          kunci: `tab|${brand.id}|${def.id}|${baris.id || i}`,
        });
      });
      return;
    }

    if (def.komponen === "catatan" && Array.isArray(data)) {
      data.forEach((c, i) => {
        if (!c || typeof c !== "object") return;
        const judul = c.judul || c.label || "Catatan";
        const tanggal = tanggalDariNilai(c.tanggal || c.diubah || c.dibuat);
        const teks = [judul, c.label || "", c.isi || ""].join(" ");
        if (!teks.trim()) return;
        hasil.push({
          jenis: "catatan",
          sumberId,
          sumber,
          judul,
          subjudul: `${sumber}${tanggal ? ` · ${tanggal}` : ""}`,
          tanggal,
          mulai: tanggal,
          selesai: tanggal,
          status: "",
          teks,
          kunci: `tab|${brand.id}|${def.id}|${c.id || i}`,
        });
      });
      return;
    }

    if (def.komponen === "papan" && data && typeof data === "object" && Array.isArray(data.nodes)) {
      data.nodes.forEach((node, i) => {
        const judul = node?.judul || "Kartu";
        const teks = `${judul} ${node?.isi || ""}`;
        if (!String(teks).trim()) return;
        hasil.push({
          jenis: "papan",
          sumberId,
          sumber,
          judul,
          subjudul: `${sumber} · papan`,
          tanggal: "",
          mulai: "",
          selesai: "",
          status: "",
          teks,
          kunci: `tab|${brand.id}|${def.id}|${node?.id || i}`,
        });
      });
    }
  });
  return hasil;
}

// Satu pintu untuk semua data Pekerjaan non-Time-Schedule.
export function bangunKatalogPekerjaan(userData, role = "supersub") {
  const hasil = [];
  daftarBrand(userData, role).forEach(({ brand }) => {
    hasil.push(...kumpulkanLaporan(brand, "Laporan"));
    hasil.push(...kumpulkanEvaluasi(brand, "Evaluasi"));
    hasil.push(...kumpulkanIde(brand, "Dump Ideas"));
    hasil.push(...kumpulkanBuku(brand, "Buku Proyek"));
    hasil.push(...kumpulkanVendor(brand, "Vendor"));
    hasil.push(...kumpulkanInsightTersimpan(brand, "Insight Vendor"));
    hasil.push(...kumpulkanTab(brand, userData, role));
  });
  return hasil;
}

export function ringkasTeksKatalog(teks, maks = 260) {
  const rapi = String(teks || "").replace(/\s+/g, " ").trim();
  if (rapi.length <= maks) return rapi;
  return `${rapi.slice(0, maks - 1).trimEnd()}…`;
}

export function labelWaktuItem(item) {
  if (item?.mulai && item?.selesai && item.mulai !== item.selesai) {
    return labelTanggalRange(item.mulai, item.selesai);
  }
  return tanggalDariNilai(item?.tanggal || item?.mulai) || "";
}

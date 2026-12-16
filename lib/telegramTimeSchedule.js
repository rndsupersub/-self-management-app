// lib/telegramTimeSchedule.js
// /jadwalhariini versi Time Schedule (sama seperti halaman Pekerjaan/Bisnis):
// pilih periode Bulanan / Triwulan / Semester / Tahunan, lalu lihat kegiatan
// yang sedang berjalan, belum mulai, dan sudah selesai.
//
// Bot proyek (Supersub / Velqo) hanya menampilkan brand bot itu. Bot Daily
// menampilkan semua brand.
//
// Di sini juga ada alur "isi time schedule": /tambahjadwal atau tombol ➕.
// Data disimpan ke struktur yang sama dengan web (pekerjaan[].brands[].kegiatan
// atau bisnisBrands[].kegiatan), jadi langsung muncul di Time Schedule web.

import {
  escapeHtml,
  labelPt,
  sendTelegramMessageVia,
  sendTelegramWithButtonsVia,
  editTelegramMessageVia,
} from "./telegramData";
import { roleProyekUntukBrand, labelBrand, ROLE_BOT_PROYEK } from "./telegramBots";
import { vendorEfektifKegiatan, infoPIC } from "./kegiatanVendor";
import {
  DEFAULT_KATEGORI_KEGIATAN,
  generateId,
  normalisasiKategoriKegiatanList,
} from "./pekerjaanData";
import { bersihkanLabel, todayWIB } from "./jadwalHarian";
import { cariBentrok, pesanBentrok, picKeyKegiatan } from "./bentrokJadwal";
import {
  adalahKegiatanPembayaran,
  normalisasiPembayaran,
  jenisPembayaran,
  rincianPembayaranKegiatan,
} from "./pembayaranVendor";

const NAMA_BULAN = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

const PERIODE_VALID = ["bulanan", "triwulan", "semester", "tahunan"];

// ========== TANGGAL ==========
function pad(n) {
  return String(n).padStart(2, "0");
}

function tglPendek(tanggal) {
  const cocok = String(tanggal || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!cocok) return tanggal || "-";
  return `${Number(cocok[3])} ${NAMA_BULAN[Number(cocok[2]) - 1]} ${cocok[1]}`;
}

function rentangTeks(mulai, selesai) {
  const m = String(mulai || "");
  const s = String(selesai || "");
  if (!m && !s) return "-";
  if (!s || m === s) return tglPendek(m || s);
  if (m.slice(0, 4) === s.slice(0, 4)) {
    return `${tglPendek(m).replace(` ${m.slice(0, 4)}`, "")} – ${tglPendek(s)}`;
  }
  return `${tglPendek(m)} – ${tglPendek(s)}`;
}

function geserHari(tanggal, jumlah) {
  const d = new Date(`${tanggal}T00:00:00`);
  d.setDate(d.getDate() + jumlah);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function selisihHari(dari, sampai) {
  const a = new Date(`${dari}T00:00:00`);
  const b = new Date(`${sampai}T00:00:00`);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

// Rentang tanggal untuk satu periode, dihitung dari tanggal acuan (WIB).
export function rentangPeriode(periode, tanggal = todayWIB()) {
  const pilihan = PERIODE_VALID.includes(periode) ? periode : "bulanan";
  const tahun = Number(String(tanggal).slice(0, 4)) || new Date().getFullYear();
  const bulan = Number(String(tanggal).slice(5, 7)) || 1;

  let bulanAwal = 0;
  let jumlahBulan = 1;
  if (pilihan === "triwulan") {
    bulanAwal = Math.floor((bulan - 1) / 3) * 3;
    jumlahBulan = 3;
  } else if (pilihan === "semester") {
    bulanAwal = bulan <= 6 ? 0 : 6;
    jumlahBulan = 6;
  } else if (pilihan === "tahunan") {
    bulanAwal = 0;
    jumlahBulan = 12;
  } else {
    bulanAwal = bulan - 1;
    jumlahBulan = 1;
  }

  const mulai = `${tahun}-${pad(bulanAwal + 1)}-01`;
  const akhir = new Date(tahun, bulanAwal + jumlahBulan, 0);
  const selesai = `${akhir.getFullYear()}-${pad(akhir.getMonth() + 1)}-${pad(akhir.getDate())}`;

  const label =
    pilihan === "triwulan"
      ? `Triwulan · ${NAMA_BULAN[bulanAwal]}–${NAMA_BULAN[bulanAwal + 2]} ${tahun}`
      : pilihan === "semester"
        ? `Semester · ${NAMA_BULAN[bulanAwal]}–${NAMA_BULAN[bulanAwal + 5]} ${tahun}`
        : pilihan === "tahunan"
          ? `Tahunan · ${tahun}`
          : `Bulanan · ${NAMA_BULAN[bulanAwal]} ${tahun}`;

  return { periode: pilihan, mulai, selesai, label };
}

// ========== DATA KEGIATAN ==========
function kategoriUntuk(tipe, userData) {
  const mentah =
    tipe === "pekerjaan"
      ? userData.kategoriPekerjaanList ||
        userData.kategoriKegiatanList ||
        DEFAULT_KATEGORI_KEGIATAN
      : userData.bisnisKategoriList || DEFAULT_KATEGORI_KEGIATAN;
  return normalisasiKategoriKegiatanList(mentah);
}

function cocokRole(role, info) {
  if (!ROLE_BOT_PROYEK.includes(role)) return true;
  return roleProyekUntukBrand(info) === role;
}

// Kunci stabil satu kegiatan, dipakai tombol ✅ Selesai / 🗑️ Hapus di Telegram.
// Hash pendek supaya callback_data tetap di bawah 64 byte.
function kunciKegiatan(tipe, ptId, brandId, keg) {
  // ID kegiatan diutamakan supaya tombol tetap valid setelah judul atau
  // tanggal diubah. Data lama tanpa ID memakai judul + tanggal mulai.
  const identitas = keg.id
    ? `id:${keg.id}`
    : `x:${keg.judul || ""}|${keg.tanggalMulai || keg.tanggal || ""}`;
  return [tipe, ptId || "", brandId || "", identitas].join("|");
}

function hashKunci(teks) {
  let h = 5381;
  for (let i = 0; i < teks.length; i += 1) h = ((h * 33) ^ teks.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export function refKegiatan(tipe, ptId, brandId, keg) {
  return hashKunci(kunciKegiatan(tipe, ptId, brandId, keg));
}

function daftarBrand(userData, role) {
  const hasil = [];
  (userData.pekerjaan || []).forEach((pt) => {
    (pt.brands || []).forEach((brand) => {
      if (!cocokRole(role, { brandId: brand.id, brandNama: brand.nama, ptNama: pt.nama })) return;
      hasil.push({
        tipe: "pekerjaan",
        ptId: pt.id,
        ptNama: pt.nama,
        brandId: brand.id,
        brandNama: brand.nama,
        nama: `${labelPt(pt.nama)} · ${brand.nama}`,
      });
    });
  });
  (userData.bisnisBrands || []).forEach((brand) => {
    if (!cocokRole(role, { brandId: brand.id, brandNama: brand.nama })) return;
    hasil.push({
      tipe: "bisnis",
      ptId: "",
      ptNama: "",
      brandId: brand.id,
      brandNama: brand.nama,
      nama: `Bisnis ${brand.nama}`,
    });
  });
  return hasil;
}

export function cariBrandData(userData, ref) {
  if (!ref) return null;
  if (ref.tipe === "bisnis") {
    const brand = (userData.bisnisBrands || []).find((b) => b.id === ref.brandId);
    return brand ? { tipe: "bisnis", brand, ptId: "", ptNama: "" } : null;
  }
  for (const pt of userData.pekerjaan || []) {
    const brand = (pt.brands || []).find((b) => b.id === ref.brandId);
    if (brand) return { tipe: "pekerjaan", brand, ptId: pt.id, ptNama: pt.nama };
  }
  return null;
}

function labelPIC(kegiatan, brand, tipe, userData) {
  const kategoriNama = kategoriUntuk(tipe, userData).find((k) => k.id === kegiatan.kategori)?.label || "";
  const relasi = vendorEfektifKegiatan({
    kegiatan,
    vendorList: brand.vendorList || [],
    kategoriNama,
    tujuanKunjunganList:
      tipe === "pekerjaan" ? userData.vendorTujuanList : userData.bisnisVendorTujuanList,
  });
  if (relasi.vendor?.nama) return relasi.vendor.nama;
  const info = infoPIC(relasi.mode);
  return info ? `${info.emoji} ${info.label}` : "Belum ada PIC";
}

export function kumpulkanKegiatan(userData, role) {
  const hasil = [];
  (userData.pekerjaan || []).forEach((pt) => {
    (pt.brands || []).forEach((brand) => {
      if (!cocokRole(role, { brandId: brand.id, brandNama: brand.nama, ptNama: pt.nama })) return;
      (brand.kegiatan || []).forEach((keg) => {
        const mulai = keg.tanggalMulai || keg.tanggal || "";
        const selesai = keg.tanggalSelesai || keg.tanggal || mulai;
        if (!mulai) return;
        hasil.push({
          ...keg,
          _mulai: mulai,
          _selesai: selesai || mulai,
          _tipe: "pekerjaan",
          _ptId: pt.id,
          _brandId: brand.id,
          _brandNama: brand.nama,
          _picKey: picKeyKegiatan(keg),
          _ref: refKegiatan("pekerjaan", pt.id, brand.id, keg),
          _adalahPembayaran: adalahKegiatanPembayaran(keg),
          _pembayaran: normalisasiPembayaran(keg),
          _lokasi: `${labelPt(pt.nama)} · ${brand.nama}`,
          _pic: labelPIC(keg, brand, "pekerjaan", userData),
          _kategori:
            bersihkanLabel(kategoriUntuk("pekerjaan", userData).find((k) => k.id === keg.kategori)?.label) ||
            "",
        });
      });
    });
  });
  (userData.bisnisBrands || []).forEach((brand) => {
    if (!cocokRole(role, { brandId: brand.id, brandNama: brand.nama })) return;
    (brand.kegiatan || []).forEach((keg) => {
      const mulai = keg.tanggalMulai || keg.tanggal || "";
      const selesai = keg.tanggalSelesai || keg.tanggal || mulai;
      if (!mulai) return;
      hasil.push({
        ...keg,
        _mulai: mulai,
        _selesai: selesai || mulai,
        _tipe: "bisnis",
        _ptId: "",
        _brandId: brand.id,
        _brandNama: brand.nama,
        _picKey: picKeyKegiatan(keg),
        _ref: refKegiatan("bisnis", "", brand.id, keg),
        _adalahPembayaran: adalahKegiatanPembayaran(keg),
        _pembayaran: normalisasiPembayaran(keg),
        _lokasi: `Bisnis ${brand.nama}`,
        _pic: labelPIC(keg, brand, "bisnis", userData),
        _kategori:
          bersihkanLabel(kategoriUntuk("bisnis", userData).find((k) => k.id === keg.kategori)?.label) ||
          "",
      });
    });
  });
  return hasil.sort((a, b) =>
    String(a._mulai).localeCompare(String(b._mulai)) ||
    String(a.judul || "").localeCompare(String(b.judul || ""))
  );
}

function statusKegiatan(keg, hariIni) {
  if (keg.status === "selesai") return "selesai";
  if (keg._mulai <= hariIni && keg._selesai >= hariIni) return "berjalan";
  if (keg._mulai > hariIni) return "belum";
  return "lewat"; // tanggal selesai sudah lewat tapi belum ditandai selesai
}

function progresKegiatan(keg, hariIni) {
  const total = Math.max(1, selisihHari(keg._mulai, keg._selesai) + 1);
  const jalan = Math.min(total, Math.max(0, selisihHari(keg._mulai, hariIni) + 1));
  return { total, jalan, persen: Math.round((jalan / total) * 100) };
}

// ========== FORMAT PESAN ==========
// Batasi jumlah per bagian supaya pesan Telegram tetap di bawah 4096 karakter.
const BATAS_BAGIAN = { berjalan: 6, belum: 6, lewat: 4, selesai: 5 };

function batasiPesan(teks, maks = 3900) {
  if (teks.length <= maks) return teks;
  return `${teks.slice(0, maks - 70).trimEnd()}\n\n<i>…daftar dipotong. Cek web untuk daftar lengkap.</i>`;
}

function barisKegiatan(keg, jenis, hariIni, nomor = 0, bentrok = []) {
  const judul = keg.judul || "Tanpa nama";
  const baris = [
    `• <b>${nomor ? `${nomor}. ` : ""}${keg._adalahPembayaran ? "💳 " : ""}${escapeHtml(judul)}</b>`,
    `  🗓️ ${rentangTeks(keg._mulai, keg._selesai)}`,
  ];
  baris.push(`  🏢 ${escapeHtml(keg._lokasi)}`);
  baris.push(`  👤 ${escapeHtml(keg._pic)}`);
  if (keg._kategori) baris.push(`  🏷️ ${escapeHtml(keg._kategori)}`);
  if (keg._adalahPembayaran) {
    const pb = keg._pembayaran;
    if (pb) {
      const jenisBayar = jenisPembayaran(keg);
      baris.push(`  💳 ${escapeHtml(rincianPembayaranKegiatan(keg, pb))}`);
      const rencana = [];
      if ((!jenisBayar || jenisBayar === "dp") && pb.tanggalDp) {
        rencana.push(`DP ${tglPendek(pb.tanggalDp)}${pb.dpLunas ? " ✅" : ""}`);
      }
      if ((!jenisBayar || jenisBayar === "pelunasan") && pb.tanggalPelunasan) {
        rencana.push(`Pelunasan ${tglPendek(pb.tanggalPelunasan)}${pb.pelunasanLunas ? " ✅" : ""}`);
      }
      if (rencana.length > 0) baris.push(`  📅 Rencana: ${rencana.join(" · ")}`);
    } else {
      baris.push(`  💳 Kegiatan pembayaran`);
    }
  }
  if (bentrok.length > 0) {
    baris.push(`  ⚠️ Bentrok jadwal: ${escapeHtml(pesanBentrok(bentrok).slice(0, 160))}`);
  }

  if (jenis === "berjalan") {
    const p = progresKegiatan(keg, hariIni);
    const sisa = selisihHari(hariIni, keg._selesai);
    baris.push(
      `  ⏱️ berjalan · hari ke-${p.jalan}/${p.total} (${p.persen}%)${sisa > 0 ? `, sisa ${sisa} hari` : ""}`
    );
  } else if (jenis === "lewat") {
    baris.push(`  ⚠️ belum ditandai selesai (lewat ${Math.abs(selisihHari(hariIni, keg._selesai))} hari)`);
  } else if (jenis === "belum") {
    baris.push(`  ⏳ mulai ${selisihHari(hariIni, keg._mulai)} hari lagi`);
  } else {
    baris.push(`  ✅ selesai`);
  }
  return baris.join("\n");
}

// Batasi jumlah kegiatan yang dapat tombol aksi supaya keyboard nggak kepanjangan.
const MAKS_TOMBOL_AKSI = 6;

function susunTimeSchedule(userData, role, periode, hariIni, catatan = "") {
  const p = rentangPeriode(periode, hariIni);
  const semua = kumpulkanKegiatan(userData, role).filter(
    (keg) => keg._mulai <= p.selesai && keg._selesai >= p.mulai
  );

  const judul = ROLE_BOT_PROYEK.includes(role)
    ? `TIME SCHEDULE ${labelBrand(role).toUpperCase()}`
    : "TIME SCHEDULE PROYEK";

  const baris = [
    `📊 <b>${escapeHtml(judul)}</b>`,
    `🗓️ ${escapeHtml(p.label)}`,
    `📆 ${rentangTeks(p.mulai, p.selesai)} · hari ini ${tglPendek(hariIni)}`,
    "",
  ];
  if (catatan) {
    baris.push(catatan);
    baris.push("");
  }

  const aksi = [];
  let nomor = 0;

  if (semua.length === 0) {
    baris.push(`<i>Tidak ada kegiatan di periode ini.</i>`);
    baris.push("");
    baris.push(`Ketik /tambahjadwal atau tekan tombol ➕ buat isi time schedule.`);
    return { text: baris.join("\n"), aksi };
  }

  const kelompok = { berjalan: [], belum: [], lewat: [], selesai: [] };
  semua.forEach((keg) => kelompok[statusKegiatan(keg, hariIni)].push(keg));

  // Cek bentrok: brand sama atau PIC sama di tanggal yang tumpang tindih.
  const daftarBentrok = semua.map((keg) => ({
    ...keg,
    id: keg._ref,
    brandId: keg._brandId,
    brandNama: keg._brandNama,
    picKey: keg._picKey,
  }));
  const bentrokMap = new Map();
  daftarBentrok.forEach((keg) => {
    const bentrok = cariBentrok(keg, daftarBentrok);
    if (bentrok.length > 0) bentrokMap.set(keg.id, bentrok);
  });

  const jumlahBayar = semua.filter((keg) => keg._adalahPembayaran).length;
  baris.push(
    `Total: <b>${semua.length}</b> kegiatan · ${kelompok.berjalan.length} berjalan · ${kelompok.belum.length} belum · ${kelompok.selesai.length} selesai${jumlahBayar > 0 ? ` · 💳 ${jumlahBayar} pembayaran` : ""}`
  );
  if (bentrokMap.size > 0) {
    baris.push(`⚠️ <b>${bentrokMap.size} kegiatan bentrok jadwal</b> (brand atau PIC sama di tanggal yang sama).`);
  }
  baris.push("");

  const bagian = [
    ["berjalan", "⏳ SEDANG BERJALAN"],
    ["belum", "🕓 BELUM MULAI"],
    ["lewat", "⚠️ LEWAT TANGGAL"],
    ["selesai", "✅ SUDAH SELESAI"],
  ];

  bagian.forEach(([jenis, judulBagian]) => {
    const daftar = kelompok[jenis];
    if (daftar.length === 0) return;
    baris.push(`<b>${judulBagian}</b>`);
    daftar.slice(0, BATAS_BAGIAN[jenis]).forEach((keg) => {
      nomor += 1;
      baris.push(barisKegiatan(keg, jenis, hariIni, nomor, bentrokMap.get(keg._ref) || []));
      if (aksi.length < MAKS_TOMBOL_AKSI) {
        aksi.push({ nomor, ref: keg._ref, selesai: jenis === "selesai" });
      }
    });
    if (daftar.length > BATAS_BAGIAN[jenis]) {
      baris.push(`<i>…dan ${daftar.length - BATAS_BAGIAN[jenis]} kegiatan lain. Pilih periode lain atau cek web.</i>`);
    }
    baris.push("");
  });

  baris.push(
    `<i>Tekan ✅ Selesai, ✏️ Ubah, ⏩ Geser, atau 🗑️ Hapus buat mengubah kegiatan. ➕ buat menambah.</i>`
  );
  return { text: batasiPesan(baris.join("\n")), aksi };
}

// Satu panggilan untuk teks + tombol (teks dan tombol memakai nomor yang sama).
export function buildTimeScheduleView(userData, role = "daily", periode = "bulanan", opsi = {}) {
  const { text, aksi } = susunTimeSchedule(
    userData,
    role,
    periode,
    opsi.hariIni || todayWIB(),
    opsi.catatan || ""
  );
  return { text, buttons: buildTimeScheduleButtons(periode, aksi) };
}

export function buildTimeScheduleText(userData, role = "daily", periode = "bulanan", hariIni = todayWIB()) {
  return susunTimeSchedule(userData, role, periode, hariIni).text;
}

export function buildTimeScheduleButtons(periode = "bulanan", aksi = []) {
  const pilih = (id, label) => ({
    text: `${periode === id ? "• " : ""}${label}`,
    callback_data: `proyek_ts|${id}`,
  });
  const rows = [
    [pilih("bulanan", "📅 Bulanan"), pilih("triwulan", "📆 Triwulan")],
    [pilih("semester", "🗓️ Semester"), pilih("tahunan", "📊 Tahunan")],
  ];
  aksi.forEach((item) => {
    if (!item.selesai) {
      rows.push([
        {
          text: `✅ Selesai ${item.nomor}`,
          callback_data: `proyek_ts_selesai|${periode}|${item.ref}`,
        },
        {
          text: `✏️ Ubah ${item.nomor}`,
          callback_data: `proyek_ts_ubah|${periode}|${item.ref}`,
        },
      ]);
    }
    rows.push([
      {
        text: `⏩ Geser ${item.nomor}`,
        callback_data: `proyek_ts_geser|${periode}|${item.ref}`,
      },
      {
        text: `🗑️ Hapus ${item.nomor}`,
        callback_data: `proyek_ts_hapus|${periode}|${item.ref}`,
      },
    ]);
  });
  rows.push([
    { text: "🔍 Cari", callback_data: "proyek_ts_cari" },
    { text: "➕ Tambah Kegiatan", callback_data: "proyek_ts_tambah" },
  ]);
  return rows;
}

async function kirimTimeSchedule({
  token,
  chatId,
  userData,
  role,
  periode,
  messageId,
  catatan = "",
  undo = false,
}) {
  const { text, buttons } = buildTimeScheduleView(userData, role, periode, { catatan });
  if (undo) {
    buttons.push([{ text: "↩️ Urungkan", callback_data: "proyek_ts_undo" }]);
  }
  if (messageId) {
    await editTelegramMessageVia(token, chatId, messageId, text, buttons);
  } else {
    await sendTelegramWithButtonsVia(token, chatId, text, buttons);
  }
}

// ========== ISI TIME SCHEDULE (WIZARD) ==========
function simpanDraft(firestore, uid, draft) {
  return firestore.collection("users").doc(uid).set({ telegramTsDraft: draft }, { merge: true });
}

function buildTombolBrand(draft) {
  const rows = [];
  (draft.brands || []).forEach((b, i) => {
    rows.push([{ text: b.nama.slice(0, 60), callback_data: `proyek_ts_brand|${i}` }]);
  });
  rows.push([{ text: "❌ Batal", callback_data: "proyek_ts_batal" }]);
  return rows;
}

const TEKS_PILIH_BRAND =
  "➕ <b>Tambah Time Schedule</b>\n\nPilih PT / brand dulu. Data langsung masuk ke Time Schedule web.\n\nTekan ❌ Batal kalau berubah pikiran.";

export async function mulaiTambahTimeSchedule({
  token,
  firestore,
  chatId,
  userData,
  role,
  messageId = null,
}) {
  const brands = daftarBrand(userData, role);
  if (brands.length === 0) {
    return { ok: false, text: "⚠️ Belum ada PT/brand. Buat PT dan brand dulu di web (menu Pekerjaan)." };
  }

  const draft = {
    role,
    step: "brand",
    brands: brands.map(({ tipe, ptId, brandId, nama }) => ({ tipe, ptId, brandId, nama })),
    fields: {},
    at: new Date().toISOString(),
  };
  await simpanDraft(firestore, userData._uid, draft);

  const buttons = buildTombolBrand(draft);
  if (messageId) {
    await editTelegramMessageVia(token, chatId, messageId, TEKS_PILIH_BRAND, buttons);
  } else {
    await sendTelegramWithButtonsVia(token, chatId, TEKS_PILIH_BRAND, buttons);
  }
  return { ok: true };
}

function parseTanggalInput(teks, acuan = todayWIB()) {
  const t = String(teks || "").trim().toLowerCase();
  if (!t) return "";
  if (t === "hari ini" || t === "today") return acuan;
  if (t === "besok" || t === "tomorrow") return geserHari(acuan, 1);

  let cocok = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (cocok) {
    const [, y, m, d] = cocok.map(Number);
    const cek = new Date(y, m - 1, d);
    if (cek.getFullYear() === y && cek.getMonth() === m - 1 && cek.getDate() === d) {
      return `${y}-${pad(m)}-${pad(d)}`;
    }
    return "";
  }

  cocok = t.match(/^(\d{1,2})[/\-.](\d{1,2})(?:[/\-.](\d{2,4}))?$/);
  if (cocok) {
    const d = Number(cocok[1]);
    const m = Number(cocok[2]);
    let y = cocok[3] ? Number(cocok[3]) : Number(acuan.slice(0, 4));
    if (y < 100) y += 2000;
    const cek = new Date(y, m - 1, d);
    if (cek.getFullYear() === y && cek.getMonth() === m - 1 && cek.getDate() === d) {
      return `${y}-${pad(m)}-${pad(d)}`;
    }
  }
  return "";
}

function tombolPIC(vendorList) {
  const rows = [
    [
      { text: "🤖 Otomatis", callback_data: "proyek_ts_pic|otomatis|" },
      { text: "🔬 R&D", callback_data: "proyek_ts_pic|rnd|" },
    ],
    [
      { text: "🕓 Belum ada PIC", callback_data: "proyek_ts_pic|belum|" },
      { text: "🛠️ Produksi sendiri", callback_data: "proyek_ts_pic|produksi|" },
    ],
  ];
  (vendorList || []).slice(0, 6).forEach((vendor) => {
    rows.push([
      {
        text: `🏭 ${vendor.nama}`.slice(0, 60),
        callback_data: `proyek_ts_pic|vendor|${vendor.id}`,
      },
    ]);
  });
  rows.push([{ text: "❌ Batal", callback_data: "proyek_ts_batal" }]);
  return rows;
}

// Panggil dari route untuk pesan teks biasa. return true = pesan sudah dipakai
// wizard (jangan diteruskan ke handler command biasa).
export async function prosesDraftTimeSchedule({
  token,
  firestore,
  chatId,
  text,
  userData,
  role,
}) {
  const draft = userData?.telegramTsDraft;
  if (!draft || !draft.step || draft.step === "brand") return false;
  if (String(draft.role || "") !== String(role || "")) return false;
  if (!userData._uid) return false;

  const isi = String(text || "").trim();
  if (!isi) return false;
  if (isi.startsWith("/")) return false;

  // ---- Cari kegiatan ----
  if (draft.step === "cari") {
    await simpanDraft(firestore, userData._uid, null);
    await sendTelegramMessageVia(token, chatId, buildHasilCari(userData, role, isi));
    return true;
  }

  // ---- Geser tanggal lewat ketik tanggal ----
  if (draft.step === "geser") {
    const tanggal = parseTanggalInput(isi);
    if (!tanggal) {
      await sendTelegramMessageVia(
        token,
        chatId,
        "⚠️ Tanggal nggak kebaca.\n\nTulis seperti <code>2026-12-20</code> atau <code>20/12/2026</code>."
      );
      return true;
    }
    await simpanDraft(firestore, userData._uid, null);
    await geserKegiatan({
      token,
      firestore,
      chatId,
      userData,
      role,
      ref: draft.ref,
      periode: draft.periode || "bulanan",
      messageId: null,
      tanggalMulaiBaru: tanggal,
      judulPesan: "⏩ Tanggal kegiatan digeser.",
    });
    return true;
  }

  // ---- Ubah kegiatan (judul → tanggal mulai → tanggal selesai) ----
  if (draft.mode === "edit" && draft.step === "judul") {
    const next = {
      ...draft,
      step: "mulai",
      fields: { ...(draft.fields || {}), judul: isi.slice(0, 150) },
    };
    await simpanDraft(firestore, userData._uid, next);
    await sendTelegramMessageVia(
      token,
      chatId,
      `✏️ Judul baru: <b>${escapeHtml(next.fields.judul)}</b>\n\nTanggal <b>mulai</b>? Contoh: <code>2026-12-15</code> atau ketik <code>sama</code>.`
    );
    return true;
  }

  if (draft.mode === "edit" && draft.step === "mulai") {
    const tanggal = isi.toLowerCase() === "sama" ? draft.fields?.tanggalMulai : parseTanggalInput(isi);
    if (!tanggal) {
      await sendTelegramMessageVia(token, chatId, "⚠️ Tanggal nggak kebaca. Contoh: <code>2026-12-15</code> atau <code>15/12/2026</code>.");
      return true;
    }
    const next = { ...draft, step: "selesai", fields: { ...(draft.fields || {}), tanggalMulai: tanggal } };
    await simpanDraft(firestore, userData._uid, next);
    await sendTelegramMessageVia(
      token,
      chatId,
      `🗓️ Mulai: <b>${tglPendek(tanggal)}</b>\n\nTanggal <b>selesai</b>? Ketik <code>sama</code> kalau 1 hari.`
    );
    return true;
  }

  if (draft.mode === "edit" && draft.step === "selesai") {
    const mulai = draft.fields?.tanggalMulai || todayWIB();
    let tanggal = isi.toLowerCase() === "sama" ? mulai : parseTanggalInput(isi);
    if (!tanggal) {
      await sendTelegramMessageVia(token, chatId, "⚠️ Tanggal nggak kebaca. Contoh: <code>2026-12-20</code> atau ketik <code>sama</code>.");
      return true;
    }
    if (tanggal < mulai) tanggal = mulai;
    const next = { ...draft, fields: { ...(draft.fields || {}), tanggalSelesai: tanggal } };
    await simpanDraft(firestore, userData._uid, next);
    await simpanEditDraft({ token, firestore, chatId, userData, role, draft: next });
    return true;
  }

  if (draft.step === "judul") {
    const next = {
      ...draft,
      step: "mulai",
      fields: { ...(draft.fields || {}), judul: isi.slice(0, 150) },
    };
    await simpanDraft(firestore, userData._uid, next);
    await sendTelegramMessageVia(
      token,
      chatId,
      `📝 Judul: <b>${escapeHtml(next.fields.judul)}</b>\n\nKapan <b>tanggal mulai</b>?\nContoh: <code>2026-12-15</code>, <code>15/12/2026</code>, <code>hari ini</code>, atau <code>besok</code>.`
    );
    return true;
  }

  if (draft.step === "mulai") {
    const tanggal = parseTanggalInput(isi);
    if (!tanggal) {
      await sendTelegramMessageVia(
        token,
        chatId,
        "⚠️ Tanggal nggak kebaca.\n\nTulis seperti <code>2026-12-15</code> atau <code>15/12/2026</code>, atau ketik <code>hari ini</code>."
      );
      return true;
    }
    const next = {
      ...draft,
      step: "selesai",
      fields: { ...(draft.fields || {}), tanggalMulai: tanggal },
    };
    await simpanDraft(firestore, userData._uid, next);
    await sendTelegramMessageVia(
      token,
      chatId,
      `🗓️ Mulai: <b>${tglPendek(tanggal)}</b>\n\nKapan <b>tanggal selesai</b>?\nContoh: <code>2026-12-20</code>, <code>20/12/2026</code>, atau ketik <code>sama</code> kalau 1 hari.`
    );
    return true;
  }

  if (draft.step === "selesai") {
    const mulai = draft.fields?.tanggalMulai || todayWIB();
    let tanggal = isi.toLowerCase() === "sama" ? mulai : parseTanggalInput(isi);
    if (!tanggal) {
      await sendTelegramMessageVia(
        token,
        chatId,
        "⚠️ Tanggal nggak kebaca.\n\nTulis seperti <code>2026-12-20</code> atau <code>20/12/2026</code>, atau ketik <code>sama</code>."
      );
      return true;
    }
    if (tanggal < mulai) tanggal = mulai;
    const next = {
      ...draft,
      step: "pic",
      fields: { ...(draft.fields || {}), tanggalSelesai: tanggal },
    };
    await simpanDraft(firestore, userData._uid, next);

    const data = cariBrandData(userData, draft.brandRef);
    const vendorList = data?.brand?.vendorList || [];
    await sendTelegramWithButtonsVia(
      token,
      chatId,
      `👤 Siapa <b>penanggung jawab</b> (PIC) kegiatan ini?\n\nPilih di bawah. Kalau vendornya belum ada, pilih Otomatis / R&D / Produksi sendiri dulu — bisa diubah di web nanti.`,
      tombolPIC(vendorList)
    );
    return true;
  }

  if (draft.step === "pic") {
    await sendTelegramMessageVia(token, chatId, "👆 Pilih PIC lewat tombol di pesan sebelumnya.");
    return true;
  }

  return false;
}

async function simpanKegiatanBaru({ firestore, userData, draft, mode, vendorId, role = "daily" }) {
  const data = cariBrandData(userData, draft.brandRef);
  if (!data) return { ok: false, error: "Brand nggak ketemu. Mungkin sudah dihapus di web." };

  const { brand, tipe } = data;
  const kategoriList = kategoriUntuk(tipe, userData);
  const sekarang = new Date().toISOString();
  const mulai = draft.fields?.tanggalMulai || todayWIB();
  const selesai = draft.fields?.tanggalSelesai || mulai;
  const vendorMode = mode === "vendor" ? "manual" : mode;
  const vendorTerpilih = mode === "vendor" ? vendorId : "";

  const kegiatan = {
    id: generateId("keg"),
    judul: draft.fields?.judul || "Tanpa nama",
    kategori: kategoriList[0]?.id || "design",
    prioritas: tipe === "pekerjaan"
      ? userData.prioritasList?.[0]?.id || "utama"
      : userData.bisnisPrioritasList?.[0]?.id || "utama",
    sumber: tipe === "pekerjaan"
      ? userData.sumberList?.[0]?.id || "bos"
      : userData.bisnisSumberList?.[0]?.id || "bos",
    vendorId: vendorTerpilih,
    vendorMode,
    catatan: "",
    tanggalMulai: mulai,
    tanggalSelesai: selesai,
    tanggal: mulai,
    status: "belum",
    sections: {},
    createdAt: sekarang,
    updatedAt: sekarang,
  };

  if (tipe === "bisnis") {
    const bisnisBrands = (userData.bisnisBrands || []).map((b) =>
      b.id === brand.id ? { ...b, kegiatan: [...(b.kegiatan || []), kegiatan] } : b
    );
    await firestore.collection("users").doc(userData._uid).set(
      { bisnisBrands, telegramTsDraft: null },
      { merge: true }
    );
  } else {
    const pekerjaan = (userData.pekerjaan || []).map((pt) =>
      pt.id === data.ptId
        ? {
            ...pt,
            brands: (pt.brands || []).map((b) =>
              b.id === brand.id ? { ...b, kegiatan: [...(b.kegiatan || []), kegiatan] } : b
            ),
          }
        : pt
    );
    await firestore.collection("users").doc(userData._uid).set(
      { pekerjaan, telegramTsDraft: null },
      { merge: true }
    );
  }

  const semua = kumpulkanKegiatan(userData, "daily").map((k) => ({
    ...k,
    id: k._ref,
    brandId: k._brandId,
    brandNama: k._brandNama,
    picKey: k._picKey,
  }));
  const konflik = cariBentrok(
    {
      ...kegiatan,
      brandId: brand.id,
      brandNama: brand.nama,
      picKey: picKeyKegiatan(kegiatan),
    },
    semua
  );

  return { ok: true, kegiatan, konflik };
}

// Terapkan fn ke satu kegiatan yang cocok dengan ref.
// fn mengembalikan kegiatan baru, atau null untuk menghapus.
function petaKegiatan(userData, ref, fn) {
  let hasil = null;
  const ubahBrand = (brand, tipe, ptId) => {
    const kegiatan = (brand.kegiatan || []).flatMap((keg) => {
      if (refKegiatan(tipe, ptId, brand.id, keg) !== ref) return [keg];
      const baru = fn ? fn(keg) : null;
      hasil = { tipe, ptId, brandId: brand.id, keg };
      return baru ? [baru] : [];
    });
    return { ...brand, kegiatan };
  };
  const pekerjaan = (userData.pekerjaan || []).map((pt) => ({
    ...pt,
    brands: (pt.brands || []).map((b) => ubahBrand(b, "pekerjaan", pt.id)),
  }));
  const bisnisBrands = (userData.bisnisBrands || []).map((b) => ubahBrand(b, "bisnis", ""));
  return { pekerjaan, bisnisBrands, hasil };
}

// Tulis hanya field yang memang ada di data user, supaya data lain tidak tertimpa.
async function simpanPerubahanKegiatan({ firestore, userData, pekerjaan, bisnisBrands }) {
  const payload = {};
  if (Array.isArray(userData.pekerjaan)) payload.pekerjaan = pekerjaan;
  if (Array.isArray(userData.bisnisBrands)) payload.bisnisBrands = bisnisBrands;
  if (Object.keys(payload).length === 0) return;
  await firestore.collection("users").doc(userData._uid).set(payload, { merge: true });
}

// ========== BANTUAN AKSI ==========
function snapshotKegiatan(keg) {
  const hasil = {};
  Object.keys(keg || {}).forEach((k) => {
    if (!k.startsWith("_")) hasil[k] = keg[k];
  });
  return hasil;
}

function cariSatuKegiatan(userData, role, ref) {
  return kumpulkanKegiatan(userData, role).find((k) => k._ref === ref) || null;
}

// Simpan data sebelum diubah, supaya tombol ↩️ Urungkan bisa mengembalikannya.
function simpanUndo(firestore, uid, keg, keterangan) {
  if (!keg) return Promise.resolve();
  const payload = {
    at: new Date().toISOString(),
    ref: keg._ref,
    tipe: keg._tipe,
    ptId: keg._ptId || "",
    brandId: keg._brandId,
    keterangan: keterangan || "",
    lama: snapshotKegiatan(keg),
  };
  return firestore.collection("users").doc(uid).set({ telegramTsUndo: payload }, { merge: true });
}

// Cari kegiatan berdasarkan judul / lokasi / PIC / kategori.
export function buildHasilCari(userData, role, kata) {
  const q = String(kata || "").toLowerCase().trim();
  if (!q) return "🔍 Tulis kata yang dicari, contoh: <code>/cari controlling</code>";

  const semua = kumpulkanKegiatan(userData, role);
  const cocok = semua.filter((keg) =>
    [keg.judul, keg._lokasi, keg._pic, keg._kategori]
      .filter(Boolean)
      .some((teks) => String(teks).toLowerCase().includes(q))
  );

  if (cocok.length === 0) {
    return `🔍 Nggak ada kegiatan yang cocok dengan <b>${escapeHtml(kata)}</b>.`;
  }

  const baris = [`🔍 <b>Hasil cari: ${escapeHtml(kata)}</b>`, `Ketemu ${cocok.length} kegiatan.`, ""];
  cocok.slice(0, 12).forEach((keg, i) => {
    const tanda = keg.status === "selesai" ? " ✅" : "";
    baris.push(`${i + 1}. <b>${escapeHtml(keg.judul || "Tanpa nama")}</b>${tanda}`);
    baris.push(`   🗓️ ${rentangTeks(keg._mulai, keg._selesai)}`);
    baris.push(`   🏢 ${escapeHtml(keg._lokasi)} · 👤 ${escapeHtml(keg._pic)}`);
  });
  if (cocok.length > 12) baris.push(`<i>…dan ${cocok.length - 12} kegiatan lain.</i>`);
  baris.push("");
  baris.push(`<i>Buka /jadwalhariini buat menandai selesai atau menghapus.</i>`);
  return batasiPesan(baris.join("\n"));
}

async function geserKegiatan({
  token,
  firestore,
  chatId,
  userData,
  role,
  ref,
  periode = "bulanan",
  messageId = null,
  hari = null,
  tanggalMulaiBaru = null,
}) {
  const target = cariSatuKegiatan(userData, role, ref);
  if (!target) {
    const teks = "⚠️ Kegiatan nggak ketemu. Kirim /jadwalhariini lagi.";
    if (messageId) await editTelegramMessageVia(token, chatId, messageId, teks);
    else await sendTelegramMessageVia(token, chatId, teks);
    return;
  }

  const durasi = Math.max(0, selisihHari(target._mulai, target._selesai));
  const mulaiBaru = tanggalMulaiBaru || geserHari(target._mulai, Number(hari) || 1);
  const selesaiBaru = geserHari(mulaiBaru, durasi);

  await simpanUndo(firestore, userData._uid, target, "geser tanggal");

  const { pekerjaan, bisnisBrands } = petaKegiatan(userData, ref, (keg) => ({
    ...keg,
    tanggalMulai: mulaiBaru,
    tanggalSelesai: selesaiBaru,
    tanggal: mulaiBaru,
    updatedAt: new Date().toISOString(),
  }));
  await simpanPerubahanKegiatan({ firestore, userData, pekerjaan, bisnisBrands });

  await kirimTimeSchedule({
    token,
    chatId,
    userData: { ...userData, pekerjaan, bisnisBrands },
    role,
    periode,
    messageId,
    catatan: `⏩ <b>${escapeHtml(target.judul || "Kegiatan")}</b> digeser ke ${rentangTeks(mulaiBaru, selesaiBaru)}.`,
    undo: true,
  });
}

async function simpanEditDraft({ token, firestore, chatId, userData, role, draft }) {
  const target = cariSatuKegiatan(userData, role, draft.ref);
  if (!target) {
    await sendTelegramMessageVia(token, chatId, "⚠️ Kegiatan nggak ketemu. Mungkin sudah dihapus di web.");
    return;
  }

  const mulaiBaru = draft.fields?.tanggalMulai || target._mulai;
  const selesaiBaru = draft.fields?.tanggalSelesai || mulaiBaru;
  const judulBaru = draft.fields?.judul || target.judul;

  await simpanUndo(firestore, userData._uid, target, "ubah kegiatan");

  const { pekerjaan, bisnisBrands } = petaKegiatan(userData, draft.ref, (keg) => ({
    ...keg,
    judul: judulBaru,
    tanggalMulai: mulaiBaru,
    tanggalSelesai: selesaiBaru,
    tanggal: mulaiBaru,
    updatedAt: new Date().toISOString(),
  }));
  await simpanPerubahanKegiatan({ firestore, userData, pekerjaan, bisnisBrands });

  const dataBaru = { ...userData, pekerjaan, bisnisBrands };
  const semua = kumpulkanKegiatan(dataBaru, "daily").map((k) => ({
    ...k,
    id: k._ref,
    brandId: k._brandId,
    brandNama: k._brandNama,
    picKey: k._picKey,
  }));
  const konflik = cariBentrok(
    {
      ...target,
      id: target._ref,
      judul: judulBaru,
      tanggalMulai: mulaiBaru,
      tanggalSelesai: selesaiBaru,
      tanggal: mulaiBaru,
      brandId: target._brandId,
      brandNama: target._brandNama,
      picKey: target._picKey,
    },
    semua
  );

  await simpanDraft(firestore, userData._uid, null);
  await kirimTimeSchedule({
    token,
    chatId,
    userData: dataBaru,
    role,
    periode: draft.periode || "bulanan",
    messageId: null,
    catatan: [
      `✏️ <b>${escapeHtml(judulBaru)}</b> sudah diubah.`,
      `🗓️ ${rentangTeks(mulaiBaru, selesaiBaru)}`,
      konflik.length > 0
        ? `⚠️ Bentrok jadwal dengan: ${escapeHtml(pesanBentrok(konflik).slice(0, 200))}`
        : "",
    ]
      .filter(Boolean)
      .join("\n"),
    undo: true,
  });
}

// Aksi cepat dari foto (caption) atau voice note.
// Contoh: "selesai controlling" atau "hapus rapat vendor".
export async function prosesAksiCepat({ token, firestore, chatId, userData, role, teks }) {
  const isi = String(teks || "").trim();
  const cocok = isi.match(/^(selesai|done|hapus|delete)\s+(.+)$/i);
  if (!cocok) return false;

  const aksi = cocok[1].toLowerCase();
  const kata = cocok[2].trim().toLowerCase();
  const semua = kumpulkanKegiatan(userData, role);
  const hasil = semua.filter((keg) => String(keg.judul || "").toLowerCase().includes(kata));

  if (hasil.length === 0) {
    await sendTelegramMessageVia(
      token,
      chatId,
      `⚠️ Nggak ada kegiatan yang cocok dengan <b>${escapeHtml(kata)}</b>.\n\nCoba tulis lebih persis, atau buka /jadwalhariini.`
    );
    return true;
  }
  if (hasil.length > 1) {
    await sendTelegramMessageVia(
      token,
      chatId,
      [
        `⚠️ Ada ${hasil.length} kegiatan yang cocok dengan <b>${escapeHtml(kata)}</b>:`,
        ...hasil.slice(0, 8).map((keg) => `• ${escapeHtml(keg.judul || "Tanpa nama")}`),
        "",
        `<i>Tulis lebih spesifik, atau buka /jadwalhariini.</i>`,
      ].join("\n")
    );
    return true;
  }

  const keg = hasil[0];
  const hapus = aksi === "hapus" || aksi === "delete";
  await simpanUndo(firestore, userData._uid, keg, hapus ? "hapus kegiatan" : "tandai selesai");

  const { pekerjaan, bisnisBrands } = petaKegiatan(
    userData,
    keg._ref,
    hapus ? null : (k) => ({ ...k, status: "selesai", updatedAt: new Date().toISOString() })
  );
  await simpanPerubahanKegiatan({ firestore, userData, pekerjaan, bisnisBrands });

  await sendTelegramWithButtonsVia(
    token,
    chatId,
    [
      hapus
        ? `🗑️ <b>${escapeHtml(keg.judul || "Kegiatan")}</b> dihapus.`
        : `✅ <b>${escapeHtml(keg.judul || "Kegiatan")}</b> ditandai selesai.`,
      ``,
      `<i>Data web sudah ikut berubah.</i>`,
    ].join("\n"),
    [[{ text: "↩️ Urungkan", callback_data: "proyek_ts_undo" }]]
  );
  return true;
}

// Callback tombol. return true = sudah ditangani.
export async function handleTimeScheduleCallback({
  token,
  firestore,
  chatId,
  messageId,
  data,
  userData,
  role,
}) {
  if (!String(data || "").startsWith("proyek_ts")) return false;
  const parts = String(data).split("|");
  const action = parts[0];

  if (action === "proyek_ts") {
    const periode = PERIODE_VALID.includes(parts[1]) ? parts[1] : "bulanan";
    await kirimTimeSchedule({ token, chatId, userData, role, periode, messageId });
    return true;
  }

  if (action === "proyek_ts_selesai" || action === "proyek_ts_hapus" || action === "proyek_ts_hapus_ya") {
    const periode = PERIODE_VALID.includes(parts[1]) ? parts[1] : "bulanan";
    const ref = parts[2] || "";

    if (action === "proyek_ts_hapus") {
      const { hasil } = petaKegiatan(userData, ref, (keg) => keg);
      if (!hasil) {
        await editTelegramMessageVia(
          token,
          chatId,
          messageId,
          "⚠️ Kegiatan nggak ketemu. Mungkin sudah diubah di web. Kirim /jadwalhariini lagi."
        );
        return true;
      }
      const keg = hasil.keg;
      await editTelegramMessageVia(
        token,
        chatId,
        messageId,
        [
          `🗑️ <b>Hapus kegiatan ini?</b>`,
          ``,
          `📝 ${escapeHtml(keg.judul || "Tanpa nama")}`,
          `🗓️ ${rentangTeks(keg.tanggalMulai || keg.tanggal, keg.tanggalSelesai || keg.tanggal)}`,
          ``,
          `<i>Data yang dihapus nggak bisa dikembalikan.</i>`,
        ].join("\n"),
        [
          [{ text: "✅ Ya, hapus", callback_data: `proyek_ts_hapus_ya|${periode}|${ref}` }],
          [{ text: "↩️ Batal", callback_data: `proyek_ts|${periode}` }],
        ]
      );
      return true;
    }

    const sebelum = cariSatuKegiatan(userData, role, ref);
    if (sebelum) {
      await simpanUndo(
        firestore,
        userData._uid,
        sebelum,
        action === "proyek_ts_selesai" ? "tandai selesai" : "hapus kegiatan"
      );
    }

    const ubah =
      action === "proyek_ts_selesai"
        ? (keg) => ({ ...keg, status: "selesai", updatedAt: new Date().toISOString() })
        : null;
    const { pekerjaan, bisnisBrands, hasil } = petaKegiatan(userData, ref, ubah);
    if (!hasil) {
      await editTelegramMessageVia(
        token,
        chatId,
        messageId,
        "⚠️ Kegiatan nggak ketemu. Mungkin sudah diubah di web. Kirim /jadwalhariini lagi."
      );
      return true;
    }

    await simpanPerubahanKegiatan({ firestore, userData, pekerjaan, bisnisBrands });

    const judulKeg = escapeHtml(hasil.keg.judul || "Tanpa nama");
    await kirimTimeSchedule({
      token,
      chatId,
      userData: { ...userData, pekerjaan, bisnisBrands },
      role,
      periode,
      messageId,
      catatan:
        action === "proyek_ts_selesai"
          ? `✅ <b>${judulKeg}</b> ditandai selesai.`
          : `🗑️ <b>${judulKeg}</b> dihapus.`,
      undo: true,
    });
    return true;
  }

  if (action === "proyek_ts_cari") {
    await simpanDraft(firestore, userData._uid, {
      role,
      step: "cari",
      at: new Date().toISOString(),
    });
    await editTelegramMessageVia(
      token,
      chatId,
      messageId,
      "🔍 <b>Cari kegiatan</b>\n\nTulis kata yang dicari: judul, brand, PIC, atau kategori.\nContoh: <code>controlling</code>"
    );
    return true;
  }

  if (action === "proyek_ts_ubah") {
    const periode = PERIODE_VALID.includes(parts[1]) ? parts[1] : "bulanan";
    const ref = parts[2] || "";
    const keg = cariSatuKegiatan(userData, role, ref);
    if (!keg) {
      await editTelegramMessageVia(token, chatId, messageId, "⚠️ Kegiatan nggak ketemu. Kirim /jadwalhariini lagi.");
      return true;
    }
    await simpanDraft(firestore, userData._uid, {
      role,
      mode: "edit",
      step: "judul",
      ref,
      periode,
      fields: {
        judul: keg.judul || "",
        tanggalMulai: keg._mulai,
        tanggalSelesai: keg._selesai,
      },
      at: new Date().toISOString(),
    });
    await editTelegramMessageVia(
      token,
      chatId,
      messageId,
      [
        `✏️ <b>Ubah kegiatan</b>`,
        ``,
        `Judul sekarang: <b>${escapeHtml(keg.judul || "Tanpa nama")}</b>`,
        `🗓️ ${rentangTeks(keg._mulai, keg._selesai)}`,
        ``,
        `Ketik <b>judul baru</b>.`,
      ].join("\n"),
      [[{ text: "❌ Batal", callback_data: `proyek_ts|${periode}` }]]
    );
    return true;
  }

  if (action === "proyek_ts_geser") {
    const periode = PERIODE_VALID.includes(parts[1]) ? parts[1] : "bulanan";
    const ref = parts[2] || "";
    const keg = cariSatuKegiatan(userData, role, ref);
    if (!keg) {
      await editTelegramMessageVia(token, chatId, messageId, "⚠️ Kegiatan nggak ketemu. Kirim /jadwalhariini lagi.");
      return true;
    }
    await editTelegramMessageVia(
      token,
      chatId,
      messageId,
      [
        `⏩ <b>Geser tanggal</b>`,
        ``,
        `📝 ${escapeHtml(keg.judul || "Tanpa nama")}`,
        `🗓️ Sekarang: ${rentangTeks(keg._mulai, keg._selesai)}`,
        ``,
        `Geser ke mana? Durasi kegiatan tetap sama.`,
      ].join("\n"),
      [
        [
          { text: "⏩ +1 hari", callback_data: `proyek_ts_geser_ok|${periode}|${ref}|1` },
          { text: "⏩ +3 hari", callback_data: `proyek_ts_geser_ok|${periode}|${ref}|3` },
        ],
        [
          { text: "⏩ +7 hari", callback_data: `proyek_ts_geser_ok|${periode}|${ref}|7` },
          { text: "📅 Pilih tanggal", callback_data: `proyek_ts_geser_tgl|${periode}|${ref}` },
        ],
        [{ text: "↩️ Batal", callback_data: `proyek_ts|${periode}` }],
      ]
    );
    return true;
  }

  if (action === "proyek_ts_geser_ok") {
    const periode = PERIODE_VALID.includes(parts[1]) ? parts[1] : "bulanan";
    const ref = parts[2] || "";
    const hari = Number(parts[3]) || 1;
    await geserKegiatan({ token, firestore, chatId, userData, role, ref, periode, messageId, hari });
    return true;
  }

  if (action === "proyek_ts_geser_tgl") {
    const periode = PERIODE_VALID.includes(parts[1]) ? parts[1] : "bulanan";
    const ref = parts[2] || "";
    await simpanDraft(firestore, userData._uid, {
      role,
      step: "geser",
      ref,
      periode,
      at: new Date().toISOString(),
    });
    await editTelegramMessageVia(
      token,
      chatId,
      messageId,
      "📅 Ketik <b>tanggal mulai baru</b>.\nContoh: <code>2026-12-20</code> atau <code>20/12/2026</code>.\n\nDurasi kegiatan tetap sama."
    );
    return true;
  }

  if (action === "proyek_ts_undo") {
    const undo = userData.telegramTsUndo;
    if (!undo?.lama || !undo.ref) {
      await editTelegramMessageVia(token, chatId, messageId, "⚠️ Nggak ada aksi yang bisa diurungkan.");
      return true;
    }

    const { ref, tipe, ptId, brandId, lama } = undo;
    let ketemu = false;
    let pekerjaan = userData.pekerjaan;
    let bisnisBrands = userData.bisnisBrands;

    if (tipe === "bisnis") {
      bisnisBrands = (userData.bisnisBrands || []).map((b) => {
        if (b.id !== brandId) return b;
        const arr = b.kegiatan || [];
        const idx = arr.findIndex((k) => refKegiatan("bisnis", "", brandId, k) === ref);
        ketemu = true;
        if (idx >= 0) return { ...b, kegiatan: arr.map((k, i) => (i === idx ? lama : k)) };
        return { ...b, kegiatan: [...arr, lama] };
      });
    } else {
      pekerjaan = (userData.pekerjaan || []).map((pt) => {
        if (pt.id !== ptId) return pt;
        return {
          ...pt,
          brands: (pt.brands || []).map((b) => {
            if (b.id !== brandId) return b;
            const arr = b.kegiatan || [];
            const idx = arr.findIndex((k) => refKegiatan("pekerjaan", ptId, brandId, k) === ref);
            ketemu = true;
            if (idx >= 0) return { ...b, kegiatan: arr.map((k, i) => (i === idx ? lama : k)) };
            return { ...b, kegiatan: [...arr, lama] };
          }),
        };
      });
    }

    if (!ketemu) {
      await editTelegramMessageVia(token, chatId, messageId, "⚠️ Data kegiatan nggak ketemu, jadi nggak bisa diurungkan.");
      return true;
    }

    const payload = { telegramTsUndo: null };
    if (tipe === "bisnis") payload.bisnisBrands = bisnisBrands;
    else payload.pekerjaan = pekerjaan;
    await firestore.collection("users").doc(userData._uid).set(payload, { merge: true });

    await kirimTimeSchedule({
      token,
      chatId,
      userData: { ...userData, pekerjaan, bisnisBrands },
      role,
      periode: "bulanan",
      messageId,
      catatan: `↩️ <b>${escapeHtml(lama.judul || "Kegiatan")}</b> dikembalikan.`,
    });
    return true;
  }

  if (action === "proyek_ts_tambah") {
    await mulaiTambahTimeSchedule({ token, firestore, chatId, userData, role, messageId });
    return true;
  }

  if (action === "proyek_ts_batal") {
    await simpanDraft(firestore, userData._uid, null);
    await editTelegramMessageVia(token, chatId, messageId, "❌ Dibatalkan. Nggak ada data yang diubah.");
    return true;
  }

  if (action === "proyek_ts_brand") {
    const draft = userData.telegramTsDraft;
    const brand = draft?.brands?.[Number(parts[1])];
    if (!draft || !brand) {
      await editTelegramMessageVia(token, chatId, messageId, "⌛ Sesi sudah kedaluwarsa. Kirim /tambahjadwal lagi.");
      return true;
    }
    const next = { ...draft, brandRef: brand, step: "judul" };
    await simpanDraft(firestore, userData._uid, next);
    await editTelegramMessageVia(
      token,
      chatId,
      messageId,
      `🏢 Lokasi: <b>${escapeHtml(brand.nama)}</b>\n\n📝 Apa <b>nama kegiatan</b>-nya?\nContoh: <code>Controlling produksi</code>`
    );
    return true;
  }

  if (action === "proyek_ts_pic") {
    const draft = userData.telegramTsDraft;
    if (!draft?.brandRef || draft.step !== "pic") {
      await editTelegramMessageVia(token, chatId, messageId, "⌛ Sesi sudah kedaluwarsa. Kirim /tambahjadwal lagi.");
      return true;
    }
    const mode = parts[1] || "otomatis";
    const vendorId = parts[2] || "";
    if (!["otomatis", "rnd", "belum", "produksi", "vendor"].includes(mode)) {
      await editTelegramMessageVia(token, chatId, messageId, "⚠️ Pilihan PIC nggak dikenal.");
      return true;
    }
    if (mode === "vendor" && !vendorId) {
      await editTelegramMessageVia(token, chatId, messageId, "⚠️ Vendor nggak kebaca. Coba pilih ulang.");
      return true;
    }

    const hasil = await simpanKegiatanBaru({ firestore, userData, draft, mode, vendorId, role });
    if (!hasil.ok) {
      await editTelegramMessageVia(token, chatId, messageId, `⚠️ ${hasil.error}`);
      return true;
    }

    const keg = hasil.kegiatan;
    const pesanKonflik =
      hasil.konflik?.length > 0
        ? [``, `⚠️ <b>Bentrok jadwal</b> dengan: ${escapeHtml(pesanBentrok(hasil.konflik).slice(0, 200))}`]
        : [];
    await editTelegramMessageVia(
      token,
      chatId,
      messageId,
      [
        `✅ <b>Time schedule tersimpan</b>`,
        ``,
        `📝 ${escapeHtml(keg.judul)}`,
        `🗓️ ${rentangTeks(keg.tanggalMulai, keg.tanggalSelesai)}`,
        `🏢 ${escapeHtml(draft.brandRef.nama)}`,
        ...pesanKonflik,
        ``,
        `<i>Data langsung masuk ke Time Schedule web.</i>`,
      ].join("\n"),
      [[{ text: "📊 Lihat Time Schedule", callback_data: "proyek_ts|bulanan" }]]
    );
    return true;
  }

  return false;
}

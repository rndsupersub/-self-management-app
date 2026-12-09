// lib/jadwalData.js
import { formatTanggalLokal, getTanggalHariIniLokal, parseTanggalLokal } from "./tanggalLokal.js";

// ========== JADWAL SENIN - SABTU ==========
// Satu blok studi besar per hari, semuanya 21:00--21:55, lalu YouTube Short
// 21:55--22:00. Target tidur 22:00. Kalau kondisional, kegiatan masih bisa
// dipindah ke atas 22:00 lewat "Pindah Jadwal" / editor jadwal.
export const JADWAL_KERJA = [
  { id: "hafalan", waktuMulai: "05:00", waktuSelesai: "05:30", label: "📖 Hafalan Qur'an", unit: "30 menit" },
  { id: "olahraga", waktuMulai: "05:30", waktuSelesai: "06:30", label: "🏃 Olahraga", unit: "60 menit" },
  { id: "persiapan", waktuMulai: "06:30", waktuSelesai: "07:30", label: "🚿 Persiapan, sarapan, subuh", unit: "60 menit" },
  { id: "perjalanan_pagi", waktuMulai: "07:30", waktuSelesai: "09:00", label: "🚗 Perjalanan ke kantor", unit: "90 menit" },
  { id: "kerja_pagi", waktuMulai: "09:00", waktuSelesai: "12:00", label: "💼 Kerja (R&D)", unit: "3 jam" },
  { id: "dzuhur", waktuMulai: "12:00", waktuSelesai: "13:00", label: "🕌 Dzuhur + makan siang", unit: "60 menit" },
  { id: "kerja_siang", waktuMulai: "13:00", waktuSelesai: "18:00", label: "💼 Kerja (R&D)", unit: "5 jam" },
  { id: "transisi", waktuMulai: "18:00", waktuSelesai: "20:30", label: "🏠 Perjalanan pulang, makan, mandi, isya", unit: "---" },
  { id: "bedah-buku", waktuMulai: "21:00", waktuSelesai: "21:55", label: "📚 Bedah Buku", unit: "10 halaman/sesi", hari: [1] },
  { id: "blender_solidworks", waktuMulai: "21:00", waktuSelesai: "21:55", label: "💻 Blender / SolidWorks", unit: "55 menit", hari: [2] },
  { id: "desain", waktuMulai: "21:00", waktuSelesai: "21:55", label: "🎨 Illustrator / Photoshop", unit: "55 menit", hari: [3] },
  { id: "mandarin", waktuMulai: "21:00", waktuSelesai: "21:55", label: "🌏 Belajar Bahasa", unit: "55 menit", hari: [4] },
  { id: "agama", waktuMulai: "21:00", waktuSelesai: "21:55", label: "🕌 Belajar Agama", unit: "55 menit", hari: [5] },
  { id: "bisnis", waktuMulai: "21:00", waktuSelesai: "21:55", label: "💼 Bisnis", unit: "55 menit", hari: [6] },
  { id: "youtube", waktuMulai: "21:55", waktuSelesai: "22:00", label: "🎬 YouTube Short", unit: "5 menit · lalu tidur" },
];

// ========== JADWAL MINGGU ==========
export const JADWAL_MINGGU = [
  { id: "olahraga_ringan", waktuMulai: "06:00", waktuSelesai: "07:30", label: "🏃 Olahraga ringan, sarapan", unit: "90 menit" },
  { id: "recovery", waktuMulai: "07:30", waktuSelesai: "12:00", label: "🧘 Recovery / healing", unit: "4.5 jam" },
  { id: "makan_siang", waktuMulai: "12:00", waktuSelesai: "13:00", label: "🍽️ Makan siang", unit: "60 menit" },
  { id: "bisnis_youtube", waktuMulai: "13:00", waktuSelesai: "17:00", label: "💼 Bisnis + produksi YouTube", unit: "4 jam" },
  { id: "santai", waktuMulai: "17:00", waktuSelesai: "18:00", label: "☕ Waktu santai", unit: "60 menit" },
  { id: "transisi_minggu", waktuMulai: "18:00", waktuSelesai: "20:30", label: "🏠 Makan, mandi, isya, istirahat", unit: "---" },
  { id: "review_keuangan", waktuMulai: "20:30", waktuSelesai: "21:00", label: "💰 Review keuangan + murajaah", unit: "30 menit" },
  { id: "refleksi", waktuMulai: "21:00", waktuSelesai: "21:30", label: "📝 Refleksi & perencanaan minggu depan", unit: "30 menit" },
  { id: "tidur_minggu", waktuMulai: "21:30", waktuSelesai: "22:00", label: "😴 Waktu pribadi, tidur", unit: "30 menit" },
];

// ========== TEMPLATE DEFAULT ==========
// Versi 4: Hafalan Qur'an kembali ke pagi (05:00--05:30), sebelum olahraga.
// Migrasi juga merapikan olahraga pagi yang bertabrakan dengan jam hafalan.
export const JADWAL_VERSI = 4;

const JAM_HAFALAN = { mulai: "05:00", selesai: "05:30" };

function menitDariJam(jam) {
  const cocok = String(jam || "").trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (!cocok) return null;
  return Number(cocok[1]) * 60 + Number(cocok[2]);
}

function rentangItem(item) {
  const teks = String(item?.jam || item?.waktu || "");
  const cocok = teks.match(
    /([01]?\d|2[0-3]):([0-5]\d)\s*(?:--|-|–|—)\s*([01]?\d|2[0-3]):([0-5]\d)/
  );
  const mulai = cocok ? `${cocok[1]}:${cocok[2]}` : item?.jamMulai || item?.waktuMulai || "";
  const selesai = cocok ? `${cocok[3]}:${cocok[4]}` : item?.jamSelesai || item?.waktuSelesai || "";
  const a = menitDariJam(mulai);
  let b = menitDariJam(selesai);
  if (a === null || b === null) return null;
  if (b <= a) b += 1440;
  return { mulai: a, akhir: b };
}

function hariItem(item, hariBawaan) {
  if (Array.isArray(item?.hari) && item.hari.length > 0) {
    return item.hari.map((h) => Number(h)).filter((h) => !Number.isNaN(h));
  }
  return hariBawaan;
}

function hariBeririsan(a, b) {
  return a.some((h) => b.includes(h));
}

// ========== CEK JADWAL YANG TABRAKAN ==========
// Dipakai web (peringatan di jadwal) dan bisa dipakai fitur lain. Dua item
// dianggap tabrakan kalau jamnya tumpang tindih dan harinya beririsan.
export function cariBentrokJadwal(daftar = [], opsi = {}) {
  const hariBawaan = Array.isArray(opsi.hariBawaan) ? opsi.hariBawaan : [1, 2, 3, 4, 5, 6];
  const item = (daftar || [])
    .map((jadwal) => {
      const rentang = rentangItem(jadwal);
      if (!rentang) return null;
      return { ...rentang, item: jadwal, hari: hariItem(jadwal, hariBawaan) };
    })
    .filter(Boolean);

  const hasil = [];
  for (let i = 0; i < item.length; i += 1) {
    for (let j = i + 1; j < item.length; j += 1) {
      const a = item[i];
      const b = item[j];
      if (!hariBeririsan(a.hari, b.hari)) continue;
      if (a.mulai < b.akhir && b.mulai < a.akhir) {
        hasil.push({ a: a.item, b: b.item });
      }
    }
  }
  return hasil;
}

function itemHafalanQuran(item) {
  return item?.id === "hafalan" || /hafalan\s*qur/i.test(String(item?.label || ""));
}

function jamHafalanPagi(item) {
  return {
    ...item,
    waktuMulai: JAM_HAFALAN.mulai,
    waktuSelesai: JAM_HAFALAN.selesai,
    jamMulai: JAM_HAFALAN.mulai,
    jamSelesai: JAM_HAFALAN.selesai,
    waktu: `${JAM_HAFALAN.mulai} - ${JAM_HAFALAN.selesai}`,
    jam: `${JAM_HAFALAN.mulai} - ${JAM_HAFALAN.selesai}`,
  };
}

// Hafalan 05:00--05:30 tidak boleh bertabrakan dengan olahraga pagi. Kalau
// olahraga user masih mulai sebelum 05:30, geser ke 05:30--06:30.
function rapikanBentrokHafalan(kerja) {
  const hafalan = kerja.find(itemHafalanQuran);
  if (!hafalan) return kerja;

  const a = menitDariJam(JAM_HAFALAN.mulai);
  const b = menitDariJam(JAM_HAFALAN.selesai);
  const hariHafalan = hariItem(hafalan, [1, 2, 3, 4, 5, 6]);

  return kerja.map((item) => {
    if (item === hafalan) return item;
    const rentang = rentangItem(item);
    if (!rentang) return item;
    if (!hariBeririsan(hariHafalan, hariItem(item, [1, 2, 3, 4, 5, 6]))) return item;
    if (rentang.mulai >= b || rentang.akhir <= a) return item;
    if (item.id !== "olahraga") return item;

    return {
      ...item,
      waktuMulai: "05:30",
      waktuSelesai: "06:30",
      jamMulai: "05:30",
      jamSelesai: "06:30",
      waktu: "05:30 - 06:30",
      jam: "05:30 - 06:30",
    };
  });
}

export const DEFAULT_JADWAL = {
  versi: JADWAL_VERSI,
  kerja: JADWAL_KERJA,
  minggu: JADWAL_MINGGU,
};

// ========== JADWAL AKUN BARU ==========
// Dipakai hanya saat akun baru pertama kali membuka dashboard. Netral, tanpa
// rutinitas pribadi pemilik. Akun lama tetap memakai DEFAULT_JADWAL di atas.
export const JADWAL_BARU_KERJA = [
  { id: "kerja_pagi", waktuMulai: "08:00", waktuSelesai: "12:00", label: "Kerja", unit: "4 jam" },
  { id: "istirahat", waktuMulai: "12:00", waktuSelesai: "13:00", label: "Istirahat dan makan", unit: "60 menit" },
  { id: "kerja_siang", waktuMulai: "13:00", waktuSelesai: "17:00", label: "Kerja", unit: "4 jam" },
  { id: "pribadi", waktuMulai: "17:00", waktuSelesai: "22:00", label: "Waktu pribadi", unit: "5 jam" },
];

export const JADWAL_BARU_MINGGU = [
  { id: "istirahat_minggu", waktuMulai: "08:00", waktuSelesai: "12:00", label: "Istirahat", unit: "4 jam" },
  { id: "pribadi_minggu", waktuMulai: "13:00", waktuSelesai: "22:00", label: "Waktu pribadi", unit: "9 jam" },
];

export const DEFAULT_JADWAL_BARU = {
  versi: JADWAL_VERSI,
  kerja: JADWAL_BARU_KERJA,
  minggu: JADWAL_BARU_MINGGU,
};

// Item bawaan lama. Saat migrasi, item custom di luar daftar ini tetap
// dipertahankan supaya jadwal buatan user nggak hilang.
const ID_JADWAL_LAMA = new Set([
  "olahraga",
  "persiapan",
  "perjalanan_pagi",
  "bedah-buku",
  "npd",
  "blender_solidworks",
  "desain",
  "dzuhur",
  "kerja",
  "transisi",
  "bisnis",
  "hafalan",
  "mandarin",
  "teknik",
  "fikih",
  "keuangan",
  "youtube",
  "tidur",
]);

function gabungJadwalBaru(jadwalLama) {
  const idBaru = new Set(DEFAULT_JADWAL.kerja.map((item) => item.id));
  const tambahan = (jadwalLama?.kerja || []).filter(
    (item) =>
      item?.id &&
      !ID_JADWAL_LAMA.has(item.id) &&
      !idBaru.has(item.id)
  );
  return {
    ...DEFAULT_JADWAL,
    kerja: [...DEFAULT_JADWAL.kerja, ...tambahan],
    minggu: Array.isArray(jadwalLama?.minggu)
      ? jadwalLama.minggu
      : DEFAULT_JADWAL.minggu,
  };
}

// Deteksi jadwal lama yang masih mencampur blok studi. Perubahan jam tidak
// menghalangi migrasi; item custom di luar daftar lama tetap dipertahankan.
export function isJadwalLamaDefault(jadwal) {
  if (!jadwal || !Array.isArray(jadwal.kerja)) return false;

  const ids = new Set(jadwal.kerja.map((item) => item?.id).filter(Boolean));

  // Jadwal baru sudah punya penanda ini. Jangan dimigrasi ulang.
  if (ids.has("kerja_pagi") && ids.has("agama")) return false;

  // Jadwal lama yang masih mencampur banyak blok studi di hari kerja.
  // Sengaja tidak mengecek jam saja: user sering sudah pernah menggeser
  // jamnya sendiri, dan itu tetap harus dipecah ke template baru.
  const blokStudiLama = [
    "bedah-buku",
    "npd",
    "blender_solidworks",
    "desain",
    "mandarin",
    "teknik",
    "fikih",
  ].filter((id) => ids.has(id));

  return blokStudiLama.length >= 3;
}

// Dipakai web + Telegram. Jadwal lama bawaan otomatis pindah ke jadwal baru;
// jadwal custom tetap dipakai.
export function normalisasiJadwal(jadwalUser, versi = 0, fallback = DEFAULT_JADWAL) {
  if (
    !jadwalUser ||
    !Array.isArray(jadwalUser.kerja) ||
    !Array.isArray(jadwalUser.minggu)
  ) {
    return fallback;
  }

  // Versi yang tersimpan di dokumen jadwal lebih dipercaya daripada versi
  // global, supaya jadwal lama tetap dimigrasi walau field jadwalVersi sudah
  // terlanjur naik.
  const versiTersimpan = Number(jadwalUser.versi);
  const versiAngka = Number.isFinite(versiTersimpan) && versiTersimpan > 0
    ? versiTersimpan
    : Number(versi ?? 0);
  if (versiAngka >= JADWAL_VERSI) return jadwalUser;

  let hasil = isJadwalLamaDefault(jadwalUser) ? gabungJadwalBaru(jadwalUser) : jadwalUser;
  if (Array.isArray(hasil?.kerja)) {
    const kerja = hasil.kerja.map((item) => (itemHafalanQuran(item) ? jamHafalanPagi(item) : item));
    hasil = { ...hasil, kerja: rapikanBentrokHafalan(kerja), versi: JADWAL_VERSI };
  } else {
    hasil = { ...hasil, versi: JADWAL_VERSI };
  }
  return hasil;
}

// ========== MAPPING JADWAL → SUMBER DATA (Deteksi Otomatis) ==========
// 3 lapis deteksi:
//   Lapis 1: toolIds (paling spesifik)
//   Lapis 2: kategoriIds / subKategoriIds
//   Lapis 3: fallback (sumber generic)
//
// Field:
//   sumber: nama field di Firestore user doc
//   tanggalField: nama field yang nyimpen tanggal (default: tanggal)
//   toolIds: array ID tool dari belajarLogHarian yang memicu
//   kategoriIds: array ID kategori (lapis 2)
//   subKategoriIds: array ID sub-kategori (lapis 2)
//   labels: mapping toolId → label display
//   warnas: mapping toolId → warna (id dari WARNA_OPTIONS)
//   manual: kalau ada, user bisa override manual
//   nested: true kalau datanya nested (contoh: bedahBuku.buku[].progressHarian)

export const MAPPING_JADWAL_OTOMATIS = {
  olahraga: {
    sumber: "olahraga",
    field: "harian",           // olahraga.harian[tanggal] ada data
    cekTanggal: true,
  },

  "bedah-buku": {
    sumber: "bedahBuku",
    nested: "buku",
    field: "progressHarian",   // bedahBuku.buku[].progressHarian[tanggal]
    cekTanggal: true,
    mingguan: true,            // satu sesi per minggu; cek seluruh minggu
  },

  blender_solidworks: {
    sumber: "belajarLogHarian",
    toolIds: ["blender", "solidworks"],
    labels: { blender: "Blender", solidworks: "SolidWorks" },
    warnas: { blender: "orange", solidworks: "teal" },
    manual: ["Blender", "SolidWorks"],
  },

  desain: {
    sumber: "belajarLogHarian",
    toolIds: ["illustrator", "photoshop"],
    labels: { illustrator: "Illustrator", photoshop: "Photoshop" },
    warnas: { illustrator: "purple", photoshop: "pink" },
    manual: ["Illustrator", "Photoshop"],
  },

  kerja: {
    sumber: "pekerjaan",
    nested: "brands[].kegiatan",
    cekTanggal: true,
  },

  kerja_pagi: {
    sumber: "pekerjaan",
    nested: "brands[].kegiatan",
    cekTanggal: true,
  },

  kerja_siang: {
    sumber: "pekerjaan",
    nested: "brands[].kegiatan",
    cekTanggal: true,
  },

  bisnis: {
    sumber: "bisnisBrands",
    nested: "kegiatan",
    cekTanggal: true,
  },

  hafalan: {
    sumber: "hafalanMembaca",
    cekTanggal: true,
  },

  mandarin: {
    sumber: "belajarLogHarian",
    toolIds: ["hsk_1", "everydaychinese_101days"],
    labels: { hsk_1: "HSK 1", everydaychinese_101days: "EverydayChinese" },
    warnas: { hsk_1: "blue", everydaychinese_101days: "blue" },
    kategoriIds: ["bahasa"],  // fallback
  },

  teknik: {
    sumber: "belajarLogHarian",
    kategoriIds: ["review_mesin"],
    warnas: { _default: "teal" },
  },

  fikih: {
    sumber: "belajarLogHarian",
    subKategoriIds: ["fiqih"],
    warnas: { _default: "green" },
  },

  agama: {
    sumber: "belajarLogHarian",
    kategoriIds: ["agama"],
    subKategoriIds: ["fiqih"],
    warnas: { _default: "green" },
  },

  keuangan: {
    sumber: "keuanganTransaksi",
    cekTanggal: true,
  },

  youtube: {
    sumber: "youtube_logs",
    fieldTanggal: "tanggal",
    cekTanggal: true,
  },
};

// ========== HELPER: FORMAT WAKTU ==========
export function formatWaktu(mulai, selesai) {
  return `${mulai} -- ${selesai}`;
}

// ========== HELPER: AMBIL JADWAL UNTUK TANGGAL ==========
export function getJadwalUntukTanggal(jadwalUser, dateStr) {
  const date = parseTanggalLokal(dateStr) || new Date();
  const day = date.getDay();

  const jadwalSumber = normalisasiJadwal(jadwalUser);

  if (day === 0) {
    return {
      jadwal: jadwalSumber.minggu || JADWAL_MINGGU,
      hari: "Minggu",
      dayIndex: 0,
    };
  }

  const jadwal = (jadwalSumber.kerja || JADWAL_KERJA).filter((item) => {
    if (Array.isArray(item.hari) && !item.hari.map((h) => Number(h)).includes(day)) return false;
    return true;
  });

  const namaHari = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  return { jadwal, hari: namaHari[day], dayIndex: day };
}

// ========== HELPER: CEK HARI INI ==========
export function isHariIni(dateStr) {
  const today = getTanggalHariIniLokal();
  return dateStr === today;
}

// ========== HELPER: TAMBAH HARI ==========
export function tambahHari(dateStr, jumlah) {
  const d = parseTanggalLokal(dateStr);
  if (!d) return dateStr;
  d.setDate(d.getDate() + jumlah);
  return formatTanggalLokal(d);
}

// ========== HELPER: FORMAT TANGGAL PANJANG ==========
export function formatTanggalPanjang(dateStr) {
  return new Date(dateStr).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// ========== HELPER: KUNCI MINGGU (SENIN) ==========
// Dipakai kegiatan yang dijadwalkan sekali per minggu (mis. Bedah Buku).
export function kunciMinggu(dateStr) {
  const d = parseTanggalLokal(dateStr);
  if (!d) return "";
  const hari = d.getDay();
  const selisih = d.getDate() - hari + (hari === 0 ? -6 : 1);
  return formatTanggalLokal(new Date(d.getFullYear(), d.getMonth(), selisih));
}

// ========== DETEKSI OTOMATIS JADWAL ==========
// Fungsi: cek apakah jadwal item ini auto-selesai berdasarkan data Firestore
// Return: { auto: true/false, sumberTool: "blender"/null, label: "Blender", warna: "orange" }

export function deteksiJadwalOtomatis(jadwalId, tanggal, userData) {
  const mapping = MAPPING_JADWAL_OTOMATIS[jadwalId];
  if (!mapping || !userData) return { auto: false };

  const sumber = userData[mapping.sumber];
  if (!sumber) return { auto: false };

  // Kegiatan mingguan: entri di hari lain dalam minggu yang sama tetap
  // dianggap selesai. Jadi Bedah Buku Senin nggak bunyi lagi kalau user
  // sudah membaca Selasa di minggu itu.
  if (mapping.mingguan) {
    const minggu = kunciMinggu(tanggal);
    if (mapping.nested === "buku" && Array.isArray(sumber.buku)) {
      for (const buku of sumber.buku) {
        const tanggalEntri = Object.keys(buku.progressHarian || {});
        if (tanggalEntri.some((t) => kunciMinggu(t) === minggu)) {
          return { auto: true, sumberTool: buku.id, label: null, warna: "blue" };
        }
      }
    }
  }

  // ========== LAPIS 1: TOOL IDs ==========
  if (mapping.toolIds && Array.isArray(mapping.toolIds)) {
    const logHariItu = sumber[tanggal];
    if (Array.isArray(logHariItu)) {
      // Cari log dengan toolId yang match
      const matchLogs = logHariItu.filter((log) =>
        mapping.toolIds.includes(log.toolId)
      );
      if (matchLogs.length > 0) {
        // Ambil yang terakhir (paling baru)
        const lastLog = matchLogs[matchLogs.length - 1];
        const toolId = lastLog.toolId;
        return {
          auto: true,
          sumberTool: toolId,
          label: mapping.labels?.[toolId] || toolId,
          warna: mapping.warnas?.[toolId] || "gray",
        };
      }
    }
  }

  // ========== LAPIS 2: KATEGORI / SUB-KATEGORI ==========
  if (mapping.kategoriIds && Array.isArray(mapping.kategoriIds)) {
    const logHariItu = sumber[tanggal];
    if (Array.isArray(logHariItu)) {
      const matchLogs = logHariItu.filter((log) =>
        mapping.kategoriIds.includes(log.kategoriId)
      );
      if (matchLogs.length > 0) {
        const lastLog = matchLogs[matchLogs.length - 1];
        return {
          auto: true,
          sumberTool: lastLog.kategoriId,
          label: null,
          warna: mapping.warnas?._default || "gray",
        };
      }
    }
  }

  if (mapping.subKategoriIds && Array.isArray(mapping.subKategoriIds)) {
    const logHariItu = sumber[tanggal];
    if (Array.isArray(logHariItu)) {
      const matchLogs = logHariItu.filter((log) =>
        mapping.subKategoriIds.includes(log.subKategoriId)
      );
      if (matchLogs.length > 0) {
        const lastLog = matchLogs[matchLogs.length - 1];
        return {
          auto: true,
          sumberTool: lastLog.subKategoriId,
          label: null,
          warna: mapping.warnas?._default || "gray",
        };
      }
    }
  }

  // ========== LAPIS 2.5: NESTED FIELDS ==========
  // Contoh: bedahBuku.buku[].progressHarian[tanggal]
  if (mapping.nested === "buku" && Array.isArray(sumber.buku)) {
    for (const buku of sumber.buku) {
      if (buku.progressHarian && buku.progressHarian[tanggal]) {
        return { auto: true, sumberTool: buku.id, label: null, warna: "blue" };
      }
    }
  }

  // Contoh: pekerjaan[].brands[].kegiatan[]
  if (mapping.nested === "brands[].kegiatan" && Array.isArray(sumber)) {
    for (const pt of sumber) {
      for (const brand of pt.brands || []) {
        for (const keg of brand.kegiatan || []) {
          if (keg.tanggal === tanggal) {
            return { auto: true, sumberTool: keg.id, label: null, warna: "indigo" };
          }
        }
      }
    }
  }

  // Contoh: bisnisBrands[].kegiatan[]
  if (mapping.nested === "kegiatan" && Array.isArray(sumber)) {
    for (const brand of sumber) {
      for (const keg of brand.kegiatan || []) {
        if (keg.tanggal === tanggal) {
          return { auto: true, sumberTool: keg.id, label: null, warna: "orange" };
        }
      }
    }
  }

  // ========== LAPIS 3: FALLBACK (field direct dengan tanggal) ==========
  if (mapping.cekTanggal && sumber[tanggal]) {
    return { auto: true, sumberTool: null, label: null, warna: "gray" };
  }

  // Special case: youtube_logs (array, bukan object dengan key tanggal)
  if (mapping.sumber === "youtube_logs" && Array.isArray(sumber)) {
    const logsHariItu = sumber.filter((l) => l.tanggal === tanggal);
    if (logsHariItu.length > 0) {
      return { auto: true, sumberTool: logsHariItu[0].id, label: null, warna: "red" };
    }
  }

  // Special case: olahraga.harian[tanggal]
  if (mapping.sumber === "olahraga" && sumber.harian && sumber.harian[tanggal]) {
    return { auto: true, sumberTool: null, label: null, warna: "green" };
  }

  // Special case: keuanganTransaksi[tanggal]
  if (mapping.sumber === "keuanganTransaksi" && sumber[tanggal]) {
    return { auto: true, sumberTool: null, label: null, warna: "yellow" };
  }

  // Special case: hafalanMembaca[tanggal]
  if (mapping.sumber === "hafalanMembaca" && sumber[tanggal]) {
    return { auto: true, sumberTool: null, label: null, warna: "green" };
  }

  return { auto: false };
}
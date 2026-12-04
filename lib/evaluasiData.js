// lib/evaluasiData.js

import { formatTanggalLokal, parseTanggalLokal } from "./tanggalLokal.js";
import {
  DEFAULT_TUJUAN_KUNJUNGAN,
  formatRupiah,
  getLabelProgressKunjungan,
  getLabelStatusKunjungan,
  getProgressKunjungan,
  getStatusKunjungan,
  normalisasiPenawaran,
} from "./vendorData.js";

// ========== FIELD EVALUASI KINERJA DEFAULT ==========
// User bisa tambah/hapus/edit ini nanti.
// Setiap field punya: id, label, tipe ("text" | "long" | "score")

export const DEFAULT_FIELD_EVALUASI = [
  { id: "efektivitas", label: "🎯 Efektivitas", tipe: "long" },
  { id: "efisiensi", label: "⚡ Efisiensi", tipe: "long" },
  { id: "kendala", label: "🚧 Kendala", tipe: "long" },
  { id: "solusi", label: "💡 Solusi", tipe: "long" },
  { id: "energi", label: "🔋 Energi (1-10)", tipe: "score" },
  { id: "mood", label: "😊 Mood", tipe: "text" },
  { id: "catatanBebas", label: "📝 Catatan Bebas", tipe: "long" },
];

// ========== FIELD EVALUASI VENDOR DEFAULT ==========
// Field evaluasi vendor, bisa tambah/edit/hapus.

export const DEFAULT_FIELD_EVALUASI_VENDOR = [
  { id: "kualitasProduk", label: "⭐ Kualitas Produk", tipe: "long" },
  { id: "ketepatanWaktu", label: "⏱️ Ketepatan Waktu", tipe: "long" },
  { id: "hargaHpp", label: "💰 Harga / HPP", tipe: "long" },
  { id: "komunikasi", label: "📞 Komunikasi", tipe: "long" },
  { id: "pengiriman", label: "🚚 Pengiriman", tipe: "long" },
  { id: "catatanBebasVendor", label: "📝 Catatan Bebas", tipe: "long" },
];

// ========== PERIODE EVALUASI DEFAULT ==========

export const DEFAULT_PERIODE_EVALUASI = [
  { id: "bulanan", label: "📆 Bulanan", tipe: "bulanan" },
  { id: "triwulan", label: "📅 Triwulan", tipe: "triwulan" },
  { id: "semester", label: "📆 Semester", tipe: "semester" },
  { id: "tahunan", label: "📅 Tahunan", tipe: "tahunan" },
];

// ========== TIPE FIELD ==========

export const TIPE_FIELD = [
  { id: "text", label: "✏️ Pendek (1 baris)" },
  { id: "long", label: "📝 Panjang (textarea)" },
  { id: "score", label: "🔢 Skor (1-10)" },
];

// ========== HELPER: GENERATE ID ==========

export function generateId(prefix = "id") {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
}

// ========== HELPER: FORMAT TANGGAL ==========

export function formatTanggalPanjang(dateStr) {
  if (!dateStr) return "-";
  // parseTanggalLokal: "2026-11-10" jangan dibaca UTC (bisa geser 1 hari di WIB).
  const d = parseTanggalLokal(dateStr);
  if (!d) return "-";
  return d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatTanggalPendek(dateStr) {
  if (!dateStr) return "-";
  const d = parseTanggalLokal(dateStr);
  if (!d) return "-";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// ========== HELPER: TAMBAH HARI ==========

export function tambahHari(dateStr, jumlah) {
  const d = parseTanggalLokal(dateStr);
  if (!d) return "";
  d.setDate(d.getDate() + jumlah);
  return formatTanggalLokal(d);
}

// ========== HELPER: GET PERIODE RANGE ==========
// Return: { key, periodeMulai, periodeSelesai, label }

export function getPeriodeRange(tipe, dateStr, customDef = null) {
  if (!dateStr) return null;
  const date = parseTanggalLokal(dateStr);
  if (!date) return null;

  // ===== BULANAN =====
  if (tipe === "bulanan") {
    const year = date.getFullYear();
    const month = date.getMonth();
    const mulai = formatTanggalLokal(new Date(year, month, 1));
    const selesai = formatTanggalLokal(new Date(year, month + 1, 0));
    const namaBulan = new Date(year, month, 1).toLocaleDateString("id-ID", {
      month: "long",
    });
    return {
      key: `${year}-${String(month + 1).padStart(2, "0")}`,
      periodeMulai: mulai,
      periodeSelesai: selesai,
      label: `${namaBulan} ${year}`,
      tipe: "bulanan",
    };
  }

  // ===== TRIWULAN =====
  if (tipe === "triwulan") {
    const year = date.getFullYear();
    const month = date.getMonth();
    const q = Math.floor(month / 3) + 1;
    const startMonth = (q - 1) * 3;
    const mulai = formatTanggalLokal(new Date(year, startMonth, 1));
    const selesai = formatTanggalLokal(new Date(year, startMonth + 3, 0));
    return {
      key: `${year}-Q${q}`,
      periodeMulai: mulai,
      periodeSelesai: selesai,
      label: `Q${q} ${year}`,
      tipe: "triwulan",
    };
  }

  // ===== SEMESTER =====
  if (tipe === "semester") {
    const year = date.getFullYear();
    const month = date.getMonth();
    const s = month < 6 ? 1 : 2;
    const startMonth = s === 1 ? 0 : 6;
    const mulai = formatTanggalLokal(new Date(year, startMonth, 1));
    const selesai = formatTanggalLokal(new Date(year, startMonth + 6, 0));
    return {
      key: `${year}-S${s}`,
      periodeMulai: mulai,
      periodeSelesai: selesai,
      label: `Semester ${s} ${year}`,
      tipe: "semester",
    };
  }

  // ===== TAHUNAN =====
  if (tipe === "tahunan") {
    const year = date.getFullYear();
    return {
      key: `${year}`,
      periodeMulai: `${year}-01-01`,
      periodeSelesai: `${year}-12-31`,
      label: `Tahun ${year}`,
      tipe: "tahunan",
    };
  }

  // ===== CUSTOM =====
  if (tipe === "custom" && customDef) {
    return {
      key: customDef.id,
      periodeMulai: customDef.customStart,
      periodeSelesai: customDef.customEnd,
      label: customDef.label,
      tipe: "custom",
    };
  }

  return null;
}

// ========== HELPER: NORMALISASI DATA EVALUASI ==========
// Data lama (single object `fields`) dan data Telegram lama (key YYYY-MM
// untuk semua periode) dimigrasikan ke skema web: key range yang benar +
// array `reports`.

function ringkasanDariFields(fields) {
  if (!fields) return "";
  if (fields.ringkasan) return fields.ringkasan;
  const parts = [];
  if (fields.efektivitas) parts.push(`Efektivitas: ${fields.efektivitas}`);
  if (fields.efisiensi) parts.push(`Efisiensi: ${fields.efisiensi}`);
  if (fields.energi) parts.push(`Energi: ${fields.energi}/10`);
  if (fields.mood) parts.push(`Mood: ${fields.mood}`);
  if (fields.catatanBebas) parts.push(fields.catatanBebas);
  return parts.join("\n");
}

export function normalizeEvaluasiData(evaluasiData) {
  if (!evaluasiData || typeof evaluasiData !== "object") return {};

  const hasil = {};
  const tipeValid = ["bulanan", "triwulan", "semester", "tahunan"];

  Object.entries(evaluasiData).forEach(([tipe, entries]) => {
    if (!entries || typeof entries !== "object") return;

    const target = {};
    Object.entries(entries).forEach(([key, entry]) => {
      if (!entry || typeof entry !== "object") return;

      let kunci = key;
      let item = { ...entry };
      const basis =
        entry.periodeMulai ||
        entry.tanggal ||
        (key.length === 10 ? key : key.length === 7 ? `${key}-01` : null);
      const tanggalLaporan = entry.periodeMulai || entry.tanggal || basis || "";

      if (tipeValid.includes(tipe) && basis) {
        const range = getPeriodeRange(tipe, basis);
        if (range) {
          kunci = range.key;
          // Range kanonik menang biar data Telegram lama (yang nyimpen
          // tanggal acuan sebagai periodeMulai) nggak bikin label aneh.
          item = {
            ...item,
            ...range,
            reports: item.reports,
            fields: item.fields,
            updatedAt: item.updatedAt,
          };
        }
      }

      if (!Array.isArray(item.reports) && item.fields) {
        item.reports = [
          {
            tanggal: tanggalLaporan,
            ringkasan: ringkasanDariFields(item.fields),
            kendala: item.fields.kendala || "",
            solusi: item.fields.solusi || "",
            gdriveUrl: item.gdriveUrl || "",
          },
        ];
      }

      if (target[kunci]) {
        target[kunci] = {
          ...target[kunci],
          ...item,
          reports: [...(target[kunci].reports || []), ...(item.reports || [])],
          updatedAt: item.updatedAt || target[kunci].updatedAt,
        };
      } else {
        target[kunci] = item;
      }
    });

    hasil[tipe] = target;
  });

  return hasil;
}

// ========== HELPER: GET MINGGU RANGE ==========
// Return: { mingguKe, tahun, tanggalMulai (Senin), tanggalSelesai
// (Minggu), label }

export function getMingguRange(dateStr) {
  const date = parseTanggalLokal(dateStr);
  if (!date) {
    return { mingguKe: 0, tahun: 0, tanggalMulai: "", tanggalSelesai: "", label: "-" };
  }
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  const senin = new Date(date.setDate(diff));
  senin.setHours(0, 0, 0, 0);
  const minggu = new Date(senin);
  minggu.setDate(senin.getDate() + 6);

  const tanggalMulai = formatTanggalLokal(senin);
  const tanggalSelesai = formatTanggalLokal(minggu);

  const target = new Date(senin.valueOf());
  const dayNr = (senin.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNr + 3);
  const firstThursday = target.valueOf();
  target.setMonth(0, 1);
  if (target.getDay() !== 4) {
    target.setMonth(0, 1 + ((4 - target.getDay() + 7) % 7));
  }
  const mingguKe = 1 + Math.ceil((firstThursday - target) / 604800000);

  return {
    mingguKe,
    tahun: senin.getFullYear(),
    tanggalMulai,
    tanggalSelesai,
    label: `Minggu ${mingguKe} (${formatTanggalPendek(
      tanggalMulai
    )} -- ${formatTanggalPendek(tanggalSelesai)})`,
  };
}

// ========== HELPER: VALIDASI SCORE ==========

export function clampScore(val) {
  const num = parseInt(val);
  if (isNaN(num)) return 0;
  return Math.max(1, Math.min(10, num));
}

// ========== HELPER: AUTO-GENERATE SUMMARY DARI LAPORAN ==========
// Ambil semua laporan (harian, mingguan, bulanan) yang ada di
// periode tertentu, gabungin jadi teks summary.

export function autoGenerateSummaryFromLaporan(
  laporanData,
  periodeMulai,
  periodeSelesai
) {
  if (!laporanData) return "Belum ada laporan di periode ini.";

  const parts = [];

  // ===== LAPORAN HARIAN =====
  const harian = laporanData.harian || {};
  const harianInRange = Object.values(harian).filter(
    (l) => l.tanggal >= periodeMulai && l.tanggal <= periodeSelesai
  );
  if (harianInRange.length > 0) {
    parts.push(`📋 Laporan Harian (${harianInRange.length} entri):`);
    harianInRange
      .slice()
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
      .forEach((l) => {
        const isi = (l.konten || "").replace(/\n/g, " ").substring(0, 120);
        parts.push(`  • ${formatTanggalPendek(l.tanggal)}: ${isi}...`);
      });
  }

  // ===== LAPORAN MINGGUAN =====
  const mingguan = laporanData.mingguan || {};
  const mingguanInRange = Object.values(mingguan).filter(
    (l) =>
      l.tanggalMulai >= periodeMulai && l.tanggalSelesai <= periodeSelesai
  );
  if (mingguanInRange.length > 0) {
    parts.push(`\n📅 Laporan Mingguan (${mingguanInRange.length} entri):`);
    mingguanInRange
      .slice()
      .sort((a, b) => a.tanggalMulai.localeCompare(b.tanggalMulai))
      .forEach((l) => {
        const isi = (l.konten || "").replace(/\n/g, " ").substring(0, 150);
        parts.push(`  • Minggu ${l.mingguKe}: ${isi}...`);
      });
  }

  // ===== LAPORAN BULANAN =====
  const bulanan = laporanData.bulanan || {};
  const bulananInRange = Object.values(bulanan).filter((l) => {
    const key = `${l.tahun}-${String(l.bulan).padStart(2, "0")}`;
    return key >= periodeMulai.substring(0, 7) && key <= periodeSelesai.substring(0, 7);
  });
  if (bulananInRange.length > 0) {
    parts.push(`\n📆 Laporan Bulanan (${bulananInRange.length} entri):`);
    bulananInRange.forEach((l) => {
      const isi = (l.konten || "").replace(/\n/g, " ").substring(0, 200);
      parts.push(`  • ${l.namaBulan} ${l.tahun}: ${isi}...`);
    });
  }

  if (parts.length === 0) {
    return "Belum ada laporan di periode ini.";
  }

  return parts.join("\n");
}

// ========== ANALISIS KUNJUNGAN VENDOR (BAHASA MANUSIA) ==========
// Auto-generate lama cuma nulis `on_track: 4x` dan `undefined: 3x`, jadi
// pembaca nggak tahu apa yang terjadi. Di sini setiap kunjungan dibaca:
// tujuan, status, progress, metode, tanggal, dan catatan — lalu disimpulkan
// penyebab delay-nya dari catatan yang benar-benar ditulis, bukan dikarang.

// Penyebab yang dikenali di catatan kunjungan. `pola` dibaca dari catatan,
// `aksi` dipakai sebagai saran perbaikan.
const POLA_PENYEBAB = [
  {
    id: "bahan",
    label: "ketersediaan bahan baku",
    pola: /bahan|material|stok|stock|mentah|pasokan|supply|kulit|kain|kayu|plat|besi|kertas|tinta/i,
    aksi: "minta vendor pegang stok minimum dan siapkan pemasok cadangan",
  },
  {
    id: "produksi",
    label: "kapasitas/waktu produksi",
    pola: /produksi|kapasitas|antri|antrian|mesin|alat|operator|tenaga kerja|pengerjaan|fabrikasi|jahit|cetak|proses|lembur|shift/i,
    aksi: "minta jadwal produksi tertulis dan siapkan vendor kedua saat kapasitas penuh",
  },
  {
    id: "pengiriman",
    label: "pengiriman/logistik",
    pola: /kirim|pengiriman|ekspedisi|kurir|logistik|macet|tol|ongkir|alamat|barang belum sampai/i,
    aksi: "kunci tanggal kirim di PO dan minta resi begitu barang jalan",
  },
  {
    id: "kualitas",
    label: "kualitas/cacat produk",
    pola: /kualitas|cacat|reject|rusak|defect|salah ukuran|tidak presisi|toleransi|retak|warna beda|gagal qc/i,
    aksi: "sepakati sampel standar dan lakukan cek kualitas sebelum barang dikirim",
  },
  {
    id: "harga",
    label: "harga/biaya",
    pola: /harga|hpp|mahal|kenaikan|biaya|negosiasi|diskon|budget/i,
    aksi: "kunci harga di PO dan minta rincian komponen biaya kalau ada kenaikan",
  },
  {
    id: "komunikasi",
    label: "komunikasi/respons lambat",
    pola: /komunikasi|respon|respons|balas|lambat|tidak ada kabar|susah dihubungi|tidak diangkat|wa|telepon|konfirmasi/i,
    aksi: "tunjuk satu PIC vendor dan sepakati batas balas maksimal 1x24 jam",
  },
  {
    id: "dokumen",
    label: "dokumen/administrasi",
    pola: /dokumen|surat|invoice|faktur|administrasi|kontrak|po|pajak|berkas/i,
    aksi: "minta dokumen dilengkapi sebelum pembayaran berikutnya",
  },
  {
    id: "cuaca",
    label: "cuaca/libur",
    pola: /hujan|cuaca|banjir|libur|tanggal merah|hari besar|lebaran|natal|tahun baru|musim/i,
    aksi: "tambah buffer 3–5 hari di jadwal untuk periode rawan",
  },
];

function bersihkanLabel(teks) {
  return String(teks || "")
    .replace(/^[^\p{L}\p{N}]+/u, "")
    .trim();
}

// Catatan ditampilkan utuh. Dulu dipotong pakai "…", hasilnya di PDF jadi
// kalimat menggantung yang kelihatan seperti teks rusak.
function rapikanCatatan(teks) {
  return String(teks || "").replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim();
}

// Emoji di label ("✅ Layak", "⏳ On Track") tidak perlu ikut ke kotak/PDF:
// di PDF hasilnya jadi karakter aneh. Teksnya saja yang dipakai.
function tanpaEmoji(teks) {
  return String(teks || "")
    .replace(/[^\p{L}\p{N}\s/()\-.,:]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Sebutan metode yang enak dibaca kalimat, bukan label emoji dari dropdown.
function sebutanMetode(metode) {
  if (metode === "offline") return "kunjungan langsung";
  if (metode === "wa") return "WhatsApp";
  if (metode === "gmeet") return "Google Meet";
  if (metode === "zoom") return "Zoom";
  return "komunikasi";
}

function labelTujuanLog(log, daftarTujuan) {
  const ketemu = (daftarTujuan || []).find((t) => t.id === log?.tujuanId);
  return bersihkanLabel(
    ketemu?.label || log?.tujuanLabel || log?.tujuanId || "kunjungan"
  );
}

function jarakHari(a, b) {
  const awal = parseTanggalLokal(a);
  const akhir = parseTanggalLokal(b);
  if (!awal || !akhir) return null;
  return Math.round((akhir - awal) / 86400000);
}

function hitungTemaPenyebab(logBermasalah) {
  const peta = new Map();
  let tanpaCatatan = 0;
  let tanpaTema = 0;

  (logBermasalah || []).forEach((log) => {
    const catatan = String(log?.catatan || "").trim();
    if (!catatan) {
      tanpaCatatan += 1;
      return;
    }
    const tema = POLA_PENYEBAB.find((t) => t.pola.test(catatan));
    if (!tema) {
      tanpaTema += 1;
      return;
    }
    const ada = peta.get(tema.id) || { ...tema, jumlah: 0, contoh: [] };
    ada.jumlah += 1;
    if (ada.contoh.length < 3) {
      ada.contoh.push({ tanggal: log.tanggal, catatan });
    }
    peta.set(tema.id, ada);
  });

  return {
    daftar: [...peta.values()].sort((a, b) => b.jumlah - a.jumlah),
    tanpaCatatan,
    tanpaTema,
  };
}

// Baca semua kunjungan vendor di satu periode jadi satu analisis terstruktur.
// Dipakai auto-generate evaluasi vendor DAN tab Insight Vendor supaya angka
// serta kesimpulannya selalu sama.
export function analisisKunjunganVendor(vendor, logMentah = [], opsi = {}) {
  const daftarTujuan = Array.isArray(opsi.tujuanList)
    ? opsi.tujuanList
    : DEFAULT_TUJUAN_KUNJUNGAN;

  const logs = (Array.isArray(logMentah) ? logMentah : [])
    .slice()
    .sort((a, b) =>
      String(a?.tanggal || "").localeCompare(String(b?.tanggal || ""))
    );

  const progress = { on_track: 0, delay: 0, selesai: 0, kosong: 0 };
  const status = { layak: 0, tidak_layak: 0, belum_diketahui: 0 };
  const metode = { offline: 0, online: 0 };
  const petaTujuan = new Map();
  let catatanKosong = 0;

  logs.forEach((log) => {
    const p = getProgressKunjungan(log);
    if (p && progress[p] !== undefined) progress[p] += 1;
    else progress.kosong += 1;

    const s = getStatusKunjungan(log) || "belum_diketahui";
    status[s] = (status[s] || 0) + 1;

    if (log.metode === "offline") metode.offline += 1;
    else metode.online += 1;

    const tujuan = labelTujuanLog(log, daftarTujuan);
    petaTujuan.set(tujuan, (petaTujuan.get(tujuan) || 0) + 1);

    if (!String(log.catatan || "").trim()) catatanKosong += 1;
  });

  const bermasalah = logs.filter(
    (log) =>
      getProgressKunjungan(log) === "delay" ||
      getStatusKunjungan(log) === "tidak_layak"
  );
  const delay = logs.filter((log) => getProgressKunjungan(log) === "delay");
  const tema = hitungTemaPenyebab(bermasalah);

  const nama = bersihkanLabel(vendor?.nama) || "Vendor ini";
  const total = logs.length;
  const pertama = logs[0] || null;
  const terakhir = logs[total - 1] || null;
  const rentangHari = pertama && terakhir ? jarakHari(pertama.tanggal, terakhir.tanggal) : null;
  const rataJeda =
    total > 1 && rentangHari !== null ? Math.max(0, Math.round(rentangHari / (total - 1))) : null;

  // ---- Kesimpulan: kenapa vendor ini dinilai begini ----
  const bagian = [];
  if (total === 0) {
    bagian.push(`Belum ada kunjungan ke ${nama} di periode ini, jadi belum ada yang bisa dinilai.`);
  } else if (bermasalah.length === 0) {
    bagian.push(
      `${nama} tidak punya kunjungan delay atau bermasalah di periode ini (${total} kunjungan: ${progress.on_track} on track, ${progress.selesai} selesai, ${progress.kosong} tanpa keterangan progress).`
    );
  } else {
    const persen = Math.round((bermasalah.length / total) * 100);
    bagian.push(
      `${nama} tercatat delay/masalah di ${bermasalah.length} dari ${total} kunjungan (${persen}%).`
    );
    const utama = tema.daftar[0];
    if (utama) {
      const contoh = utama.contoh[0];
      bagian.push(
        `Penyebab paling sering: ${utama.label} (${utama.jumlah} kunjungan, contoh ${formatTanggalPendek(contoh.tanggal)}).`
      );
    } else if (tema.tanpaCatatan === bermasalah.length) {
      bagian.push(
        "Catatan kunjungan belum menjelaskan penyebabnya, jadi penyebab delay belum bisa disimpulkan."
      );
    } else {
      bagian.push(
        "Catatan yang ada belum menunjukkan pola penyebab yang sama, jadi penyebabnya berbeda-beda tiap kunjungan."
      );
    }
    if (tema.daftar[1]) {
      bagian.push(`Penyebab lain yang muncul: ${tema.daftar[1].label} (${tema.daftar[1].jumlah} kunjungan).`);
    }
  }

  // ---- Solusi: satu langkah konkret, bukan kalimat umum ----
  let solusi = "";
  if (total === 0) {
    solusi = "Lakukan kunjungan pertama dulu supaya evaluasi ini ada isinya.";
  } else if (bermasalah.length === 0) {
    solusi = `Pertahankan pola kunjungan ke ${nama} dan cek progres berikutnya sebelum target selesai.`;
  } else {
    const utama = tema.daftar[0];
    solusi = utama
      ? `Fokus perbaikan: ${utama.aksi}. Minta ${nama} menyampaikan tanggal perbaikan dan buktinya di kunjungan berikutnya.`
      : `Isi catatan penyebab di setiap kunjungan delay, lalu sepakati tanggal perbaikan dengan ${nama}.`;
    if (delay.length >= 2 && utama) {
      solusi += " Kalau delay yang sama terulang di periode berikutnya, siapkan vendor cadangan.";
    }
  }

  return {
    vendor,
    logs,
    total,
    progress,
    status,
    metode,
    perTujuan: [...petaTujuan.entries()].map(([label, jumlah]) => ({ label, jumlah })),
    bermasalah,
    delay,
    tema,
    catatanKosong,
    pertama,
    terakhir,
    rataJeda,
    kesimpulan: bagian.join(" "),
    solusi,
  };
}

function teksKualitas(a, daftarTujuan) {
  if (a.total === 0) return "Belum ada kunjungan di periode ini, jadi kualitas produk belum bisa dinilai.";
  const baris = [
    `Dari ${a.total} kunjungan: ${a.status.layak} dinilai layak, ${a.status.tidak_layak} tidak layak, ${a.status.belum_diketahui} belum dinilai.`,
  ];
  const catatanKualitas = a.logs.filter((log) =>
    /kualitas|cacat|reject|rusak|defect|ukuran|presisi|toleransi|sampel|sample|qc/i.test(log.catatan || "")
  );
  if (catatanKualitas.length > 0) {
    baris.push("Catatan yang menyebut kualitas:");
    catatanKualitas.slice(-3).forEach((log) => {
      baris.push(
        `• ${formatTanggalPendek(log.tanggal)} (${labelTujuanLog(log, daftarTujuan)}): ${rapikanCatatan(log.catatan)}`
      );
    });
  } else {
    baris.push("Belum ada catatan khusus soal kualitas produk di periode ini.");
  }
  return baris.join("\n");
}

function teksKetepatanWaktu(a, daftarTujuan) {
  if (a.total === 0) return "Belum ada kunjungan di periode ini, jadi ketepatan waktu belum bisa dinilai.";
  const baris = [
    `${a.progress.on_track} kunjungan on track, ${a.progress.delay} delay, ${a.progress.selesai} selesai${a.progress.kosong ? `, ${a.progress.kosong} tanpa keterangan progress` : ""}.`,
  ];
  if (a.delay.length > 0) {
    baris.push("Kunjungan yang delay:");
    a.delay.slice(-4).forEach((log) => {
      baris.push(
        `• ${formatTanggalPendek(log.tanggal)} (${labelTujuanLog(log, daftarTujuan)}): ${log.catatan ? rapikanCatatan(log.catatan) : "catatan penyebab belum diisi"}`
      );
    });
  }
  baris.push(`Kesimpulan: ${a.kesimpulan}`);
  return baris.join("\n");
}

function teksHarga(a, vendor, daftarTujuan) {
  const penawaran = normalisasiPenawaran(vendor);
  const baris = [
    penawaran.length > 0
      ? `Penawaran yang tercatat di profil vendor: ${penawaran
          .map((p) => `${p.nama ? `${p.nama}: ` : ""}${p.moqNilai > 0 ? `MOQ ${p.moqNilai} ${p.moqSatuan}` : "MOQ belum diisi"}${p.harga > 0 ? `, ${formatRupiah(p.harga)}` : ", harga belum diisi"}`)
          .join("; ")}.`
      : "Belum ada MOQ/harga di profil vendor, jadi perbandingan harga belum bisa dihitung.",
  ];
  const soalHarga = a.logs.filter(
    (log) =>
      /negosiasi|harga/i.test(labelTujuanLog(log, daftarTujuan)) ||
      /harga|hpp|biaya|diskon|mahal|naik/i.test(log.catatan || "")
  );
  if (soalHarga.length > 0) {
    baris.push(`Pembahasan harga muncul di ${soalHarga.length} kunjungan:`);
    soalHarga.slice(-3).forEach((log) => {
      baris.push(`• ${formatTanggalPendek(log.tanggal)}: ${rapikanCatatan(log.catatan) || labelTujuanLog(log, daftarTujuan)}`);
    });
  } else {
    baris.push("Belum ada kunjungan negosiasi harga di periode ini.");
  }
  return baris.join("\n");
}

function teksKomunikasi(a, daftarTujuan) {
  if (a.total === 0) return "Belum ada komunikasi tercatat di periode ini.";
  const baris = [
    `${a.metode.offline} kunjungan langsung dan ${a.metode.online} komunikasi online (WA/Meet/Zoom).`,
    `${a.catatanKosong} dari ${a.total} kunjungan belum diberi catatan hasil.`,
  ];
  if (a.catatanKosong === 0) {
    baris[1] = "Semua kunjungan sudah diberi catatan hasil.";
  }
  const soalKomunikasi = a.logs.filter((log) =>
    /komunikasi|respon|respons|balas|lambat|tidak ada kabar|susah dihubungi/i.test(log.catatan || "")
  );
  if (soalKomunikasi.length > 0) {
    baris.push("Catatan soal respons vendor:");
    soalKomunikasi.slice(-3).forEach((log) => {
      baris.push(`• ${formatTanggalPendek(log.tanggal)} (${labelTujuanLog(log, daftarTujuan)}): ${rapikanCatatan(log.catatan)}`);
    });
  } else {
    baris.push("Belum ada catatan khusus soal respons vendor di periode ini.");
  }
  return baris.join("\n");
}

function teksPengiriman(a, daftarTujuan) {
  const serahTerima = a.logs.filter((log) =>
    /serah|terima|kirim|pengiriman/i.test(labelTujuanLog(log, daftarTujuan))
  );
  const baris = [];
  if (serahTerima.length === 0) {
    baris.push("Belum ada kunjungan serah terima barang di periode ini.");
  } else {
    baris.push(`Ada ${serahTerima.length} kunjungan serah terima/pengiriman:`);
    serahTerima.slice(-3).forEach((log) => {
      baris.push(`• ${formatTanggalPendek(log.tanggal)}: ${rapikanCatatan(log.catatan) || "tanpa catatan"}`);
    });
  }
  // Jangan ulang catatan yang sudah tampil di daftar serah terima.
  const catatanKirim = a.logs.filter(
    (log) =>
      !serahTerima.includes(log) &&
      /kirim|pengiriman|ekspedisi|kurir|ongkir|barang belum sampai/i.test(log.catatan || "")
  );
  if (catatanKirim.length > 0) {
    baris.push("Catatan soal pengiriman:");
    catatanKirim.slice(-3).forEach((log) => {
      baris.push(`• ${formatTanggalPendek(log.tanggal)}: ${rapikanCatatan(log.catatan)}`);
    });
  }
  return baris.join("\n");
}

function teksKesimpulan(a, vendor, periodeMulai, periodeSelesai, daftarTujuan) {
  if (a.total === 0) {
    return `Belum ada kunjungan ke ${bersihkanLabel(vendor?.nama) || "vendor ini"} antara ${formatTanggalPendek(periodeMulai)} dan ${formatTanggalPendek(periodeSelesai)}. Kesimpulan dan saran belum bisa dibuat.`;
  }
  const baris = [
    `${a.total} kunjungan antara ${formatTanggalPendek(periodeMulai)} dan ${formatTanggalPendek(periodeSelesai)}${a.rataJeda !== null ? `, rata-rata tiap ${a.rataJeda} hari` : ""}.`,
  ];
  if (a.terakhir) {
    baris.push(
      `Kunjungan terakhir ${formatTanggalPendek(a.terakhir.tanggal)} untuk ${labelTujuanLog(a.terakhir, daftarTujuan)} (${sebutanMetode(a.terakhir.metode)}).`
    );
  }
  baris.push(`Kesimpulan: ${a.kesimpulan}`);
  baris.push(`Saran: ${a.solusi}`);
  return baris.join("\n");
}

// Tentukan field evaluasi mana yang diisi dari analisis. Field default
// dipetakan lewat id; field buatan user dipetakan lewat kata kunci label.
function kunciField(field) {
  const petaId = {
    kualitasProduk: "kualitasProduk",
    ketepatanWaktu: "ketepatanWaktu",
    hargaHpp: "hargaHpp",
    komunikasi: "komunikasi",
    pengiriman: "pengiriman",
    catatanBebasVendor: "catatanBebasVendor",
  };
  if (petaId[field?.id]) return petaId[field.id];
  const label = String(field?.label || "").toLowerCase();
  if (/kualitas|mutu|produk/.test(label)) return "kualitasProduk";
  if (/waktu|deadline|telat|delay|jadwal/.test(label)) return "ketepatanWaktu";
  if (/harga|hpp|biaya|ongkos/.test(label)) return "hargaHpp";
  if (/komunikasi|respons|respon/.test(label)) return "komunikasi";
  if (/kirim|pengiriman|logistik/.test(label)) return "pengiriman";
  if (/catatan|kesimpulan|ringkasan|saran|solusi/.test(label)) return "catatanBebasVendor";
  return null;
}

// AUTO-GENERATE EVALUASI VENDOR DALAM BENTUK KOTAK
// Ini yang dipakai tombol auto-generate di detail vendor: satu kotak ringkasan
// + satu kotak per kunjungan (tanggal, tujuan, hasil, penyebab, langkah
// berikutnya). Bentuknya sama dengan kotak evaluasi pekerjaan, jadi bisa
// dibaca, diedit, disimpan, dan dihapus satu-satu.
export function autoGenerateKotakEvaluasiVendor(vendor, logMentah = [], opsi = {}) {
  const daftarTujuan = Array.isArray(opsi.tujuanList)
    ? opsi.tujuanList
    : DEFAULT_TUJUAN_KUNJUNGAN;
  const logs = (Array.isArray(logMentah) ? logMentah : [])
    .slice()
    .sort((a, b) => String(a?.tanggal || "").localeCompare(String(b?.tanggal || "")));
  if (logs.length === 0) return [];

  const a = analisisKunjunganVendor(vendor, logs, { tujuanList: daftarTujuan });
  const nama = bersihkanLabel(vendor?.nama) || "vendor ini";
  const kotak = [];

  const sebabUtama = a.tema.daftar[0];
  kotak.push({
    id: "kotak_ringkasan",
    tanggal: logs[logs.length - 1].tanggal,
    judul: `Ringkasan ${opsi.label || "periode ini"}`,
    ringkasan: [
      `${a.total} kunjungan/komunikasi dengan ${nama} (${a.metode.offline} kunjungan langsung, ${a.metode.online} online).`,
      `Hasil kunjungan: ${a.status.layak} layak, ${a.status.tidak_layak} tidak layak, ${a.status.belum_diketahui} belum dinilai.`,
      `Ketepatan waktu: ${a.progress.on_track} on track, ${a.progress.delay} delay, ${a.progress.selesai} selesai${a.progress.kosong ? `, ${a.progress.kosong} belum diisi` : ""}.`,
    ].join("\n"),
    kendala:
      a.bermasalah.length > 0
        ? `${a.bermasalah.length} dari ${a.total} kunjungan bermasalah.${sebabUtama ? ` Penyebab yang paling sering muncul: ${sebabUtama.label}.` : " Catatan belum menjelaskan penyebabnya."}`
        : "",
    solusi: a.bermasalah.length > 0 ? a.solusi : "",
  });

  logs
    .slice()
    .reverse()
    .forEach((log, index) => {
      const progress = getProgressKunjungan(log);
      const status = getStatusKunjungan(log);
      const bermasalah = progress === "delay" || status === "tidak_layak";
      const tema = POLA_PENYEBAB.find((t) => t.pola.test(String(log?.catatan || "")));
      const catatan = rapikanCatatan(log?.catatan);
      kotak.push({
        id: `kotak_${log?.id || index}`,
        tanggal: log?.tanggal || "",
        judul: `${labelTujuanLog(log, daftarTujuan)} — ${sebutanMetode(log?.metode)}`,
        ringkasan: [
          `Hasil: ${status ? tanpaEmoji(getLabelStatusKunjungan(status)).toLowerCase() : "belum dinilai"}; ${progress ? tanpaEmoji(getLabelProgressKunjungan(progress)).toLowerCase() : "progress belum diisi"}.`,
          catatan ? `Catatan: ${catatan}.` : "Catatan kunjungan belum diisi.",
        ].join("\n"),
        kendala: bermasalah
          ? tema
            ? `Penyebab dari catatan: ${tema.label}.`
            : "Penyebab belum tertulis di catatan, jadi belum bisa disimpulkan."
          : "",
        solusi: bermasalah
          ? tema
            ? `Langkah berikutnya: ${tema.aksi}.`
            : "Minta vendor menjelaskan penyebab dan tanggal perbaikannya."
          : "",
      });
    });

  return kotak;
}

// AUTO-GENERATE EVALUASI VENDOR
// Return { fields, kotak, analisis, kosong }. `fields` hanya berisi field yang
// bisa diisi otomatis, jadi field skor / field buatan user yang tidak dikenali
// tidak ditimpa.
export function autoGenerateEvaluasiVendor(
  vendor,
  periodeMulai,
  periodeSelesai,
  opsi = {}
) {
  const daftarTujuan = Array.isArray(opsi.tujuanList)
    ? opsi.tujuanList
    : DEFAULT_TUJUAN_KUNJUNGAN;
  const fieldList =
    Array.isArray(opsi.fieldList) && opsi.fieldList.length > 0
      ? opsi.fieldList
      : DEFAULT_FIELD_EVALUASI_VENDOR;

  const logs = (vendor?.logKunjungan || []).filter(
    (log) => log?.tanggal >= periodeMulai && log?.tanggal <= periodeSelesai
  );
  const analisis = analisisKunjunganVendor(vendor, logs, { tujuanList: daftarTujuan });

  const teks = {
    kualitasProduk: () => teksKualitas(analisis, daftarTujuan),
    ketepatanWaktu: () => teksKetepatanWaktu(analisis, daftarTujuan),
    hargaHpp: () => teksHarga(analisis, vendor, daftarTujuan),
    komunikasi: () => teksKomunikasi(analisis, daftarTujuan),
    pengiriman: () => teksPengiriman(analisis, daftarTujuan),
    catatanBebasVendor: () =>
      teksKesimpulan(analisis, vendor, periodeMulai, periodeSelesai, daftarTujuan),
  };

  const fields = {};
  let isi = 0;
  fieldList.forEach((field) => {
    if (!field || field.tipe === "score") return;
    const kunci = kunciField(field);
    if (!kunci || !teks[kunci]) return;
    const isiTeks = teks[kunci]();
    if (!isiTeks) return;
    fields[field.id] = isiTeks;
    isi += 1;
  });

  // Kalau field vendor diubah total (nggak ada yang cocok), tetap beri satu
  // kotak berisi kesimpulan di field panjang pertama supaya tombolnya berguna.
  if (isi === 0) {
    const target = fieldList.find((f) => f && f.tipe !== "score");
    if (target) {
      fields[target.id] = teksKesimpulan(
        analisis,
        vendor,
        periodeMulai,
        periodeSelesai,
        daftarTujuan
      );
    }
  }

  return {
    fields,
    kotak: autoGenerateKotakEvaluasiVendor(vendor, logs, {
      tujuanList: daftarTujuan,
      label: opsi.label,
    }),
    analisis,
    kosong: analisis.total === 0,
  };
}
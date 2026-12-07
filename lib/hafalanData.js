// lib/hafalanData.js
// Data default + helper buat fitur Hafalan Qur'an.
// Struktur: Membaca (harian) + Murajaah (mingguan) + Talaqy (milestone).

import { DEFAULT_ACTIVITIES } from "./defaultData.js";
import { formatTanggalLokal, getTanggalHariIniLokal, parseTanggalLokal } from "./tanggalLokal.js";

// ========== TARGET HARIAN DEFAULT ==========

export const DEFAULT_TARGET_HARIAN = 1; // 1 bagian = satu potongan, umumnya 5 ayat (bukan 5 halaman)
export const DEFAULT_TARGET_MINGGUAN = 7; // default 1 bagian/hari x 7 hari

// ========== MILESTONE ==========

export const DEFAULT_MILESTONE = [
  { id: "milestone_1_4", label: "1/4 Juz", persen: 25 },
  { id: "milestone_1_2", label: "1/2 Juz", persen: 50 },
  { id: "milestone_1", label: "1 Juz", persen: 100 },
];

// ========== JENIS KESALAHAN ==========

export const DEFAULT_JENIS_KESALAHAN = [
  { id: "harakaat", label: "Harakaat" },
  { id: "lupaAyat", label: "Lupa Ayat" },
  { id: "tajwid", label: "Tajwid" },
  { id: "makhraj", label: "Makhraj" },
  { id: "waqaf", label: "Waqaf" },
  { id: "lainnya", label: "Lainnya" },
];

// ========== HELPER: GENERATE ID ==========

export function generateId(prefix = "id") {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
}

// ========== HELPER: FORMAT TANGGAL ==========

export function formatTanggal(dateStr, opsi = "panjang") {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (opsi === "pendek") {
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }
  return d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// Alias biar konsisten sama pemakaian di komponen
export function formatTanggalPendek(dateStr) {
  return formatTanggal(dateStr, "pendek");
}

// ========== HELPER: TAMBAH HARI ==========

export function tambahHari(dateStr, jumlah) {
  const d = parseTanggalLokal(dateStr);
  if (!d) return dateStr;
  d.setDate(d.getDate() + jumlah);
  return formatTanggalLokal(d);
}

// ========== HELPER: GET MINGGU RANGE ==========
// Return: { mingguKe, tahun, tanggalMulai (Senin), tanggalSelesai
// (Minggu), label }

export function getMingguRange(dateStr) {
  const date = parseTanggalLokal(dateStr) || new Date();
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  const senin = new Date(date.setDate(diff));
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

// ========== HELPER: DAFTAR JUZ & SEGMEN ==========
// Satu "bagian" = satu item surat di data, umumnya 5 ayat untuk Juz 1-29
// dan satu surat penuh untuk Juz 30. Progress dihitung per bagian, bukan
// per halaman, supaya Juz 1 selesai tepat di Al-Baqarah 141.

export function getJuzList() {
  const hafalanActivity = DEFAULT_ACTIVITIES.find((a) => a.id === "hafalan");
  return hafalanActivity?.children || [];
}

export function getSuratListByJuz(juzId) {
  const juz = getJuzList().find((j) => j.id === juzId);
  return juz?.children || [];
}

export function getJuzInfo(juzId) {
  const juz = getJuzList().find((j) => j.id === juzId);
  const bagian = juz?.children || [];
  return {
    juzId,
    label: juz?.label || juzId,
    total: bagian.length,
    pertama: bagian[0]?.label || "",
    terakhir: bagian[bagian.length - 1]?.label || "",
  };
}

export function hitungTotalBagianJuz(juzId) {
  return getSuratListByJuz(juzId).length;
}

// Alias lama: dulu total dianggap 20 halaman. Sekarang totalnya jumlah bagian.
export function hitungTotalHalamanJuz(juzId) {
  return hitungTotalBagianJuz(juzId);
}

// Daftar semua segmen berurutan sesuai urutan menu Juz.
export function getSemuaSegmen() {
  return getJuzList().flatMap((juz) =>
    (juz.children || []).map((surat, index) => ({
      ...surat,
      juzId: juz.id,
      juzLabel: juz.label,
      urutan: index,
    }))
  );
}

// Cari satu segmen (bagian) dari ID surat. Dipakai web & Telegram.
export function cariSegmen(suratId) {
  return getSemuaSegmen().find((s) => s.id === suratId) || null;
}

// Alias lama untuk bot: cariJuzSurat("juz1_alfatihah").
export function cariJuzSurat(suratId) {
  const segmen = cariSegmen(suratId);
  if (!segmen) return null;
  return {
    juzId: segmen.juzId,
    juzLabel: segmen.juzLabel,
    surat: segmen,
  };
}

// Ambil daftar ID bagian dari satu entri harian. Mendukung format lama
// (suratId tunggal / halaman) dan format baru (bagianIds array).
export function getBagianIdsEntri(entry) {
  if (!entry || typeof entry !== "object") return [];
  const ids = [];
  if (Array.isArray(entry.bagianIds)) {
    ids.push(...entry.bagianIds);
  } else if (Array.isArray(entry.items)) {
    entry.items.forEach((item) => {
      if (Array.isArray(item?.bagianIds)) ids.push(...item.bagianIds);
      else if (item?.suratId) ids.push(item.suratId);
    });
  } else if (entry.suratId) {
    ids.push(entry.suratId);
  }
  return [...new Set(ids.filter(Boolean))];
}

// ========== HELPER: TARGET & STREAK MINGGUAN ==========
// Hafalan tetap boleh dicatat harian, tapi target dan streak dibaca mingguan.
export function getTargetMingguan(data) {
  const mingguan = Number(data?.hafalanTargetMingguan);
  if (Number.isFinite(mingguan) && mingguan > 0) return mingguan;
  const harian = Number(data?.hafalanTargetHarian);
  if (Number.isFinite(harian) && harian > 0) return harian * 7;
  return DEFAULT_TARGET_MINGGUAN;
}

export function getBagianMingguIni(
  hafalanMembaca,
  tanggal = getTanggalHariIniLokal()
) {
  const minggu = getMingguRange(tanggal);
  let jumlah = 0;

  Object.entries(hafalanMembaca || {}).forEach(([tgl, entry]) => {
    if (tgl < minggu.tanggalMulai || tgl > minggu.tanggalSelesai) return;
    if (!entry || entry.sudah === false) return;
    jumlah += getBagianIdsEntri(entry).length;
  });

  return { ...minggu, jumlah };
}

export function getStreakMingguan(hafalanMembaca) {
  const mingguAda = new Set();
  Object.entries(hafalanMembaca || {}).forEach(([tgl, entry]) => {
    if (!entry || entry.sudah === false) return;
    const minggu = getMingguRange(tgl);
    if (minggu?.tanggalMulai) mingguAda.add(minggu.tanggalMulai);
  });

  let current = getMingguRange(getTanggalHariIniLokal()).tanggalMulai;
  let streak = 0;
  if (!mingguAda.has(current)) current = tambahHari(current, -7);
  while (mingguAda.has(current)) {
    streak += 1;
    current = tambahHari(current, -7);
  }
  return streak;
}

// Satu set bagian yang sudah selesai. `hafalanSuratSelesai` menyimpan
// override manual dari halaman surat: true = selesai, false = batalkan.
export function getSegmenSelesai(hafalanMembaca, hafalanSuratSelesai = {}) {
  const semua = new Set(getSemuaSegmen().map((s) => s.id));
  const selesai = new Set();

  Object.values(hafalanMembaca || {}).forEach((entry) => {
    if (!entry || entry.sudah === false) return;
    getBagianIdsEntri(entry).forEach((id) => {
      if (semua.has(id)) selesai.add(id);
    });
  });

  Object.entries(hafalanSuratSelesai || {}).forEach(([id, nilai]) => {
    if (!semua.has(id)) return;
    if (nilai === true) selesai.add(id);
    else if (nilai === false) selesai.delete(id);
  });

  return selesai;
}

export function progresJuz(hafalanMembaca, juzId, hafalanSuratSelesai = {}) {
  const info = getJuzInfo(juzId);
  const selesaiSet = getSegmenSelesai(hafalanMembaca, hafalanSuratSelesai);
  const selesai = (getSuratListByJuz(juzId) || []).filter((s) => selesaiSet.has(s.id)).length;
  return {
    ...info,
    selesai,
    persen: info.total > 0 ? Math.round((selesai / info.total) * 100) : 0,
  };
}

// ========== HELPER: TOTAL & PROGRESS ==========

export function hitungProgressJuz(hafalanMembaca, juzId, hafalanSuratSelesai) {
  return progresJuz(hafalanMembaca, juzId, hafalanSuratSelesai).selesai;
}

export function hitungProgressSemuaJuz(hafalanMembaca, hafalanSuratSelesai = {}) {
  const progress = {};
  getJuzList().forEach((juz) => {
    progress[juz.id] = progresJuz(hafalanMembaca, juz.id, hafalanSuratSelesai).selesai;
  });
  return progress;
}

// ========== HELPER: CEK MILESTONE ==========

export function getMilestoneStatus(juzId, bagianSelesai) {
  const totalBagian = hitungTotalBagianJuz(juzId);
  const persen = totalBagian > 0 ? Math.round((bagianSelesai / totalBagian) * 100) : 0;
  const milestones = DEFAULT_MILESTONE.map((m) => ({
    ...m,
    tercapai: persen >= m.persen,
  }));
  return { persen, milestones };
}

// ========== HELPER: TOTAL KESALAHAN ==========

export function getTotalKesalahan(kesalahanObj) {
  if (!kesalahanObj || typeof kesalahanObj !== "object") return 0;
  return Object.values(kesalahanObj).reduce(
    (sum, val) => sum + (parseInt(val) || 0),
    0
  );
}

// ========== HELPER: FORMAT KESALAHAN ==========

export function formatKesalahan(kesalahanObj) {
  if (!kesalahanObj) return "-";
  const parts = [];
  DEFAULT_JENIS_KESALAHAN.forEach((jk) => {
    const val = kesalahanObj[jk.id] || 0;
    if (val > 0) {
      parts.push(`${jk.label}: ${val}x`);
    }
  });
  return parts.length > 0 ? parts.join(", ") : "-";
}

// ========== SATU SUMBER DAFTAR JUZ/SURAT UNTUK BOT & WEB ==========
// Bot Telegram membaca `userData.activities` (bisa diubah user), sedangkan
// halaman web dulu memakai DEFAULT_ACTIVITIES. Kalau user menambah/mengubah
// urutan Juz, keduanya jadi beda. Helper di bawah selalu memakai data user
// lebih dulu, baru jatuh ke default. Jangan ubah bentuk data yang disimpan.

function ambilNodeHafalan(activities) {
  if (!Array.isArray(activities)) return null;
  const node = activities.find((a) => a?.id === "hafalan");
  if (!node || !Array.isArray(node.children) || node.children.length === 0) return null;
  return node;
}

export function getJuzListDari(activities) {
  const node = ambilNodeHafalan(activities);
  if (node) return node.children;
  return getJuzList();
}

export function getSuratListDari(activities, juzId) {
  const juz = getJuzListDari(activities).find((j) => j.id === juzId);
  return juz?.children || [];
}

export function getJuzInfoDari(activities, juzId) {
  const juz = getJuzListDari(activities).find((j) => j.id === juzId);
  const bagian = juz?.children || [];
  return {
    juzId,
    label: juz?.label || juzId,
    total: bagian.length,
    pertama: bagian[0]?.label || "",
    terakhir: bagian[bagian.length - 1]?.label || "",
  };
}

// Ambil daftar bagian berurutan persis seperti yang dilihat user di web.
// Dipakai bot Telegram DAN form web, supaya "1 bagian" berarti potongan yang
// sama di dua tempat. `jumlah` dipotong ke sisa bagian dalam Juz.
export function pilihBagianBerurutan(activities, { juzId, mulaiSuratId, jumlah } = {}) {
  const daftar = getSuratListDari(activities, juzId);
  if (daftar.length === 0) {
    return { ok: false, error: "Juz belum punya daftar bagian.", ids: [], jumlahBagian: 0 };
  }
  const mulaiIndex = daftar.findIndex((s) => s.id === mulaiSuratId);
  if (mulaiIndex < 0) {
    return { ok: false, error: "Bagian awal nggak ketemu di Juz ini.", ids: [], jumlahBagian: 0 };
  }
  const diminta = Math.max(1, parseInt(jumlah, 10) || 1);
  const akhirIndex = Math.min(daftar.length, mulaiIndex + diminta);
  const ids = daftar.slice(mulaiIndex, akhirIndex).map((s) => s.id);
  return {
    ok: true,
    error: "",
    juzId,
    mulaiSuratId: ids[0],
    selesaiSuratId: ids[ids.length - 1],
    ids,
    jumlahBagian: ids.length,
    jumlahDiminta: diminta,
    dipotong: diminta !== ids.length,
  };
}

// Label ringkas buat konfirmasi, misal:
// "Al-Baqarah (1-5) s/d Al-Baqarah (21-25) (5 bagian)".
export function labelRentangBagian(activities, ids = []) {
  if (!Array.isArray(ids) || ids.length === 0) return "-";
  const semua = getJuzListDari(activities).flatMap((juz) => juz.children || []);
  const labelDari = (id) => semua.find((s) => s.id === id)?.label || id;
  const pertama = labelDari(ids[0]);
  const terakhir = labelDari(ids[ids.length - 1]);
  if (ids.length === 1) return `${pertama} (1 bagian)`;
  return `${pertama} s/d ${terakhir} (${ids.length} bagian)`;
}

// Detik -> "1:05". Dipakai bot dan web biar durasi VN ditulis sama.
export function formatDurasiVoiceNote(detik) {
  const total = Math.max(0, Math.round(Number(detik) || 0));
  const menit = Math.floor(total / 60);
  const sisa = total % 60;
  return `${menit}:${String(sisa).padStart(2, "0")}`;
}

// ========== HELPER: MIGRASI DATA LAMA ==========

export function migrasiHafalanLama(dailyProgress, hafalanDataSekarang) {
  if (
    !dailyProgress ||
    typeof dailyProgress !== "object" ||
    Array.isArray(dailyProgress)
  ) {
    return { membaca: {}, murajaah: {}, migrated: false };
  }

  const membacaBaru = { ...(hafalanDataSekarang?.membaca || {}) };
  const murajaahBaru = { ...(hafalanDataSekarang?.murajaah || {}) };
  let migrated = false;

  Object.keys(dailyProgress).forEach((tanggal) => {
    const dayData = dailyProgress[tanggal];
    if (!dayData) return;

    const hafalanLama = dayData.hafalan;
    if (hafalanLama?.murajaahHarian?.lembar) {
      if (!murajaahBaru[tanggal]) {
        murajaahBaru[tanggal] = {
          halamanMulai: 0,
          halamanSelesai: 0,
          catatan: "",
          voiceNoteUrl: "",
          kesalahan: {},
          dariMigrasi: true,
        };
      }
      migrated = true;
    }
  });

  return { membaca: membacaBaru, murajaah: murajaahBaru, migrated };
}

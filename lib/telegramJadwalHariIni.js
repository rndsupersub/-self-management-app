// lib/telegramJadwalHariIni.js
// Perintah /jadwalhariini untuk bot reminder (Daily, Supersub, Velqo).
// Satu tempat format, biar teks bot sama dengan yang dipakai /dashboard.
import { escapeHtml, labelPt } from "./telegramData";
import { getJadwalHariIni, getJadwalSumber, nowHHMM, hhmmToMinutes } from "./telegramReminder";
import {
  bersihkanLabel,
  formatJamJadwal,
  namaHari,
  parseJamJadwal,
  todayWIB,
  urutkanJadwal,
} from "./jadwalHarian";
import {
  cariReminderProyek,
  todayStr as todayProyek,
  teksStatusFase,
  rentangTeks as rentangProyek,
} from "./telegramReminderProyek";
import { labelBrand } from "./telegramBots";

// ===== Bot Daily Reminder: jadwal harian pribadi =====
// Dipisah jadi sedang berjalan / belum mulai / sudah selesai, sama seperti
// Time Schedule proyek. Jam mulai–selesai dan target tetap ditampilkan.
export function buildJadwalHariIniText(userData, tanggal = todayWIB()) {
  const daftar = urutkanJadwal(getJadwalHariIni(userData, tanggal));
  const hari = namaHari(tanggal);

  if (daftar.length === 0) {
    return `📅 <b>Jadwal ${hari}, ${tanggal}</b>\n\nBelum ada jadwal untuk hari ini.`;
  }

  const progress = userData?.dailyProgress?.[tanggal] || {};
  const sekarang = hhmmToMinutes(nowHHMM());
  const kelompok = { berjalan: [], belum: [], selesai: [] };

  daftar.forEach((item) => {
    const kunci = item.id || item._kunci;
    const { mulai, selesai } = parseJamJadwal(item);
    const a = hhmmToMinutes(mulai);
    const b = hhmmToMinutes(selesai || mulai);

    if (progress[kunci]?.selesai) kelompok.selesai.push(item);
    else if (mulai && a <= sekarang && sekarang <= (b > a ? b : a + 60)) kelompok.berjalan.push(item);
    else kelompok.belum.push(item);
  });

  const baris = [`📅 <b>JADWAL ${hari.toUpperCase()}</b>`, tanggal, ""];
  baris.push(
    `Total: <b>${daftar.length}</b> kegiatan · ${kelompok.berjalan.length} berjalan · ${kelompok.selesai.length} selesai`
  );
  baris.push("");

  const bagian = [
    ["berjalan", "⏳ SEDANG BERJALAN"],
    ["belum", "🕓 BELUM MULAI"],
    ["selesai", "✅ SUDAH SELESAI"],
  ];

  bagian.forEach(([jenis, judul]) => {
    if (kelompok[jenis].length === 0) return;
    baris.push(`<b>${judul}</b>`);
    kelompok[jenis].forEach((item) => {
      const label = escapeHtml(bersihkanLabel(item.label) || "Kegiatan");
      const { mulai, selesai } = parseJamJadwal(item);
      const jam = formatJamJadwal(mulai, selesai);

      baris.push(`• <b>${label}</b>${item._dipindah ? " 🕒" : ""}${jenis === "selesai" ? " ✅" : ""}`);
      if (jam) {
        baris.push(`  ⏰ ${jam}${item._dipindah ? " <i>(dipindah hari ini)</i>" : ""}`);
      }
      if (item.unit) baris.push(`  🎯 Target: ${escapeHtml(item.unit)}`);
    });
    baris.push("");
  });

  baris.push(`<i>Tandai selesai lewat tombol di reminder, atau lewat web.</i>`);
  return baris.join("\n");
}

// ===== Pencarian jadwal harian pribadi (bot Daily) =====
export function buildCariJadwalPribadi(userData, kata) {
  const q = String(kata || "").toLowerCase().trim();
  if (!q) return "🔍 Tulis kata yang dicari, contoh: <code>/cari olahraga</code>";

  const sumber = getJadwalSumber(userData) || {};
  const semua = [
    ...(Array.isArray(sumber.kerja) ? sumber.kerja : []).map((item) => ({ ...item, _kelompok: "Hari kerja" })),
    ...(Array.isArray(sumber.minggu) ? sumber.minggu : []).map((item) => ({ ...item, _kelompok: "Minggu" })),
  ];

  const cocok = semua.filter((item) =>
    [item.label, item.unit]
      .filter(Boolean)
      .some((teks) => String(teks).toLowerCase().includes(q))
  );

  if (cocok.length === 0) {
    return `🔍 Nggak ada kegiatan harian yang cocok dengan <b>${escapeHtml(kata)}</b>.`;
  }

  const NAMA_HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const baris = [`🔍 <b>Hasil cari: ${escapeHtml(kata)}</b>`, `Ketemu ${cocok.length} kegiatan harian.`, ""];

  cocok.slice(0, 10).forEach((item) => {
    const label = escapeHtml(bersihkanLabel(item.label) || "Kegiatan");
    const { mulai, selesai } = parseJamJadwal(item);
    const jam = formatJamJadwal(mulai, selesai);
    const hari = Array.isArray(item.hari) && item.hari.length > 0
      ? item.hari.map((h) => NAMA_HARI[Number(h)]).filter(Boolean).join(", ")
      : item._kelompok;
    baris.push(`• <b>${label}</b>`);
    if (jam) baris.push(`  ⏰ ${jam}`);
    if (item.unit) baris.push(`  🎯 ${escapeHtml(item.unit)}`);
    if (hari) baris.push(`  📅 ${hari}`);
  });

  if (cocok.length > 10) baris.push(`<i>…dan ${cocok.length - 10} kegiatan lain.</i>`);
  baris.push("", "<i>Ini jadwal harian pribadi, bukan Time Schedule proyek.</i>");
  return baris.join("\n").slice(0, 3900);
}

// ===== Bot proyek (Supersub / Velqo): kegiatan brand yang jatuh tempo hari ini =====
export function buildJadwalProyekText(userData, role) {
  const label = labelBrand(role);
  const tanggal = todayProyek();
  const hari = namaHari(tanggal);

  const milikBrand = cariReminderProyek(userData).filter(
    (rem) => (rem.bot || "supersub") === role
  );
  const deadline = milikBrand.filter((rem) => rem.fase === "lewat" || rem.sisaHari === 0);
  const vendor = milikBrand.filter((rem) => String(rem.tipe || "").startsWith("vendor_"));

  const baris = [`📋 <b>JADWAL ${String(label).toUpperCase()}</b>`, `${hari}, ${tanggal}`, ""];

  if (deadline.length === 0 && vendor.length === 0) {
    baris.push(`Tidak ada kegiatan ${label} yang jatuh tempo hari ini.`);
    return baris.join("\n");
  }

  if (deadline.length > 0) {
    baris.push(`<b>⏰ Deadline hari ini / lewat</b>`);
    deadline.forEach((rem, index) => {
      const lokasi = rem.ptNama
        ? `${escapeHtml(labelPt(rem.ptNama))} - ${escapeHtml(rem.brandNama)}`
        : `Bisnis ${escapeHtml(rem.brandNama)}`;
      baris.push(`${index + 1}. <b>${escapeHtml(rem.judul)}</b>`);
      baris.push(`   🏢 ${lokasi}`);
      baris.push(`   🗓️ ${escapeHtml(rentangProyek(rem.mulai, rem.selesai || rem.deadline))}`);
      baris.push(`   ⏳ ${escapeHtml(teksStatusFase(rem))}`);
      if (rem.vendorNama) baris.push(`   🏭 Vendor: ${escapeHtml(rem.vendorNama)}`);
      baris.push("");
    });
  }

  if (vendor.length > 0) {
    baris.push(`<b>🏪 Vendor perlu follow up</b>`);
    vendor.forEach((rem, index) => {
      baris.push(`${index + 1}. <b>${escapeHtml(rem.vendorNama)}</b> — ${rem.selisihHari} hari`);
      baris.push(`   📅 Terakhir: ${escapeHtml(rem.lastVisit || "-")}`);
      baris.push("");
    });
  }

  baris.push(`<i>Detail lengkap ada di web. Tandai selesai lewat tombol di reminder.</i>`);
  return baris.join("\n");
}

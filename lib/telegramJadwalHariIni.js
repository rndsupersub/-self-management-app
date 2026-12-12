// lib/telegramJadwalHariIni.js
// Perintah /jadwalhariini untuk bot reminder (Daily, Supersub, Velqo).
// Satu tempat format, biar teks bot sama dengan yang dipakai /dashboard.
import { escapeHtml, labelPt } from "./telegramData";
import { getJadwalHariIni, nowHHMM, hhmmToMinutes } from "./telegramReminder";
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

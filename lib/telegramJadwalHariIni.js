// lib/telegramJadwalHariIni.js
// Perintah /jadwalhariini untuk bot reminder (Daily, Supersub, Velqo).
// Satu tempat format, biar teks bot sama dengan yang dipakai /dashboard.
import { escapeHtml } from "./telegramData";
import { getJadwalHariIni } from "./telegramReminder";
import {
  bersihkanLabel,
  formatJamJadwal,
  namaHari,
  parseJamJadwal,
  todayWIB,
  urutkanJadwal,
} from "./jadwalHarian";
import { cariReminderProyek, todayStr as todayProyek } from "./telegramReminderProyek";
import { labelBrand } from "./telegramBots";

// ===== Bot Daily Reminder: jadwal harian pribadi =====
export function buildJadwalHariIniText(userData, tanggal = todayWIB()) {
  const daftar = urutkanJadwal(getJadwalHariIni(userData, tanggal));
  const hari = namaHari(tanggal);

  if (daftar.length === 0) {
    return `📅 <b>Jadwal ${hari}, ${tanggal}</b>\n\nBelum ada jadwal untuk hari ini.`;
  }

  const baris = [`📅 <b>JADWAL ${hari.toUpperCase()}</b>`, tanggal, ""];

  daftar.forEach((item, index) => {
    const label = escapeHtml(bersihkanLabel(item.label) || "Kegiatan");
    const { mulai, selesai } = parseJamJadwal(item);
    const jam = formatJamJadwal(mulai, selesai);

    baris.push(`<b>${index + 1}. ${label}</b>${item._dipindah ? " 🕒" : ""}`);
    if (jam) {
      baris.push(`⏰ ${jam}${item._dipindah ? " <i>(dipindah hari ini)</i>" : ""}`);
    }
    if (item.unit) baris.push(`🎯 Target: ${escapeHtml(item.unit)}`);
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
  const deadline = milikBrand.filter(
    (rem) => typeof rem.sisaHari === "number" && rem.sisaHari <= 0
  );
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
        ? `PT ${escapeHtml(rem.ptNama)} - ${escapeHtml(rem.brandNama)}`
        : `Bisnis ${escapeHtml(rem.brandNama)}`;
      const status = rem.sisaHari === 0 ? "jatuh tempo hari ini" : `lewat ${Math.abs(rem.sisaHari)} hari`;
      baris.push(`${index + 1}. <b>${escapeHtml(rem.judul)}</b>`);
      baris.push(`   🏢 ${lokasi}`);
      baris.push(`   ⏳ ${status}`);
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

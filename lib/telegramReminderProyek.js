// lib/telegramReminderProyek.js
// Logika khusus buat Reminder Pekerjaan & Bisnis (Terpisah dari Pribadi)

import { escapeHtml, labelPt } from "./telegramData";
import { vendorEfektifKegiatan } from "./kegiatanVendor";
import { roleProyekUntukBrand } from "./telegramBots";

// ========== CONFIG REMINDER PROYEK ==========
export const REMINDER_PROYEK_CONFIG = {
  enabled: true, // Toggle global default
  deadlineH7: true,
  deadlineH3: true,
  deadlineH1: true,
  deadlineLewat: true,
  vendorFollowUp: true, // Ngingetin vendor yang belum dikunjungi
  vendorHari: 30, // Ngingetin kalau udah 30 hari nggak dikunjungi
};

export function todayStr() {
  // WIB, bukan UTC — biar H-7/H-3/H-1 nggak geser kalau dicek pagi.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// Snooze disimpan terpisah dari log harian, key-nya ID reminder yang sama
// dengan yang dipakai scanner (`pekerjaan_<kegId>`, `vendor_<vendorId>`, dst).
export function isReminderSnoozed(userData, reminderId, now = Date.now()) {
  const until = userData?.reminderProyekSnooze?.[reminderId];
  if (!until) return false;
  const ts = new Date(until).getTime();
  return Number.isFinite(ts) && ts > now;
}

export function selisihHari(tanggalTarget, tanggalSekarang) {
  const t1 = new Date(tanggalTarget);
  const t2 = new Date(tanggalSekarang);
  const diffTime = t1 - t2;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

// Fase satu kegiatan menurut rentangnya, bukan hanya tanggal selesai:
// - belum mulai  → "akan berjalan"
// - di dalam rentang → "sedang berjalan, hari ke-N dari M"
// - setelah tanggal selesai → "lewat N hari"
export function faseKegiatan(mulai, selesai, hariIni = todayStr()) {
  const m = mulai || selesai;
  const s = selesai || mulai;
  if (!m || !s) return { mulai: m || "", selesai: s || "", total: 1, sisaHari: 0, sisaMulai: 0, hariKe: 1, fase: "berjalan" };
  const total = Math.max(1, selisihHari(m, s) + 1);
  const sisaHari = selisihHari(s, hariIni);
  const sisaMulai = selisihHari(m, hariIni);
  let fase = "berjalan";
  if (hariIni > s) fase = "lewat";
  else if (hariIni < m) fase = "akan";
  const hariKe = Math.min(total, Math.max(1, selisihHari(m, hariIni) + 1));
  return { mulai: m, selesai: s, total, sisaHari, sisaMulai, hariKe, fase };
}

// Kalimat status siap tampil di pesan Telegram.
export function teksStatusFase(info = {}) {
  if (info.fase === "lewat") {
    return `Lewat ${Math.abs(info.sisaHari || 0)} hari dari deadline`;
  }
  if (info.fase === "berjalan") {
    if (info.sisaHari <= 0) return "Jatuh tempo hari ini";
    return `Sedang berjalan · hari ke-${info.hariKe} dari ${info.total} · sisa ${info.sisaHari} hari`;
  }
  const n = Math.max(0, info.sisaMulai || 0);
  return n === 0 ? "Mulai hari ini" : `Akan berjalan · mulai ${n} hari lagi`;
}

export function rentangTeks(mulai, selesai) {
  const m = String(mulai || "");
  const s = String(selesai || "");
  if (!m && !s) return "-";
  if (!s || m === s) return m || s;
  return `${m} – ${s}`;
}

// ========== CARI KEGIATAN YANG BUTUH REMINDER ==========
export function cariReminderProyek(userData) {
  const hasil = [];
  const hariIni = todayStr();
  
  // Cek setting user, kalau dimatiin skip
  // Merge default biar toggle yang cuma nyimpen 1 key nggak matiin sub-key lain.
  const settings = { ...REMINDER_PROYEK_CONFIG, ...(userData.reminderProyekSettings || {}) };
  if (settings.enabled === false) return hasil;

  // 1. SCAN PEKERJAAN
  (userData.pekerjaan || []).forEach((pt) => {
    (pt.brands || []).forEach((brand) => {
      (brand.kegiatan || []).forEach((keg) => {
        if (keg.status === "selesai") return; // Skip yang udah selesai

        const mulai = keg.tanggalMulai || keg.tanggal || "";
        const selesai = keg.tanggalSelesai || keg.tanggal || mulai;
        const fase = faseKegiatan(mulai, selesai, hariIni);
        const sisaHari = fase.sisaHari;

        // Pemicu tetap di tanggal selesai (deadline). Status di pesan ikut
        // fase kegiatan: akan berjalan, sedang berjalan, atau lewat.
        let tipe = null;

        if (sisaHari === 7 && settings.deadlineH7) tipe = "H7";
        else if (sisaHari === 3 && settings.deadlineH3) tipe = "H3";
        else if (sisaHari === 1 && settings.deadlineH1) tipe = "H1";
        else if (sisaHari < 0 && settings.deadlineLewat) tipe = "LEWAT";

        if (tipe) {
          // Reminder deadline ikut menyebut vendor kegiatan (otomatis/manual),
          // supaya jelas harus follow up ke siapa.
          const vendor = vendorEfektifKegiatan({
            kegiatan: keg,
            vendorList: brand.vendorList || [],
            tujuanKunjunganList: userData.vendorTujuanList,
          }).vendor;
          hasil.push({
            id: `pekerjaan_${keg.id}`,
            tipe: "pekerjaan_deadline",
            subTipe: tipe,
            ptId: pt.id,
            ptNama: pt.nama,
            brandId: brand.id,
            brandNama: brand.nama,
            kegId: keg.id,
            judul: keg.judul,
            deadline: selesai,
            ...fase,
            label: teksStatusFase(fase),
            vendorNama: vendor?.nama || "",
            bot: roleProyekUntukBrand({ brandId: brand.id, brandNama: brand.nama, ptNama: pt.nama })
          });
        }
      });

      // 2. SCAN VENDOR (Belum dikunjungi)
      if (settings.vendorFollowUp) {
        (brand.vendorList || []).forEach((vendor) => {
          // "belum_digunakan" = data lama, "belum" = penanda baru dari tombol
          // "Tandai Belum Digunakan". Dua-duanya berarti vendor disilence.
          if (vendor.status === "belum_digunakan" || vendor.status === "belum") return;

          // Jangan sort array asli: urutan log kunjungan di web bisa berubah
          // cuma karena bot ngecek reminder. Log lama bisa tanpa tanggal.
          const logs = (vendor.logKunjungan || []).filter(Boolean);
          const logTerakhir = [...logs].sort((a, b) =>
            String(b?.tanggal || b?.createdAt || "").localeCompare(String(a?.tanggal || a?.createdAt || ""))
          )[0];
          const lastVisit = logTerakhir?.tanggal
            || (logTerakhir?.createdAt ? String(logTerakhir.createdAt).split("T")[0] : "")
            || (vendor.createdAt ? String(vendor.createdAt).split("T")[0] : hariIni);
          
          const selisih = selisihHari(hariIni, lastVisit);
          
          if (selisih >= settings.vendorHari) {
            hasil.push({
              id: `vendor_${vendor.id}`,
              tipe: "vendor_followup",
              ptId: pt.id,
              ptNama: pt.nama,
              brandId: brand.id,
              brandNama: brand.nama,
              vendorId: vendor.id,
              vendorNama: vendor.nama,
              lastVisit: lastVisit,
              selisihHari: selisih,
              bot: roleProyekUntukBrand({ brandId: brand.id, brandNama: brand.nama, ptNama: pt.nama })
            });
          }
        });
      }
    });
  });

  // 3. SCAN BISNIS
  (userData.bisnisBrands || []).forEach((brand) => {
    (brand.kegiatan || []).forEach((keg) => {
      if (keg.status === "selesai") return;

      const deadline = keg.tanggalSelesai || keg.tanggal;
      const sisaHari = selisihHari(deadline, hariIni);

      let tipe = null;
      let label = "";

      if (sisaHari === 7 && settings.deadlineH7) { tipe = "H7"; label = "7 hari lagi"; }
      else if (sisaHari === 3 && settings.deadlineH3) { tipe = "H3"; label = "3 hari lagi"; }
      else if (sisaHari === 1 && settings.deadlineH1) { tipe = "H1"; label = "Besok"; }
      else if (sisaHari < 0 && settings.deadlineLewat) { tipe = "LEWAT"; label = `Lewat ${Math.abs(sisaHari)} hari`; }

      if (tipe) {
        const vendor = vendorEfektifKegiatan({
          kegiatan: keg,
          vendorList: brand.vendorList || [],
          tujuanKunjunganList: userData.bisnisVendorTujuanList,
        }).vendor;
        hasil.push({
          id: `bisnis_${keg.id}`,
          tipe: "bisnis_deadline",
          subTipe: tipe,
          brandId: brand.id,
          brandNama: brand.nama,
          kegId: keg.id,
          judul: keg.judul,
          deadline: deadline,
          label: label,
          sisaHari: sisaHari,
          vendorNama: vendor?.nama || "",
          bot: roleProyekUntukBrand({ brandId: brand.id, brandNama: brand.nama })
        });
      }
    });

    // Scan Vendor Bisnis
    if (settings.vendorFollowUp) {
      (brand.vendorList || []).forEach((vendor) => {
        if (vendor.status === "belum_digunakan" || vendor.status === "belum") return;

        const logs = (vendor.logKunjungan || []).filter(Boolean);
        const logTerakhir = [...logs].sort((a, b) =>
          String(b?.tanggal || b?.createdAt || "").localeCompare(String(a?.tanggal || a?.createdAt || ""))
        )[0];
        const lastVisit = logTerakhir?.tanggal
          || (logTerakhir?.createdAt ? String(logTerakhir.createdAt).split("T")[0] : "")
          || (vendor.createdAt ? String(vendor.createdAt).split("T")[0] : hariIni);
        
        const selisih = selisihHari(hariIni, lastVisit);
        
        if (selisih >= settings.vendorHari) {
          hasil.push({
            id: `vendor_bisnis_${vendor.id}`,
            tipe: "vendor_followup_bisnis",
            brandId: brand.id,
            brandNama: brand.nama,
            vendorId: vendor.id,
            vendorNama: vendor.nama,
            lastVisit: lastVisit,
            selisihHari: selisih,
            bot: roleProyekUntukBrand({ brandId: brand.id, brandNama: brand.nama })
          });
        }
      });
    }
  });

  return hasil.filter((rem) => !isReminderSnoozed(userData, rem.id));
}

// ========== BUILD TEKS & TOMBOL ==========
// Status reminder khusus satu bot proyek. Angka dihitung dari reminder yang
// memang milik brand bot itu, jadi tiap bot menampilkan datanya sendiri.
export function buildStatusProyekBrand(settings = {}, reminders = [], role = "") {
  const enabled = settings.enabled !== false;
  const deadlineOn = settings.deadlineH7 !== false;
  const vendorOn = settings.vendorFollowUp !== false;
  const milikBrand = (reminders || []).filter((rem) => (rem.bot || "supersub") === role);
  const jumlahDeadline = milikBrand.filter((rem) => rem.id.startsWith("pekerjaan_") || rem.id.startsWith("bisnis_")).length;
  const jumlahVendor = milikBrand.filter((rem) => rem.id.startsWith("vendor_")).length;

  const label = role === "velqo" ? "Velqo" : "Supersub";
  const text = [
    `<b>📋 REMINDER PROYEK ${label.toUpperCase()}</b>`,
    ``,
    `${deadlineOn && enabled ? "🟢" : "🔴"} Deadline Kegiatan — <b>${deadlineOn && enabled ? "ON" : "OFF"}</b> · ${jumlahDeadline} menunggu`,
    `${vendorOn && enabled ? "🟢" : "🔴"} Vendor Follow Up — <b>${vendorOn && enabled ? "ON" : "OFF"}</b> · ${jumlahVendor} menunggu`,
    ``,
    `<i>Bot ini hanya mengirim reminder brand ${label}.</i>`,
  ].join("\n");

  const buttons = [
    [{ text: deadlineOn && enabled ? "🟢 Deadline Kegiatan" : "🔴 Deadline Kegiatan", callback_data: "proyek_toggle_deadline" }],
    [{ text: vendorOn && enabled ? "🟢 Vendor Follow Up" : "🔴 Vendor Follow Up", callback_data: "proyek_toggle_vendor" }],
    [
      { text: "⏸️ Pause", callback_data: "proyek_pause_all" },
      { text: "▶️ Resume", callback_data: "proyek_resume_all" },
    ],
  ];

  return { text, buttons };
}

export function buildReminderProyekMessage(rem) {
  let text = "";
  let buttons = [];

  if (rem.tipe === "pekerjaan_deadline" || rem.tipe === "bisnis_deadline") {
    const emoji = rem.fase === "lewat" ? "⚠️" : rem.fase === "berjalan" ? "⏳" : "⏰";
    const infoLokasi = rem.tipe === "pekerjaan_deadline"
      ? `${escapeHtml(labelPt(rem.ptNama))} - ${escapeHtml(rem.brandNama)}`
      : `Bisnis ${escapeHtml(rem.brandNama)}`;

    // Judul/lokasi diisi user, jadi wajib di-escape: kalau ada "&" atau "<"
    // Telegram nolak pesan HTML dan reminder-nya nggak pernah terkirim.
    const barisVendor = rem.vendorNama
      ? `\n🏭 Vendor: <b>${escapeHtml(rem.vendorNama)}</b>`
      : "";
    const total = rem.total || 1;
    const barisRentang = total > 1
      ? `🗓️ ${escapeHtml(rem.mulai || rem.deadline)} – ${escapeHtml(rem.selesai || rem.deadline)} (${total} hari)`
      : `🗓️ ${escapeHtml(rem.selesai || rem.deadline)} (1 hari)`;

    text = [
      `${emoji} <b>Reminder Deadline</b>`,
      ``,
      `📌 <b>${escapeHtml(rem.judul)}</b>`,
      `🏢 ${infoLokasi}`,
      barisRentang,
      `🏁 Deadline: ${escapeHtml(rem.selesai || rem.deadline)}${barisVendor}`,
      `⏳ Status: <b>${escapeHtml(rem.label)}</b>`,
    ].join("\n");
    
    buttons = [
      [
        { text: "✅ Tandai Selesai", callback_data: `proyek_selesai|${rem.tipe}|${rem.kegId}` },
        { text: "⏳ Tunda 1 Hari", callback_data: `proyek_tunda|${rem.tipe}|${rem.kegId}` }
      ],
      [
        { text: "📊 Time Schedule", callback_data: "proyek_ts|bulanan" },
        { text: "🗑️ Hapus", callback_data: `proyek_hapus_keg|${rem.tipe}|${rem.kegId}` }
      ]
    ];
  } else if (rem.tipe === "vendor_followup" || rem.tipe === "vendor_followup_bisnis") {
    const infoLokasi = rem.tipe === "vendor_followup"
      ? `${escapeHtml(labelPt(rem.ptNama))} - ${escapeHtml(rem.brandNama)}`
      : `Bisnis ${escapeHtml(rem.brandNama)}`;
      
    text = `🏪 <b>Reminder Follow Up Vendor</b>\n\n🏭 <b>${escapeHtml(rem.vendorNama)}</b>\n🏢 ${infoLokasi}\n📅 Terakhir dikunjungi: ${escapeHtml(rem.lastVisit)}\n⏳ Udah <b>${rem.selisihHari} hari</b> nggak dikunjungi.`;
    
    buttons = [
      [
        { text: "📞 Follow Up", callback_data: `proyek_vendor_followup|${rem.tipe}|${rem.vendorId}` },
        { text: "⏳ Tunda 1 Minggu", callback_data: `proyek_vendor_tunda|${rem.tipe}|${rem.vendorId}` }
      ],
      [
        { text: "🚫 Tandai Belum Digunakan", callback_data: `proyek_vendor_belum|${rem.tipe}|${rem.vendorId}` }
      ]
    ];
  }

  return { text, buttons };
}
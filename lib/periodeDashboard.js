// lib/periodeDashboard.js
// Navigasi periode Dashboard Keuangan: harian, mingguan, bulanan, tahunan.
// Semua dihitung dari tanggal lokal (WIB), sama seperti tab Riwayat.
// Murni (tanpa Firestore) supaya mudah dites dan tidak mengubah data tersimpan.

import { formatTanggalLokal, getTanggalHariIniLokal, parseTanggalLokal } from "./tanggalLokal.js";

export const MODE_PERIODE_DASHBOARD = [
  { kunci: "hari", label: "Harian" },
  { kunci: "minggu", label: "Mingguan" },
  { kunci: "bulan", label: "Bulanan" },
  { kunci: "tahun", label: "Tahunan" },
];

function tambahHari(d, n) {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  c.setHours(0, 0, 0, 0);
  return c;
}

function seninDari(d) {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  const day = c.getDay();
  c.setDate(c.getDate() - day + (day === 0 ? -6 : 1));
  return c;
}

function acuanValid(acuan) {
  return parseTanggalLokal(acuan) || parseTanggalLokal(getTanggalHariIniLokal());
}

function geserBulan(d, jumlahBulan) {
  const target = new Date(d.getFullYear(), d.getMonth() + jumlahBulan, 1);
  const hariTerakhir = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), hariTerakhir));
  return formatTanggalLokal(target);
}

function kunciPeriode(rentang) {
  return `${rentang.mode}|${rentang.mulai}|${rentang.selesai}`;
}

export function getRentangDashboard(mode, acuan = getTanggalHariIniLokal()) {
  const now = acuanValid(acuan);

  if (mode === "hari") {
    return {
      mode: "hari",
      mulai: formatTanggalLokal(now),
      selesai: formatTanggalLokal(now),
      label: now.toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    };
  }

  if (mode === "minggu") {
    const senin = seninDari(now);
    const minggu = tambahHari(senin, 6);
    const pendek = (d) =>
      d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
    return {
      mode: "minggu",
      mulai: formatTanggalLokal(senin),
      selesai: formatTanggalLokal(minggu),
      label: `${pendek(senin)} – ${pendek(minggu)}`,
    };
  }

  if (mode === "tahun") {
    const tahun = now.getFullYear();
    return {
      mode: "tahun",
      mulai: `${tahun}-01-01`,
      selesai: `${tahun}-12-31`,
      label: `Tahun ${tahun}`,
    };
  }

  const awal = new Date(now.getFullYear(), now.getMonth(), 1);
  const akhir = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return {
    mode: "bulan",
    mulai: formatTanggalLokal(awal),
    selesai: formatTanggalLokal(akhir),
    label: awal.toLocaleDateString("id-ID", { month: "long", year: "numeric" }),
  };
}

// Geser tanggal acuan sesuai mode. Contoh: mode "bulan" mundur 1 bulan,
// mode "tahun" mundur 1 tahun. Tanggal tetap dijepit ke akhir bulan yang ada.
export function geserAcuan(mode, acuan, arah = 0) {
  const d = acuanValid(acuan);
  if (!arah) return formatTanggalLokal(d);
  if (mode === "minggu") return formatTanggalLokal(tambahHari(d, 7 * arah));
  if (mode === "bulan") return geserBulan(d, arah);
  if (mode === "tahun") return geserBulan(d, 12 * arah);
  return formatTanggalLokal(tambahHari(d, arah));
}

export function adalahPeriodeSekarang(mode, acuan, hariIni = getTanggalHariIniLokal()) {
  return kunciPeriode(getRentangDashboard(mode, acuan)) === kunciPeriode(getRentangDashboard(mode, hariIni));
}

// Boleh maju kalau periode yang dipilih masih sebelum periode hari ini.
export function bisaMajuPeriode(mode, acuan, hariIni = getTanggalHariIniLokal()) {
  return getRentangDashboard(mode, acuan).mulai < getRentangDashboard(mode, hariIni).mulai;
}

// Label ramah untuk kartu: "Hari Ini", "Kemarin", "Bulan Lalu", dst.
export function labelKartuPeriode(mode, acuan, rentang, hariIni = getTanggalHariIniLokal()) {
  const sekarang = getRentangDashboard(mode, hariIni);
  if (kunciPeriode(rentang) === kunciPeriode(sekarang)) {
    return mode === "hari"
      ? "Hari Ini"
      : mode === "minggu"
        ? "Minggu Ini"
        : mode === "bulan"
          ? "Bulan Ini"
          : "Tahun Ini";
  }
  const sebelum = getRentangDashboard(mode, geserAcuan(mode, hariIni, -1));
  if (kunciPeriode(rentang) === kunciPeriode(sebelum)) {
    return mode === "hari"
      ? "Kemarin"
      : mode === "minggu"
        ? "Minggu Lalu"
        : mode === "bulan"
          ? "Bulan Lalu"
          : "Tahun Lalu";
  }
  return rentang.label;
}

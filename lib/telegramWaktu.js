// lib/telegramWaktu.js
// Pembaca waktu bersama untuk pertanyaan Telegram (kegiatan, pembayaran,
// vendor). Semua rentang dihitung dari tanggal pertanyaan, bukan dari tanggal
// contoh. Tidak ada ketergantungan ke data atau Firebase.

const NAMA_BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const NAMA_BULAN_PANJANG = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const ALIAS_BULAN = {
  januari: 0, january: 0, jan: 0,
  februari: 1, february: 1, pebruari: 1, feb: 1,
  maret: 2, march: 2, mar: 2,
  april: 3, apr: 3,
  mei: 4, may: 4,
  juni: 5, june: 5, jun: 5,
  juli: 6, july: 6, jul: 6,
  agustus: 7, august: 7, agu: 7, ags: 7,
  september: 8, sep: 8, sept: 8,
  oktober: 9, october: 9, okt: 9, oct: 9,
  november: 10, nopember: 10, nov: 10,
  desember: 11, december: 11, des: 11,
};

function pad(n) {
  return String(n).padStart(2, "0");
}

function tanggalPendek(tanggal) {
  const cocok = String(tanggal || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!cocok) return tanggal || "-";
  return `${Number(cocok[3])} ${NAMA_BULAN[Number(cocok[2]) - 1]} ${cocok[1]}`;
}

function geserHari(tanggal, jumlah) {
  const d = new Date(`${tanggal}T00:00:00`);
  d.setDate(d.getDate() + jumlah);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function akhirBulan(tanggal) {
  const tahun = Number(String(tanggal).slice(0, 4));
  const bulan = Number(String(tanggal).slice(5, 7));
  const akhir = new Date(tahun, bulan, 0);
  return `${akhir.getFullYear()}-${pad(akhir.getMonth() + 1)}-${pad(akhir.getDate())}`;
}

function normalDasar(teks) {
  return String(teks || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function normalWaktuPertanyaan(teks) {
  return normalDasar(teks)
    .replace(/\bdibulan\b/g, "di bulan")
    .replace(/\bblnnya\b/g, "bulannya")
    .replace(/\bbln\b/g, "bulan")
    .replace(/\bthnnya\b/g, "tahunnya")
    .replace(/\bthn\b/g, "tahun")
    .replace(/\bth\b/g, "tahun");
}

function jarakEdit(a, b) {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let kiriAtas = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const atas = dp[j];
      dp[j] = Math.min(
        dp[j] + 1,
        dp[j - 1] + 1,
        kiriAtas + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      kiriAtas = atas;
    }
  }
  return dp[b.length];
}

function indeksBulan(kata) {
  if (Object.prototype.hasOwnProperty.call(ALIAS_BULAN, kata)) return ALIAS_BULAN[kata];
  if (kata.length >= 5) {
    for (let i = 0; i < NAMA_BULAN_PANJANG.length; i++) {
      if (jarakEdit(kata, NAMA_BULAN_PANJANG[i].toLowerCase()) <= 1) return i;
    }
  }
  return null;
}

// Bulan yang disebut, bulan bernomor ("bulan 12"), dan tahun yang menempel:
// "desember 2026 dan januari" -> Desember 2026, Januari 2027.
function temukanPenyebutanBulan(t) {
  const kata = t.split(/\s+/).filter(Boolean);
  const hasil = [];
  for (let i = 0; i < kata.length; i++) {
    let indeks = indeksBulan(kata[i]);
    let lebar = 1;
    if (indeks === null && kata[i] === "bulan" && /^(?:1[0-2]|[1-9])$/.test(kata[i + 1] || "")) {
      indeks = Number(kata[i + 1]) - 1;
      lebar = 2;
    }
    if (indeks === null) continue;
    let tahun = null;
    let lebarTotal = lebar;
    if (/^(?:19|20)\d{2}$/.test(kata[i + lebar] || "")) {
      tahun = Number(kata[i + lebar]);
      lebarTotal += 1;
    }
    hasil.push({ bulan: indeks, tahun, awal: i, akhir: i + lebarTotal - 1 });
    i += lebarTotal - 1;
  }
  return { hasil, kata };
}

function rentangSatuBulan(tahun, indeksBulan, label) {
  const mulai = `${tahun}-${pad(indeksBulan + 1)}-01`;
  return {
    mulai,
    selesai: akhirBulan(mulai),
    label: label || `${NAMA_BULAN_PANJANG[indeksBulan]} ${tahun}`,
  };
}

function rentangTahun(tahun) {
  return { mulai: `${tahun}-01-01`, selesai: `${tahun}-12-31`, label: `tahun ${tahun}` };
}

function periodeRelatif(jenis, hariIni) {
  const tahun = Number(hariIni.slice(0, 4));
  const bulan = Number(hariIni.slice(5, 7));
  let bulanAwal = 0;
  let jumlahBulan = 1;
  if (jenis === "triwulan") {
    bulanAwal = Math.floor((bulan - 1) / 3) * 3;
    jumlahBulan = 3;
  } else if (jenis === "semester") {
    bulanAwal = bulan <= 6 ? 0 : 6;
    jumlahBulan = 6;
  } else if (jenis === "tahunan") {
    bulanAwal = 0;
    jumlahBulan = 12;
  } else {
    bulanAwal = bulan - 1;
  }
  const mulai = `${tahun}-${pad(bulanAwal + 1)}-01`;
  const akhir = new Date(tahun, bulanAwal + jumlahBulan, 0);
  const selesai = `${akhir.getFullYear()}-${pad(akhir.getMonth() + 1)}-${pad(akhir.getDate())}`;
  const label =
    jenis === "triwulan"
      ? `${NAMA_BULAN[bulanAwal]}–${NAMA_BULAN[bulanAwal + 2]} ${tahun}`
      : jenis === "semester"
        ? `${NAMA_BULAN[bulanAwal]}–${NAMA_BULAN[bulanAwal + 5]} ${tahun}`
        : `tahun ${tahun}`;
  return { mulai, selesai, label };
}

// Semua rentang dari pertanyaan. Selalu array karena satu pertanyaan bisa
// menyebut beberapa bulan/tahun. Nama bulan tanpa tahun = kemunculan berikutnya.
export function bacaRentangWaktu(teks, hariIni) {
  const t = normalWaktuPertanyaan(teks);
  const tahunIni = Number(hariIni.slice(0, 4));
  const bulanIni = Number(hariIni.slice(5, 7)) - 1;
  const tanggalIni = new Date(`${hariIni}T00:00:00`);

  if (/besok/.test(t)) {
    const tanggal = geserHari(hariIni, 1);
    return [{ mulai: tanggal, selesai: tanggal, label: `besok, ${tanggalPendek(tanggal)}` }];
  }
  if (/lusa/.test(t)) {
    const tanggal = geserHari(hariIni, 2);
    return [{ mulai: tanggal, selesai: tanggal, label: `lusa, ${tanggalPendek(tanggal)}` }];
  }
  if (/kemarin/.test(t)) {
    const tanggal = geserHari(hariIni, -1);
    return [{ mulai: tanggal, selesai: tanggal, label: `kemarin, ${tanggalPendek(tanggal)}` }];
  }
  if (/hari ini/.test(t)) {
    return [{ mulai: hariIni, selesai: hariIni, label: `hari ini, ${tanggalPendek(hariIni)}` }];
  }
  if (/minggu ini|seminggu|7 hari|tujuh hari/.test(t)) {
    const akhir = geserHari(hariIni, 7);
    return [{
      mulai: hariIni,
      selesai: akhir,
      label: `minggu ini (${tanggalPendek(hariIni)} – ${tanggalPendek(akhir)})`,
    }];
  }

  const { hasil: sebutan, kata } = temukanPenyebutanBulan(t);
  if (sebutan.length > 0) {
    let sebelumnya = null;
    const denganTahun = sebutan.map((m) => {
      let tahun = m.tahun;
      if (tahun === null) {
        if (sebelumnya) {
          tahun = sebelumnya.tahun + (m.bulan < sebelumnya.bulan ? 1 : 0);
        } else {
          const tahunIniDisebut = /tahun ini/.test(t);
          const arah = /tahun lalu/.test(t) ? -1 : /tahun depan/.test(t) ? 1 : 0;
          tahun = tahunIni + arah;
          if (arah === 0 && !tahunIniDisebut && m.bulan < bulanIni) tahun += 1;
        }
      }
      sebelumnya = { bulan: m.bulan, tahun };
      return { ...m, tahun };
    });
    const hasilRentang = [];
    const sudahAda = new Set();
    const tambah = (tahun, bulan) => {
      const kunci = `${tahun}-${bulan}`;
      if (sudahAda.has(kunci)) return;
      sudahAda.add(kunci);
      hasilRentang.push(rentangSatuBulan(tahun, bulan));
    };
    for (let i = 0; i < denganTahun.length; i++) {
      const sekarang = denganTahun[i];
      const berikut = denganTahun[i + 1];
      if (berikut) {
        const antara = kata.slice(sekarang.akhir + 1, berikut.awal).join(" ");
        if (/\b(?:sampai|hingga|sd|s d)\b/.test(antara)) {
          const d = new Date(sekarang.tahun, sekarang.bulan, 1);
          const akhir = new Date(berikut.tahun, berikut.bulan, 1);
          while (d <= akhir) {
            tambah(d.getFullYear(), d.getMonth());
            d.setMonth(d.getMonth() + 1);
          }
          i += 1;
          continue;
        }
      }
      tambah(sekarang.tahun, sekarang.bulan);
    }
    return hasilRentang;
  }

  // Tahun angka, mis. "tahun 2026". Bisa lebih dari satu tahun.
  const tahunAngka = [];
  for (const m of t.matchAll(/\b(?:tahun|sepanjang|selama)\s+((?:19|20)\d{2})\b/g)) {
    const tahun = Number(m[1]);
    if (!tahunAngka.includes(tahun)) tahunAngka.push(tahun);
  }
  if (tahunAngka.length > 0) return tahunAngka.map(rentangTahun);

  if (/bulan lalu/.test(t)) {
    const d = new Date(tanggalIni.getFullYear(), tanggalIni.getMonth() - 1, 1);
    return [rentangSatuBulan(d.getFullYear(), d.getMonth(), `bulan lalu (${NAMA_BULAN[d.getMonth()]} ${d.getFullYear()})`)];
  }
  if (/bulan depan/.test(t)) {
    const d = new Date(tanggalIni.getFullYear(), tanggalIni.getMonth() + 1, 1);
    return [rentangSatuBulan(d.getFullYear(), d.getMonth(), `bulan depan (${NAMA_BULAN[d.getMonth()]} ${d.getFullYear()})`)];
  }
  if (/triwulan|kuartal/.test(t)) {
    const p = periodeRelatif("triwulan", hariIni);
    return [{ ...p, label: `triwulan ini (${p.label})` }];
  }
  if (/semester/.test(t)) {
    const p = periodeRelatif("semester", hariIni);
    return [{ ...p, label: `semester ini (${p.label})` }];
  }
  if (/tahunan|tahun ini/.test(t)) {
    const p = periodeRelatif("tahunan", hariIni);
    return [{ ...p, label: `tahun ${p.mulai.slice(0, 4)}` }];
  }
  if (/tahun lalu/.test(t)) return [rentangTahun(tahunIni - 1)];
  if (/tahun depan/.test(t)) return [rentangTahun(tahunIni + 1)];

  const maju = t.match(/\b(\d{1,2})\s+bulan\s+(?:ke depan|kedepan|berikutnya)\b/);
  if (maju) {
    const jumlah = Math.max(1, Math.min(12, Number(maju[1]) || 1));
    const hasil = [];
    for (let i = 0; i < jumlah; i++) {
      const d = new Date(tanggalIni.getFullYear(), tanggalIni.getMonth() + i, 1);
      hasil.push(rentangSatuBulan(d.getFullYear(), d.getMonth()));
    }
    return hasil;
  }

  return [rentangSatuBulan(tahunIni, bulanIni, `bulan ini (${NAMA_BULAN[bulanIni]} ${tahunIni})`)];
}

// Apakah teks menyebut waktu sendiri (bukan hanya bawaan bulan ini).
export function adaPenyebutWaktu(teks) {
  const t = normalWaktuPertanyaan(teks);
  if (temukanPenyebutanBulan(t).hasil.length > 0) return true;
  if (/\b(?:tahun|sepanjang|selama)\s+(?:19|20)\d{2}\b/.test(t)) return true;
  return /(?:hari ini|kemarin|lusa|besok|minggu ini|seminggu|7 hari|tujuh hari|bulan ini|bulan depan|bulan lalu|tahun ini|tahun depan|tahun lalu|tahunan|triwulan|kuartal|semester|\b\d{1,2}\s+bulan\s+(?:ke depan|kedepan|berikutnya))/.test(t);
}

function kumpulkanSebutanStatus(t) {
  const daftar = [
    {
      status: "belum",
      jenis: "status",
      pola: /\b(?:belum|blm|blom)\s+(?:(?:saya|aku|kami|kita|segera|di)\s+){0,2}(?:bayar|dibayar|dibayarkan|terbayar|lunas|dilunasi|kelar|beres)\b|\bmasih\s+(?:harus|perlu|wajib|mesti|kurang)\s+(?:(?:saya|aku|kami|kita|segera|di)\s+){0,2}(?:bayar|dibayar|dibayarkan|lunas|terbayar)\b|\bkurang\s+bayar\b|\bsisa\s+(?:bayar|pembayaran|tagihan)\b|\boutstanding\b|\btunggakan\b|\bnunggak\b|\butang\b|\bhutang\b/g,
    },
    {
      status: "belum",
      jenis: "kewajiban",
      // "yang harus dibayar" = belum dibayar. Dikenali terpisah supaya
      // "tidak harus dibayar" (bukan kewajiban) tidak dibalik menjadi lunas.
      pola: /\b(?:harus|wajib|mesti|perlu)\s+(?:(?:saya|aku|kami|kita|segera|di)\s+){0,2}(?:bayar|dibayar|dibayarkan|lunas|dilunasi)\b/g,
    },
    {
      status: "sudah",
      jenis: "status",
      pola: /\b(?:sudah|udah|sdh|telah)\s+(?:(?:saya|aku|kami|kita|segera|di)\s+){0,2}(?:bayar|dibayar|dibayarkan|terbayar|lunas|dilunasi|kelar|beres)\b|\blunas\b/g,
    },
  ];
  const hasil = [];
  daftar.forEach(({ status, jenis, pola }) => {
    pola.lastIndex = 0;
    let cocok;
    while ((cocok = pola.exec(t))) {
      if (!cocok[0].length) {
        pola.lastIndex += 1;
        continue;
      }
      hasil.push({ status, jenis, index: cocok.index });
    }
  });
  return hasil;
}

function statusPembayaranDinegasikan(t, index) {
  const sebelum = t.slice(0, index).trim().split(/\s+/).filter(Boolean).slice(-5).join(" ");
  // "bukan hanya yang sudah dibayar" berarti keduanya, bukan menyangkal.
  if (/\b(?:bukan|tidak|nggak|gak)\s+(?:hanya|cuma|saja)\b/.test(sebelum)) return false;
  return /\b(?:bukan|jangan|tidak|nggak|gak|tanpa|kecuali|selain|belum|blm|blom)\b/.test(sebelum);
}

// "belum" = hanya jadwal yang belum dibayar; "sudah" = sudah dibayar.
// Kalau dua status yang berlawanan sama-sama diminta tanpa penyangkalan,
// hasilnya "semua" (tampilkan keduanya).
export function bacaStatusPembayaran(teks) {
  const t = normalWaktuPertanyaan(teks);
  const status = new Set();
  kumpulkanSebutanStatus(t).forEach((sebutan) => {
    const negasi = statusPembayaranDinegasikan(t, sebutan.index);
    if (sebutan.jenis === "kewajiban") {
      if (!negasi) status.add("belum");
      return;
    }
    if (negasi) status.add(sebutan.status === "belum" ? "sudah" : "belum");
    else status.add(sebutan.status);
  });
  if (status.size !== 1) return "semua";
  return [...status][0];
}

export function adalahPertanyaanRekapPembayaran(teks) {
  const t = normalWaktuPertanyaan(teks);
  if (!/pembayaran|pelunasan|down payment|\bdp\b|cicilan|tagihan|bayar/.test(t)) return false;
  if (adaPenyebutWaktu(t)) return true;
  if (bacaStatusPembayaran(t) !== "semua") return true;
  return /(apa saja|apa aja|daftar|list|semua|bulanan|total|rekap|ringkasan|tagihan|ada pembayaran|pembayaran apa|jadwal pembayaran|jadwal bayar)/.test(t);
}

// Nama lama dipertahankan supaya pemanggil dan tes yang sudah ada tetap jalan.
export function daftarRentangPembayaran(teks, hariIni) {
  return bacaRentangWaktu(teks, hariIni);
}

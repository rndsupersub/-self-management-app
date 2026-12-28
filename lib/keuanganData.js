// lib/keuanganData.js
// Data default + helper buat fitur Keuangan.
// Struktur: Dompet, Goals, Sumber Pemasukan, Kategori, Transaksi.

import { formatTanggalLokal, getTanggalHariIniLokal, parseTanggalLokal } from "./tanggalLokal.js";

// ========== DOMPET DEFAULT ==========
// Tiga jenis dompet:
// - pemasukan: sumber uang masuk (gaji harian, mingguan, bulanan).
// - spending: pengeluaran harian (punya budget periode).
// - target: tabungan/goals (saldo dihitung dari transaksi jenis tabungan).

export const KEUANGAN_VERSI = 2;

// ========== JENIS TRANSAKSI & ATURAN ARAH UANG ==========
// Satu-satunya tempat aturan "uang pindah dari mana ke mana". Semua hitungan
// (cash, saldo dompet, pengeluaran) membaca tabel ini, jadi menambah jenis
// transaksi baru cukup menambah satu baris di sini.
// - tipeDompet: jenis dompet yang dipakai transaksi ini.
// - cash: perubahan cash (uang di luar dompet tabungan). 0 = cash tetap.
// - pengeluaran: ikut dihitung di pengeluaran bulan/minggu dan top kategori.
// Transaksi "pakai_tabungan" memakai daftar kategori Keluar yang sama.
export const JENIS_TRANSAKSI = ["masuk", "keluar", "tabungan", "pakai_tabungan", "sedekah"];

export const ARAH_UANG = {
  masuk: { tipeDompet: "pemasukan", cash: 1, pengeluaran: false },
  keluar: { tipeDompet: "spending", cash: -1, pengeluaran: true },
  tabungan: { tipeDompet: "target", cash: -1, pengeluaran: false },
  pakai_tabungan: { tipeDompet: "target", cash: 0, pengeluaran: true },
  sedekah: { tipeDompet: "spending", cash: -1, pengeluaran: true },
};

export const DEFAULT_DOMPET_PEMASUKAN = [
  { id: "gaji_harian", nama: "Gaji Harian", tipe: "pemasukan", periode: "alltime", budget: 0, warna: "green" },
  { id: "gaji_mingguan", nama: "Gaji Mingguan", tipe: "pemasukan", periode: "alltime", budget: 0, warna: "teal" },
  { id: "gaji_bulanan", nama: "Gaji Bulanan", tipe: "pemasukan", periode: "alltime", budget: 0, warna: "blue" },
];

// Dompet target untuk semua goals bawaan, supaya tabungan bisa masuk ke
// masing-masing goal (bukan cuma Dana Darurat dan Tabungan).
export const DEFAULT_GOAL_WALLET = [
  { id: "dana_darurat", nama: "Dana Darurat", tipe: "target", periode: "alltime", budget: 0, warna: "red" },
  { id: "tabungan", nama: "Tabungan", tipe: "target", periode: "alltime", budget: 0, warna: "teal" },
  { id: "kurban", nama: "Kurban", tipe: "target", periode: "alltime", budget: 0, warna: "green" },
  { id: "investasi_emas", nama: "Investasi Emas", tipe: "target", periode: "alltime", budget: 0, warna: "yellow" },
  { id: "modal_bisnis", nama: "Modal Bisnis", tipe: "target", periode: "alltime", budget: 0, warna: "blue" },
  { id: "laptop", nama: "Laptop", tipe: "target", periode: "alltime", budget: 0, warna: "indigo" },
  { id: "mobil", nama: "Mobil", tipe: "target", periode: "alltime", budget: 0, warna: "purple" },
  { id: "rumah", nama: "Rumah", tipe: "target", periode: "alltime", budget: 0, warna: "orange" },
];

export const DEFAULT_DOMPET = [
  ...DEFAULT_DOMPET_PEMASUKAN,
  {
    id: "operasional",
    nama: "Operasional",
    tipe: "spending",
    periode: "mingguan",
    budget: 0,
    warna: "blue",
  },
  {
    id: "lifestyle",
    nama: "Lifestyle",
    tipe: "spending",
    periode: "mingguan",
    budget: 0,
    warna: "purple",
  },
  {
    id: "keluarga",
    nama: "Keluarga",
    tipe: "spending",
    periode: "mingguan",
    budget: 0,
    warna: "green",
  },
  {
    id: "survey",
    nama: "Survey",
    tipe: "spending",
    periode: "mingguan",
    budget: 0,
    warna: "orange",
  },
  {
    id: "dana_main",
    nama: "Dana Main",
    tipe: "spending",
    periode: "2mingguan",
    budget: 0,
    warna: "pink",
  },
  ...DEFAULT_GOAL_WALLET,
];

// ========== GOALS DEFAULT ==========

export const DEFAULT_GOALS = [
  { id: "goal_dana_darurat", nama: "Dana Darurat", target: 2000000, walletId: "dana_darurat" },
  { id: "goal_tabungan_umum", nama: "Tabungan Umum", target: 5000000, walletId: "tabungan" },
  { id: "goal_kurban", nama: "Kurban", target: 3000000, walletId: "kurban" },
  { id: "goal_investasi_emas", nama: "Investasi Emas", target: 5000000, walletId: "investasi_emas" },
  { id: "goal_modal_bisnis", nama: "Modal Bisnis", target: 5000000, walletId: "modal_bisnis" },
  { id: "goal_laptop", nama: "Laptop", target: 20000000, walletId: "laptop" },
  { id: "goal_mobil", nama: "Mobil", target: 10000000000, walletId: "mobil" },
  { id: "goal_rumah", nama: "Rumah", target: 35000000000, walletId: "rumah" },
];

// ========== SUMBER PEMASUKAN DEFAULT ==========

export const DEFAULT_SUMBER_PEMASUKAN = [
  { id: "gaji_senin", nama: "Gaji Senin", nominal: 90000, hari: 1, walletId: "gaji_harian" },
  { id: "gaji_sabtu", nama: "Gaji Sabtu", nominal: 450000, hari: 6, walletId: "gaji_mingguan" },
  { id: "gaji_25", nama: "Gaji Tanggal 25", nominal: 2000000, tanggal: 25, walletId: "gaji_bulanan" },
];

// ========== DATA AWAL AKUN BARU (NETRAL) ==========
// Dipakai hanya saat akun baru dibuat. Akun lama tetap memakai konstanta di atas.

export const DEFAULT_DOMPET_BARU = [
  ...DEFAULT_DOMPET_PEMASUKAN,
  { id: "harian", nama: "Harian", tipe: "spending", periode: "mingguan", budget: 0, warna: "blue" },
  { id: "tabungan", nama: "Tabungan", tipe: "target", periode: "alltime", saldo: 0, warna: "teal" },
];

export const DEFAULT_GOALS_BARU = [];

export const DEFAULT_SUMBER_PEMASUKAN_BARU = [];

export const DEFAULT_KATEGORI_BARU = {
  masuk: [
    { id: "kat_gaji", nama: "Gaji" },
    { id: "kat_bonus", nama: "Bonus" },
    { id: "kat_lainnya_masuk", nama: "Lainnya" },
  ],
  keluar: [
    { id: "kat_operasional", nama: "Operasional" },
    { id: "kat_rumah_tangga", nama: "Rumah Tangga" },
    { id: "kat_lainnya_keluar", nama: "Lainnya" },
  ],
  tabungan: [
    { id: "kat_tabungan", nama: "Setor Tabungan" },
  ],
  sedekah: [
    { id: "kat_sedekah", nama: "Sedekah" },
  ],
};

// ========== KATEGORI DEFAULT ==========

export const DEFAULT_KATEGORI = {
  masuk: [
    { id: "kat_gaji_senin", nama: "Gaji Senin" },
    { id: "kat_gaji_sabtu", nama: "Gaji Sabtu" },
    { id: "kat_gaji_25", nama: "Gaji Tanggal 25" },
    { id: "kat_bonus", nama: "Bonus" },
    { id: "kat_thr", nama: "THR" },
    { id: "kat_lainnya_masuk", nama: "Lainnya" },
  ],
  keluar: [
    { id: "kat_operasional", nama: "Operasional" },
    { id: "kat_lifestyle", nama: "Lifestyle" },
    { id: "kat_keluarga", nama: "Keluarga" },
    { id: "kat_survey", nama: "Survey" },
    { id: "kat_dana_main", nama: "Dana Main" },
    { id: "kat_darurat", nama: "Darurat" },
    { id: "kat_tak_terduga", nama: "Tak Terduga" },
    { id: "kat_lainnya_keluar", nama: "Lainnya" },
  ],
  tabungan: [
    { id: "kat_dana_darurat", nama: "Setor Dana Darurat" },
    { id: "kat_tabungan_umum", nama: "Setor Tabungan Umum" },
    { id: "kat_kurban", nama: "Setor Kurban" },
    { id: "kat_investasi_emas", nama: "Beli Emas" },
    { id: "kat_modal_bisnis", nama: "Setor Modal Bisnis" },
    { id: "kat_laptop", nama: "Setor Laptop" },
    { id: "kat_mobil", nama: "Setor Mobil" },
    { id: "kat_rumah", nama: "Setor Rumah" },
  ],
  sedekah: [
    { id: "kat_sedekah_rutin", nama: "Sedekah Rutin" },
    { id: "kat_sedekah_lainnya", nama: "Sedekah Lainnya" },
  ],
};

// ========== HELPER: KATEGORI EFEKTIF ==========
// Web & Telegram harus baca daftar yang sama. Kalau user belum pernah nyimpen
// kategori (atau nyimpen array kosong), pakai kategori netral milik akun baru,
// bukan kategori pemilik. Wizard Telegram tetap punya pilihan kategori.

export function getKategoriList(userKategori = {}) {
  const hasil = {};
  Object.keys(DEFAULT_KATEGORI_BARU).forEach((jenis) => {
    const list = userKategori?.[jenis];
    hasil[jenis] =
      Array.isArray(list) && list.length > 0
        ? list
        : DEFAULT_KATEGORI_BARU[jenis];
  });
  return hasil;
}

// Daftar kategori untuk satu jenis transaksi. "Pakai Tabungan" adalah uang
// keluar, jadi memakai daftar kategori Keluar yang sama (tidak perlu daftar
// baru tiap ada jenis transaksi baru).
export function daftarKategori(kategoriList, jenis) {
  const efektif = getKategoriList(kategoriList);
  const kunci = jenis === "pakai_tabungan" ? "keluar" : jenis;
  return efektif[kunci] || [];
}

// ========== HELPER: NAMA KATEGORI TRANSAKSI ==========
// Transaksi nyimpen `kategoriId`; data lama cuma punya `walletId` atau `kategori`.
// Resolve berlapis biar Top 5 / Riwayat nggak collapse jadi "Tanpa Kategori".

export function cariKategoriById(kategoriList, id) {
  if (!id) return null;
  for (const jenis of ["masuk", "keluar", "tabungan", "sedekah"]) {
    const ketemu = (kategoriList?.[jenis] || []).find((k) => k.id === id);
    if (ketemu) return ketemu;
  }
  return null;
}

export function namaKategoriTransaksi(trx, kategoriList = DEFAULT_KATEGORI_BARU, dompetList) {
  // Selalu pakai daftar efektif: user yang belum pernah nyimpen kategori tetap
  // dapat default netral, jadi Top 5 / Riwayat nggak jatuh ke "Tanpa Kategori" palsu.
  const daftar = getKategoriList(kategoriList);
  const daftarDompet = Array.isArray(dompetList) && dompetList.length > 0 ? dompetList : DEFAULT_DOMPET_BARU;

  const kat = cariKategoriById(daftar, trx?.kategoriId);
  if (kat) return kat.nama;

  if (trx?.kategori) {
    const legacy = cariKategoriById(daftar, trx.kategori);
    return legacy ? legacy.nama : trx.kategori;
  }

  if (trx?.walletId) {
    const dompet = daftarDompet.find((d) => d.id === trx.walletId);
    if (dompet) return dompet.nama;
  }

  return trx?.jenis === "sedekah" || trx?.tipe === "sedekah"
    ? "Sedekah"
    : "Tanpa Kategori";
}

// ========== SETTING DEFAULT ==========

export const DEFAULT_SETTING = {
  warningPersen: 80,
  dangerPersen: 100,
};

// ========== HELPER: DOMPET DARI KATEGORI ==========
// Satu sumber logika buat web & Telegram. Dulu Telegram nanya dompet manual,
// sementara web nurunin dari nama kategori — sekarang dua-duanya pakai ini.
// Id kategori default dipetakan langsung, jadi rename nama kategori (mis.
// "Operasional" → "Transport") tidak memutus dompetnya.
const WALLET_DARI_KATEGORI = {
  kat_gaji_senin: "gaji_harian",
  kat_gaji_sabtu: "gaji_mingguan",
  kat_gaji_25: "gaji_bulanan",
  kat_bonus: "gaji_bulanan",
  kat_thr: "gaji_bulanan",
  kat_operasional: "operasional",
  kat_rumah_tangga: "keluarga",
  kat_lifestyle: "lifestyle",
  kat_keluarga: "keluarga",
  kat_survey: "survey",
  kat_dana_main: "dana_main",
  kat_darurat: "dana_darurat",
  kat_tak_terduga: "dana_darurat",
  kat_dana_darurat: "dana_darurat",
  kat_tabungan_umum: "tabungan",
  kat_kurban: "kurban",
  kat_investasi_emas: "investasi_emas",
  kat_modal_bisnis: "modal_bisnis",
  kat_laptop: "laptop",
  kat_mobil: "mobil",
  kat_rumah: "rumah",
};

export function deriveWalletId(kategoriList, jenis, kategoriId, dompetList = []) {
  // "Pakai Tabungan" memakai daftar kategori Keluar yang sama.
  const daftarKat = Array.isArray(kategoriList?.[jenis])
    ? kategoriList[jenis]
    : jenis === "pakai_tabungan" && Array.isArray(kategoriList?.keluar)
      ? kategoriList.keluar
      : [];
  const kategoriObj = daftarKat.find((k) => k.id === kategoriId);
  const daftarDompet = Array.isArray(dompetList) ? dompetList.filter(Boolean) : [];
  const tipeUtama = ARAH_UANG[jenis]?.tipeDompet || "spending";

  // Hanya kembalikan dompet yang benar-benar ada dan tipenya cocok dengan jenis
  // transaksi. Tanpa daftar dompet (data lama), tetap pakai id yang disarankan.
  const ada = (id) => {
    if (!id) return false;
    if (daftarDompet.length === 0) return true;
    const d = daftarDompet.find((x) => x.id === id);
    return !!d && d.tipe === tipeUtama;
  };

  const punyaDompetTipe = daftarDompet.some((d) => d.tipe === tipeUtama);
  const pilihCadangan = () => {
    const pilihan = daftarDompet.find((d) => d.tipe === tipeUtama);
    if (pilihan) return pilihan.id;
    // Dompet pemasukan belum dibuat (data lama): arahkan ke dompet pemasukan
    // bawaan, bukan ke dompet pengeluaran.
    if (tipeUtama === "pemasukan") return "gaji_bulanan";
    if (daftarDompet.length === 0 && tipeUtama === "target") return "tabungan";
    return daftarDompet[0]?.id || "";
  };

  if (!kategoriObj) return pilihCadangan();

  // Mapping id dulu: tahan rename dan tidak bergantung teks.
  const petaId = WALLET_DARI_KATEGORI[kategoriId];
  if (petaId && (ada(petaId) || (tipeUtama === "pemasukan" && !punyaDompetTipe))) {
    return petaId;
  }
  if (kategoriObj.walletId) {
    const dompetTertaut = daftarDompet.find((d) => d.id === kategoriObj.walletId);
    if (dompetTertaut) return dompetTertaut.id;
  }
  const nama = (kategoriObj.nama || "").toLowerCase();
  // Custom wallet: cocokkan nama kategori dengan nama dompet.
  const dompetCocok = daftarDompet.find(
    (d) => d.tipe === tipeUtama && String(d.nama || "").toLowerCase() === nama
  );
  if (dompetCocok) return dompetCocok.id;

  // "Rumah Tangga" adalah pengeluaran rumah, bukan tabungan rumah.
  // Cek dulu sebelum aturan "rumah" di bawah.
  if (nama.includes("rumah tangga")) {
    const keluarga = daftarDompet.find((d) => d.id === "keluarga");
    const spending = daftarDompet.find((d) => d.tipe === "spending");
    const pilihan = keluarga || spending;
    if (pilihan) return pilihan.id;
  }

  const cocokNama =
    jenis === "masuk"
      ? [
          ["harian", "gaji_harian"],
          ["mingguan", "gaji_mingguan"],
          ["bulanan", "gaji_bulanan"],
          ["tanggal", "gaji_bulanan"],
          ["senin", "gaji_harian"],
          ["sabtu", "gaji_mingguan"],
          ["gaji", "gaji_bulanan"],
          ["bonus", "gaji_bulanan"],
          ["thr", "gaji_bulanan"],
        ]
      : [
          ["dana darurat", "dana_darurat"],
          ["tabungan", "tabungan"],
          ["laptop", "laptop"],
          ["mobil", "mobil"],
          ["rumah", "rumah"],
          ["kurban", "kurban"],
          ["emas", "investasi_emas"],
          ["modal bisnis", "modal_bisnis"],
          ["modal clothing", "modal_bisnis"],
          ["operasional", "operasional"],
          ["bensin", "operasional"],
          ["lifestyle", "lifestyle"],
          ["keluarga", "keluarga"],
          ["survey", "survey"],
          ["dana main", "dana_main"],
          ["sedekah", "sedekah"],
        ];
  for (const [kata, id] of cocokNama) {
    if (nama.includes(kata) && (ada(id) || (tipeUtama === "pemasukan" && !punyaDompetTipe))) {
      return id;
    }
  }

  // Cadangan terakhir: dompet dengan tipe yang sesuai jenis transaksi.
  return pilihCadangan();
}

// Lengkapi dompet untuk data lama tanpa menghapus dompet/goal yang sudah ada:
// - Tambahkan dompet pemasukan (Gaji Harian/Mingguan/Bulanan) kalau belum ada.
// - Buatkan dompet target untuk goal yang walletId-nya belum terdaftar
//   (mis. Kurban, Investasi Emas, Modal Bisnis).
// - Pisahkan goal bawaan Laptop/Mobil/Rumah dari dompet Tabungan bersama.
export function lengkapiDompetGoals(dompetList, goalsList) {
  const dompetAwal = Array.isArray(dompetList) ? dompetList.filter(Boolean) : [];
  const goalsAwal = Array.isArray(goalsList) ? goalsList.filter(Boolean) : [];
  let berubah = false;
  const dompet = [...dompetAwal];
  const adaId = (id) => dompet.some((d) => d.id === id);

  const punyaPemasukan = dompet.some((d) => d.tipe === "pemasukan");
  if (!punyaPemasukan) {
    DEFAULT_DOMPET_PEMASUKAN.forEach((d) => {
      if (!adaId(d.id)) {
        dompet.push({ ...d });
        berubah = true;
      }
    });
  }

  const pindahDariTabungan = {
    goal_laptop: "laptop",
    goal_mobil: "mobil",
    goal_rumah: "rumah",
  };

  const goals = goalsAwal.map((g) => {
    let walletId = g.walletId;
    if (walletId === "tabungan") {
      const namaGoal = String(g.nama || "").toLowerCase();
      const dariNama = namaGoal.includes("laptop")
        ? "laptop"
        : namaGoal.includes("mobil")
          ? "mobil"
          : namaGoal.includes("rumah")
            ? "rumah"
            : "";
      const targetPisah = pindahDariTabungan[g.id] || dariNama;
      if (targetPisah) walletId = targetPisah;
    }
    if (walletId && !adaId(walletId)) {
      const bawaan = DEFAULT_GOAL_WALLET.find((d) => d.id === walletId);
      dompet.push(
        bawaan
          ? { ...bawaan }
          : {
              id: walletId,
              nama: g.nama || walletId,
              tipe: "target",
              periode: "alltime",
              budget: 0,
              warna: "teal",
            }
      );
      berubah = true;
    }
    if (walletId !== g.walletId) {
      berubah = true;
      return { ...g, walletId };
    }
    return g;
  });

  return {
    dompetList: berubah ? dompet : dompetAwal,
    goalsList: berubah ? goals : goalsAwal,
    berubah,
  };
}

// ========== HELPER: 1 GOAL = 1 DOMPET TARGET ==========
// Setiap goal wajib punya dompet target sendiri. Kalau dua goal memakai dompet
// yang sama atau dompetnya belum ada, goal kedua dibuatkan dompet baru.
export function sinkronDompetGoals(dompetList, goalsList) {
  const dompetAwal = Array.isArray(dompetList) ? dompetList.filter(Boolean) : [];
  const goalsAwal = Array.isArray(goalsList) ? goalsList.filter(Boolean) : [];
  let berubah = false;
  const dompet = [...dompetAwal];
  const dipakai = new Set();
  const warnaCadangan = ["red", "teal", "green", "yellow", "blue", "indigo", "purple", "orange"];

  const goals = goalsAwal.map((g, i) => {
    const adaDompet =
      g.walletId && dompet.some((d) => d.id === g.walletId && d.tipe === "target");
    const unik = g.walletId && !dipakai.has(g.walletId);
    if (!adaDompet || !unik) {
      const idBaru = generateId("dompet");
      dompet.push({
        id: idBaru,
        nama: g.nama || "Target",
        tipe: "target",
        periode: "alltime",
        budget: 0,
        warna: warnaCadangan[i % warnaCadangan.length],
      });
      dipakai.add(idBaru);
      berubah = true;
      return { ...g, walletId: idBaru };
    }
    dipakai.add(g.walletId);
    return g;
  });

  return {
    dompetList: berubah ? dompet : dompetAwal,
    goalsList: berubah ? goals : goalsAwal,
    berubah,
  };
}

// ========== HELPER: SUMBER PEMASUKAN ↔ DOMPET PEMASUKAN ==========
// Sumber pemasukan rutin disambungkan ke satu dompet pemasukan (gaji harian,
// mingguan, atau bulanan). Data lama dicocokkan dari nama sumbernya.
export function resolveWalletSumberPemasukan(sumber, dompetList) {
  const daftar = Array.isArray(dompetList)
    ? dompetList.filter((d) => d?.tipe === "pemasukan")
    : [];
  if (daftar.length === 0) return "";
  if (sumber?.walletId && daftar.some((d) => d.id === sumber.walletId)) {
    return sumber.walletId;
  }
  const nama = String(sumber?.nama || "").toLowerCase();
  const pola = [
    ["harian", "gaji_harian"],
    ["senin", "gaji_harian"],
    ["mingguan", "gaji_mingguan"],
    ["sabtu", "gaji_mingguan"],
    ["bulanan", "gaji_bulanan"],
    ["tanggal", "gaji_bulanan"],
  ];
  for (const [kata, id] of pola) {
    if (nama.includes(kata) && daftar.some((d) => d.id === id)) return id;
  }
  return daftar[0].id;
}

// Aturan jadwal satu sumber pemasukan: mingguan (hari 1=Senin … 6=Sabtu)
// atau bulanan (tanggal 1–31). Data lama yang hanya punya `hari`/`tanggal`
// tetap dikenali.
export function periodeSumberPemasukan(sumber) {
  if (!sumber) return null;
  if (sumber.periode === "bulanan" || (!sumber.hari && sumber.tanggal)) {
    const tanggal = Number(sumber.tanggal);
    if (Number.isInteger(tanggal) && tanggal >= 1 && tanggal <= 31) {
      return { periode: "bulanan", tanggal };
    }
    return null;
  }
  if (sumber.periode === "mingguan" || sumber.hari) {
    const hari = Number(sumber.hari);
    if (Number.isInteger(hari) && hari >= 0 && hari <= 6) {
      return { periode: "mingguan", hari };
    }
  }
  return null;
}

export const NAMA_HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export function labelJadwalSumber(sumber) {
  const aturan = periodeSumberPemasukan(sumber);
  if (!aturan) return "Tanpa jadwal";
  if (aturan.periode === "mingguan") return `Setiap ${NAMA_HARI[aturan.hari]}`;
  return `Setiap tanggal ${aturan.tanggal}`;
}

export function lengkapiSumberPemasukan(sumberList, dompetList, hariIni = "") {
  const awal = Array.isArray(sumberList) ? sumberList.filter(Boolean) : [];
  let berubah = false;
  const hasil = awal.map((s) => {
    const walletId = resolveWalletSumberPemasukan(s, dompetList);
    const aturan = periodeSumberPemasukan(s);
    const baru = { ...s };
    if (walletId && walletId !== baru.walletId) baru.walletId = walletId;
    if (!baru.mulai && hariIni) baru.mulai = hariIni;
    if (aturan?.periode === "mingguan") {
      baru.periode = "mingguan";
      baru.hari = aturan.hari;
      delete baru.tanggal;
    } else if (aturan?.periode === "bulanan") {
      baru.periode = "bulanan";
      baru.tanggal = aturan.tanggal;
      delete baru.hari;
    }
    const sama =
      baru.walletId === s.walletId &&
      baru.mulai === s.mulai &&
      baru.periode === s.periode &&
      baru.hari === s.hari &&
      baru.tanggal === s.tanggal;
    if (!sama) berubah = true;
    return sama ? s : baru;
  });
  return { sumberList: berubah ? hasil : awal, berubah };
}

// Kategori masuk untuk transaksi otomatis: cocokkan dompet pemasukan dulu,
// lalu nama kategori, lalu "Lainnya".
function kategoriUntukSumber(sumber, kategoriList, walletId = "") {
  const daftar = Array.isArray(kategoriList?.masuk) ? kategoriList.masuk : [];
  if (daftar.length === 0) return "";
  const cocokDompet = daftar.find((k) => WALLET_DARI_KATEGORI[k.id] === walletId);
  if (walletId && cocokDompet) return cocokDompet.id;
  const nama = String(sumber?.nama || "").toLowerCase();
  const cocokNama = daftar.find((k) => {
    const n = String(k.nama || "").toLowerCase();
    return n && (nama.includes(n) || n.includes(nama));
  });
  if (cocokNama) return cocokNama.id;
  return (
    daftar.find((k) => k.id === "kat_lainnya_masuk")?.id || daftar[0].id
  );
}

// Semua tanggal jatuh tempo satu sumber di rentang mulai–sampai (inklusif).
export function tanggalJatuhTempoSumber(sumber, mulai, sampai) {
  const aturan = periodeSumberPemasukan(sumber);
  if (!aturan || !mulai || !sampai || mulai > sampai) return [];
  const awal = parseTanggalLokal(mulai);
  const akhir = parseTanggalLokal(sampai);
  if (!awal || !akhir) return [];
  awal.setHours(0, 0, 0, 0);
  akhir.setHours(0, 0, 0, 0);
  const hasil = [];
  if (aturan.periode === "mingguan") {
    for (let d = new Date(awal); d <= akhir; d.setDate(d.getDate() + 1)) {
      if (d.getDay() === aturan.hari) hasil.push(formatTanggalLokal(d));
    }
    return hasil;
  }
  let tahun = awal.getFullYear();
  let bulan = awal.getMonth();
  const tahunAkhir = akhir.getFullYear();
  const bulanAkhir = akhir.getMonth();
  while (tahun < tahunAkhir || (tahun === tahunAkhir && bulan <= bulanAkhir)) {
    const hariMaks = new Date(tahun, bulan + 1, 0).getDate();
    const tanggal = Math.min(aturan.tanggal, hariMaks);
    const d = new Date(tahun, bulan, tanggal);
    if (d >= awal && d <= akhir) hasil.push(formatTanggalLokal(d));
    bulan += 1;
    if (bulan > 11) {
      bulan = 0;
      tahun += 1;
    }
  }
  return hasil;
}

// Apakah jadwal sumber berubah (mis. Senin → Selasa atau tanggal 25 → 1)?
export function jadwalSumberBerubah(sumberLama, sumberBaru) {
  const lama = periodeSumberPemasukan(sumberLama);
  const baru = periodeSumberPemasukan(sumberBaru);
  if (!lama && !baru) return false;
  if (!lama || !baru) return true;
  if (lama.periode !== baru.periode) return true;
  return lama.periode === "mingguan"
    ? lama.hari !== baru.hari
    : lama.tanggal !== baru.tanggal;
}

// Tanggal mulai efektif setelah sumber diedit. Kalau jadwal berubah dan user
// tidak memilih tanggal mulai baru, mulai dipindah ke hari ini supaya tanggal
// lama tidak dibuat ulang (dobel). Edit nominal/nama/dompet tidak mengubah
// tanggal mulai.
export function mulaiSumberSetelahEdit(sumberLama, sumberBaru, mulaiForm, hariIni) {
  const mulaiLama = sumberLama?.mulai || hariIni;
  if (
    jadwalSumberBerubah(sumberLama, sumberBaru) &&
    (!mulaiForm || mulaiForm === mulaiLama)
  ) {
    return hariIni;
  }
  return mulaiForm || hariIni;
}

// Isi otomatis transaksi pemasukan dari Sumber Pemasukan sampai hari ini.
// Kunci `sumberId|tanggal` disimpan terpisah supaya transaksi yang sudah
// pernah dibuat (atau sengaja dihapus user) tidak dibuat ulang.
// Sekaligus merapikan transaksi tersimpan:
// - transaksi otomatis dobel untuk sumber & tanggal yang sama dihapus;
// - transaksi otomatis yang sumbernya diedit (nominal/dompet/kategori/nama)
//   ikut disamakan, kecuali yang sudah diedit manual oleh user.
export function buatTransaksiRutin({
  sumberList = [],
  dompetList = [],
  kategoriList = DEFAULT_KATEGORI,
  keuanganTransaksi = {},
  sampaiTanggal = getTanggalHariIni(),
  kunciDibuat = [],
} = {}) {
  const kunciSet = new Set(Array.isArray(kunciDibuat) ? kunciDibuat : []);
  let kunciBerubah = false;
  const kategoriEfektif = getKategoriList(kategoriList);
  const daftarSumber = (Array.isArray(sumberList) ? sumberList : []).filter(Boolean);
  const sumberById = new Map(daftarSumber.map((s) => [s.id, s]));
  let adaPerubahan = false;
  let jumlah = 0;
  let jumlahDuplikatDihapus = 0;

  // 1) Rapikan transaksi yang sudah tersimpan. Kunci dari transaksi otomatis
  // yang sudah ada juga dimasukkan ke kunciSet, jadi walau daftar kunci di
  // Firestore hilang/terlambat, transaksi rutin tidak dibuat dua kali.
  const hasil = {};
  Object.entries(keuanganTransaksi || {}).forEach(([tanggal, list]) => {
    if (!Array.isArray(list)) {
      if (list !== undefined) hasil[tanggal] = list;
      return;
    }
    const kunciTerpakai = new Set();
    const listRapi = [];
    list.forEach((mentah) => {
      const trx = normalisasiTrx(mentah);
      if (trx.otomatis && trx.sumberId) {
        const tanggalRutin = trx.tanggalRutin || tanggal;
        const kunci = `${trx.sumberId}|${tanggalRutin}`;
        if (kunciTerpakai.has(kunci)) {
          jumlahDuplikatDihapus += 1;
          adaPerubahan = true;
          return;
        }
        kunciTerpakai.add(kunci);
        if (!kunciSet.has(kunci)) {
          kunciSet.add(kunci);
          kunciBerubah = true;
        }
        const sumber = sumberById.get(trx.sumberId);
        if (sumber && !trx.dieditManual) {
          const nominal = Math.round(Number(sumber.nominal) || 0);
          const walletId = resolveWalletSumberPemasukan(sumber, dompetList);
          const kategoriId = kategoriUntukSumber(sumber, kategoriEfektif, walletId);
          const catatan = `Otomatis: ${sumber.nama || "Sumber pemasukan"}`;
          const perluSamakan =
            nominal > 0 &&
            walletId &&
            (Number(trx.nominal) !== nominal ||
              trx.walletId !== walletId ||
              (kategoriId && trx.kategoriId !== kategoriId) ||
              trx.catatan !== catatan);
          if (perluSamakan) {
            listRapi.push({
              ...trx,
              nominal,
              walletId,
              ...(kategoriId ? { kategoriId } : {}),
              catatan,
              updatedAt: new Date().toISOString(),
            });
            adaPerubahan = true;
            return;
          }
        }
      }
      listRapi.push(mentah);
    });
    if (listRapi.length > 0) hasil[tanggal] = listRapi;
    else adaPerubahan = true;
  });

  // 2) Buat transaksi yang belum ada sampai tanggal acuan.
  daftarSumber.forEach((sumber) => {
    if (sumber.otomatis === false) return;
    const nominal = Math.round(Number(sumber.nominal) || 0);
    if (nominal <= 0) return;
    const walletId = resolveWalletSumberPemasukan(sumber, dompetList);
    if (!walletId) return;
    const tanggalList = tanggalJatuhTempoSumber(sumber, sumber.mulai, sampaiTanggal);
    if (tanggalList.length === 0) return;
    const kategoriId = kategoriUntukSumber(sumber, kategoriEfektif, walletId);
    tanggalList.forEach((tanggal) => {
      const kunci = `${sumber.id}|${tanggal}`;
      if (kunciSet.has(kunci)) return;
      kunciSet.add(kunci);
      kunciBerubah = true;
      const sekarang = new Date().toISOString();
      const trx = {
        id: generateId("trx"),
        jenis: "masuk",
        kategoriId,
        nominal,
        metode: "Transfer",
        catatan: `Otomatis: ${sumber.nama || "Sumber pemasukan"}`,
        walletId,
        sumberId: sumber.id,
        tanggalRutin: tanggal,
        otomatis: true,
        createdAt: sekarang,
        updatedAt: sekarang,
      };
      const listLama = Array.isArray(hasil[tanggal]) ? hasil[tanggal] : [];
      hasil[tanggal] = [...listLama, trx];
      jumlah += 1;
      adaPerubahan = true;
    });
  });

  return {
    keuanganTransaksi: adaPerubahan ? hasil : keuanganTransaksi,
    kunciDibuat: [...kunciSet],
    jumlah,
    jumlahDuplikatDihapus,
    berubah: adaPerubahan || kunciBerubah,
  };
}

// ========== HELPER: GENERATE ID ==========

export function generateId(prefix = "id") {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
}

// ========== HELPER: FORMAT RUPIAH ==========

export function formatRupiah(angka) {
  if (!angka || angka === 0) return "Rp 0";
  return "Rp " + Math.round(angka).toLocaleString("id-ID");
}

// Format ringkas buat sumbu grafik: 540 rb, 1,2 jt, 3 M.
export function formatRupiahSingkat(angka) {
  const nilai = Number(angka) || 0;
  const n = Math.abs(nilai);
  const tanda = nilai < 0 ? "-" : "";
  const potong = (v, desimal) => {
    const teks = v.toFixed(desimal).replace(".", ",");
    return desimal > 0 ? teks.replace(/,0$/, "") : teks;
  };
  if (n >= 1_000_000_000) return `${tanda}${potong(n / 1_000_000_000, n >= 10_000_000_000 ? 0 : 1)} M`;
  if (n >= 1_000_000) return `${tanda}${potong(n / 1_000_000, n >= 10_000_000 ? 0 : 1)} jt`;
  if (n >= 1_000) return `${tanda}${Math.round(n / 1_000)} rb`;
  return `${tanda}${n}`;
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
  if (opsi === "hari") {
    return d.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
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

// ========== HELPER: TANGGAL HARI INI ==========

export function getTanggalHariIni() {
  return getTanggalHariIniLokal();
}

// ========== HELPER: TAMBAH HARI ==========

export function tambahHari(dateStr, jumlah) {
  const d = parseTanggalLokal(dateStr);
  if (!d) return "";
  d.setDate(d.getDate() + jumlah);
  return formatTanggalLokal(d);
}

// ========== HELPER: GET MINGGU RANGE ==========
// Senin-Minggu

export function getMingguRange(dateStr) {
  const date = parseTanggalLokal(dateStr);
  if (!date) return { tanggalMulai: "", tanggalSelesai: "" };
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  const senin = new Date(date.setDate(diff));
  senin.setHours(0, 0, 0, 0);
  const minggu = new Date(senin);
  minggu.setDate(senin.getDate() + 6);

  return {
    tanggalMulai: formatTanggalLokal(senin),
    tanggalSelesai: formatTanggalLokal(minggu),
  };
}

// ========== HELPER: GET BULAN RANGE ==========

export function getBulanRange(dateStr) {
  let date = parseTanggalLokal(dateStr);
  if (!date) date = new Date();
  const year = date.getFullYear();
  const month = date.getMonth();

  return {
    tanggalMulai: formatTanggalLokal(new Date(year, month, 1)),
    tanggalSelesai: formatTanggalLokal(new Date(year, month + 1, 0)),
    bulan: `${year}-${String(month + 1).padStart(2, "0")}`,
  };
}

// ========== HELPER: FLATTEN TRANSAKSI ==========
// Transaksi disimpan per tanggal. Helper ini bikin array flat.

// Data lama (Sheets / versi awal) kadang nyimpen `tipe` & `jumlah`, bukan
// `jenis` & `nominal`. Normalisasi di sini biar transaksi lama tetap kehitung.

export function normalisasiTrx(trx = {}) {
  const jenis = trx.jenis || trx.tipe || "";
  const nominal = Number(trx.nominal ?? trx.jumlah ?? 0) || 0;
  return { ...trx, jenis, nominal };
}

export function flattenTransaksi(keuanganTransaksi) {
  if (!keuanganTransaksi || typeof keuanganTransaksi !== "object") return [];
  const result = [];
  Object.entries(keuanganTransaksi).forEach(([tanggal, list]) => {
    if (Array.isArray(list)) {
      list.forEach((trx) => {
        result.push({ ...normalisasiTrx(trx), tanggal });
      });
    }
  });
  return result;
}

// ========== HELPER: AKSI TRANSAKSI (DELTA) ==========
// Dipakai web & Telegram: simpan sebagai aksi (tambah/edit/hapus), bukan
// menimpa seluruh peta. Hasilnya tulisan yang telat nggak menghapus
// perubahan yang sudah tersimpan.

export function terapkanAksiTransaksi(keuanganTransaksi, { aksi, tanggal, trx, id } = {}) {
  const baru = { ...(keuanganTransaksi || {}) };
  if (!tanggal) return baru;
  const list = Array.isArray(baru[tanggal]) ? [...baru[tanggal]] : [];

  if (aksi === "tambah") {
    list.push(normalisasiTrx(trx));
  } else if (aksi === "edit") {
    const idx = list.findIndex((t) => t.id === id);
    if (idx === -1) list.push(normalisasiTrx(trx));
    else list[idx] = normalisasiTrx({ ...list[idx], ...trx });
  } else if (aksi === "hapus") {
    const sisa = list.filter((t) => t.id !== id);
    if (sisa.length > 0) baru[tanggal] = sisa;
    else delete baru[tanggal];
    return baru;
  }

  if (list.length > 0) baru[tanggal] = list;
  else delete baru[tanggal];
  return baru;
}

// ========== HELPER: HITUNG TOTAL BY JENIS ==========

export function hitungTotalByJenis(keuanganTransaksi, jenis, filterFn = null) {
  const flat = flattenTransaksi(keuanganTransaksi);
  return flat
    .filter((trx) => {
      if (trx.jenis !== jenis) return false;
      if (filterFn && !filterFn(trx)) return false;
      return true;
    })
    .reduce((sum, trx) => sum + (Number(trx.nominal) || 0), 0);
}

// Tanggal acuan opsional (dipakai Dashboard untuk melihat periode lampau):
// default hari ini, jadi semua pemanggil lama tetap berjalan sama.
function batasSampai(tanggalAcuan) {
  const hariIni = getTanggalHariIni();
  return tanggalAcuan && tanggalAcuan < hariIni ? tanggalAcuan : null;
}

// ========== HELPER: HITUNG CASH ==========
// Mengikuti ARAH_UANG: hanya jenis yang mengubah cash yang dihitung.
// "pakai_tabungan" tidak mengubah cash karena uangnya sudah berkurang saat
// disetor ke dompet tabungan.

export function hitungCash(keuanganTransaksi, sampaiTanggal = null) {
  let cash = 0;
  flattenTransaksi(keuanganTransaksi).forEach((trx) => {
    if (sampaiTanggal && trx.tanggal > sampaiTanggal) return;
    const aturan = ARAH_UANG[trx.jenis];
    if (!aturan) return;
    cash += aturan.cash * (Number(trx.nominal) || 0);
  });
  return cash;
}

// Total pengeluaran nyata (keluar, sedekah, pakai tabungan) yang lolos filter.
function hitungPengeluaran(keuanganTransaksi, filterFn = null) {
  return flattenTransaksi(keuanganTransaksi).reduce((sum, trx) => {
    const aturan = ARAH_UANG[trx.jenis];
    if (!aturan?.pengeluaran) return sum;
    if (filterFn && !filterFn(trx)) return sum;
    return sum + (Number(trx.nominal) || 0);
  }, 0);
}

// ========== HELPER: PENGELUARAN BULAN INI ==========

export function hitungPengeluaranBulanIni(keuanganTransaksi, tanggalAcuan = getTanggalHariIni()) {
  const bulanIni = getBulanRange(tanggalAcuan).bulan;
  return hitungPengeluaran(keuanganTransaksi, (trx) => trx.tanggal.startsWith(bulanIni));
}

// ========== HELPER: PENGELUARAN MINGGU INI ==========

export function hitungPengeluaranMingguIni(keuanganTransaksi, tanggalAcuan = getTanggalHariIni()) {
  const range = getMingguRange(tanggalAcuan);
  return hitungPengeluaran(
    keuanganTransaksi,
    (trx) => trx.tanggal >= range.tanggalMulai && trx.tanggal <= range.tanggalSelesai
  );
}

// ========== HELPER: REALISASI WALLET ==========
// Total keluar dari wallet tertentu di periode tertentu

export function hitungRealisasiWallet(
  keuanganTransaksi,
  walletId,
  periode,
  tanggalAcuan = getTanggalHariIni()
) {
  const range =
    periode === "mingguan"
      ? getMingguRange(tanggalAcuan)
      : periode === "2mingguan"
      ? {
          tanggalMulai: tambahHari(tanggalAcuan, -13),
          tanggalSelesai: tanggalAcuan,
        }
      : getBulanRange(tanggalAcuan);

  const dalamPeriode = (trx) =>
    trx.tanggal >= range.tanggalMulai && trx.tanggal <= range.tanggalSelesai;

  // "keluar" memakai dompet spending di field walletId. "pakai_tabungan"
  // sumbernya dompet target (walletId); dompet pengeluaran yang budgetnya
  // terpakai ada di field dompetKeluar. Transaksi lama tanpa dompetKeluar
  // tidak ikut dihitung supaya tidak salah potong budget dompet lain.
  return (
    hitungTotalByJenis(
      keuanganTransaksi,
      "keluar",
      (trx) => trx.walletId === walletId && dalamPeriode(trx)
    ) +
    hitungTotalByJenis(
      keuanganTransaksi,
      "pakai_tabungan",
      (trx) => trx.dompetKeluar === walletId && dalamPeriode(trx)
    )
  );
}

// ========== HELPER: SALDO WALLET TARGET ==========
// Saldo dompet tabungan = total setoran tabungan - total pemakaian
// (transaksi "pakai_tabungan") dari dompet itu.

export function hitungSaldoWallet(keuanganTransaksi, walletId, sampaiTanggal = null) {
  const dalam = (trx) =>
    trx.walletId === walletId && (!sampaiTanggal || trx.tanggal <= sampaiTanggal);
  return (
    hitungTotalByJenis(keuanganTransaksi, "tabungan", dalam) -
    hitungTotalByJenis(keuanganTransaksi, "pakai_tabungan", dalam)
  );
}

// Total uang yang sudah dipakai dari satu dompet tabungan.
export function hitungPemakaianWallet(keuanganTransaksi, walletId, sampaiTanggal = null) {
  return hitungTotalByJenis(
    keuanganTransaksi,
    "pakai_tabungan",
    (trx) => trx.walletId === walletId && (!sampaiTanggal || trx.tanggal <= sampaiTanggal)
  );
}

// Saldo dompet tabungan yang tersedia sampai tanggal tertentu. Dipakai untuk
// memastikan "pakai_tabungan" tidak melebihi saldo. Saat mengedit transaksi,
// idAbaikan dipakai supaya nominal lama tidak ikut dihitung.
export function saldoTabunganTersedia({
  keuanganTransaksi = {},
  walletId,
  tanggal = null,
  idAbaikan = null,
} = {}) {
  const jumlah = (jenis) =>
    flattenTransaksi(keuanganTransaksi).reduce((sum, trx) => {
      if (trx.walletId !== walletId || trx.jenis !== jenis) return sum;
      if (tanggal && trx.tanggal > tanggal) return sum;
      if (idAbaikan && trx.id === idAbaikan) return sum;
      return sum + (Number(trx.nominal) || 0);
    }, 0);
  return jumlah("tabungan") - jumlah("pakai_tabungan");
}

// Pesan galat kosong = boleh dipakai. Dipakai web dan Telegram.
export function cekPakaiTabungan({
  keuanganTransaksi = {},
  walletId,
  nominal,
  tanggal = null,
  idAbaikan = null,
} = {}) {
  if (!walletId) return "Pilih dompet tabungan dulu.";
  const jumlah = Math.round(Number(nominal) || 0);
  if (jumlah <= 0) return "Nominal harus lebih dari 0.";
  const saldo = saldoTabunganTersedia({ keuanganTransaksi, walletId, tanggal, idAbaikan });
  if (jumlah > saldo) {
    return `Saldo dompet tabungan tidak cukup. Saldo tersedia ${formatRupiah(saldo)}.`;
  }
  return "";
}

// ========== HELPER: PROGRESS WALLET ==========

export function hitungProgressWallet(
  wallet,
  keuanganTransaksi,
  tanggalAcuan = getTanggalHariIni(),
  sampaiTanggal = null,
  goalsList = []
) {
  if (wallet.tipe === "pemasukan") {
    const realisasi = hitungTotalByJenis(
      keuanganTransaksi,
      "masuk",
      (trx) => trx.walletId === wallet.id && (!sampaiTanggal || trx.tanggal <= sampaiTanggal)
    );
    return { budget: 0, realisasi, sisa: 0, persen: 0 };
  }
  if (wallet.tipe === "spending") {
    const realisasi = hitungRealisasiWallet(
      keuanganTransaksi,
      wallet.id,
      wallet.periode,
      tanggalAcuan
    );
    const budget = wallet.budget || 0;
    const persen = budget > 0 ? Math.round((realisasi / budget) * 100) : 0;
    const sisa = budget - realisasi;
    return { budget, realisasi, sisa, persen };
  }
  // target: target saldo selalu diambil dari goal pasangannya (1 goal = 1 dompet).
  const saldo = hitungSaldoWallet(keuanganTransaksi, wallet.id, sampaiTanggal);
  const goal = (Array.isArray(goalsList) ? goalsList : []).find(
    (g) => g?.walletId === wallet.id
  );
  const target = Number(goal?.target) || wallet.budget || 0;
  const persen = target > 0 ? Math.round((saldo / target) * 100) : 0;
  const sisa = Math.max(target - saldo, 0);
  return { budget: target, realisasi: saldo, sisa, persen };
}

// ========== HELPER: STATUS WALLET ==========

export function getWalletStatus(wallet, persen, setting = DEFAULT_SETTING) {
  if (wallet.tipe === "spending") {
    if (persen >= setting.dangerPersen) return { label: "Over Budget", emoji: "", warna: "red" };
    if (persen >= setting.warningPersen) return { label: "Warning", emoji: "", warna: "yellow" };
    return { label: "Aman", emoji: "", warna: "green" };
  }
  // target
  if (persen >= 100) return { label: "Tercapai", emoji: "", warna: "green" };
  if (persen >= setting.warningPersen) return { label: "Mendekati", emoji: "", warna: "yellow" };
  return { label: "Masih Jauh", emoji: "", warna: "red" };
}

// ========== HELPER: PROGRESS GOAL ==========

export function hitungProgressGoal(goal, dompetList, keuanganTransaksi, sampaiTanggal = null) {
  const saldo = hitungSaldoWallet(keuanganTransaksi, goal.walletId, sampaiTanggal);
  const target = goal.target || 1;
  const persen = Math.max(0, Math.min(100, Math.round((saldo / target) * 100)));
  return { saldo, target, persen };
}

// ========== HELPER: RASIO TABUNGAN ==========
// Total tabungan bulan ini / total pemasukan bulan ini

export function hitungRasioTabungan(keuanganTransaksi, tanggalAcuan = getTanggalHariIni()) {
  const bulanIni = getBulanRange(tanggalAcuan).bulan;
  const totalTabungan = hitungTotalByJenis(keuanganTransaksi, "tabungan", (trx) =>
    trx.tanggal.startsWith(bulanIni)
  );
  const totalMasuk = hitungTotalByJenis(keuanganTransaksi, "masuk", (trx) =>
    trx.tanggal.startsWith(bulanIni)
  );
  if (totalMasuk === 0) return 0;
  return Math.min(100, Math.round((totalTabungan / totalMasuk) * 100));
}

// ========== HELPER: KONSISTENSI INPUT ==========
// Berapa hari di bulan ini yang udah ada transaksi

export function hitungKonsistensiInput(
  keuanganTransaksi,
  tanggalAcuan = getTanggalHariIni()
) {
  const today = parseTanggalLokal(tanggalAcuan) || new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const hariIni = today.getDate(); // udah lewat berapa hari di bulan ini

  if (!keuanganTransaksi || hariIni === 0) return 0;

  let hariTerisi = 0;
  for (let d = 1; d <= hariIni; d++) {
    const dateStr = formatTanggalLokal(new Date(year, month, d));
    if (keuanganTransaksi[dateStr] && keuanganTransaksi[dateStr].length > 0) {
      hariTerisi++;
    }
  }

  return Math.round((hariTerisi / hariIni) * 100);
}

// ========== HELPER: FINANCIAL HEALTH SCORE ==========
// 4 komponen:
// - Budget Sehat: 40% (% dompet spending yang nggak over budget)
// - Goals Progress: 30% (rata-rata % progress semua goals)
// - Rasio Tabungan: 20% (% tabungan vs pemasukan bulan ini, max 100%)
// - Konsistensi Input: 10% (% hari yang udah diinput bulan ini)

export function hitungHealthScore(
  dompetList,
  goalsList,
  keuanganTransaksi,
  setting = DEFAULT_SETTING,
  tanggalAcuan = getTanggalHariIni()
) {
  const sampai = batasSampai(tanggalAcuan);
  // 1. Budget Sehat (40%)
  const dompetSpending = (dompetList || []).filter((d) => d.tipe === "spending");
  let dompetAman = 0;
  dompetSpending.forEach((d) => {
    const { persen } = hitungProgressWallet(d, keuanganTransaksi, tanggalAcuan, sampai);
    if (persen < setting.warningPersen) dompetAman++;
  });
  const budgetScore =
    dompetSpending.length > 0
      ? (dompetAman / dompetSpending.length) * 40
      : 40;

  // 2. Goals Progress (30%)
  const goals = goalsList || [];
  let totalPersenGoal = 0;
  goals.forEach((g) => {
    const { persen } = hitungProgressGoal(g, dompetList, keuanganTransaksi, sampai);
    totalPersenGoal += persen;
  });
  const goalsScore =
    goals.length > 0 ? (totalPersenGoal / goals.length) * 0.3 : 0;

  // 3. Rasio Tabungan (20%)
  const rasio = hitungRasioTabungan(keuanganTransaksi, tanggalAcuan);
  const tabunganScore = Math.min(rasio, 100) * 0.2;

  // 4. Konsistensi Input (10%)
  const konsistensi = hitungKonsistensiInput(keuanganTransaksi, tanggalAcuan);
  const konsistensiScore = konsistensi * 0.1;

  const total = Math.round(budgetScore + goalsScore + tabunganScore + konsistensiScore);

  let kategori = "Perlu Perhatian";
  let emoji = "";
  let warna = "red";
  if (total >= 80) {
    kategori = "Sangat Sehat";
    emoji = "";
    warna = "green";
  } else if (total >= 60) {
    kategori = "Sehat";
    emoji = "";
    warna = "green";
  } else if (total >= 40) {
    kategori = "Cukup";
    emoji = "";
    warna = "orange";
  }

  return {
    total,
    kategori,
    emoji,
    warna,
    breakdown: {
      budgetScore: Math.round(budgetScore),
      goalsScore: Math.round(goalsScore),
      tabunganScore: Math.round(tabunganScore),
      konsistensiScore: Math.round(konsistensiScore),
    },
  };
}

// ========== HELPER: SMART ALERT ==========
// Generate alert berdasarkan kondisi keuangan

export function generateSmartAlert(
  dompetList,
  goalsList,
  keuanganTransaksi,
  setting,
  tanggalAcuan = getTanggalHariIni()
) {
  const alerts = [];
  const sampai = batasSampai(tanggalAcuan);

  // Cek wallet over budget
  const dompetSpending = (dompetList || []).filter((d) => d.tipe === "spending");
  const overBudget = dompetSpending.filter((d) => {
    const { persen } = hitungProgressWallet(d, keuanganTransaksi, tanggalAcuan, sampai);
    return persen >= setting.dangerPersen;
  });
  if (overBudget.length > 0) {
    alerts.push({
      tipe: "danger",
      emoji: "",
      pesan: `${overBudget.length} dompet OVER BUDGET: ${overBudget.map((d) => d.nama).join(", ")}`,
    });
  }

  // Cek cash
  const cash = hitungCash(keuanganTransaksi, sampai);
  if (cash < 0) {
    alerts.push({
      tipe: "danger",
      emoji: "",
      pesan: `Cash MINUS (${formatRupiah(cash)}). Kurangi pengeluaran!`,
    });
  } else if (cash < 300000) {
    alerts.push({
      tipe: "warning",
      emoji: "",
      pesan: `Cash tipis (${formatRupiah(cash)}). Hati-hati.`,
    });
  }

  // Cek goals
  const goals = goalsList || [];
  goals.forEach((g) => {
    const { persen } = hitungProgressGoal(g, dompetList, keuanganTransaksi, sampai);
    if (persen < 50 && persen > 0) {
      alerts.push({
        tipe: "info",
        emoji: "",
        pesan: `Goal "${g.nama}" baru ${persen}% dari target.`,
      });
    }
  });

  // Cek konsistensi
  const konsistensi = hitungKonsistensiInput(keuanganTransaksi, tanggalAcuan);
  if (konsistensi < 50) {
    alerts.push({
      tipe: "warning",
      emoji: "",
      pesan: `Konsistensi input rendah (${konsistensi}%). Rajin catat transaksi!`,
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      tipe: "success",
      emoji: "",
      pesan: "Semua aman. Keuangan sehat!",
    });
  }

  return alerts;
}

// ========== HELPER: TABUNGAN SAYA & TOTAL ASET ==========
// Tabungan Saya = semua setoran tabungan - semua "Pakai Tabungan" (semua dompet
// target). Total Aset = Cash Tersedia + Tabungan Saya. Pakai tabungan tidak
// mengubah cash karena uangnya sudah berkurang saat disetor.

export function hitungTotalTabungan(keuanganTransaksi, sampaiTanggal = null) {
  let total = 0;
  flattenTransaksi(keuanganTransaksi).forEach((trx) => {
    if (sampaiTanggal && trx.tanggal > sampaiTanggal) return;
    if (trx.jenis === "tabungan") total += Number(trx.nominal) || 0;
    else if (trx.jenis === "pakai_tabungan") total -= Number(trx.nominal) || 0;
  });
  return total;
}

// Tanggal pendek untuk daftar pemakaian, mis. "23 Des".
export function formatTanggalPendek(tanggal) {
  const d = parseTanggalLokal(tanggal);
  return d
    ? d.toLocaleDateString("id-ID", { day: "numeric", month: "short" })
    : tanggal || "";
}

// Kategori satu transaksi "Pakai Tabungan" (kategoriId, lalu field lama).
function resolveKategoriKeluar(trx, kategoriList = DEFAULT_KATEGORI_BARU) {
  const daftar = daftarKategori(kategoriList, "keluar");
  const id =
    trx?.kategoriId ||
    (daftar.some((k) => k.id === trx?.kategori) ? trx.kategori : "");
  if (id) {
    const ketemu = daftar.find((k) => k.id === id) || cariKategoriById(kategoriList, id);
    return ketemu ? { id: ketemu.id, nama: ketemu.nama } : { id, nama: id };
  }
  const nama = typeof trx?.kategori === "string" ? trx.kategori.trim() : "";
  return nama ? { id: nama, nama } : null;
}

// Dompet pengeluaran yang boleh memakai uang tabungan satu goal. Kalau user
// mengisi "Boleh dipakai untuk" (dompetBoleh), pakai itu. Kalau field ada tapi
// kosong, artinya sengaja tidak boleh dipakai dompet pengeluaran mana pun.
// Hanya goal lama tanpa field dompetBoleh yang memakai tebakan dari nama goal:
// Dana Darurat -> dompet yang namanya cocok Darurat/Tak Terduga,
// Tabungan Umum -> semua dompet pengeluaran, goal lain -> tidak ada.

export function dompetDiizinkanGoal(goal, dompetList = []) {
  const daftar = (Array.isArray(dompetList) ? dompetList : []).filter(
    (d) => d && d.tipe === "spending"
  );
  const diatur = Array.isArray(goal?.dompetBoleh);
  const tersimpan = diatur ? goal.dompetBoleh.filter(Boolean) : [];
  if (tersimpan.length > 0) {
    const set = new Set(tersimpan.map((x) => String(x).toLowerCase()));
    return daftar.filter(
      (d) => set.has(d.id) || set.has(String(d.nama || "").toLowerCase())
    );
  }
  if (diatur) return [];
  const nama = String(goal?.nama || "").toLowerCase();
  if (nama.includes("darurat")) {
    return daftar.filter((d) =>
      /darurat|tak terduga/i.test(`${d.id || ""} ${d.nama || ""}`)
    );
  }
  if (nama.includes("tabungan umum")) return daftar;
  return [];
}

// Dompet pengeluaran yang dipakai satu transaksi "Pakai Tabungan". Urutan:
// field dompetKeluar (dipilih di form), lalu cocokkan kategori keluar dengan
// dompet pengeluaran (peta id, id dompet di kategori, atau nama sama).
// null = tidak bisa ditentukan (transaksi lama), jadi tidak diberi peringatan.
function dompetKeluarPakaiTabungan(
  trx,
  dompetList = [],
  kategoriList = DEFAULT_KATEGORI_BARU
) {
  const spending = (Array.isArray(dompetList) ? dompetList : []).filter(
    (d) => d && d.tipe === "spending"
  );
  if (spending.length === 0) return null;
  const pilihan = spending.find((d) => d.id === trx?.dompetKeluar);
  if (pilihan) return pilihan;

  const daftarKat = daftarKategori(kategoriList, "keluar");
  const kategoriId =
    trx?.kategoriId ||
    (daftarKat.some((k) => k.id === trx?.kategori) ? trx.kategori : "");
  const kategori =
    daftarKat.find((k) => k.id === kategoriId) ||
    (kategoriId ? cariKategoriById(kategoriList, kategoriId) : null) ||
    resolveKategoriKeluar(trx, kategoriList);
  if (!kategori) return null;

  const petaId = kategori.id ? WALLET_DARI_KATEGORI[kategori.id] : "";
  if (petaId) {
    const cocokPeta = spending.find((d) => d.id === petaId);
    if (cocokPeta) return cocokPeta;
  }
  if (kategori.walletId) {
    const cocokWallet = spending.find((d) => d.id === kategori.walletId);
    if (cocokWallet) return cocokWallet;
  }
  const namaKat = String(kategori.nama || trx?.kategori || "").trim().toLowerCase();
  if (namaKat) {
    const cocokNama = spending.find(
      (d) => String(d.nama || "").trim().toLowerCase() === namaKat
    );
    if (cocokNama) return cocokNama;
  }
  return null;
}

// Info lengkap satu transaksi "Pakai Tabungan": dari dompet tabungan mana,
// untuk dompet pengeluaran apa, dan apakah sesuai tujuan goal pemilik dompet.
// dicek=false artinya tidak bisa dinilai (goal atau dompet pengeluaran tidak
// ditemukan), jadi transaksi lama tidak ikut diberi peringatan palsu.

export function infoPakaiTabungan(
  trx,
  goalsList = [],
  dompetList = [],
  kategoriList = DEFAULT_KATEGORI_BARU
) {
  const daftarDompet = Array.isArray(dompetList) ? dompetList : [];
  const dompet = daftarDompet.find((d) => d.id === trx?.walletId);
  const kategori = resolveKategoriKeluar(trx, kategoriList);
  const untuk = dompetKeluarPakaiTabungan(trx, daftarDompet, kategoriList);
  const daftarGoal = Array.isArray(goalsList) ? goalsList : [];
  const goal = trx?.walletId
    ? daftarGoal.find((g) => g?.walletId === trx.walletId)
    : null;
  const hasil = {
    namaDompet: dompet?.nama || trx?.walletId || "Tabungan",
    namaKategori: kategori?.nama || "Tanpa Kategori",
    kategoriId: kategori?.id || "",
    dompetUntukId: untuk?.id || "",
    namaUntuk: untuk?.nama || kategori?.nama || "Tanpa Kategori",
    goalId: goal?.id || "",
    namaGoal: goal?.nama || dompet?.nama || trx?.walletId || "Tabungan",
    dicek: false,
    sesuai: true,
  };
  if (!goal || !untuk) return hasil;
  const diizinkan = dompetDiizinkanGoal(goal, daftarDompet);
  const cocok = diizinkan.some(
    (d) =>
      d.id === untuk.id ||
      String(d.nama || "").toLowerCase() === String(untuk.nama || "").toLowerCase()
  );
  hasil.dicek = true;
  hasil.sesuai = cocok;
  return hasil;
}

// Kumpulkan pemakaian tabungan yang tidak sesuai tujuan goal (per goal +
// dompet pengeluaran). Dipakai kotak peringatan di Riwayat -> Penjelasan.

export function pelanggaranPakaiTabungan(
  list = [],
  goalsList = [],
  dompetList = [],
  kategoriList = DEFAULT_KATEGORI_BARU
) {
  const peta = new Map();
  (Array.isArray(list) ? list : []).forEach((trx) => {
    if (trx?.jenis !== "pakai_tabungan") return;
    const info = infoPakaiTabungan(trx, goalsList, dompetList, kategoriList);
    if (!info.dicek || info.sesuai) return;
    const kunci = `${info.goalId}|${info.dompetUntukId || info.namaUntuk}`;
    const ada = peta.get(kunci) || { ...info, total: 0, jumlah: 0 };
    ada.total += Number(trx.nominal) || 0;
    ada.jumlah += 1;
    peta.set(kunci, ada);
  });
  return [...peta.values()]
    .sort((a, b) => b.total - a.total)
    .map((item) => ({
      ...item,
      pesan: `${formatRupiah(item.total)}${item.jumlah > 1 ? ` (${item.jumlah}x)` : ""} dari tabungan ${item.namaGoal} dipakai untuk ${item.namaUntuk}. Sebaiknya ${item.namaGoal} tidak dipakai untuk ${item.namaUntuk}.`,
    }));
}

// Daftar transaksi "Pakai Tabungan" (terbaru dulu) lengkap dengan nama dompet,
// dompet pengeluaran, kategori, dan catatan. Dipakai kartu Tabungan Saya &
// Kelola Dompet.

export function daftarPemakaianTabungan(
  keuanganTransaksi,
  {
    walletId = null,
    kategoriList = DEFAULT_KATEGORI_BARU,
    dompetList = [],
    sampaiTanggal = null,
  } = {}
) {
  const daftarDompet = Array.isArray(dompetList) ? dompetList : [];
  return flattenTransaksi(keuanganTransaksi)
    .filter((trx) => {
      if (trx.jenis !== "pakai_tabungan") return false;
      if (walletId && trx.walletId !== walletId) return false;
      if (sampaiTanggal && trx.tanggal > sampaiTanggal) return false;
      return true;
    })
    .sort(
      (a, b) =>
        b.tanggal.localeCompare(a.tanggal) ||
        String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""))
    )
    .map((trx) => {
      const dompet = daftarDompet.find((d) => d.id === trx.walletId);
      const kategori = resolveKategoriKeluar(trx, kategoriList);
      const untuk = dompetKeluarPakaiTabungan(trx, daftarDompet, kategoriList);
      return {
        id: trx.id || `${trx.tanggal}-${trx.nominal}-${trx.catatan || ""}`,
        tanggal: trx.tanggal,
        nominal: Number(trx.nominal) || 0,
        walletId: trx.walletId || "",
        namaDompet: dompet?.nama || trx.walletId || "Tabungan",
        kategoriId: kategori?.id || "",
        namaKategori: kategori?.nama || "Tanpa Kategori",
        dompetUntukId: untuk?.id || "",
        namaUntuk: untuk?.nama || kategori?.nama || "Tanpa Kategori",
        catatan: trx.catatan || "",
      };
    });
}

// ========== RENCANA ==========
// Rencana bukan jenis transaksi atau dompet baru. Ini hanya bacaan opsional
// dari dompet/goal yang sudah ada:
// - dompet spending: total target, tanggal mulai, tenggat; kewajiban per
//   periode tetap memakai budget dompet itu.
// - goal: tenggat; target total tetap memakai target goal.
// Tidak ada saldo yang dipindahkan dan tidak ada transaksi yang dibuat di sini.

// Total yang sudah dibayar untuk satu rencana pengeluaran. Yang dihitung:
// pengeluaran dari dompet itu dan "pakai tabungan" yang dompetKeluar-nya
// dompet itu. Rentang tanggal memakai tanggal transaksi (YYYY-MM-DD).
export function hitungTerbayarRencana(
  keuanganTransaksi,
  walletId,
  mulai = "",
  sampaiTanggal = getTanggalHariIni()
) {
  if (!walletId) return 0;
  return flattenTransaksi(keuanganTransaksi)
    .filter((trx) => {
      const kenaDompet =
        (trx.jenis === "keluar" && trx.walletId === walletId) ||
        (trx.jenis === "pakai_tabungan" && trx.dompetKeluar === walletId);
      if (!kenaDompet) return false;
      if (mulai && trx.tanggal < mulai) return false;
      if (sampaiTanggal && trx.tanggal > sampaiTanggal) return false;
      return true;
    })
    .reduce((sum, trx) => sum + (Number(trx.nominal) || 0), 0);
}

// Jumlah bulan kalender yang tersisa sampai tenggat. Contoh:
// 28 Des 2026 → 28 Mar 2027 = 3 bulan. Tanggal yang sudah lewat = 0.
export function hitungSisaBulanTenggat(tenggat, tanggalAcuan = getTanggalHariIni()) {
  if (!tenggat) return null;
  const mulai = parseTanggalLokal(tanggalAcuan);
  const akhir = parseTanggalLokal(tenggat);
  if (!mulai || !akhir) return null;
  const a = new Date(mulai.getFullYear(), mulai.getMonth(), mulai.getDate());
  const b = new Date(akhir.getFullYear(), akhir.getMonth(), akhir.getDate());
  if (b <= a) return 0;
  let bulan = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) bulan -= 1;
  return Math.max(1, bulan);
}

// Tanggal Rencana ditampilkan lengkap dengan tahun supaya "1 Des" tidak
// tertukar antara tahun mulai dan tahun tenggat.
export function formatTanggalRencana(tanggal) {
  if (!tanggal) return "-";
  const d = parseTanggalLokal(tanggal);
  if (!d) return tanggal;
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

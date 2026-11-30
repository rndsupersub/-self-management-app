// lib/bukuProyek.js
// Data & logika fitur "Buku Proyek": catatan master sebuah produk yang diisi
// bertahap selama pengerjaan, lalu jadi buku panduan saat produk selesai.
//
// Kenapa dipisah dari Dump Ideas:
// - Dump Ideas = ide mentah (mindmap, corat-coret).
// - Buku Proyek = dokumen rapi: spesifikasi, vendor, proses, trial & error,
//   kontrol kualitas, dan berkas pendukung. Bisa dibuka orang lain dan
//   di-export ke PDF.

export function idBaru(prefix = "buku") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// Kerangka bab standar. Petunjuk dipakai sebagai placeholder di editor, bukan
// isi otomatis — supaya pembaca tidak melihat teks contoh yang belum diisi.
export const BAB_BUKU = [
  {
    judul: "Ringkasan Produk",
    petunjuk: "Produk apa ini, untuk siapa, dan kenapa dibuat? Tulis 2–3 kalimat yang bisa dipahami orang baru.",
  },
  {
    judul: "Spesifikasi & Dimensi",
    petunjuk: "Ukuran (panjang, lebar, tebal), bahan, warna, toleransi, dan standar kualitas yang disepakati.",
  },
  {
    judul: "Vendor & Mitra",
    petunjuk: "Vendor mana mengerjakan bagian apa, kontak, harga kesepakatan, dan catatan penting tentang mereka.",
  },
  {
    judul: "Proses Pembuatan",
    petunjuk: "Urutan langkah dari bahan mentah sampai produk jadi. Tulis berurutan supaya bisa diikuti orang lain.",
  },
  {
    judul: "Trial & Error",
    petunjuk: "Percobaan yang gagal, penyebabnya, berapa biaya/waktu yang keluar, dan solusi yang akhirnya dipakai.",
  },
  {
    judul: "Kontrol Kualitas",
    petunjuk: "Cara mengecek produk sebelum dikirim ke pembeli: apa yang dilihat, diukur, dan diuji.",
  },
  {
    judul: "Pelajaran & Rekomendasi",
    petunjuk: "Hal yang harus dipertahankan dan diperbaiki di produksi berikutnya.",
  },
];

export const STATUS_BUKU = [
  { id: "draf", label: "Draf (masih dikerjakan)" },
  { id: "selesai", label: "Selesai (produk sudah jadi)" },
];

const tanggalPendek = (iso) => {
  if (!iso) return "-";
  const bagian = String(iso).slice(0, 10).split("-").map(Number);
  if (bagian.length !== 3 || bagian.some((n) => !Number.isFinite(n))) return "-";
  const [tahun, bulan, hari] = bagian;
  const nama = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return `${hari} ${nama[bulan - 1] || ""} ${tahun}`;
};

export function formatTanggalBuku(iso) {
  return tanggalPendek(iso);
}

export function babKosong(judul = "Bab Baru", petunjuk = "") {
  return { id: idBaru("bab"), judul, isi: "", petunjuk };
}

export function berkasKosong() {
  return { id: idBaru("berkas"), label: "", url: "", catatan: "" };
}

export function checklistKosong() {
  return { id: idBaru("cek"), teks: "", selesai: false };
}

// Teks awal bab dari data yang sudah ada di brand, jadi user tidak mulai dari
// halaman kosong. Semua tetap bisa diedit/dihapus.
export function isiAwalBab(brand = {}, vendorList = [], kegiatanList = []) {
  const vendor = (vendorList || [])
    .map((v) => {
      const bagian = [
        `- ${v.nama || "Vendor"}`,
        v.kategori ? `(${v.kategori})` : "",
        v.kontak ? `· ${v.kontak}` : "",
        v.alamat ? `· ${v.alamat}` : "",
      ]
        .filter(Boolean)
        .join(" ");
      return bagian.trim();
    })
    .join("\n");

  const kegiatan = (kegiatanList || [])
    .slice()
    .sort((a, b) => String(a.tanggal || a.tanggalMulai || "").localeCompare(String(b.tanggal || b.tanggalMulai || "")))
    .map((k) => {
      const tgl = tanggalPendek(k.tanggal || k.tanggalMulai);
      const status = k.status === "selesai" ? "selesai" : "belum selesai";
      return `- ${tgl !== "-" ? `${tgl} — ` : ""}${k.judul || "Kegiatan"} (${status})`;
    })
    .join("\n");

  return {
    "Ringkasan Produk": brand.nama
      ? `Produk ${brand.nama}${brand.deskripsi ? `: ${brand.deskripsi}` : ""}. Buku ini merangkum semua yang dibutuhkan untuk membuat produk ini lagi dengan hasil yang sama.`
      : "",
    "Spesifikasi & Dimensi": "- Dimensi:\n- Bahan:\n- Warna/finishing:\n- Toleransi & standar kualitas:",
    "Vendor & Mitra": vendor || "- Belum ada vendor yang dicatat.",
    "Proses Pembuatan": kegiatan || "- Belum ada kegiatan yang tercatat.",
    "Trial & Error": "",
    "Kontrol Kualitas": "- Cek dimensi:\n- Cek jahitan/finishing:\n- Cek fungsi:\n- Foto hasil akhir:",
    "Pelajaran & Rekomendasi": "",
  };
}

export function bukuBaru(brand = {}, vendorList = [], kegiatanList = []) {
  const isiAwal = isiAwalBab(brand, vendorList, kegiatanList);
  return {
    id: idBaru("buku"),
    judul: `Buku ${brand.nama || "Produk"}`,
    produk: brand.nama || "",
    status: "draf",
    ringkasan: isiAwal["Ringkasan Produk"] || "",
    bab: BAB_BUKU.map((b) => ({
      id: idBaru("bab"),
      judul: b.judul,
      petunjuk: b.petunjuk,
      isi: isiAwal[b.judul] || "",
    })),
    berkas: [],
    checklist: [
      { id: idBaru("cek"), teks: "Ukuran sudah sesuai spesifikasi", selesai: false },
      { id: idBaru("cek"), teks: "Bahan & warna sesuai contoh", selesai: false },
      { id: idBaru("cek"), teks: "Finishing rapi, tidak ada cacat", selesai: false },
      { id: idBaru("cek"), teks: "Dokumentasi foto lengkap", selesai: false },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function normalisasiBuku(buku) {
  const bab = Array.isArray(buku?.bab) ? buku.bab : [];
  return {
    id: buku?.id || idBaru("buku"),
    judul: buku?.judul || "Buku Proyek",
    produk: buku?.produk || "",
    status: buku?.status === "selesai" ? "selesai" : "draf",
    ringkasan: buku?.ringkasan || "",
    bab: bab.map((b) => ({
      id: b?.id || idBaru("bab"),
      judul: b?.judul || "Bab",
      petunjuk: b?.petunjuk || "",
      isi: typeof b?.isi === "string" ? b.isi : "",
    })),
    berkas: (Array.isArray(buku?.berkas) ? buku.berkas : []).map((f) => ({
      id: f?.id || idBaru("berkas"),
      label: f?.label || "",
      url: f?.url || "",
      catatan: f?.catatan || "",
    })),
    checklist: (Array.isArray(buku?.checklist) ? buku.checklist : []).map((c) => ({
      id: c?.id || idBaru("cek"),
      teks: c?.teks || "",
      selesai: !!c?.selesai,
    })),
    createdAt: buku?.createdAt || new Date().toISOString(),
    updatedAt: buku?.updatedAt || new Date().toISOString(),
  };
}

export function progresBuku(buku) {
  const data = normalisasiBuku(buku);
  const babTerisi = data.bab.filter((b) => b.isi.trim()).length;
  const cek = data.checklist || [];
  const cekSelesai = cek.filter((c) => c.selesai).length;
  const total = data.bab.length + cek.length;
  const selesai = babTerisi + cekSelesai;
  return {
    babTerisi,
    totalBab: data.bab.length,
    cekSelesai,
    totalCek: cek.length,
    persen: total === 0 ? 0 : Math.round((selesai / total) * 100),
  };
}

export function ringkasBuku(buku) {
  const data = normalisasiBuku(buku);
  const { babTerisi, totalBab } = progresBuku(data);
  return `${babTerisi}/${totalBab} bab terisi · ${(data.berkas || []).length} berkas`;
}

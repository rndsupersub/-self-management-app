// lib/dumpIdeas.js
// Data & logika fitur "Dump Ideas" (kotretan ide per brand).
//
// Satu ide punya salah satu dari tiga bentuk:
//   mindmap -> { root: { id, teks, anak: [...] } }
//   gambar  -> { dataUrl }               (papan kosong buat nggambar bebas)
//   slide   -> { slides: [{ id, judul, isi }] }
//
// Semua ide disimpan di subcollection users/{uid}/dumpIdeas, satu dokumen per
// ide, supaya gambar (data URL) nggak membengkakkan dokumen utama user
// (Firestore membatasi 1 MB per dokumen).

export const TIPE_IDE = [
  { id: "mindmap", label: "Mindmap", petunjuk: "Peta ide bercabang" },
  { id: "gambar", label: "Papan Tulis", petunjuk: "Gambar, tulis, dan bentuk bebas" },
  { id: "catatan", label: "Sticky Notes", petunjuk: "Papan tempel catatan" },
  { id: "slide", label: "Slide", petunjuk: "Tulisan per halaman" },
];

// Warna sticky notes (bg + border + teks) supaya konsisten saat dibaca & print.
export const WARNA_CATATAN = [
  { id: "kuning", label: "Kuning", bg: "#fef9c3", border: "#fde68a" },
  { id: "pink", label: "Pink", bg: "#fce7f3", border: "#fbcfe8" },
  { id: "biru", label: "Biru", bg: "#dbeafe", border: "#bfdbfe" },
  { id: "hijau", label: "Hijau", bg: "#dcfce7", border: "#bbf7d0" },
  { id: "oranye", label: "Oranye", bg: "#ffedd5", border: "#fed7aa" },
  { id: "ungu", label: "Ungu", bg: "#ede9fe", border: "#ddd6fe" },
];

// Pilihan tampilan slide (warna & bentuk sederhana, ala PowerPoint).
export const LATAR_SLIDE = [
  { id: "putih", label: "Putih", nilai: "#ffffff" },
  { id: "biru", label: "Biru muda", nilai: "#eff6ff" },
  { id: "hijau", label: "Hijau muda", nilai: "#f0fdf4" },
  { id: "kuning", label: "Kuning muda", nilai: "#fefce8" },
  { id: "pink", label: "Pink muda", nilai: "#fdf2f8" },
  { id: "abu", label: "Abu gelap", nilai: "#1f2937" },
];

// Palet warna siap pakai (bukan color picker bebas): lebih cepat dipilih dan
// hasilnya konsisten antar slide.
export const PALET_WARNA = [
  { id: "putih", label: "Putih", nilai: "#ffffff" },
  { id: "krem", label: "Krem", nilai: "#faf7f2" },
  { id: "pasir", label: "Pasir", nilai: "#efe7db" },
  { id: "abu", label: "Abu muda", nilai: "#f3f4f6" },
  { id: "arang", label: "Arang", nilai: "#1f2937" },
  { id: "slate", label: "Slate", nilai: "#334155" },
  { id: "biru", label: "Biru", nilai: "#2563eb" },
  { id: "biru-muda", label: "Biru muda", nilai: "#dbeafe" },
  { id: "hijau", label: "Hijau", nilai: "#16a34a" },
  { id: "hijau-muda", label: "Hijau muda", nilai: "#dcfce7" },
  { id: "kuning", label: "Kuning", nilai: "#f59e0b" },
  { id: "amber-muda", label: "Amber muda", nilai: "#fef3c7" },
  { id: "merah", label: "Merah", nilai: "#dc2626" },
  { id: "pink", label: "Pink", nilai: "#db2777" },
  { id: "ungu", label: "Ungu", nilai: "#7c3aed" },
];

// Gradasi siap pakai untuk latar slide dan ornamen bentuk.
export const PALET_GRADIEN = [
  { id: "tidak", label: "Tanpa gradasi", nilai: "" },
  {
    id: "senja",
    label: "Senja",
    nilai: "linear-gradient(135deg,#fde68a 0%,#fb7185 100%)",
  },
  {
    id: "laut",
    label: "Laut",
    nilai: "linear-gradient(135deg,#dbeafe 0%,#bfdbfe 45%,#c7d2fe 100%)",
  },
  {
    id: "hutan",
    label: "Hutan",
    nilai: "linear-gradient(135deg,#dcfce7 0%,#a7f3d0 60%,#bae6fd 100%)",
  },
  {
    id: "kertas",
    label: "Kertas",
    nilai: "linear-gradient(135deg,#ffffff 0%,#f5f0e8 100%)",
  },
  {
    id: "arang",
    label: "Arang",
    nilai: "linear-gradient(135deg,#1f2937 0%,#0f172a 100%)",
  },
];

export const BENTUK_SLIDE = [
  { id: "tidak", label: "Tanpa bentuk" },
  { id: "kotak", label: "Kotak sudut" },
  { id: "bulat", label: "Lingkaran" },
  { id: "garis", label: "Garis bawah" },
  { id: "miring", label: "Pita miring" },
];

// Tema slide: satu klik langsung menentukan latar, warna judul, dan warna
// aksen. Ini menggantikan deretan 15 titik warna + 6 kotak gradasi yang
// bikin bingung. Warna lain tetap bisa diatur lewat input warna sendiri.
export const TEMA_SLIDE = [
  { id: "putih", label: "Putih", latar: "#ffffff", judul: "#1f2937", aksen: "#2563eb" },
  { id: "kertas", label: "Kertas", latar: "#faf7f2", judul: "#292524", aksen: "#a8a29e" },
  { id: "arang", label: "Arang", latar: "#1f2937", judul: "#ffffff", aksen: "#f59e0b" },
  { id: "biru", label: "Biru", latar: "#eff6ff", judul: "#1e3a8a", aksen: "#2563eb" },
  { id: "hijau", label: "Hijau", latar: "#f0fdf4", judul: "#14532d", aksen: "#16a34a" },
  { id: "senja", label: "Senja", latar: "#fff7ed", judul: "#7c2d12", aksen: "#ea580c" },
];

// Skala huruf slide dihitung dari lebar slide (satuan cqw), jadi besar huruf
// di editor, pratinjau, layar kecil, dan PDF selalu sama proporsinya.
export const SKALA_JUDUL = { kecil: 3.4, sedang: 4.4, besar: 5.4 };
export const SKALA_TEKS = { kecil: 1.8, sedang: 2.2, besar: 2.7 };
export const POS_JUDUL_AWAL = { x: 8, y: 10, w: 84, putar: 0, skala: SKALA_JUDUL.besar };
export const POS_ISI_AWAL = { x: 8, y: 34, w: 84, putar: 0, skala: SKALA_TEKS.sedang };

export const WARNA_BENTUK = [
  { id: "biru", label: "Biru", nilai: "#2563eb" },
  { id: "ungu", label: "Ungu", nilai: "#7c3aed" },
  { id: "hijau", label: "Hijau", nilai: "#16a34a" },
  { id: "oranye", label: "Oranye", nilai: "#ea580c" },
  { id: "pink", label: "Pink", nilai: "#db2777" },
  { id: "abu", label: "Abu", nilai: "#475569" },
];

// Template slide siap pakai. Dulu semua slide terlihat sama (judul kiri,
// isi di bawahnya), jadi terasa aneh dibanding PowerPoint. Template ini
// mengatur latar, warna, ukuran, dan posisi sekaligus.
export const TEMPLATE_SLIDE = [
  {
    id: "standar",
    label: "Standar",
    patch: {
      latar: "#ffffff",
      warnaJudul: "#1f2937",
      ukuranJudul: "besar",
      ukuranTeks: "sedang",
      perataan: "kiri",
      bentuk: "tidak",
      gradien: "",
      posisiJudul: { x: 8, y: 10, w: 84 },
      posisiIsi: { x: 8, y: 34, w: 84 },
    },
  },
  {
    id: "judul-besar",
    label: "Judul Besar",
    patch: {
      latar: "#1f2937",
      warnaJudul: "#ffffff",
      ukuranJudul: "besar",
      ukuranTeks: "sedang",
      perataan: "tengah",
      bentuk: "tidak",
      gradien: "linear-gradient(135deg,#0f172a 0%,#1f2937 100%)",
      posisiJudul: { x: 10, y: 30, w: 80 },
      posisiIsi: { x: 14, y: 52, w: 72 },
    },
  },
  {
    id: "poin",
    label: "Poin-poin",
    patch: {
      latar: "#f8fafc",
      warnaJudul: "#0f172a",
      ukuranJudul: "sedang",
      ukuranTeks: "sedang",
      perataan: "kiri",
      bentuk: "garis",
      warnaBentuk: "#2563eb",
      gradien: "",
      posisiJudul: { x: 8, y: 8, w: 84 },
      posisiIsi: { x: 8, y: 28, w: 84 },
    },
  },
  {
    id: "kutipan",
    label: "Kutipan",
    patch: {
      latar: "#fffbeb",
      warnaJudul: "#92400e",
      ukuranJudul: "besar",
      ukuranTeks: "kecil",
      perataan: "tengah",
      bentuk: "bulat",
      warnaBentuk: "#f59e0b",
      gradien: "linear-gradient(135deg,#fffbeb 0%,#fde68a 100%)",
      posisiJudul: { x: 12, y: 22, w: 76 },
      posisiIsi: { x: 16, y: 46, w: 68 },
    },
  },
];

export const BENTUK_TAMBAHAN = [
  { id: "kotak", label: "Kotak" },
  { id: "bulat", label: "Bulat" },
  { id: "garis", label: "Garis" },
  { id: "segitiga", label: "Segitiga" },
];

export const KOLOM_IDE = [
  { id: "kuning", bg: "bg-yellow-50", border: "border-yellow-200", teks: "text-yellow-900" },
  { id: "biru", bg: "bg-stone-100", border: "border-stone-200", teks: "text-stone-900" },
  { id: "hijau", bg: "bg-green-50", border: "border-green-200", teks: "text-green-900" },
  { id: "pink", bg: "bg-pink-50", border: "border-pink-200", teks: "text-pink-900" },
];

// Slide sekarang pakai teks berformat (bold, miring, ukuran, list). Isinya HTML
// sederhana dari editor, jadi dibersihkan dulu sebelum disimpan/ditampilkan.
export function bersihkanHtml(html) {
  let s = String(html || "");
  s = s.replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "");
  s = s.replace(/\son\w+\s*=\s*"[^"]*"/gi, "").replace(/\son\w+\s*=\s*'[^']*'/gi, "");
  s = s.replace(/javascript:/gi, "");
  return s;
}

// Teks lama (belum berformat) tetap kebaca: baris baru jadi paragraf.
export function isiSlideKeHtml(isi) {
  const s = String(isi || "");
  if (/<[a-z][\s\S]*>/i.test(s)) return bersihkanHtml(s);
  const aman = s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return aman
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function angkaAman(nilai, bawaan = 0) {
  const n = Number(nilai);
  return Number.isFinite(n) ? n : bawaan;
}

// Posisi elemen slide selalu disimpan dalam persen dari kanvas, plus skala
// huruf dan putaran. Data lama yang cuma punya x/y/w tetap terbaca.
export function normalisasiPosisi(pos, skalaAwal, bawaan) {
  if (!pos) return null;
  return {
    x: angkaAman(pos.x, bawaan.x),
    y: angkaAman(pos.y, bawaan.y),
    w: Math.max(5, angkaAman(pos.w, bawaan.w)),
    putar: angkaAman(pos.putar, 0),
    skala: Math.max(0.6, angkaAman(pos.skala, skalaAwal)),
  };
}

// Posisi judul & isi yang siap dipakai render (lengkap dengan skala & putaran).
export function posisiJudulSlide(slide) {
  return { ...POS_JUDUL_AWAL, ...(normalisasiPosisi(slide?.posisiJudul, SKALA_JUDUL[slide?.ukuranJudul] || SKALA_JUDUL.besar, POS_JUDUL_AWAL) || {}) };
}

export function posisiIsiSlide(slide) {
  return { ...POS_ISI_AWAL, ...(normalisasiPosisi(slide?.posisiIsi, SKALA_TEKS[slide?.ukuranTeks] || SKALA_TEKS.sedang, POS_ISI_AWAL) || {}) };
}

// Duplikat slide: semua desain (posisi, warna, bentuk, ornamen) ikut disalin,
// cuma id-nya yang baru. Jadi tidak perlu mendesain ulang dari awal.
export function duplikatSlide(slide) {
  const salinan = JSON.parse(JSON.stringify(slide || {}));
  salinan.id = idBaru("slide");
  salinan.bentukList = (salinan.bentukList || []).map((b) => ({ ...b, id: idBaru("bentuk") }));
  return salinan;
}

export function idBaru(prefix = "ide") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function mindmapKosong(judul = "Ide Utama") {
  return { root: { id: idBaru("node"), teks: judul, anak: [] } };
}

export function slideKosong() {
  return {
    slides: [
      {
        id: idBaru("slide"),
        judul: "Judul",
        isi: "Tulis idenya di sini. Satu halaman satu poin, biar gampang dibaca.",
        latar: "#ffffff",
        warnaJudul: "#1f2937",
        bentuk: "tidak",
        warnaBentuk: "#2563eb",
        ukuranJudul: "besar",
        ukuranTeks: "sedang",
        perataan: "kiri",
        gradien: "",
        posisiJudul: { ...POS_JUDUL_AWAL },
        posisiIsi: { ...POS_ISI_AWAL },
        zJudul: 20,
        zIsi: 19,
        bentukList: [],
      },
    ],
  };
}

export function catatanKosong() {
  return { catatan: [] };
}

export function catatanBaru(warna = "kuning") {
  return {
    id: idBaru("catatan"),
    teks: "",
    // Posisi dalam persen supaya tetap proporsional di layar & saat di-print.
    x: 8 + Math.random() * 62,
    y: 8 + Math.random() * 52,
    warna,
    ukuran: 14,
    rotasi: Math.round(Math.random() * 6 - 3),
  };
}

// Normalisasi: data lama / setengah jadi tetap kebaca (nggak pernah crash).
export function normalisasiIde(ide) {
  const tipe = TIPE_IDE.some((t) => t.id === ide?.tipe) ? ide.tipe : "mindmap";
  let isi = ide?.isi || {};

  if (tipe === "mindmap") {
    const root = isi.root && typeof isi.root === "object" ? isi.root : mindmapKosong().root;
    isi = { root: { ...root, anak: Array.isArray(root.anak) ? root.anak : [] } };
  } else if (tipe === "gambar") {
    // `coretan` + `objek` (teks/bentuk) disimpan supaya papan bisa diedit & di-undo lagi.
    isi = {
      dataUrl: typeof isi.dataUrl === "string" ? isi.dataUrl : "",
      coretan: Array.isArray(isi.coretan) ? isi.coretan : [],
      objek: Array.isArray(isi.objek) ? isi.objek : [],
    };
  } else if (tipe === "catatan") {
    const daftar = Array.isArray(isi.catatan) ? isi.catatan : (isi.papan?.catatan || []);
    isi = {
      catatan: daftar.map((c) => ({
        id: c.id || idBaru("catatan"),
        teks: c.teks || "",
        x: Number.isFinite(c.x) ? c.x : 10,
        y: Number.isFinite(c.y) ? c.y : 10,
        warna: c.warna || "kuning",
        ukuran: c.ukuran || 14,
        rotasi: Number.isFinite(c.rotasi) ? c.rotasi : 0,
      })),
    };
  } else {
    const slides = Array.isArray(isi.slides) && isi.slides.length > 0 ? isi.slides : slideKosong().slides;
    isi = {
      slides: slides.map((s) => {
        const ukuranJudul = s.ukuranJudul || "besar";
        const ukuranTeks = s.ukuranTeks || "sedang";
        return {
          id: s.id || idBaru("slide"),
          judul: s.judul || "",
          isi: s.isi || "",
          latar: s.latar || "#ffffff",
          warnaJudul: s.warnaJudul || "#1f2937",
          bentuk: s.bentuk || "tidak",
          warnaBentuk: s.warnaBentuk || "#2563eb",
          ukuranJudul,
          ukuranTeks,
          perataan: s.perataan || "kiri",
          gradien: s.gradien || "",
          posisiJudul: normalisasiPosisi(s.posisiJudul, SKALA_JUDUL[ukuranJudul] || SKALA_JUDUL.besar, POS_JUDUL_AWAL),
          posisiIsi: normalisasiPosisi(s.posisiIsi, SKALA_TEKS[ukuranTeks] || SKALA_TEKS.sedang, POS_ISI_AWAL),
          zJudul: angkaAman(s.zJudul, 20),
          zIsi: angkaAman(s.zIsi, 19),
          bentukList: (Array.isArray(s.bentukList) ? s.bentukList : []).map((b, i) => ({
            id: b.id || idBaru("bentuk"),
            jenis: BENTUK_TAMBAHAN.some((x) => x.id === b.jenis) ? b.jenis : "kotak",
            x: angkaAman(b.x, 62),
            y: angkaAman(b.y, 8),
            w: Math.max(1, angkaAman(b.w, 28)),
            h: Math.max(1, angkaAman(b.h, 24)),
            warna: b.warna || "#2563eb",
            gradien: b.gradien || "",
            opasitas: Number.isFinite(Number(b.opasitas)) ? Number(b.opasitas) : 0.18,
            putar: angkaAman(b.putar, 0),
            z: angkaAman(b.z, 10 + i),
          })),
        };
      }),
    };
  }

  // Tautan ke ide lain (mis. Slide -> Sticky Notes). Kalau tujuannya sudah
  // dihapus, data tautan tetap disimpan dan tampilan yang memberi tahu user.
  const tautan = ide?.tautan && ide.tautan.id && TIPE_IDE.some((t) => t.id === ide.tautan.tipe)
    ? { tipe: ide.tautan.tipe, id: String(ide.tautan.id) }
    : null;

  return {
    id: ide?.id || idBaru(),
    judul: ide?.judul || "Ide Baru",
    tipe,
    isi,
    tautan,
    warna: ide?.warna || "kuning",
    disembunyikan: !!ide?.disembunyikan,
    createdAt: ide?.createdAt || new Date().toISOString(),
    updatedAt: ide?.updatedAt || new Date().toISOString(),
  };
}

// Tata letak mindmap: kedalaman -> kolom, daun -> baris. Orang tua diletakkan
// di tengah anak-anaknya supaya garisnya enak dilihat.
export function susunMindmap(root) {
  const LEBAR_KOLOM = 210;
  const TINGGI_BARIS = 64;
  let baris = 0;
  const posisi = {};

  const tempatkan = (node, depth) => {
    const anak = Array.isArray(node.anak) ? node.anak : [];
    let y;
    if (anak.length === 0) {
      y = baris * TINGGI_BARIS;
      baris += 1;
    } else {
      const ys = anak.map((a) => tempatkan(a, depth + 1));
      y = (ys[0] + ys[ys.length - 1]) / 2;
    }
    posisi[node.id] = { x: depth * LEBAR_KOLOM, y };
    return y;
  };

  tempatkan(root, 0);

  const nodes = [];
  const links = [];
  const jelajah = (node, dari) => {
    const p = posisi[node.id] || { x: 0, y: 0 };
    nodes.push({ id: node.id, teks: node.teks || "", ...p });
    if (dari) links.push({ dari: posisi[dari], ke: p });
    (node.anak || []).forEach((anak) => jelajah(anak, node.id));
  };
  jelajah(root, null);

  const maxX = Math.max(0, ...nodes.map((n) => n.x));
  const maxY = Math.max(0, ...nodes.map((n) => n.y));

  return {
    nodes,
    links,
    lebar: maxX + LEBAR_KOLOM,
    tinggi: maxY + TINGGI_BARIS,
  };
}

// Helper pohon mindmap: cari node, tambah anak, hapus subtree.
export function cariNode(root, id) {
  if (!root) return null;
  if (root.id === id) return root;
  for (const anak of root.anak || []) {
    const hasil = cariNode(anak, id);
    if (hasil) return hasil;
  }
  return null;
}

export function tambahAnak(root, parentId, teks) {
  const parent = cariNode(root, parentId);
  if (!parent) return root;
  const anak = parent.anak || [];
  parent.anak = [...anak, { id: idBaru("node"), teks, anak: [] }];
  return { ...root };
}

export function ubahTeksNode(root, id, teks) {
  const node = cariNode(root, id);
  if (node) node.teks = teks;
  return { ...root };
}

export function hapusNode(root, id) {
  if (!root || root.id === id) return root;
  const bersihkan = (node) => ({
    ...node,
    anak: (node.anak || [])
      .filter((a) => a.id !== id)
      .map((a) => bersihkan(a)),
  });
  return bersihkan(root);
}

export function jumlahNode(root) {
  if (!root) return 0;
  return 1 + (root.anak || []).reduce((acc, a) => acc + jumlahNode(a), 0);
}

export function labelTipe(tipe) {
  return TIPE_IDE.find((t) => t.id === tipe)?.label || tipe;
}

// Subjudul singkat di kartu ide.
export function ringkasIde(ide) {
  const data = normalisasiIde(ide);
  if (data.tipe === "mindmap") return `${jumlahNode(data.isi.root)} cabang ide`;
  if (data.tipe === "gambar") return data.isi.dataUrl ? "Ada isi papan" : "Papan masih kosong";
  if (data.tipe === "catatan") return `${(data.isi.catatan || []).length} catatan`;
  return `${data.isi.slides.length} slide`;
}

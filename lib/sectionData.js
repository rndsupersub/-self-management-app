// lib/sectionData.js
// Tipe section kegiatan + helper. Data lama tanpa `tipe` dianggap "teks".

export const TIPE_SECTION = [
  { id: "teks", label: "Teks", deskripsi: "Catatan bebas." },
  { id: "daftar", label: "Daftar", deskripsi: "Daftar item dengan centang." },
  { id: "file", label: "File", deskripsi: "Tautan file." },
  { id: "gambar", label: "Gambar", deskripsi: "Gambar dari tautan." },
  { id: "tabel", label: "Tabel", deskripsi: "Baris dan kolom." },
  { id: "kalender", label: "Kalender", deskripsi: "Tanggal dan jadwal." },
  { id: "diagram", label: "Diagram", deskripsi: "Alur tahapan." },
];

const ID_TIPE = new Set(TIPE_SECTION.map((t) => t.id));

export function normalisasiTipeSection(tipe) {
  return ID_TIPE.has(tipe) ? tipe : "teks";
}

export function labelTipeSection(tipe) {
  return TIPE_SECTION.find((t) => t.id === normalisasiTipeSection(tipe))?.label || "Teks";
}

export function normalisasiSection(section) {
  if (!section || typeof section !== "object") return null;
  const hasil = {
    ...section,
    tipe: normalisasiTipeSection(section.tipe),
  };
  if (Array.isArray(section.contoh)) {
    hasil.contoh = section.contoh.filter((c) => typeof c === "string" && c.trim()).map((c) => c.trim());
  }
  return hasil;
}

export function normalisasiSections(sections) {
  if (!Array.isArray(sections)) return [];
  return sections.map(normalisasiSection).filter(Boolean);
}

// "Kolom A | Kolom B" per baris -> array baris berisi array sel.
export function parseTabel(teks) {
  const baris = String(teks || "")
    .split(/\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => b.split("|").map((sel) => sel.trim()));
  if (baris.length === 0) return [];
  const kolom = Math.max(...baris.map((b) => b.length));
  return baris.map((b) => Array.from({ length: kolom }, (_, i) => b[i] || ""));
}

export function teksTabel(baris) {
  if (!Array.isArray(baris)) return "";
  return baris
    .filter(Array.isArray)
    .map((b) => b.map((sel) => String(sel ?? "").trim()).join(" | "))
    .join("\n");
}

// Baris alur: "Riset -> Produksi -> Uji" atau pakai tanda panah "→".
export function parseAlur(teks) {
  return String(teks || "")
    .split(/\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => b.split(/\s*(?:->|→)\s*/).map((n) => n.trim()).filter(Boolean))
    .filter((n) => n.length > 0);
}

export function draftItemKosong() {
  return { teks: "", url: "", tanggal: "", barisTeks: "", selesai: false };
}

export function draftItemDariCatatan(catatan) {
  if (!catatan) return draftItemKosong();
  return {
    teks: catatan.teks || "",
    url: catatan.url || "",
    tanggal: catatan.tanggal || "",
    barisTeks: teksTabel(catatan.baris),
    selesai: Boolean(catatan.selesai),
  };
}

export function itemCukup(tipe, draft) {
  const t = normalisasiTipeSection(tipe);
  const teks = String(draft?.teks || "").trim();
  const url = String(draft?.url || "").trim();
  const tanggal = String(draft?.tanggal || "").trim();
  const baris = parseTabel(draft?.barisTeks || "");
  if (t === "file") return Boolean(teks || url);
  if (t === "gambar") return Boolean(url);
  if (t === "kalender") return Boolean(teks && tanggal);
  if (t === "tabel") return baris.length > 0;
  if (t === "diagram") return parseAlur(teks).length > 0;
  return Boolean(teks);
}

export function itemDariDraft(tipe, draft) {
  const t = normalisasiTipeSection(tipe);
  const teks = String(draft?.teks || "").trim();
  const url = String(draft?.url || "").trim();
  const tanggal = String(draft?.tanggal || "").trim();
  if (t === "daftar") return { teks, selesai: Boolean(draft?.selesai) };
  if (t === "file") return { teks: teks || url, url };
  if (t === "gambar") return { teks, url };
  if (t === "kalender") return { teks, tanggal };
  if (t === "tabel") return { baris: parseTabel(draft?.barisTeks || "") };
  if (t === "diagram") return { teks };
  return { teks };
}

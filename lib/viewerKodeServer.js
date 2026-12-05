// lib/viewerKodeServer.js
// Aturan kode akses Viewer yang sederhana dan otomatis.
//
// Urutan pembuatan kode mengikuti isi workspace:
// 1. Bos tiap PT      -> 0, 1, 2, ... (satu PT satu kode)
// 2. Brand Pekerjaan  -> lanjut setelah kode Bos
// 3. Brand Bisnis     -> lanjut setelah brand Pekerjaan
//
// Contoh kalau workspace berisi PT Elfiqa dengan brand Supersub & Velqo,
// lalu Bisnis Level Up:
// - Bos PT Elfiqa   = 0
// - Tim Supersub    = 1
// - Tim Velqo       = 2
// - Rekan Bisnis    = 3
//
// Kode disimpan per scope. Jadi kode Bos PT Elfiqa cuma membuka PT Elfiqa,
// bukan PT lain dan bukan Bisnis. PT/brand/bisnis baru otomatis dapat kode
// berikutnya tanpa mengubah kode yang sudah ada.

export function kunciScope(role, ptId = "", brandId = "") {
  if (role === "bos" && ptId) return `bos:${ptId}`;
  if (role === "tim" && ptId && brandId) return `brand:${ptId}:${brandId}`;
  if (role === "bisnis" && brandId) return `bisnis:${brandId}`;
  return "";
}

export function daftarScope(data) {
  const pekerjaan = Array.isArray(data?.pekerjaan) ? data.pekerjaan : [];
  const bisnis = Array.isArray(data?.bisnisBrands) ? data.bisnisBrands : [];
  const hasil = [];

  // Bos per PT lebih dulu, supaya PT pertama dapat 0.
  pekerjaan.forEach((pt) => {
    if (!pt?.id) return;
    hasil.push({
      key: kunciScope("bos", pt.id),
      role: "bos",
      label: `Bos · ${pt.nama || "PT"}`,
      ptId: pt.id,
      ptNama: pt.nama || "PT",
      brandId: "",
      brandNama: "",
      modul: "pekerjaan",
    });
  });

  // Setelah itu brand Pekerjaan.
  pekerjaan.forEach((pt) => {
    (Array.isArray(pt?.brands) ? pt.brands : []).forEach((brand) => {
      if (!brand?.id) return;
      hasil.push({
        key: kunciScope("tim", pt.id, brand.id),
        role: "tim",
        label: `Tim · ${pt.nama || "PT"} · ${brand.nama || "Brand"}`,
        ptId: pt.id,
        ptNama: pt.nama || "PT",
        brandId: brand.id,
        brandNama: brand.nama || "Brand",
        modul: "pekerjaan",
      });
    });
  });

  // Terakhir brand Bisnis.
  bisnis.forEach((brand) => {
    if (!brand?.id) return;
    hasil.push({
      key: kunciScope("bisnis", "", brand.id),
      role: "bisnis",
      label: `Rekan Bisnis · ${brand.nama || "Bisnis"}`,
      ptId: "",
      ptNama: "Bisnis",
      brandId: brand.id,
      brandNama: brand.nama || "Bisnis",
      modul: "bisnis",
    });
  });

  return hasil;
}

// Membuat kode untuk scope yang belum punya kode. Kode lama tidak diubah.
export async function pastikanKode(firestore, ownerUid, dataAwal = null) {
  const ref = firestore.collection("users").doc(ownerUid);

  return firestore.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return { scopes: [], peta: {} };

    const data = snap.data() || dataAwal || {};
    const scopes = daftarScope(data);
    const peta =
      data.viewerKode && typeof data.viewerKode === "object" && !Array.isArray(data.viewerKode)
        ? { ...data.viewerKode }
        : {};
    let berikutnya = Number.isInteger(Number(data.viewerKodeNext))
      ? Number(data.viewerKodeNext)
      : 0;
    let berubah = false;

    scopes.forEach((scope) => {
      if (peta[scope.key] === undefined || peta[scope.key] === null || peta[scope.key] === "") {
        peta[scope.key] = String(berikutnya);
        berikutnya += 1;
        berubah = true;
      }
    });

    if (berubah) {
      tx.set(ref, { viewerKode: peta, viewerKodeNext: berikutnya }, { merge: true });
    }

    return { scopes, peta };
  });
}

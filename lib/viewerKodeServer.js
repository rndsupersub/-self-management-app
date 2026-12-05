// lib/viewerKodeServer.js
// Aturan kode akses Viewer yang sederhana dan bisa diatur pemilik.
//
// Kode awal dibuat otomatis dan berurutan:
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
// Pemilik boleh mengganti kode apa pun: angka, huruf, simbol, misalnya
// "12", "1", "*1", atau "E1". Kode harus unik di dalam satu workspace supaya
// satu kode tidak membuka dua PT/brand sekaligus.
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

export function validasiKodeViewer(nilai) {
  const kode = String(nilai ?? "").trim();
  if (!kode) return { ok: false, error: "Kode viewer tidak boleh kosong." };
  if (kode.length > 40) {
    return { ok: false, error: "Kode viewer maksimal 40 karakter." };
  }
  if (/[\u0000-\u001f\u007f]/.test(kode)) {
    return { ok: false, error: "Kode viewer tidak boleh mengandung baris baru." };
  }
  return { ok: true, kode };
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
    // Kode custom milik pemilik juga dipakai sebagai patokan supaya kode
    // otomatis berikutnya tidak menabrak kode yang sudah dipilih.
    const dipakai = new Set(
      Object.values(peta)
        .map((nilai) => String(nilai ?? "").trim())
        .filter(Boolean)
    );

    scopes.forEach((scope) => {
      if (peta[scope.key] === undefined || peta[scope.key] === null || peta[scope.key] === "") {
        let kandidat = String(berikutnya);
        while (dipakai.has(kandidat)) {
          berikutnya += 1;
          kandidat = String(berikutnya);
        }
        peta[scope.key] = kandidat;
        dipakai.add(kandidat);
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

// Menyimpan kode pilihan pemilik untuk satu scope.
// Hanya scope yang benar-benar ada di workspace itu yang bisa diubah.
export async function simpanKodeScope(firestore, ownerUid, key, kodeBaru) {
  const ref = firestore.collection("users").doc(ownerUid);

  return firestore.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      return { ok: false, status: 404, error: "Akun pemilik tidak ditemukan." };
    }

    const data = snap.data() || {};
    const scopes = daftarScope(data);
    const scope = scopes.find((item) => item.key === key);
    if (!scope) {
      return {
        ok: false,
        status: 404,
        error: "PT/brand ini tidak ditemukan di workspace kamu.",
      };
    }

    const peta =
      data.viewerKode && typeof data.viewerKode === "object" && !Array.isArray(data.viewerKode)
        ? { ...data.viewerKode }
        : {};

    const bentrok = scopes.find(
      (item) =>
        item.key !== key &&
        String(peta[item.key] ?? "").trim() === kodeBaru
    );
    if (bentrok) {
      return {
        ok: false,
        status: 409,
        error: `Kode "${kodeBaru}" sudah dipakai untuk ${bentrok.label}. Pakai kode lain.`,
      };
    }

    peta[key] = kodeBaru;
    tx.set(ref, { viewerKode: peta }, { merge: true });

    return {
      ok: true,
      scopes: scopes.map((item) => ({
        ...item,
        kode: peta[item.key] ?? "",
      })),
    };
  });
}

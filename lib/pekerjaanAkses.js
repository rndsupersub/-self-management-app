// lib/pekerjaanAkses.js
// Akses kolaborasi KHUSUS fitur Pekerjaan.
// Baca/tulis koleksi pekerjaanAkses lewat API server (Admin SDK), supaya
// pemilik nggak kena "Missing or insufficient permissions" dari Firestore
// rules yang belum mengatur koleksi ini.

import { auth } from "@/lib/firebase";

// Kolaborasi = bisa edit. Mode "hanya lihat" sudah dipindah ke viewer publik.
export const ROLE_AKSES = {
  edit: { id: "edit", label: "Bisa edit" },
};

async function tokenSaya() {
  const user = auth.currentUser;
  if (!user) return "";
  try {
    return await user.getIdToken();
  } catch {
    return "";
  }
}

async function panggil(url, opsi = {}) {
  const token = await tokenSaya();
  if (!token) throw new Error("Harus login dulu.");
  const res = await fetch(url, {
    ...opsi,
    cache: "no-store",
    headers: {
      ...(opsi.headers || {}),
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.ok === false) {
    throw new Error(json.error || "Gagal mengakses kolaborasi.");
  }
  return json;
}

export async function ambilAksesPekerjaan(ownerUid, ptId) {
  if (!ownerUid || !ptId) return null;
  try {
    const q = new URLSearchParams({ owner: ownerUid, ptId });
    const json = await panggil(`/api/pekerjaan/share?${q.toString()}`);
    return json;
  } catch (err) {
    // 403 = belum diberi akses. Untuk hook, itu sama dengan tidak punya akses.
    if (String(err.message).toLowerCase().includes("belum punya akses")) return null;
    throw err;
  }
}

// Pengganti onSnapshot: server API dicek berkala supaya perubahan akses
// (ditambah/dicabut pemilik) tetap terasa tanpa reload.
export function langgananAksesPekerjaan(ownerUid, ptId, callback) {
  if (!ownerUid || !ptId) return () => {};
  let aktif = true;
  let pertama = true;

  const muat = async () => {
    try {
      const akses = await ambilAksesPekerjaan(ownerUid, ptId);
      if (aktif) callback(akses);
    } catch {
      // Jangan cabut akses cuma karena jaringan/server lagi bermasalah.
      // Callback null hanya untuk percobaan pertama supaya loading selesai.
      if (aktif && pertama) callback(null);
    } finally {
      pertama = false;
    }
  };

  muat();
  const timer = setInterval(muat, 20000);
  return () => {
    aktif = false;
    clearInterval(timer);
  };
}

export async function tambahAnggotaPekerjaan({
  ownerUid,
  ptId,
  ptNama,
  email,
}) {
  return panggil("/api/pekerjaan/share", {
    method: "POST",
    body: JSON.stringify({
      action: "tambah",
      ownerUid,
      ptId,
      ptNama,
      email,
    }),
  });
}

export async function hapusAnggotaPekerjaan({ ownerUid, ptId, uid }) {
  return panggil("/api/pekerjaan/share", {
    method: "POST",
    body: JSON.stringify({
      action: "hapus",
      ownerUid,
      ptId,
      uid,
    }),
  });
}

// Baca data Pekerjaan yang dibagikan lewat server. Server cuma mengembalikan
// PT yang diizinkan (bukan seluruh dokumen user pemilik).
export async function ambilDataPekerjaan({ ownerUid, ptId }) {
  if (!ownerUid || !ptId) return null;
  const q = new URLSearchParams({ owner: ownerUid, ptId });
  return panggil(`/api/pekerjaan/data?${q.toString()}`);
}

// Daftar PT yang dibagikan ke user yang sedang login. Dibaca lewat server
// karena Firestore rules tidak mengizinkan query langsung ke pekerjaanAkses.
export async function ambilPekerjaanDibagikan() {
  return panggil("/api/pekerjaan/share?list=1");
}

// Dipakai halaman shared saat kolaborator menyimpan perubahan.
export async function simpanDataPekerjaan({ ownerUid, ptId, updates }) {
  return panggil("/api/pekerjaan/data", {
    method: "POST",
    body: JSON.stringify({ ownerUid, ptId, updates }),
  });
}

export function peranUntukUser(akses, userUid) {
  if (!akses || !userUid) return "none";
  return akses.members?.find((m) => m.uid === userUid)?.role || "none";
}

export function linkPekerjaanShared(ownerUid, ptId) {
  if (typeof window === "undefined") return `/dashboard/pekerjaan/${ptId}?owner=${ownerUid}`;
  return `${window.location.origin}/dashboard/pekerjaan/${ptId}?owner=${ownerUid}`;
}

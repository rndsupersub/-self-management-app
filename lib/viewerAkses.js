// lib/viewerAkses.js
// Link viewer sekarang memakai token acak yang disimpan server.
//
// Peran dan batas PT/brand TIDAK diambil dari query URL, karena query bisa
// diubah siapa saja. Token inilah yang menentukan:
// - Bos   : semua Pekerjaan & Bisnis
// - Tim PT: semua brand dalam satu PT
// - Tim brand: satu brand Pekerjaan atau Bisnis
//
// Semua operasi di bawah ini hanya untuk pemilik yang sudah login. Server
// memverifikasi Firebase ID token sebelum membuat/mencabut link.

import { auth } from "@/lib/firebase";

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
  if (!token) throw new Error("Login sebagai pemilik dulu.");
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
    throw new Error(json.error || "Gagal mengakses link viewer.");
  }
  return json;
}

export async function ambilLinkViewer() {
  return panggil("/api/viewer/akses");
}

export function buatLinkViewer(spec) {
  return panggil("/api/viewer/akses", {
    method: "POST",
    body: JSON.stringify({ ...spec, action: "buat" }),
  });
}

export function hapusLinkViewer(id) {
  return panggil("/api/viewer/akses", {
    method: "POST",
    body: JSON.stringify({ action: "hapus", id }),
  });
}

export function urlLinkViewer(ownerUid, id) {
  const path = `/viewer/${encodeURIComponent(ownerUid)}?akses=${encodeURIComponent(id)}`;
  if (typeof window === "undefined") return path;
  return `${window.location.origin}${path}`;
}

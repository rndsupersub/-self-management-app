// lib/viewerKode.js
// Helper viewer dengan kode akses sederhana.
//
// Kode ditentukan server per PT/brand. Halaman viewer cuma menyimpan kode
// di sessionStorage tab itu, lalu mengirimnya ke server saat memuat data.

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

async function ambilJson(url, opsi = {}) {
  const res = await fetch(url, { ...opsi, cache: "no-store" });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.ok === false) {
    const err = new Error(json.error || "Gagal memuat data viewer.");
    err.status = res.status;
    throw err;
  }
  return json;
}

export function ambilHubViewer() {
  return ambilJson("/api/viewer/hub");
}

export function ambilDaftarViewer(ownerUid) {
  const q = new URLSearchParams({ owner: ownerUid });
  return ambilJson(`/api/viewer/daftar?${q.toString()}`);
}

export async function ambilKodeViewer() {
  const token = await tokenSaya();
  if (!token) throw new Error("Login sebagai pemilik dulu.");
  return ambilJson("/api/viewer/kode", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function simpanKodeViewer({ key, kode }) {
  const token = await tokenSaya();
  if (!token) throw new Error("Login sebagai pemilik dulu.");
  return ambilJson("/api/viewer/kode", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action: "set", key, kode }),
  });
}

export async function mintaDataViewer({ owner, role, ptId = "", brandId = "", kode = "" }) {
  const headers = { "Content-Type": "application/json" };
  const token = await tokenSaya();
  if (token) headers.Authorization = `Bearer ${token}`;

  return ambilJson("/api/viewer", {
    method: "POST",
    headers,
    body: JSON.stringify({ owner, role, ptId, brandId, kode }),
  });
}

export function kunciSesiViewer(ownerUid, role, ptId = "", brandId = "") {
  return `viewer-kode:${ownerUid}|${role}|${ptId}|${brandId}`;
}

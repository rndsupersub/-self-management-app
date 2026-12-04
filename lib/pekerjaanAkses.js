// lib/pekerjaanAkses.js
// Akses kolaborasi KHUSUS fitur Pekerjaan. Data tetap disimpan di dokumen
// pemilik (users/{ownerUid}); koleksi ini hanya menyimpan daftar siapa yang
// boleh melihat/mengedit PT tertentu. Jadi data user lain tetap terpisah.
import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
} from "firebase/firestore";

export const ROLE_AKSES = {
  view: { id: "view", label: "Hanya lihat" },
  edit: { id: "edit", label: "Bisa edit" },
};

export function idAksesPekerjaan(ownerUid, ptId) {
  return `${ownerUid}__${ptId}`;
}

export function refAksesPekerjaan(ownerUid, ptId) {
  return doc(db, "pekerjaanAkses", idAksesPekerjaan(ownerUid, ptId));
}

export function langgananAksesPekerjaan(ownerUid, ptId, callback) {
  if (!ownerUid || !ptId) return () => {};
  return onSnapshot(
    refAksesPekerjaan(ownerUid, ptId),
    (snap) => callback(snap.exists() ? { id: snap.id, ...snap.data() } : null),
    () => callback(null)
  );
}

export async function cariUserByEmail(email) {
  const target = String(email || "").trim().toLowerCase();
  if (!target) return null;
  const snap = await getDocs(query(collection(db, "users"), where("email", "==", target)));
  if (snap.empty) {
    // Sebagian akun lama menyimpan email dengan huruf besar/kecil aslinya.
    const snap2 = await getDocs(query(collection(db, "users"), where("email", "==", String(email).trim())));
    if (snap2.empty) return null;
    const d = snap2.docs[0];
    return { uid: d.id, ...d.data() };
  }
  const d = snap.docs[0];
  return { uid: d.id, ...d.data() };
}

export async function simpanAksesPekerjaan({
  ownerUid,
  ownerEmail,
  ownerNama,
  ptId,
  ptNama,
  members = [],
}) {
  const bersih = (Array.isArray(members) ? members : [])
    .filter((m) => m?.uid && m.uid !== ownerUid)
    .map((m) => ({
      uid: m.uid,
      email: m.email || "",
      nama: m.nama || m.displayName || m.email || "Tanpa nama",
      photoURL: m.photoURL || "",
      role: m.role === "edit" ? "edit" : "view",
      ditambahkan: m.ditambahkan || new Date().toISOString(),
    }));

  const data = {
    ownerUid,
    ownerEmail: ownerEmail || "",
    ownerNama: ownerNama || "",
    ptId,
    ptNama: ptNama || "",
    members: bersih,
    memberUids: bersih.map((m) => m.uid),
    updatedAt: new Date().toISOString(),
  };

  await setDoc(refAksesPekerjaan(ownerUid, ptId), data, { merge: true });
  return data;
}

export function peranUntukUser(akses, userUid) {
  if (!akses || !userUid) return "none";
  return akses.members?.find((m) => m.uid === userUid)?.role || "none";
}

export function linkPekerjaanShared(ownerUid, ptId) {
  if (typeof window === "undefined") return `/dashboard/pekerjaan/${ptId}?owner=${ownerUid}`;
  return `${window.location.origin}/dashboard/pekerjaan/${ptId}?owner=${ownerUid}`;
}

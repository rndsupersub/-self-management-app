// app/api/pekerjaan/data/route.js
// Menyimpan perubahan data Pekerjaan dari kolaborator lewat server.
// Tujuannya supaya izin edit tetap jalan walau Firestore rules membatasi
// penulisan langsung ke dokumen pemilik.
import { NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { verifyFirebaseIdToken } from "@/lib/firebaseIdToken";
import { parsePrivateKey } from "@/lib/privateKey";

let adminApp = null;
function getAdminApp() {
  if (adminApp) return adminApp;
  if (getApps().length > 0) {
    adminApp = getApps()[0];
    return adminApp;
  }
  adminApp = initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: parsePrivateKey(
        process.env.FIREBASE_PRIVATE_KEY,
        "FIREBASE_PRIVATE_KEY"
      ),
    }),
  });
  return adminApp;
}

const headerNoStore = { "Cache-Control": "no-store, max-age=0" };

// Kolaborator cuma boleh menyentuh data Pekerjaan, bukan modul lain.
const KUNCI_PEKERJAAN = new Set([
  "pekerjaan",
  "pekerjaanHistory",
  "prioritasList",
  "sumberList",
  "sections",
  "kategoriPekerjaanList",
  "kategoriKegiatanList",
  "vendorKategoriList",
  "vendorPertanyaanList",
  "vendorTujuanList",
  "vendorSatuanMoqList",
  "fieldEvaluasiPekerjaanList",
  "fieldEvaluasiVendorList",
  "periodeEvaluasiPekerjaanList",
  "templateProyek",
]);

// Peran pemilik data ikut dibaca supaya susunan tab peran tetap benar saat
// data dibuka lewat akses berbagi. Peran tidak boleh diubah kolaborator.
const KUNCI_PERAN = new Set(["peran", "peranTambahan"]);

function idAman(nilai) {
  return String(nilai || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 128);
}

async function ambilToken(req) {
  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return verifyFirebaseIdToken(token);
}

export const dynamic = "force-dynamic";

// Baca data Pekerjaan untuk halaman kolaborasi. Hanya PT yang dibagikan dan
// field Pekerjaan yang dikembalikan, bukan seluruh dokumen akun pemilik.
export async function GET(req) {
  try {
    const decoded = await ambilToken(req);
    if (!decoded?.uid) {
      return NextResponse.json({ ok: false, error: "Harus login dulu." }, { status: 401, headers: headerNoStore });
    }

    const { searchParams } = new URL(req.url);
    const ownerUid = idAman(searchParams.get("owner"));
    const ptId = idAman(searchParams.get("ptId"));
    if (!ownerUid || !ptId) {
      return NextResponse.json({ ok: false, error: "owner dan ptId wajib." }, { status: 400, headers: headerNoStore });
    }

    const firestore = getFirestore(getAdminApp());
    const owner = decoded.uid === ownerUid;
    if (!owner) {
      const aksesSnap = await firestore
        .collection("pekerjaanAkses")
        .doc(`${ownerUid}__${ptId}`)
        .get();
      const anggota = aksesSnap.exists ? aksesSnap.data()?.members || [] : [];
      const saya = anggota.find((m) => m?.uid === decoded.uid);
      if (!saya || !["edit", "view"].includes(saya.role)) {
        return NextResponse.json(
          { ok: false, error: "Belum punya akses ke pekerjaan ini." },
          { status: 403, headers: headerNoStore }
        );
      }
    }

    const snap = await firestore.collection("users").doc(ownerUid).get();
    if (!snap.exists) {
      return NextResponse.json({ ok: false, error: "Akun pemilik tidak ditemukan." }, { status: 404, headers: headerNoStore });
    }
    const data = snap.data() || {};
    const hasil = { ok: true, ownerUid, ptId };
    KUNCI_PEKERJAAN.forEach((kunci) => {
      if (data[kunci] !== undefined) hasil[kunci] = data[kunci];
    });
    KUNCI_PERAN.forEach((kunci) => {
      if (data[kunci] !== undefined) hasil[kunci] = data[kunci];
    });
    const daftarPT = Array.isArray(data.pekerjaan) ? data.pekerjaan : [];
    hasil.pekerjaan = daftarPT.filter((pt) => pt?.id === ptId);

    return NextResponse.json(hasil, { headers: headerNoStore });
  } catch (err) {
    console.error("[pekerjaan/data] GET gagal:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memuat pekerjaan: " + (err?.message || "koneksi bermasalah") },
      { status: 500, headers: headerNoStore }
    );
  }
}

export async function POST(req) {
  try {
    const decoded = await ambilToken(req);
    if (!decoded?.uid) {
      return NextResponse.json({ ok: false, error: "Harus login dulu." }, { status: 401, headers: headerNoStore });
    }

    const body = await req.json().catch(() => ({}));
    const ownerUid = idAman(body.ownerUid);
    const ptId = idAman(body.ptId);
    const updates = body.updates;
    if (!ownerUid || !ptId || !updates || typeof updates !== "object" || Array.isArray(updates)) {
      return NextResponse.json({ ok: false, error: "ownerUid, ptId, dan updates wajib." }, { status: 400, headers: headerNoStore });
    }

    const firestore = getFirestore(getAdminApp());
    const owner = decoded.uid === ownerUid;

    if (!owner) {
      const aksesSnap = await firestore
        .collection("pekerjaanAkses")
        .doc(`${ownerUid}__${ptId}`)
        .get();
      const anggota = aksesSnap.exists ? aksesSnap.data()?.members || [] : [];
      const saya = anggota.find((m) => m?.uid === decoded.uid);
      if (!saya || saya.role !== "edit") {
        return NextResponse.json(
          { ok: false, error: "Kamu cuma punya akses lihat untuk pekerjaan ini." },
          { status: 403, headers: headerNoStore }
        );
      }
    }

    const bersih = {};
    Object.entries(updates).forEach(([key, value]) => {
      if (KUNCI_PEKERJAAN.has(key)) bersih[key] = value;
    });
    if (Object.keys(bersih).length === 0) {
      return NextResponse.json({ ok: false, error: "Tidak ada data Pekerjaan yang dikirim." }, { status: 400, headers: headerNoStore });
    }

    const ref = firestore.collection("users").doc(ownerUid);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ ok: false, error: "Akun pemilik tidak ditemukan." }, { status: 404, headers: headerNoStore });
    }
    if (bersih.pekerjaanHistory && typeof bersih.pekerjaanHistory === "object") {
      // Kolaborator cuma mengirim entri baru; gabung dengan history lama
      // supaya arsip yang sudah ada tidak hilang.
      bersih.pekerjaanHistory = {
        ...(snap.data()?.pekerjaanHistory || {}),
        ...bersih.pekerjaanHistory,
      };
    }

    if (!owner && Array.isArray(bersih.pekerjaan)) {
      // Kolaborator cuma boleh mengubah PT yang dibagikan, bukan PT lain.
      const lama = Array.isArray(snap.data()?.pekerjaan) ? [...snap.data().pekerjaan] : [];
      const ptBaru = bersih.pekerjaan.find((pt) => pt?.id === ptId);
      if (ptBaru) {
        const idx = lama.findIndex((pt) => pt?.id === ptId);
        if (idx >= 0) lama[idx] = ptBaru;
        else lama.push(ptBaru);
        bersih.pekerjaan = lama;
      } else {
        // Jangan biarkan kolaborator menghapus PT lewat array pekerjaan.
        delete bersih.pekerjaan;
      }
    }

    await ref.set(bersih, { merge: true });

    return NextResponse.json({ ok: true, updatedAt: new Date().toISOString() }, { headers: headerNoStore });
  } catch (err) {
    console.error("[pekerjaan/data] Gagal simpan:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal menyimpan pekerjaan: " + (err?.message || "koneksi bermasalah") },
      { status: 500, headers: headerNoStore }
    );
  }
}

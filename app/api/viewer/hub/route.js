// app/api/viewer/hub/route.js
// Daftar workspace untuk halaman /viewer.
//
// Hanya nama pemilik dan jumlah PT/brand/kegiatan. Tidak ada isi pekerjaan,
// keuangan, atau kode akses. Data sebenarnya baru terbuka setelah memilih
// scope dan memasukkan kode viewer.

import { NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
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

const headerNoStore = {
  "Cache-Control": "no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow",
};

function hitungWorkspace(data) {
  const pekerjaan = Array.isArray(data?.pekerjaan) ? data.pekerjaan : [];
  const bisnis = Array.isArray(data?.bisnisBrands) ? data.bisnisBrands : [];

  const brandPekerjaan = pekerjaan.reduce(
    (n, pt) => n + (Array.isArray(pt?.brands) ? pt.brands.length : 0),
    0
  );
  const kegiatanPekerjaan = pekerjaan.reduce(
    (n, pt) =>
      n +
      (Array.isArray(pt?.brands)
        ? pt.brands.reduce(
            (m, brand) => m + (Array.isArray(brand?.kegiatan) ? brand.kegiatan.length : 0),
            0
          )
        : 0),
    0
  );
  const kegiatanBisnis = bisnis.reduce(
    (n, brand) => n + (Array.isArray(brand?.kegiatan) ? brand.kegiatan.length : 0),
    0
  );

  return {
    jumlahPT: pekerjaan.length,
    jumlahBrand: brandPekerjaan + bisnis.length,
    jumlahBrandPekerjaan: brandPekerjaan,
    jumlahBisnis: bisnis.length,
    jumlahKegiatan: kegiatanPekerjaan + kegiatanBisnis,
    punyaPekerjaan: pekerjaan.length > 0,
    punyaBisnis: bisnis.length > 0,
  };
}

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const firestore = getFirestore(getAdminApp());
    const snap = await firestore.collection("users").limit(100).get();
    const owners = [];

    snap.forEach((docSnap) => {
      const data = docSnap.data() || {};
      const hitung = hitungWorkspace(data);
      if (hitung.jumlahPT === 0 && hitung.jumlahBisnis === 0) return;
      owners.push({
        uid: docSnap.id,
        nama: String(data.nama || data.displayName || "Pemilik").slice(0, 300),
        ...hitung,
      });
    });

    owners.sort((a, b) => a.nama.localeCompare(b.nama, "id"));
    return NextResponse.json({ ok: true, owners }, { headers: headerNoStore });
  } catch (err) {
    console.error("[viewer/hub] Gagal memuat workspace:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memuat daftar workspace viewer." },
      { status: 500, headers: headerNoStore }
    );
  }
}

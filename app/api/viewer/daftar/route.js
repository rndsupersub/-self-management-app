// app/api/viewer/daftar/route.js
// Daftar PT/brand untuk halaman pilih scope viewer.
//
// Sengaja cuma nama dan ID. Tidak ada kegiatan, uang, catatan, atau kode
// akses. Data sebenarnya baru dikirim setelah kode scope dimasukkan.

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

function teks(nilai, maks = 300) {
  return String(nilai || "").slice(0, maks);
}

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const owner = String(searchParams.get("owner") || "")
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 128);
    if (!owner) {
      return NextResponse.json(
        { ok: false, error: "owner wajib diisi." },
        { status: 400, headers: headerNoStore }
      );
    }

    const firestore = getFirestore(getAdminApp());
    const snap = await firestore.collection("users").doc(owner).get();
    if (!snap.exists) {
      return NextResponse.json(
        { ok: false, error: "Workspace viewer tidak ditemukan." },
        { status: 404, headers: headerNoStore }
      );
    }

    const data = snap.data() || {};
    const pekerjaan = (Array.isArray(data.pekerjaan) ? data.pekerjaan : [])
      .filter((pt) => pt?.id)
      .map((pt) => ({
        id: teks(pt.id, 160),
        nama: teks(pt.nama, 300) || "Tanpa nama",
        brands: (Array.isArray(pt.brands) ? pt.brands : [])
          .filter((brand) => brand?.id)
          .map((brand) => ({
            id: teks(brand.id, 160),
            nama: teks(brand.nama, 300) || "Tanpa nama",
          })),
      }));

    const bisnis = (Array.isArray(data.bisnisBrands) ? data.bisnisBrands : [])
      .filter((brand) => brand?.id)
      .map((brand) => ({
        id: teks(brand.id, 160),
        nama: teks(brand.nama, 300) || "Tanpa nama",
      }));

    return NextResponse.json(
      {
        ok: true,
        owner: {
          uid: owner,
          nama: teks(data.nama || data.displayName, 300) || "Pemilik",
          pekerjaan,
          bisnis,
        },
      },
      { headers: headerNoStore }
    );
  } catch (err) {
    console.error("[viewer/daftar] GET gagal:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memuat daftar PT/brand." },
      { status: 500, headers: headerNoStore }
    );
  }
}

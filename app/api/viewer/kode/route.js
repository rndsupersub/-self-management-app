// app/api/viewer/kode/route.js
// Menampilkan kode viewer untuk pemilik yang login.
//
// Kode dibuat otomatis dan berurutan (0, 1, 2, 3, ...). Setiap PT/brand/bisnis
// punya kode sendiri, jadi kode Bos PT tidak membuka PT lain atau Bisnis.
// Kode yang sudah ada tidak diubah saat PT/brand baru ditambahkan.

import { NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { verifyFirebaseIdToken } from "@/lib/firebaseIdToken";
import { parsePrivateKey } from "@/lib/privateKey";
import { pastikanKode, simpanKodeScope, validasiKodeViewer } from "@/lib/viewerKodeServer";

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

async function ambilToken(req) {
  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return verifyFirebaseIdToken(token);
}

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const decoded = await ambilToken(req);
    if (!decoded?.uid) {
      return NextResponse.json(
        { ok: false, error: "Login sebagai pemilik dulu." },
        { status: 401, headers: headerNoStore }
      );
    }

    const firestore = getFirestore(getAdminApp());
    const ownerSnap = await firestore.collection("users").doc(decoded.uid).get();
    if (!ownerSnap.exists) {
      return NextResponse.json(
        { ok: false, error: "Akun pemilik tidak ditemukan." },
        { status: 404, headers: headerNoStore }
      );
    }

    const { scopes, peta } = await pastikanKode(
      firestore,
      decoded.uid,
      ownerSnap.data() || {}
    );

    return NextResponse.json(
      {
        ok: true,
        scopes: scopes.map((scope) => ({
          ...scope,
          kode: peta[scope.key] ?? "",
        })),
      },
      { headers: headerNoStore }
    );
  } catch (err) {
    console.error("[viewer/kode] GET gagal:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memuat kode viewer." },
      { status: 500, headers: headerNoStore }
    );
  }
}

export async function POST(req) {
  try {
    const decoded = await ambilToken(req);
    if (!decoded?.uid) {
      return NextResponse.json(
        { ok: false, error: "Login sebagai pemilik dulu." },
        { status: 401, headers: headerNoStore }
      );
    }

    const body = await req.json().catch(() => ({}));
    const key = String(body.key || "").slice(0, 200);
    const valid = validasiKodeViewer(body.kode);
    if (!valid.ok) {
      return NextResponse.json(
        { ok: false, error: valid.error },
        { status: 400, headers: headerNoStore }
      );
    }

    const firestore = getFirestore(getAdminApp());
    const hasil = await simpanKodeScope(firestore, decoded.uid, key, valid.kode);
    if (!hasil.ok) {
      return NextResponse.json(
        { ok: false, error: hasil.error },
        { status: hasil.status || 400, headers: headerNoStore }
      );
    }

    return NextResponse.json(
      { ok: true, scopes: hasil.scopes },
      { headers: headerNoStore }
    );
  } catch (err) {
    console.error("[viewer/kode] POST gagal:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal menyimpan kode viewer." },
      { status: 500, headers: headerNoStore }
    );
  }
}

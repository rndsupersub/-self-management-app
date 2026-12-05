// app/api/viewer/akses/route.js
// Mengelola link akses viewer yang aman.
//
// Peran/scope TIDAK lagi ditentukan dari query yang bisa diubah siapa saja.
// Pemilik membuat token acak, token disimpan di server, dan token itulah yang
// menentukan role + PT/brand yang boleh dilihat.

import { randomBytes } from "node:crypto";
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

function teks(nilai, maks = 300) {
  return String(nilai || "").slice(0, maks);
}

function idAman(nilai) {
  return String(nilai || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 128);
}

async function ambilToken(req) {
  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return verifyFirebaseIdToken(token);
}

function itemAkses(doc) {
  const d = doc.data() || {};
  return {
    id: doc.id,
    role: d.role === "bos" ? "bos" : "tim",
    scope: d.scope,
    modul: d.modul || "",
    ptId: d.ptId || "",
    ptNama: d.ptNama || "",
    brandId: d.brandId || "",
    brandNama: d.brandNama || "",
    label: d.label || "",
    createdAt: d.createdAt || "",
  };
}

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const decoded = await ambilToken(req);
    if (!decoded?.uid) {
      return NextResponse.json({ ok: false, error: "Harus login dulu." }, { status: 401, headers: headerNoStore });
    }
    const firestore = getFirestore(getAdminApp());
    const snap = await firestore
      .collection("viewerAkses")
      .where("ownerUid", "==", decoded.uid)
      .get();
    const links = snap.docs
      .map(itemAkses)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return NextResponse.json({ ok: true, links }, { headers: headerNoStore });
  } catch (err) {
    console.error("[viewer/akses] GET gagal:", err);
    return NextResponse.json({ ok: false, error: "Gagal memuat link viewer." }, { status: 500, headers: headerNoStore });
  }
}

export async function POST(req) {
  try {
    const decoded = await ambilToken(req);
    if (!decoded?.uid) {
      return NextResponse.json({ ok: false, error: "Harus login dulu." }, { status: 401, headers: headerNoStore });
    }
    const firestore = getFirestore(getAdminApp());
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "buat");

    if (action === "hapus") {
      const id = teks(body.id, 200);
      if (!id) {
        return NextResponse.json({ ok: false, error: "id link wajib." }, { status: 400, headers: headerNoStore });
      }
      const ref = firestore.collection("viewerAkses").doc(id);
      const snap = await ref.get();
      if (!snap.exists || snap.data()?.ownerUid !== decoded.uid) {
        return NextResponse.json({ ok: false, error: "Link tidak ditemukan." }, { status: 404, headers: headerNoStore });
      }
      await ref.delete();
      return NextResponse.json({ ok: true }, { headers: headerNoStore });
    }

    const ownerUid = decoded.uid;
    const ownerSnap = await firestore.collection("users").doc(ownerUid).get();
    if (!ownerSnap.exists) {
      return NextResponse.json({ ok: false, error: "Akun pemilik tidak ditemukan." }, { status: 404, headers: headerNoStore });
    }
    const owner = ownerSnap.data() || {};
    const role = body.role === "bos" ? "bos" : "tim";
    let scope = body.scope === "pt" || body.scope === "brand" ? body.scope : "workspace";
    if (role === "bos") scope = "workspace";

    const ptId = idAman(body.ptId);
    const brandId = idAman(body.brandId);
    const modul = body.modul === "bisnis" ? "bisnis" : "pekerjaan";
    let ptNama = "";
    let brandNama = "";
    let label = role === "bos" ? "Bos · Semua PT/brand" : "Tim";

    if (scope === "pt") {
      const pt = (Array.isArray(owner.pekerjaan) ? owner.pekerjaan : []).find((p) => p?.id === ptId);
      if (!pt) {
        return NextResponse.json({ ok: false, error: "PT tidak ditemukan." }, { status: 404, headers: headerNoStore });
      }
      ptNama = teks(pt.nama);
      label = `Tim · ${ptNama}`;
    } else if (scope === "brand") {
      if (modul === "bisnis") {
        const brand = (Array.isArray(owner.bisnisBrands) ? owner.bisnisBrands : []).find((b) => b?.id === brandId);
        if (!brand) {
          return NextResponse.json({ ok: false, error: "Brand Bisnis tidak ditemukan." }, { status: 404, headers: headerNoStore });
        }
        brandNama = teks(brand.nama);
        label = `Tim · Bisnis · ${brandNama}`;
      } else {
        const pt = (Array.isArray(owner.pekerjaan) ? owner.pekerjaan : []).find((p) => p?.id === ptId);
        const brand = pt?.brands?.find((b) => b?.id === brandId);
        if (!pt || !brand) {
          return NextResponse.json({ ok: false, error: "Brand Pekerjaan tidak ditemukan." }, { status: 404, headers: headerNoStore });
        }
        ptNama = teks(pt.nama);
        brandNama = teks(brand.nama);
        label = `Tim · ${ptNama} · ${brandNama}`;
      }
    }

    const id = randomBytes(24).toString("base64url");
    const data = {
      ownerUid,
      ownerNama: teks(owner.nama || owner.displayName, 300) || "Pemilik",
      role,
      scope,
      modul: scope === "brand" ? modul : "",
      ptId: scope === "workspace" ? "" : ptId,
      ptNama,
      brandId: scope === "brand" ? brandId : "",
      brandNama,
      label,
      aktif: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await firestore.collection("viewerAkses").doc(id).set(data);
    return NextResponse.json({ ok: true, link: { id, ...data } }, { headers: headerNoStore });
  } catch (err) {
    console.error("[viewer/akses] POST gagal:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal membuat link viewer: " + (err?.message || "koneksi bermasalah") },
      { status: 500, headers: headerNoStore }
    );
  }
}

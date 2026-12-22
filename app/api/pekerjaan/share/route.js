// app/api/pekerjaan/share/route.js
// Akses kolaborasi Pekerjaan lewat server.
//
// Kenapa lewat server: menulis ke koleksi `pekerjaanAkses` sering ditolak
// Firestore rules kalau koleksinya belum punya aturan. Dengan Admin SDK,
// pemilik yang sudah login tetap bisa menambah rekan tanpa error permission.
// Semua operasi tetap diverifikasi lewat Firebase ID token.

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

const headerNoStore = {
  "Cache-Control": "no-store, max-age=0",
};

function teks(nilai, maks = 500) {
  return String(nilai || "").slice(0, maks);
}

function idAman(nilai) {
  return String(nilai || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 128);
}

function idAkses(ownerUid, ptId) {
  return `${ownerUid}__${ptId}`;
}

function bersihkanAnggota(daftar) {
  const hasil = [];
  const sudah = new Set();
  (Array.isArray(daftar) ? daftar : []).forEach((m) => {
    const uid = idAman(m?.uid);
    if (!uid || sudah.has(uid)) return;
    sudah.add(uid);
    hasil.push({
      uid,
      email: teks(m?.email, 300),
      nama: teks(m?.nama || m?.displayName || m?.email, 300) || "Tanpa nama",
      photoURL: teks(m?.photoURL, 2000),
      // Data lama bisa masih "view". Pertahankan supaya tidak naik hak
      // diam-diam; tapi undangan baru selalu "edit".
      role: m?.role === "view" ? "view" : "edit",
      ditambahkan: teks(m?.ditambahkan, 40) || new Date().toISOString(),
    });
  });
  return hasil;
}

async function ambilToken(req) {
  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return verifyFirebaseIdToken(token);
}

async function bacaAkses(firestore, ownerUid, ptId) {
  const ref = firestore.collection("pekerjaanAkses").doc(idAkses(ownerUid, ptId));
  const snap = await ref.get();
  return snap.exists ? { ref, data: snap.data() || {} } : { ref, data: null };
}

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const decoded = await ambilToken(req);
    if (!decoded?.uid) {
      return NextResponse.json({ ok: false, error: "Harus login dulu." }, { status: 401, headers: headerNoStore });
    }

    const { searchParams } = new URL(req.url);

    // Daftar PT yang dibagikan ke user ini. Query ke koleksi pekerjaanAkses
    // tidak boleh dilakukan dari browser (Firestore rules sudah membatasinya),
    // jadi daftar ini dibaca lewat server dengan Admin SDK.
    if (searchParams.get("list") === "1") {
      const firestore = getFirestore(getAdminApp());
      const snap = await firestore
        .collection("pekerjaanAkses")
        .where("memberUids", "array-contains", decoded.uid)
        .get();
      const items = [];
      snap.forEach((docSnap) => {
        const akses = docSnap.data() || {};
        const ownerUid = idAman(akses.ownerUid);
        const ptId = idAman(akses.ptId);
        if (!ownerUid || !ptId || ownerUid === decoded.uid) return;
        const saya = bersihkanAnggota(akses.members || []).find((m) => m.uid === decoded.uid);
        if (!saya) return;
        items.push({
          ownerUid,
          ptId,
          ownerNama: teks(akses.ownerNama || akses.ownerEmail, 300) || "Pemilik",
          ptNama: teks(akses.ptNama, 300),
          role: saya.role,
        });
      });
      return NextResponse.json({ ok: true, items }, { headers: headerNoStore });
    }

    const ownerUid = idAman(searchParams.get("owner"));
    const ptId = idAman(searchParams.get("ptId"));
    if (!ownerUid || !ptId) {
      return NextResponse.json({ ok: false, error: "owner dan ptId wajib." }, { status: 400, headers: headerNoStore });
    }

    const firestore = getFirestore(getAdminApp());
    const { data } = await bacaAkses(firestore, ownerUid, ptId);
    const anggota = bersihkanAnggota(data?.members || []);
    const owner = decoded.uid === ownerUid;
    const saya = anggota.find((m) => m.uid === decoded.uid);

    if (!owner && !saya) {
      return NextResponse.json(
        { ok: false, error: "Belum punya akses ke pekerjaan ini." },
        { status: 403, headers: headerNoStore }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        ownerUid,
        ptId,
        role: owner ? "owner" : saya.role,
        // Daftar anggota cuma untuk pemilik.
        members: owner ? anggota : [],
        updatedAt: data?.updatedAt || "",
      },
      { headers: headerNoStore }
    );
  } catch (err) {
    console.error("[pekerjaan/share] GET gagal:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memuat akses kolaborasi." },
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
    const ownerUid = idAman(body.ownerUid || decoded.uid);
    const ptId = idAman(body.ptId);
    const action = String(body.action || "");
    if (!ptId) {
      return NextResponse.json({ ok: false, error: "ptId wajib." }, { status: 400, headers: headerNoStore });
    }
    if (decoded.uid !== ownerUid) {
      return NextResponse.json(
        { ok: false, error: "Cuma pemilik pekerjaan yang bisa mengatur akses." },
        { status: 403, headers: headerNoStore }
      );
    }

    const firestore = getFirestore(getAdminApp());
    const ownerSnap = await firestore.collection("users").doc(ownerUid).get();
    if (!ownerSnap.exists) {
      return NextResponse.json({ ok: false, error: "Akun pemilik tidak ditemukan." }, { status: 404, headers: headerNoStore });
    }
    const ownerData = ownerSnap.data() || {};
    const { ref, data } = await bacaAkses(firestore, ownerUid, ptId);
    let anggota = bersihkanAnggota(data?.members || []);

    if (action === "tambah") {
      const email = teks(body.email, 300).trim().toLowerCase();
      if (!email) {
        return NextResponse.json({ ok: false, error: "Email wajib diisi." }, { status: 400, headers: headerNoStore });
      }
      if (anggota.some((m) => String(m.email).toLowerCase() === email)) {
        return NextResponse.json({ ok: false, error: "Email ini sudah punya akses." }, { status: 409, headers: headerNoStore });
      }

      let targetSnap = await firestore.collection("users").where("email", "==", email).limit(1).get();
      if (targetSnap.empty) {
        targetSnap = await firestore.collection("users").where("email", "==", teks(body.email, 300).trim()).limit(1).get();
      }
      if (targetSnap.empty) {
        return NextResponse.json(
          { ok: false, error: "User dengan email itu belum terdaftar di website ini." },
          { status: 404, headers: headerNoStore }
        );
      }
      const targetDoc = targetSnap.docs[0];
      if (targetDoc.id === ownerUid) {
        return NextResponse.json({ ok: false, error: "Itu akun kamu sendiri." }, { status: 400, headers: headerNoStore });
      }
      const target = targetDoc.data() || {};
      anggota = bersihkanAnggota([
        ...anggota,
        {
          uid: targetDoc.id,
          email: target.email || email,
          nama: target.nama || target.displayName || target.email || email,
          photoURL: target.photoURL || "",
          role: "edit",
          ditambahkan: new Date().toISOString(),
        },
      ]);
    } else if (action === "hapus") {
      const uid = idAman(body.uid);
      if (!uid) {
        return NextResponse.json({ ok: false, error: "uid anggota wajib." }, { status: 400, headers: headerNoStore });
      }
      anggota = anggota.filter((m) => m.uid !== uid);
    } else {
      return NextResponse.json({ ok: false, error: "Aksi tidak dikenal." }, { status: 400, headers: headerNoStore });
    }

    const dataBaru = {
      ownerUid,
      ownerEmail: teks(ownerData.email, 300),
      ownerNama: teks(ownerData.nama || ownerData.displayName, 300) || "Pemilik",
      ptId,
      ptNama: teks(body.ptNama, 300),
      members: anggota,
      memberUids: anggota.map((m) => m.uid),
      updatedAt: new Date().toISOString(),
    };
    await ref.set(dataBaru, { merge: true });

    return NextResponse.json({ ok: true, ...dataBaru }, { headers: headerNoStore });
  } catch (err) {
    console.error("[pekerjaan/share] POST gagal:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal menyimpan akses: " + (err?.message || "koneksi bermasalah") },
      { status: 500, headers: headerNoStore }
    );
  }
}

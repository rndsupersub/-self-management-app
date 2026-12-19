// app/api/viewer/route.js
// Endpoint MODE VIEWER.
//
// Alur akses:
// - Pengunjung memilih peran + PT/brand dari halaman viewer.
// - Untuk membuka data, dia memasukkan kode sederhana yang dibuat otomatis
//   oleh server (0, 1, 2, 3, dst) dan ditampilkan ke pemilik di menu Viewer.
// - Kode terikat ke satu scope. Kode Bos PT Elfiqa hanya membuka PT Elfiqa:
//   tidak bisa pindah PT dan tidak bisa membuka Bisnis.
// - Pemilik yang login tetap bisa preview tanpa kode.
//
// Server tetap yang menentukan isi data. Query/URL tidak bisa menaikkan scope.

import { NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { parsePrivateKey } from "@/lib/privateKey";
import { verifyFirebaseIdToken } from "@/lib/firebaseIdToken";
import { kunciScope } from "@/lib/viewerKodeServer";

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

function teks(nilai, maks = 20000) {
  return String(nilai || "").slice(0, maks);
}

function idAman(nilai) {
  return String(nilai || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 128);
}

function ringkasCatatan(daftar) {
  if (!Array.isArray(daftar)) return [];
  return daftar
    .filter(Boolean)
    .map((cat) => {
      const item = {
        id: teks(cat.id, 160),
        teks: teks(cat.teks, 50000),
        url: teks(cat.url, 2000),
        tanggal: teks(cat.tanggal, 40),
        selesai: Boolean(cat.selesai),
        createdAt: teks(cat.createdAt, 40),
        updatedAt: teks(cat.updatedAt, 40),
      };
      if (Array.isArray(cat.baris)) {
        item.baris = cat.baris
          .filter(Array.isArray)
          .slice(0, 80)
          .map((b) => b.slice(0, 30).map((sel) => teks(sel, 500)));
      }
      return item;
    })
    .filter((cat) => cat.teks || cat.url || cat.tanggal || (cat.baris && cat.baris.length > 0));
}

function ringkasSections(sections) {
  const hasil = {};
  if (!sections || typeof sections !== "object") return hasil;
  Object.entries(sections).forEach(([sectionId, daftar]) => {
    const key = idAman(sectionId);
    if (!key) return;
    const catatan = ringkasCatatan(daftar);
    if (catatan.length > 0) hasil[key] = catatan;
  });
  return hasil;
}

function ringkasKegiatan(keg) {
  if (!keg || typeof keg !== "object") return null;
  const id = teks(keg.id, 160);
  if (!id) return null;
  const tanggal = teks(keg.tanggal || keg.tanggalMulai, 40);
  return {
    ...keg,
    id,
    judul: teks(keg.judul, 500) || "Tanpa judul",
    kategori: teks(keg.kategori, 160),
    prioritas: teks(keg.prioritas, 160),
    sumber: teks(keg.sumber, 160),
    status: keg.status === "selesai" ? "selesai" : "belum",
    tanggal,
    tanggalMulai: teks(keg.tanggalMulai || tanggal, 40),
    tanggalSelesai: teks(keg.tanggalSelesai || tanggal, 40),
    catatan: teks(keg.catatan, 50000),
    gdriveUrl: teks(keg.gdriveUrl, 2000),
    vendorId: teks(keg.vendorId, 160),
    vendorMode: teks(keg.vendorMode, 40),
    createdAt: teks(keg.createdAt, 40),
    updatedAt: teks(keg.updatedAt, 40),
    sections: ringkasSections(keg.sections),
  };
}

function ringkasBrand(brand) {
  if (!brand || typeof brand !== "object") return null;
  const id = teks(brand.id, 160);
  if (!id) return null;
  return {
    ...brand,
    id,
    nama: teks(brand.nama, 500) || "Tanpa nama",
    kegiatan: (Array.isArray(brand.kegiatan) ? brand.kegiatan : [])
      .map(ringkasKegiatan)
      .filter(Boolean),
    vendorList: Array.isArray(brand.vendorList) ? brand.vendorList : [],
    laporanData: brand.laporanData && typeof brand.laporanData === "object" ? brand.laporanData : {},
    evaluasiData: brand.evaluasiData && typeof brand.evaluasiData === "object" ? brand.evaluasiData : {},
    insightData: Array.isArray(brand.insightData) ? brand.insightData : [],
    dumpIdeas: Array.isArray(brand.dumpIdeas) ? brand.dumpIdeas : [],
    bukuList: Array.isArray(brand.bukuList) ? brand.bukuList : [],
  };
}

function ringkasPT(pt) {
  if (!pt || typeof pt !== "object") return null;
  const id = teks(pt.id, 160);
  if (!id) return null;
  return {
    ...pt,
    id,
    nama: teks(pt.nama, 500) || "Tanpa nama",
    brands: (Array.isArray(pt.brands) ? pt.brands : [])
      .map(ringkasBrand)
      .filter(Boolean),
  };
}

function ringkasLabel(daftar, maks = 80) {
  if (!Array.isArray(daftar)) return [];
  return daftar
    .filter(Boolean)
    .slice(0, maks)
    .map((item) => ({
      id: teks(item.id, 160),
      label: teks(item.label || item.nama, 500),
      warna: teks(item.warna, 40),
      emoji: teks(item.emoji, 20),
    }))
    .filter((item) => item.id && item.label);
}

function ringkasSectionsMeta(daftar) {
  if (!Array.isArray(daftar)) return [];
  return daftar
    .filter(Boolean)
    .slice(0, 80)
    .map((item) => ({
      id: teks(item.id, 160),
      label: teks(item.label || item.nama, 500),
      deskripsi: teks(item.deskripsi, 1000),
      tipe: teks(item.tipe, 20) || "teks",
      contoh: (Array.isArray(item.contoh) ? item.contoh : [])
        .filter((c) => typeof c === "string" && c.trim())
        .slice(0, 20)
        .map((c) => teks(c, 500)),
    }))
    .filter((item) => item.id && item.label);
}

function metaPekerjaan(data) {
  return {
    prioritasList: ringkasLabel(data?.prioritasList),
    sumberList: ringkasLabel(data?.sumberList),
    kategoriList: ringkasLabel(
      data?.kategoriPekerjaanList || data?.kategoriKegiatanList
    ),
    sections: ringkasSectionsMeta(data?.sections),
  };
}

function metaBisnis(data) {
  return {
    prioritasList: ringkasLabel(data?.bisnisPrioritasList),
    sumberList: ringkasLabel(data?.bisnisSumberList),
    kategoriList: ringkasLabel(data?.bisnisKategoriList),
    sections: ringkasSectionsMeta(data?.bisnisSections),
  };
}

function configPekerjaan(data) {
  return {
    prioritasList: data?.prioritasList || [],
    sumberList: data?.sumberList || [],
    kategoriPekerjaanList: data?.kategoriPekerjaanList || data?.kategoriKegiatanList || [],
    sections: data?.sections || [],
    vendorKategoriList: data?.vendorKategoriList || [],
    vendorPertanyaanList: data?.vendorPertanyaanList || [],
    vendorTujuanList: data?.vendorTujuanList || [],
    vendorSatuanMoqList: data?.vendorSatuanMoqList || [],
    fieldEvaluasiPekerjaanList: data?.fieldEvaluasiPekerjaanList || [],
    fieldEvaluasiVendorList: data?.fieldEvaluasiVendorList || [],
    periodeEvaluasiPekerjaanList: data?.periodeEvaluasiPekerjaanList || [],
  };
}

function configBisnis(data) {
  return {
    prioritasList: data?.bisnisPrioritasList || [],
    sumberList: data?.bisnisSumberList || [],
    kategoriPekerjaanList: data?.bisnisKategoriList || [],
    sections: data?.bisnisSections || [],
    vendorKategoriList: data?.bisnisVendorKategoriList || [],
    vendorPertanyaanList: data?.bisnisVendorPertanyaanList || [],
    vendorTujuanList: data?.bisnisVendorTujuanList || [],
    vendorSatuanMoqList: data?.bisnisVendorSatuanMoqList || [],
    fieldEvaluasiPekerjaanList: data?.bisnisFieldEvaluasiList || [],
    fieldEvaluasiVendorList: data?.bisnisFieldEvaluasiVendorList || [],
    periodeEvaluasiPekerjaanList: data?.bisnisPeriodeEvaluasiList || [],
  };
}

export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const owner = idAman(body.owner);
    const role =
      body.role === "bos" || body.role === "tim" || body.role === "bisnis"
        ? body.role
        : "";
    const ptId = idAman(body.ptId);
    const brandId = idAman(body.brandId);
    const kode = String(body.kode || "").trim().slice(0, 40);

    if (!owner) {
      return NextResponse.json(
        { ok: false, error: "Workspace tidak lengkap: owner tidak ada." },
        { status: 400, headers: headerNoStore }
      );
    }
    if (!role) {
      return NextResponse.json(
        { ok: false, error: "Pilih peran viewer dulu: Bos PT, Tim Brand, atau Rekan Bisnis." },
        { status: 400, headers: headerNoStore }
      );
    }
    if (role === "bos" && !ptId) {
      return NextResponse.json(
        { ok: false, error: "Pilih PT yang mau dilihat." },
        { status: 400, headers: headerNoStore }
      );
    }
    if (role === "tim" && (!ptId || !brandId)) {
      return NextResponse.json(
        { ok: false, error: "Pilih brand Pekerjaan yang mau dilihat." },
        { status: 400, headers: headerNoStore }
      );
    }
    if (role === "bisnis" && !brandId) {
      return NextResponse.json(
        { ok: false, error: "Pilih brand Bisnis yang mau dilihat." },
        { status: 400, headers: headerNoStore }
      );
    }

    const firestore = getFirestore(getAdminApp());
    const ownerSnap = await firestore.collection("users").doc(owner).get();
    if (!ownerSnap.exists) {
      return NextResponse.json(
        { ok: false, error: "Workspace viewer tidak ditemukan." },
        { status: 404, headers: headerNoStore }
      );
    }

    const data = ownerSnap.data() || {};
    const semuaPT = (Array.isArray(data.pekerjaan) ? data.pekerjaan : [])
      .map(ringkasPT)
      .filter(Boolean);
    const semuaBisnis = (Array.isArray(data.bisnisBrands) ? data.bisnisBrands : [])
      .map(ringkasBrand)
      .filter(Boolean);

    let pt = null;
    let brand = null;
    let modul = "pekerjaan";

    if (role === "bos") {
      pt = semuaPT.find((item) => item.id === ptId) || null;
      if (!pt) {
        return NextResponse.json(
          { ok: false, error: "PT tidak ditemukan. Mungkin sudah dihapus." },
          { status: 404, headers: headerNoStore }
        );
      }
    } else if (role === "tim") {
      pt = semuaPT.find((item) => item.id === ptId) || null;
      brand = pt?.brands?.find((item) => item.id === brandId) || null;
      if (!pt || !brand) {
        return NextResponse.json(
          { ok: false, error: "Brand Pekerjaan tidak ditemukan. Mungkin sudah dihapus." },
          { status: 404, headers: headerNoStore }
        );
      }
    } else {
      modul = "bisnis";
      brand = semuaBisnis.find((item) => item.id === brandId) || null;
      if (!brand) {
        return NextResponse.json(
          { ok: false, error: "Brand Bisnis tidak ditemukan. Mungkin sudah dihapus." },
          { status: 404, headers: headerNoStore }
        );
      }
    }

    // Pemilik yang login boleh preview tanpa kode.
    let ownerLogin = false;
    const header = req.headers.get("authorization") || "";
    if (header.startsWith("Bearer ")) {
      const decoded = await verifyFirebaseIdToken(header.slice(7).trim());
      ownerLogin = Boolean(decoded?.uid && decoded.uid === owner);
    }

    if (!ownerLogin) {
      const petaKode =
        data.viewerKode && typeof data.viewerKode === "object" && !Array.isArray(data.viewerKode)
          ? data.viewerKode
          : {};
      const kunci = kunciScope(role, ptId, brandId);
      const kodeBenar = petaKode[kunci];
      if (kodeBenar === undefined || kodeBenar === null || kodeBenar === "") {
        return NextResponse.json(
          {
            ok: false,
            error: "Kode viewer belum dibuat. Minta pemilik membuka menu Viewer di dashboard.",
          },
          { status: 403, headers: headerNoStore }
        );
      }
      if (String(kodeBenar) !== kode) {
        // Sedikit jeda supaya percobaan tebak-tebakan tidak terlalu cepat.
        await new Promise((resolve) => setTimeout(resolve, 350));
        return NextResponse.json(
          { ok: false, error: "Kode viewer salah. Coba lagi atau minta kode ke pemilik." },
          { status: 401, headers: headerNoStore }
        );
      }
    }

    const dasar = {
      ok: true,
      role,
      modul,
      source: ownerLogin ? "owner" : "kode",
      ownerNama: teks(data.nama || data.displayName, 500) || "Pemilik Pekerjaan",
      meta: metaPekerjaan(data),
      metaBisnis: metaBisnis(data),
      config: {
        pekerjaan: configPekerjaan(data),
        bisnis: configBisnis(data),
      },
      updatedAt: new Date().toISOString(),
    };

    if (role === "bisnis") {
      return NextResponse.json(
        {
          ...dasar,
          mode: "brand",
          scope: { modul: "bisnis", ptId: "", brandId: brand.id },
          pekerjaan: [],
          bisnis: [brand],
        },
        { headers: headerNoStore }
      );
    }

    if (role === "tim") {
      return NextResponse.json(
        {
          ...dasar,
          mode: "brand",
          scope: { modul: "pekerjaan", ptId: pt.id, brandId: brand.id },
          pekerjaan: [{ id: pt.id, nama: pt.nama, brands: [brand] }],
          bisnis: [],
        },
        { headers: headerNoStore }
      );
    }

    return NextResponse.json(
      {
        ...dasar,
        mode: "pt",
        scope: { modul: "pekerjaan", ptId: pt.id, brandId: "" },
        pekerjaan: [pt],
        bisnis: [],
      },
      { headers: headerNoStore }
    );
  } catch (err) {
    console.error("[viewer] Gagal memuat:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memuat data viewer. Coba lagi sebentar." },
      { status: 500, headers: headerNoStore }
    );
  }
}

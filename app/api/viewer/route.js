// app/api/viewer/route.js
// Endpoint khusus MODE VIEWER.
//
// Kenapa lewat server, bukan baca Firestore langsung?
// - Viewer tidak login, jadi tidak boleh dikasih akses baca seluruh dokumen
//   user (keuangan, hafalan, belajar, dll).
// - Endpoint ini cuma mengembalikan bagian Pekerjaan dan Bisnis, sudah
//   difilter sesuai token: bos = semua, tim PT = satu PT, tim brand = satu brand.
// - Peran/scope diambil dari dokumen `viewerAkses`, bukan dari query yang
//   bisa diubah siapa saja.
// - Tanpa token, hanya pemilik yang login (Firebase ID token) yang boleh
//   membuka workspace-nya.
// - Tidak ada operasi tulis sama sekali.

import { NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { parsePrivateKey } from "@/lib/privateKey";
import { verifyFirebaseIdToken } from "@/lib/firebaseIdToken";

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
    .map((cat) => ({
      id: teks(cat.id, 160),
      teks: teks(cat.teks, 50000),
      createdAt: teks(cat.createdAt, 40),
      updatedAt: teks(cat.updatedAt, 40),
    }))
    .filter((cat) => cat.teks);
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
    // Teruskan field kegiatan apa adanya supaya fitur baru di kegiatan tetap
    // kebaca di viewer tanpa perlu ubah endpoint ini lagi.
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
    // Data fitur lain di dalam brand ikut dikirim supaya viewer bisa membuka
    // Kalender, Vendor, Laporan, Evaluasi, Dump Ideas, dan Buku Proyek.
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

function indeksWorkspace(pekerjaan, bisnis, { ptId = "", modul = "" } = {}) {
  const hasil = [];

  if (modul !== "bisnis") {
    pekerjaan.forEach((pt) => {
      if (ptId && pt.id !== ptId) return;
      if (pt.brands.length === 0 && !ptId) return;
      hasil.push({
        modul: "pekerjaan",
        ptId: pt.id,
        ptNama: pt.nama,
        brands: pt.brands.map((brand) => ({ id: brand.id, nama: brand.nama })),
      });
    });
  }

  if (modul !== "pekerjaan" && !ptId && bisnis.length > 0) {
    hasil.push({
      modul: "bisnis",
      ptId: "",
      ptNama: "Bisnis",
      brands: bisnis.map((brand) => ({ id: brand.id, nama: brand.nama })),
    });
  }

  return hasil;
}

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const owner = idAman(searchParams.get("owner"));
    const aksesToken = idAman(searchParams.get("akses"));
    const roleQuery = searchParams.get("role") === "tim" ? "tim" : searchParams.get("role") === "bos" ? "bos" : "";
    const modulParam = searchParams.get("modul") === "bisnis" ? "bisnis" : searchParams.get("modul") === "pekerjaan" ? "pekerjaan" : "";
    const ptQuery = idAman(searchParams.get("pt"));
    const brandQuery = idAman(searchParams.get("brand"));

    if (!owner) {
      return NextResponse.json(
        { ok: false, error: "Link viewer tidak lengkap: owner tidak ada." },
        { status: 400, headers: headerNoStore }
      );
    }

    const firestore = getFirestore(getAdminApp());
    let tokenData = null;

    if (aksesToken) {
      const tokenSnap = await firestore.collection("viewerAkses").doc(aksesToken).get();
      if (!tokenSnap.exists) {
        return NextResponse.json(
          { ok: false, error: "Link viewer tidak valid atau sudah dicabut. Minta link baru ke pemilik." },
          { status: 403, headers: headerNoStore }
        );
      }
      tokenData = tokenSnap.data() || {};
      if (tokenData.aktif === false || tokenData.ownerUid !== owner) {
        return NextResponse.json(
          { ok: false, error: "Link viewer tidak valid atau sudah dicabut. Minta link baru ke pemilik." },
          { status: 403, headers: headerNoStore }
        );
      }
    } else {
      // Tanpa token: hanya pemilik yang login boleh melihat workspace-nya.
      const header = req.headers.get("authorization") || "";
      const idToken = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
      const decoded = await verifyFirebaseIdToken(idToken);
      if (!decoded?.uid || decoded.uid !== owner) {
        return NextResponse.json(
          { ok: false, error: "Butuh link akses dari pemilik, atau login sebagai pemilik." },
          { status: 401, headers: headerNoStore }
        );
      }
      if (!roleQuery) {
        return NextResponse.json(
          { ok: false, error: "Pilih peran viewer: bos atau tim." },
          { status: 400, headers: headerNoStore }
        );
      }
    }

    const ownerSnap = await firestore.collection("users").doc(owner).get();
    if (!ownerSnap.exists) {
      return NextResponse.json(
        { ok: false, error: "Link viewer tidak ditemukan. Minta link baru ke pemilik pekerjaan." },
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

    const buatDasar = (role, modul) => ({
      ok: true,
      role,
      modul,
      source: tokenData ? "token" : "owner",
      ownerNama: teks(data.nama || data.displayName, 500) || "Pemilik Pekerjaan",
      meta: metaPekerjaan(data),
      metaBisnis: metaBisnis(data),
      config: {
        pekerjaan: configPekerjaan(data),
        bisnis: configBisnis(data),
      },
      updatedAt: new Date().toISOString(),
    });

    if (tokenData) {
      const role = tokenData.role === "bos" ? "bos" : "tim";
      const scope = tokenData.scope;
      const modulToken = tokenData.modul === "bisnis" ? "bisnis" : "pekerjaan";

      if (role === "bos" || scope === "workspace") {
        return NextResponse.json(
          {
            ...buatDasar("bos", ""),
            mode: "semua",
            scope: { modul: "", ptId: "", brandId: "" },
            pekerjaan: semuaPT,
            bisnis: semuaBisnis,
            indeks: [],
          },
          { headers: headerNoStore }
        );
      }

      if (scope === "pt") {
        const pt = semuaPT.find((item) => item.id === tokenData.ptId);
        if (!pt) {
          return NextResponse.json(
            { ok: false, error: "PT untuk link tim ini tidak ditemukan. Minta link baru ke pemilik." },
            { status: 404, headers: headerNoStore }
          );
        }
        return NextResponse.json(
          {
            ...buatDasar("tim", "pekerjaan"),
            mode: "pt",
            scope: { modul: "pekerjaan", ptId: pt.id, brandId: "" },
            pekerjaan: [pt],
            bisnis: [],
            indeks: [],
          },
          { headers: headerNoStore }
        );
      }

      if (modulToken === "bisnis") {
        const brand = semuaBisnis.find((item) => item.id === tokenData.brandId);
        if (!brand) {
          return NextResponse.json(
            { ok: false, error: "Brand Bisnis untuk link tim ini tidak ditemukan. Minta link baru ke pemilik." },
            { status: 404, headers: headerNoStore }
          );
        }
        return NextResponse.json(
          {
            ...buatDasar("tim", "bisnis"),
            mode: "brand",
            scope: { modul: "bisnis", ptId: "", brandId: brand.id },
            pekerjaan: [],
            bisnis: [brand],
            indeks: [],
          },
          { headers: headerNoStore }
        );
      }

      const pt = semuaPT.find((item) => item.id === tokenData.ptId);
      const brand = pt?.brands?.find((item) => item.id === tokenData.brandId);
      if (!pt || !brand) {
        return NextResponse.json(
          { ok: false, error: "Brand Pekerjaan untuk link tim ini tidak ditemukan. Minta link baru ke pemilik." },
          { status: 404, headers: headerNoStore }
        );
      }
      return NextResponse.json(
        {
          ...buatDasar("tim", "pekerjaan"),
          mode: "brand",
          scope: { modul: "pekerjaan", ptId: pt.id, brandId: brand.id },
          pekerjaan: [{ id: pt.id, nama: pt.nama, brands: [brand] }],
          bisnis: [],
          indeks: [],
        },
        { headers: headerNoStore }
      );
    }

    // Pemilik yang login: perilaku lama (bisa pilih role/PT/brand untuk preview).
    const role = roleQuery;
    const modul = modulParam || (ptQuery ? "pekerjaan" : "");

    if (role === "tim") {
      const lengkap =
        modul === "bisnis"
          ? Boolean(brandQuery)
          : modul === "pekerjaan"
            ? Boolean(ptQuery && brandQuery)
            : false;

      if (!lengkap) {
        const indeks = indeksWorkspace(semuaPT, semuaBisnis, { ptId: ptQuery, modul });
        return NextResponse.json(
          {
            ...buatDasar("tim", modul),
            mode: "pilih-brand",
            scope: null,
            pekerjaan: [],
            bisnis: [],
            indeks,
          },
          { headers: headerNoStore }
        );
      }

      if (modul === "bisnis") {
        const brand = semuaBisnis.find((item) => item.id === brandQuery);
        if (!brand) {
          return NextResponse.json(
            { ok: false, error: "Brand Bisnis tidak ditemukan." },
            { status: 404, headers: headerNoStore }
          );
        }
        return NextResponse.json(
          {
            ...buatDasar("tim", "bisnis"),
            mode: "brand",
            scope: { modul: "bisnis", ptId: "", brandId: brand.id },
            pekerjaan: [],
            bisnis: [brand],
            indeks: [],
          },
          { headers: headerNoStore }
        );
      }

      const pt = semuaPT.find((item) => item.id === ptQuery);
      const brand = pt?.brands?.find((item) => item.id === brandQuery);
      if (!pt || !brand) {
        return NextResponse.json(
          { ok: false, error: "Brand Pekerjaan tidak ditemukan." },
          { status: 404, headers: headerNoStore }
        );
      }
      return NextResponse.json(
        {
          ...buatDasar("tim", "pekerjaan"),
          mode: "brand",
          scope: { modul: "pekerjaan", ptId: pt.id, brandId: brand.id },
          pekerjaan: [{ id: pt.id, nama: pt.nama, brands: [brand] }],
          bisnis: [],
          indeks: [],
        },
        { headers: headerNoStore }
      );
    }

    return NextResponse.json(
      {
        ...buatDasar("bos", ""),
        mode: "semua",
        scope: { modul: "", ptId: "", brandId: "" },
        pekerjaan: semuaPT,
        bisnis: semuaBisnis,
        indeks: [],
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

// app/(dashboard)/dashboard/pekerjaan/[ptId]/[brandId]/[...slug]/page.js
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import DetailKegiatan from "@/components/DetailKegiatan";
import ExportPDFButton from "@/components/ExportPDFButton";
import useAksesPekerjaan from "@/lib/useAksesPekerjaan";
import { ambilDataPekerjaan, simpanDataPekerjaan } from "@/lib/pekerjaanAkses";
import { DEFAULT_PRIORITAS, DEFAULT_SUMBER, DEFAULT_SECTIONS, DEFAULT_KATEGORI_KEGIATAN, normalisasiKategoriKegiatanList, normalisasiKategoriPekerjaan } from "@/lib/pekerjaanData";
import { templateKategoriPeran, templatePekerjaanPeran } from "@/lib/peranPengguna";
import { Home, Briefcase, Building2, Tag, ClipboardList, Loader2 } from "lucide-react";

export default function DetailKegiatanPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pekerjaan, setPekerjaan] = useState([]);
  const [prioritasList, setPrioritasList] = useState(DEFAULT_PRIORITAS);
  const [sumberList, setSumberList] = useState(DEFAULT_SUMBER);
  const [sections, setSections] = useState(DEFAULT_SECTIONS);
  const [kategoriList, setKategoriList] = useState(DEFAULT_KATEGORI_KEGIATAN);


  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();

  const ptId = params.ptId;
  const brandId = params.brandId;
  const slug = params.slug || [];
  const kegId = slug[0]; // slug pertama adalah kegiatan ID
  const ownerParam = searchParams.get("owner");
  const ownerUid = ownerParam || user?.uid;
  const ownerQuery = ownerParam ? `?owner=${ownerParam}` : "";
  const akses = useAksesPekerjaan(user, ownerUid, ptId);

  // ========== LOAD USER DATA ==========
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        router.push("/login");
        return;
      }
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, [router]);

  useEffect(() => {
    if (!ownerUid || !user?.uid) return;
    let aktif = true;
    const terapkan = (data) => {
      setPekerjaan(Array.isArray(data?.pekerjaan) ? normalisasiKategoriPekerjaan(data.pekerjaan) : []);
      if (Array.isArray(data?.prioritasList)) setPrioritasList(data.prioritasList);
      if (Array.isArray(data?.sumberList)) setSumberList(data.sumberList);
      else if (data?.peran) setSumberList(templatePekerjaanPeran(data.peran, data?.peranTambahan).sumberList);
      if (Array.isArray(data?.sections)) setSections(data.sections);
      else if (data?.peran) setSections(templatePekerjaanPeran(data.peran, data?.peranTambahan).sections);
      if (Array.isArray(data?.kategoriPekerjaanList)) setKategoriList(normalisasiKategoriKegiatanList(data.kategoriPekerjaanList));
      else if (Array.isArray(data?.kategoriKegiatanList)) setKategoriList(normalisasiKategoriKegiatanList(data.kategoriKegiatanList));
      else if (data?.peran) setKategoriList(templateKategoriPeran(data.peran, data?.peranTambahan));
    };
    if (ownerUid === user.uid) {
      const docRef = doc(db, "users", ownerUid);
      const unsubscribe = onSnapshot(docRef, (docSnap) => {
        if (!aktif) return;
        if (docSnap.exists()) terapkan(docSnap.data());
        else setPekerjaan([]);
        setLoading(false);
      });
      return () => { aktif = false; unsubscribe(); };
    }
    const muat = async () => {
      try {
        const res = await ambilDataPekerjaan({ ownerUid, ptId });
        if (aktif && res?.ok) terapkan(res);
      } catch {
        if (aktif) setPekerjaan([]);
      } finally {
        if (aktif) setLoading(false);
      }
    };
    muat();
    const timer = setInterval(muat, 15000);
    return () => { aktif = false; clearInterval(timer); };
  }, [ownerUid, ptId, user?.uid]);

  // ========== KEGIATAN DIAMBIL LANGSUNG DARI DATA (bukan disalin ke state) ==========
  // Dulu pakai effect + setKegiatan; sekarang cukup diturunkan dari `pekerjaan`,
  // jadi setelah simpan/hapus otomatis ikut terbarui.
  // Vendor brand ini dipakai buat nampilin relasi kegiatan → vendor + statusnya.
  const vendorList = useMemo(() => {
    const pt = pekerjaan.find((p) => p.id === ptId);
    const brand = pt?.brands?.find((b) => b.id === brandId);
    return brand?.vendorList || [];
  }, [pekerjaan, ptId, brandId]);

  const kegiatan = useMemo(() => {
    if (!pekerjaan.length || !ptId || !brandId || !kegId) return null;
    const pt = pekerjaan.find((p) => p.id === ptId);
    const brand = pt?.brands?.find((b) => b.id === brandId);
    return brand?.kegiatan?.find((k) => k.id === kegId) || null;
  }, [pekerjaan, ptId, brandId, kegId]);

  // Kegiatan lain di brand ini, buat cek bentrok jadwal saat edit.
  const daftarKegiatanBrand = useMemo(() => {
    const pt = pekerjaan.find((p) => p.id === ptId);
    const brand = pt?.brands?.find((b) => b.id === brandId);
    return (brand?.kegiatan || []).map((k) => ({
      ...k,
      brandId: brand?.id,
      brandNama: brand?.nama,
    }));
  }, [pekerjaan, ptId, brandId]);

  // ========== SIMPAN KE FIRESTORE ==========
  const simpanKeFirestore = async (updatedPekerjaan) => {
    if (!akses.canEdit) {
      alert("Kamu cuma punya akses lihat untuk pekerjaan ini.");
      return;
    }
    if (!ownerUid) return;
    const sebelum = pekerjaan;
    setPekerjaan(updatedPekerjaan);
    try {
      if (ownerUid === user?.uid) {
        const docRef = doc(db, "users", ownerUid);
        await setDoc(docRef, { pekerjaan: updatedPekerjaan }, { merge: true });
      } else {
        await simpanDataPekerjaan({ ownerUid, ptId, updates: { pekerjaan: updatedPekerjaan } });
      }
    } catch (err) {
      setPekerjaan(sebelum);
      alert("Gagal menyimpan pekerjaan: " + (err?.message || "koneksi bermasalah"));
    }
  };

  // ========== UPDATE KEGIATAN (catatan, dll) ==========
  const handleUpdate = async (kegId, updatedFields) => {
    const updated = pekerjaan.map((p) =>
      p.id === ptId
        ? {
            ...p,
            brands: (p.brands || []).map((b) =>
              b.id === brandId
                ? {
                    ...b,
                    kegiatan: (b.kegiatan || []).map((k) =>
                      k.id === kegId
                        ? { ...k, ...updatedFields, updatedAt: new Date().toISOString() }
                        : k
                    ),
                  }
                : b
            ),
          }
        : p
    );

    await simpanKeFirestore(updated);
  };

  // ========== HAPUS KEGIATAN ==========
  // Konfirmasi ada di DetailKegiatan, jadi di sini nggak nanya dua kali.
  const handleDelete = async (kegId) => {
    if (!akses.canEdit) return;
    const keg = kegiatan;
    if (!keg) return;

    // Simpan ke history
    if (!ownerUid) return;
    const key = `${keg.tanggal}_${keg.id}`;
    const entriHistory = { [key]: { ...keg, deletedAt: new Date().toISOString() } };
    if (ownerUid === user?.uid) {
      const docRef = doc(db, "users", ownerUid);
      const docSnap = await getDoc(docRef);
      const data = docSnap.data() || {};
      const history = data.pekerjaanHistory || {};
      history[key] = entriHistory[key];
      await setDoc(docRef, { pekerjaanHistory: history }, { merge: true });
    } else {
      await simpanDataPekerjaan({ ownerUid, ptId, updates: { pekerjaanHistory: entriHistory } });
    }

    // Hapus dari daftar
    const updated = pekerjaan.map((p) =>
      p.id === ptId
        ? {
            ...p,
            brands: (p.brands || []).map((b) =>
              b.id === brandId
                ? { ...b, kegiatan: (b.kegiatan || []).filter((k) => k.id !== kegId) }
                : b
            ),
          }
        : p
    );

    await simpanKeFirestore(updated);
    router.push(`/dashboard/pekerjaan/${ptId}/${brandId}${ownerQuery}`);
  };

  // ========== TOGGLE STATUS ==========
  const handleToggleStatus = async (kegId) => {
    if (!kegiatan) return;

    const newStatus = kegiatan.status === "selesai" ? "belum" : "selesai";

    const updated = pekerjaan.map((p) =>
      p.id === ptId
        ? {
            ...p,
            brands: (p.brands || []).map((b) =>
              b.id === brandId
                ? {
                    ...b,
                    kegiatan: (b.kegiatan || []).map((k) =>
                      k.id === kegId
                        ? {
                            ...k,
                            status: newStatus,
                            updatedAt: new Date().toISOString(),
                          }
                        : k
                    ),
                  }
                : b
            ),
          }
        : p
    );

    await simpanKeFirestore(updated);
  };

  // ========== KELOLA SECTION (level user, bukan per kegiatan) ==========
  const handleUpdateSections = async (newSections) => {
    if (!akses.canEdit || !ownerUid) return;
    setSections(newSections);
    try {
      if (ownerUid === user?.uid) {
        await setDoc(doc(db, "users", ownerUid), { sections: newSections }, { merge: true });
      } else {
        await simpanDataPekerjaan({ ownerUid, ptId, updates: { sections: newSections } });
      }
    } catch (err) {
      alert("Gagal menyimpan section: " + (err?.message || "koneksi bermasalah"));
    }
  };

  if (loading || akses.loading) {
    return <div className="flex justify-center items-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div>;
  }

  if (ownerParam && !akses.canView) {
    return (
      <div className="card bg-white shadow border border-gray-200 max-w-md mx-auto mt-10">
        <div className="card-body p-8 text-center text-gray-400">
          <ClipboardList size={40} className="mx-auto mb-2 opacity-50" />
          <p className="text-sm mb-1">Kamu belum punya akses ke kegiatan ini.</p>
          <p className="text-xs mb-4">Minta pemilik pekerjaan memberi izin akses.</p>
          <button className="btn btn-primary btn-sm" onClick={() => router.push("/dashboard/pekerjaan")}>← Balik ke Pekerjaan</button>
        </div>
      </div>
    );
  }

  if (!kegiatan) {
    return (
      <div className="card bg-white shadow border border-gray-200 max-w-md mx-auto mt-10">
        <div className="card-body p-8 text-center text-gray-400">
          <ClipboardList size={40} className="mx-auto mb-2 opacity-50" />
          <p className="text-sm mb-4">Kegiatan tidak ditemukan.</p>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => router.push(`/dashboard/pekerjaan/${ptId}/${brandId}${ownerQuery}`)}
          >
            ← Balik ke Brand
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      {/* Breadcrumb - IGNORE */}
      <div className="text-sm breadcrumbs mb-4 text-gray-500" data-html2canvas-ignore="true">
        <ul>
          <li>
            <a onClick={() => router.push("/dashboard")} className="cursor-pointer flex items-center gap-1 hover:text-primary">
              <Home size={14} /> Dashboard
            </a>
          </li>
          <li>
            <a onClick={() => router.push("/dashboard/pekerjaan")} className="cursor-pointer flex items-center gap-1 hover:text-primary">
              <Briefcase size={14} /> Pekerjaan
            </a>
          </li>
          <li>
            <a onClick={() => router.push(`/dashboard/pekerjaan/${ptId}${ownerQuery}`)} className="cursor-pointer flex items-center gap-1 hover:text-primary">
              <Building2 size={14} /> {pekerjaan.find((p) => p.id === ptId)?.nama || ptId}
            </a>
          </li>
          <li>
            <a onClick={() => router.push(`/dashboard/pekerjaan/${ptId}/${brandId}${ownerQuery}`)} className="cursor-pointer flex items-center gap-1 hover:text-primary">
              <Tag size={14} /> {pekerjaan.find((p) => p.id === ptId)?.brands?.find((b) => b.id === brandId)?.nama || brandId}
            </a>
          </li>
          <li className="flex items-center gap-1"><ClipboardList size={14} /> {kegiatan.judul}</li>
        </ul>
      </div>

      {/* ========== AREA EXPORT ========== */}
      <div id="export-area-konten" data-cetak-area="true">
        {/* Tombol Export - IGNORE */}
        <div className="flex justify-end mb-4" data-html2canvas-ignore="true">
          <ExportPDFButton 
            targetId="export-area-konten" 
            fileName={`Kegiatan_${kegiatan.judul}.pdf`} 
            title={kegiatan.judul} 
          />
        </div>

        <DetailKegiatan
          kegiatan={kegiatan}
          canEdit={akses.canEdit}
          prioritasList={prioritasList}
          sumberList={sumberList}
          sections={sections}
          kategoriList={kategoriList}
          vendorList={vendorList}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          onToggleStatus={handleToggleStatus}
          onUpdateSections={handleUpdateSections}
          daftarKegiatan={daftarKegiatanBrand}
          brandId={brandId}
          brandNama={daftarKegiatanBrand[0]?.brandNama || ""}
        />
      </div>
    </div>
  );
}

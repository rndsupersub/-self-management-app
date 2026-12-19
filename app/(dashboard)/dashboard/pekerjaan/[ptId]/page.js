// app/(dashboard)/dashboard/pekerjaan/[ptId]/page.js
"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { generateId, DEFAULT_KATEGORI_KEGIATAN, normalisasiKategoriKegiatanList } from "@/lib/pekerjaanData";
import { templateKategoriPeran } from "@/lib/peranPengguna";
import { gabungKategoriTemplate, hapusTemplate, terapkanTemplateKeBrand } from "@/lib/templateProyek";
import PageHeader from "@/components/PageHeader";
import SharePekerjaanModal from "@/components/SharePekerjaanModal";
import useAksesPekerjaan from "@/lib/useAksesPekerjaan";
import { ambilDataPekerjaan, simpanDataPekerjaan } from "@/lib/pekerjaanAkses";
import { Building2, Tag, Pencil, Trash2, ArrowRight, Home, Briefcase, Share2, Users } from "lucide-react";

export default function PTDetailPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pekerjaan, setPekerjaan] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ nama: "", templateId: "" });
  const [templateProyek, setTemplateProyek] = useState([]);
  const [kategoriList, setKategoriList] = useState(DEFAULT_KATEGORI_KEGIATAN);
  const [editMode, setEditMode] = useState(false);
  // Draft nama PT: selama belum diedit, pakai nama asli (tanpa effect + setState).
  const [editNamaDraft, setEditNamaDraft] = useState(null);
  const [confirmHapusPT, setConfirmHapusPT] = useState(false);
  const [showShare, setShowShare] = useState(false);

  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const ptId = params.ptId;
  const ownerParam = searchParams.get("owner");
  const ownerUid = ownerParam || user?.uid;
  const akses = useAksesPekerjaan(user, ownerUid, ptId);
  const ownerQuery = ownerParam ? `?owner=${ownerParam}` : "";

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) { router.push("/login"); return; }
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, [router]);

  useEffect(() => {
    if (!ownerUid || !user?.uid) return;
    let aktif = true;
    const terapkan = (data) => {
      setPekerjaan(Array.isArray(data?.pekerjaan) ? data.pekerjaan : []);
      setTemplateProyek(Array.isArray(data?.templateProyek) ? data.templateProyek : []);
      if (data?.kategoriPekerjaanList || data?.kategoriKegiatanList) {
        setKategoriList(normalisasiKategoriKegiatanList(data.kategoriPekerjaanList || data.kategoriKegiatanList));
      } else if (data?.peran) {
        setKategoriList(templateKategoriPeran(data.peran, data?.peranTambahan));
      }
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

  const pt = pekerjaan.find((p) => p.id === ptId);

  const editNama = editNamaDraft ?? pt?.nama ?? "";
  const setEditNama = setEditNamaDraft;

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
        await setDoc(doc(db, "users", ownerUid), { pekerjaan: updatedPekerjaan }, { merge: true });
      } else {
        await simpanDataPekerjaan({ ownerUid, ptId, updates: { pekerjaan: updatedPekerjaan } });
      }
    } catch (err) {
      setPekerjaan(sebelum);
      alert("Gagal menyimpan pekerjaan: " + (err?.message || "koneksi bermasalah"));
    }
  };

  const handleTambahBrand = async () => {
    if (!formData.nama.trim()) return;
    const template = templateProyek.find((t) => t.id === formData.templateId);
    let newBrand;
    if (template) {
      newBrand = terapkanTemplateKeBrand({ template, namaBrand: formData.nama });
      // Kategori template ikut ditambahkan ke daftar kategori user (yang lama aman).
      const kategoriGabung = gabungKategoriTemplate(kategoriList, template.kategori);
      if (kategoriGabung.length !== kategoriList.length && akses.owner) {
        setKategoriList(kategoriGabung);
        await setDoc(doc(db, "users", ownerUid), { kategoriPekerjaanList: kategoriGabung }, { merge: true });
      }
    } else {
      newBrand = { id: generateId("brand"), nama: formData.nama, kegiatan: [] };
    }
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: [...(p.brands || []), newBrand] } : p);
    await simpanKeFirestore(updated);
    setFormData({ nama: "", templateId: "" });
    setShowForm(false);
  };

  const handleHapusTemplate = async (id) => {
    if (!akses.owner) return;
    if (!confirm("Hapus template ini? Brand yang sudah dibuat dari template tidak terpengaruh.")) return;
    const daftar = hapusTemplate(templateProyek, id);
    setTemplateProyek(daftar);
    await setDoc(doc(db, "users", ownerUid), { templateProyek: daftar }, { merge: true });
    if (formData.templateId === id) setFormData((prev) => ({ ...prev, templateId: "" }));
  };

  const handleHapusBrand = async (brandId, e) => {
    e.stopPropagation();
    if (!confirm("Hapus brand ini? Semua kegiatan akan hilang.")) return;
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).filter((b) => b.id !== brandId) } : p);
    await simpanKeFirestore(updated);
  };

  const handleSimpanNamaPT = async () => {
    if (!editNama.trim()) return;
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, nama: editNama } : p);
    await simpanKeFirestore(updated);
    setEditMode(false);
  };

  const handleHapusPT = async () => {
    if (!akses.owner) return;
    const updated = pekerjaan.filter((p) => p.id !== ptId);
    await simpanKeFirestore(updated);
    setConfirmHapusPT(false);
    router.push("/dashboard/pekerjaan");
  };

  if (loading || akses.loading) return <div className="p-6">Loading...</div>;

  if (ownerParam && !akses.canView) {
    return (
      <div className="card bg-white shadow border border-gray-200 max-w-md mx-auto mt-10">
        <div className="card-body p-8 text-center text-gray-400">
          <Users size={40} className="mx-auto mb-2 opacity-50" />
          <p className="text-sm mb-1">Kamu belum punya akses ke pekerjaan ini.</p>
          <p className="text-xs mb-4">Minta pemilik mengirim undangan dan mengatur izin akses.</p>
          <button className="btn btn-primary btn-sm" onClick={() => router.push("/dashboard/pekerjaan")}>← Balik ke Pekerjaan</button>
        </div>
      </div>
    );
  }

  if (!pt) {
    return (
      <div className="card bg-white shadow border border-gray-200 max-w-md mx-auto mt-10">
        <div className="card-body p-8 text-center text-gray-400">
          <Building2 size={40} className="mx-auto mb-2 opacity-50" />
          <p className="text-sm mb-4">PT tidak ditemukan.</p>
          <button className="btn btn-primary btn-sm" onClick={() => router.push("/dashboard/pekerjaan")}>← Balik ke Pekerjaan</button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      <div className="text-sm breadcrumbs mb-4 text-gray-500" data-html2canvas-ignore="true">
        <ul>
          <li><a onClick={() => router.push("/dashboard")} className="cursor-pointer flex items-center gap-1 hover:text-primary"><Home size={14} /> Dashboard</a></li>
          <li><a onClick={() => router.push("/dashboard/pekerjaan")} className="cursor-pointer flex items-center gap-1 hover:text-primary"><Briefcase size={14} /> Pekerjaan</a></li>
          <li className="flex items-center gap-1"><Building2 size={14} /> {pt.nama}</li>
        </ul>
      </div>

      {editMode ? (
        <div className="mb-4 flex flex-1 items-center gap-2" data-html2canvas-ignore="true">
          <input type="text" className="input input-bordered text-gray-800 bg-white flex-1 max-w-md" value={editNama} onChange={(e) => setEditNama(e.target.value)} autoFocus />
          <button className="btn btn-primary btn-sm" onClick={handleSimpanNamaPT}>Simpan</button>
          <button className="btn btn-ghost btn-sm text-gray-700" onClick={() => { setEditMode(false); setEditNama(pt.nama); }}>Batal</button>
        </div>
      ) : (
        <PageHeader
          icon={Building2}
          title={pt.nama}
          actions={
            <>
              {!akses.owner && (
                <span className={`badge badge-sm ${akses.canEdit ? "badge-success" : "badge-ghost"}`}>
                  {akses.canEdit ? "Bisa edit" : "Hanya lihat"}
                </span>
              )}
              {akses.owner && (
                <button className="btn btn-outline btn-sm text-stone-700" onClick={() => setShowShare(true)} title="Bagikan pekerjaan ini">
                  <Share2 size={15} className="mr-1" /> Bagikan
                </button>
              )}
              {akses.canEdit && (
                <button className="btn btn-ghost btn-sm text-stone-400 hover:text-stone-800" onClick={() => { setEditNamaDraft(null); setEditMode(true); }} title="Edit Nama"><Pencil size={16} /></button>
              )}
              {akses.owner && (
                <button className="btn btn-ghost btn-sm text-stone-400 hover:text-error" onClick={() => setConfirmHapusPT(true)} title="Hapus PT"><Trash2 size={16} /></button>
              )}
              {akses.canEdit && (
                <button className="btn btn-primary btn-sm" onClick={() => setShowForm(!showForm)}>+ Tambah Brand</button>
              )}
            </>
          }
        />
      )}

      {confirmHapusPT && (
        <div className="bg-red-50 border border-red-200 rounded p-3 mb-4" data-html2canvas-ignore="true">
          <p className="text-sm text-error mb-2">Yakin mau hapus <strong>{pt.nama}</strong>? Semua brand dan kegiatan akan hilang.</p>
          <div className="flex gap-2">
            <button className="btn btn-error btn-sm" onClick={handleHapusPT}>Ya, Hapus</button>
            <button className="btn btn-ghost btn-sm text-gray-700" onClick={() => setConfirmHapusPT(false)}>Batal</button>
          </div>
        </div>
      )}

      {showForm && (
        <div className="card bg-white shadow border border-gray-200 mb-4" data-html2canvas-ignore="true">
          <div className="card-body p-4">
            <p className="text-xs font-semibold text-stone-700 mb-2">Tambah brand baru</p>
            <input type="text" className="input input-bordered w-full text-gray-800 bg-white" placeholder="Nama Brand" value={formData.nama} onChange={(e) => setFormData({ ...formData, nama: e.target.value })} autoFocus />
            {templateProyek.length > 0 && (
              <div className="mt-3 space-y-1.5">
                <label className="block text-xs font-semibold text-stone-600">Dari template proyek (opsional)</label>
                <select
                  className="select select-bordered select-sm w-full bg-white text-gray-800"
                  value={formData.templateId}
                  onChange={(e) => setFormData({ ...formData, templateId: e.target.value })}
                >
                  <option value="">— Brand kosong —</option>
                  {templateProyek.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nama} ({t.jumlahVendor ?? (t.vendorList || []).length} vendor · {t.jumlahKegiatan ?? (t.kegiatan || []).length} kegiatan)
                    </option>
                  ))}
                </select>
                {formData.templateId && (
                  <p className="text-[11px] text-stone-500">
                    Vendor, kategori, dan kegiatan rutin dari template akan disalin ke brand baru (tanggal mulai hari ini).{" "}
                    {akses.owner && (
                      <button type="button" className="font-semibold text-red-600 hover:underline" onClick={() => handleHapusTemplate(formData.templateId)}>
                        Hapus template ini
                      </button>
                    )}
                  </p>
                )}
              </div>
            )}
            <div className="flex gap-2 mt-3">
              <button className="btn btn-primary btn-sm flex-1" onClick={handleTambahBrand}>Simpan</button>
              <button className="btn btn-ghost btn-sm text-gray-700" onClick={() => setShowForm(false)}>Batal</button>
            </div>
          </div>
        </div>
      )}

      {!pt.brands || pt.brands.length === 0 ? (
        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-8 text-center text-gray-400">
            <Tag size={40} className="mx-auto mb-2 opacity-50" />
            <p className="text-sm">Belum ada brand di PT ini. Klik &quot;+ Tambah Brand&quot; untuk mulai.</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {pt.brands.map((brand) => (
            <div key={brand.id} className="card bg-white shadow border border-gray-200 hover:shadow-lg transition cursor-pointer" onClick={() => router.push(`/dashboard/pekerjaan/${ptId}/${brand.id}${ownerQuery}`)}>
              <div className="card-body p-4">
                <div className="flex justify-between items-start">
                  <h2 className="card-title text-base text-gray-800 flex items-center gap-2">
                    <Tag size={18} className="text-gray-500" /> {brand.nama}
                  </h2>
                  {akses.canEdit && (
                    <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={(e) => handleHapusBrand(brand.id, e)} title="Hapus"><Trash2 size={14} /></button>
                  )}
                </div>
                <p className="text-sm text-gray-500">{brand.kegiatan?.length || 0} Kegiatan</p>
                <div className="card-actions justify-end mt-2">
                  <span className="text-gray-400 text-xs flex items-center gap-1 hover:text-primary transition">Buka <ArrowRight size={12} /></span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showShare && akses.owner && (
        <SharePekerjaanModal
          open={showShare}
          onClose={() => setShowShare(false)}
          user={user}
          ownerUid={user.uid}
          ownerEmail={user.email}
          ownerNama={user.displayName || user.email}
          pt={pt}
        />
      )}
    </div>
  );
}
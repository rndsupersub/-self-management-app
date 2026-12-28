// app/(dashboard)/dashboard/pekerjaan/page.js
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { ambilDataPekerjaan, ambilPekerjaanDibagikan } from "@/lib/pekerjaanAkses";
import { DEFAULT_PT, DEFAULT_PT_BARU, generateId, bersihkanTemplatePemilikPekerjaan } from "@/lib/pekerjaanData";
import { isAkunBaru, TEMPLATE_VERSION } from "@/lib/akunBaru";
import { pakaiTemplate, perluTulisTemplate } from "@/lib/templateAkun";
import PageHeader from "@/components/PageHeader";
import { Building2, Briefcase, Pencil, Trash2, ArrowRight, Home, Users } from "lucide-react";

export default function PekerjaanPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pekerjaan, setPekerjaan] = useState([]);
  const [pekerjaanBersama, setPekerjaanBersama] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ nama: "" });
  const router = useRouter();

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
    if (!user) return;
    const docRef = doc(db, "users", user.uid);
    const unsubscribe = onSnapshot(docRef, async (snap) => {
      if (snap.exists()) {
        const data = { ...snap.data(), _uid: user.uid };
        const pekerjaanMentah = Array.isArray(data.pekerjaan)
          ? pakaiTemplate(data, data.pekerjaan, DEFAULT_PT, DEFAULT_PT_BARU)
          : (isAkunBaru(data) ? DEFAULT_PT_BARU : DEFAULT_PT);
        const pekerjaanSekarang = isAkunBaru(data)
          ? bersihkanTemplatePemilikPekerjaan(pekerjaanMentah)
          : pekerjaanMentah;
        setPekerjaan(pekerjaanSekarang);

        if (!Array.isArray(data.pekerjaan) || perluTulisTemplate(data, data.pekerjaan, DEFAULT_PT)) {
          await setDoc(docRef, {
            pekerjaan: pekerjaanSekarang,
            templateVersion: TEMPLATE_VERSION,
          }, { merge: true });
        }
      } else {
        setPekerjaan(DEFAULT_PT_BARU);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let aktif = true;
    const muat = async () => {
      try {
        const res = await ambilPekerjaanDibagikan();
        const daftarAkses = Array.isArray(res?.items) ? res.items : [];
        const hasil = await Promise.all(
          daftarAkses.map(async (akses) => {
            if (!akses?.ownerUid || !akses?.ptId) return null;
            try {
              const data = await ambilDataPekerjaan({ ownerUid: akses.ownerUid, ptId: akses.ptId });
              const pt = (data?.pekerjaan || []).find((p) => p.id === akses.ptId);
              if (!pt) return null;
              return {
                ...pt,
                _ownerUid: akses.ownerUid,
                _ownerNama: akses.ownerNama || "Pemilik",
                _role: akses.role || "edit",
              };
            } catch {
              return null;
            }
          })
        );
        if (aktif) setPekerjaanBersama(hasil.filter(Boolean));
      } catch {
        // Gagal memuat daftar berbagi tidak boleh mengganggu daftar PT sendiri.
      }
    };
    muat();
    const timer = setInterval(muat, 30000);
    window.addEventListener("focus", muat);
    return () => {
      aktif = false;
      clearInterval(timer);
      window.removeEventListener("focus", muat);
    };
  }, [user]);

  const simpanPekerjaan = async (updated) => {
    setPekerjaan(updated);
    await setDoc(doc(db, "users", user.uid), { pekerjaan: updated }, { merge: true });
  };

  const handleTambahPT = async () => {
    if (!formData.nama.trim()) return;
    const newPT = { id: generateId("pt"), nama: formData.nama, brands: [] };
    await simpanPekerjaan([...pekerjaan, newPT]);
    setFormData({ nama: "" });
    setShowForm(false);
  };

  const handleHapusPT = async (ptId, e) => {
    e.stopPropagation();
    if (!confirm("Hapus PT ini? Semua brand dan kegiatan akan hilang.")) return;
    await simpanPekerjaan(pekerjaan.filter((p) => p.id !== ptId));
  };

  const handleRenamePT = async (ptId, currentNama, e) => {
    e.stopPropagation();
    const newNama = window.prompt("Ganti nama PT jadi:", currentNama);
    if (!newNama || !newNama.trim() || newNama.trim() === currentNama) return;
    await simpanPekerjaan(pekerjaan.map((p) => p.id === ptId ? { ...p, nama: newNama.trim() } : p));
  };

  if (loading) return <div className="p-6">Loading...</div>;

  const jumlahBrand = pekerjaan.reduce((n, pt) => n + (pt.brands?.length || 0), 0);
  const jumlahKegiatan = pekerjaan.reduce(
    (n, pt) => n + (pt.brands || []).reduce((s, brand) => s + (brand.kegiatan?.length || 0), 0),
    0
  );
  const jumlahVendor = pekerjaan.reduce(
    (n, pt) => n + (pt.brands || []).reduce((s, brand) => s + (brand.vendorList?.length || 0), 0),
    0
  );
  const ringkasanPekerjaan = [
    ["PT", pekerjaan.length],
    ["Brand", jumlahBrand],
    ["Kegiatan", jumlahKegiatan],
    ["Vendor", jumlahVendor],
  ];

  return (
    <div className="max-w-6xl mx-auto">
      <div className="text-sm breadcrumbs mb-4 text-gray-500" data-html2canvas-ignore="true">
        <ul>
          <li><a onClick={() => router.push("/dashboard")} className="cursor-pointer flex items-center gap-1 hover:text-primary"><Home size={14} /> Dashboard</a></li>
          <li className="flex items-center gap-1"><Briefcase size={14} /> Pekerjaan</li>
        </ul>
      </div>

      <PageHeader
        icon={Briefcase}
        title="Pekerjaan"
        description="Semua PT dan brand dalam satu tempat: kegiatan, vendor, laporan, evaluasi, ide, dan buku proyek."
        actions={
          <>
            <button className="btn btn-outline btn-sm gap-1 text-stone-700" onClick={() => router.push("/dashboard/portofolio")} title="Ringkasan semua PT dan brand">
              Ringkasan Semua Brand
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => setShowForm(!showForm)}>
              + Tambah PT
            </button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 border-y border-[#121826] sm:grid-cols-4">
        {ringkasanPekerjaan.map(([label, jumlah], i) => (
          <div
            key={label}
            className={`flex items-baseline gap-3 py-4 ${i > 0 ? "border-l border-stone-200 pl-4 sm:pl-5" : ""}`}
          >
            <span className="font-display text-[50px] font-extrabold leading-[0.8] text-[var(--biru)]">
              {String(jumlah).padStart(2, "0")}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-stone-500">
              {label}
            </span>
          </div>
        ))}
      </div>

      {showForm && (
        <div className="card bg-white shadow border border-gray-200 mb-4" data-html2canvas-ignore="true">
          <div className="card-body p-4">
            <p className="text-xs font-semibold text-stone-700 mb-2">Tambah PT baru</p>
            <input type="text" className="input input-bordered w-full text-gray-800 bg-white" placeholder="Nama PT" value={formData.nama} onChange={(e) => setFormData({ nama: e.target.value })} autoFocus />
            <div className="flex gap-2 mt-3">
              <button className="btn btn-primary btn-sm flex-1" onClick={handleTambahPT}>Simpan</button>
              <button className="btn btn-ghost btn-sm text-gray-700" onClick={() => setShowForm(false)}>Batal</button>
            </div>
          </div>
        </div>
      )}

      {pekerjaan.length === 0 ? (
        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-8 text-center text-gray-400">
            <Building2 size={40} className="mx-auto mb-2 opacity-50" />
            <p className="text-sm">Belum ada PT. Klik &quot;+ Tambah PT&quot; untuk mulai.</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {pekerjaan.map((pt) => (
            <div key={pt.id} className="card bg-white shadow border border-gray-200 hover:shadow-lg transition cursor-pointer" onClick={() => router.push(`/dashboard/pekerjaan/${pt.id}`)}>
              <div className="card-body p-4">
                <div className="flex justify-between items-start gap-2">
                  <h2 className="card-title text-base text-gray-800 flex items-center gap-2 flex-1">
                    <Building2 size={18} className="text-gray-500" /> {pt.nama}
                  </h2>
                  <div className="flex gap-1 shrink-0" data-html2canvas-ignore="true">
                    <button className="btn btn-ghost btn-xs text-stone-400 hover:text-stone-800" onClick={(e) => handleRenamePT(pt.id, pt.nama, e)} title="Edit"><Pencil size={14} /></button>
                    <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={(e) => handleHapusPT(pt.id, e)} title="Hapus"><Trash2 size={14} /></button>
                  </div>
                </div>
                <p className="text-sm text-gray-500">{pt.brands?.length || 0} Brand • {pt.brands?.reduce((sum, b) => sum + (b.kegiatan?.length || 0), 0) || 0} Kegiatan</p>
                <div className="card-actions justify-end mt-2">
                  <span className="text-gray-400 text-xs flex items-center gap-1 group-hover:text-primary transition">Buka <ArrowRight size={12} /></span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {pekerjaanBersama.length > 0 && (
        <div className="mt-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2"><Users size={18} /> Dibagikan ke saya ({pekerjaanBersama.length})</h2>
            <span className="text-[11px] text-gray-500">Hanya fitur Pekerjaan · akses sesuai izin pemilik</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pekerjaanBersama.map((pt) => (
              <div
                key={`${pt._ownerUid}_${pt.id}`}
                className="card bg-white shadow border border-stone-200 hover:shadow-lg transition cursor-pointer"
                onClick={() => router.push(`/dashboard/pekerjaan/${pt.id}?owner=${pt._ownerUid}`)}
              >
                <div className="card-body p-4">
                  <div className="flex justify-between items-start gap-2">
                    <h2 className="card-title text-base text-gray-800 flex items-center gap-2 flex-1">
                      <Building2 size={18} className="text-stone-500" /> {pt.nama}
                    </h2>
                    <span className={`badge badge-sm ${pt._role === "edit" ? "badge-success" : "badge-ghost"}`}>
                      {pt._role === "edit" ? "Bisa edit" : "Hanya lihat"}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500">{pt.brands?.length || 0} Brand • {pt.brands?.reduce((sum, b) => sum + (b.kegiatan?.length || 0), 0) || 0} Kegiatan</p>
                  <p className="text-[11px] text-gray-400 mt-1">Pemilik: {pt._ownerNama}</p>
                  <div className="card-actions justify-end mt-2">
                    <span className="text-gray-400 text-xs flex items-center gap-1">Buka <ArrowRight size={12} /></span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

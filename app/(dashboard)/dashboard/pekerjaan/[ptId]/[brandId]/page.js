// app/(dashboard)/dashboard/pekerjaan/[ptId]/[brandId]/page.js
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import KalenderPekerjaan from "@/components/KalenderPekerjaan";
import VendorManager from "@/components/VendorManager";
import VendorDetail from "@/components/VendorDetail";
import LaporanPekerjaan from "@/components/LaporanPekerjaan";
import EvaluasiPekerjaan from "@/components/EvaluasiPekerjaan";
import DumpIdeas from "@/components/DumpIdeas";
import BukuProyek from "@/components/BukuProyek";
import AturTab from "@/components/AturTab";
import TabDaftar from "@/components/TabDaftar";
import TabCatatan from "@/components/TabCatatan";
import TabPapan from "@/components/TabPapan";
import ExportPDFButton from "@/components/ExportPDFButton";
import PageHeader from "@/components/PageHeader";
import ImporData from "@/components/ImporData";
import { gabungVendorImpor } from "@/lib/imporData";
import { buatTemplateDariBrand, simpanTemplate } from "@/lib/templateProyek";
import useAksesPekerjaan from "@/lib/useAksesPekerjaan";
import { ambilDataPekerjaan, simpanDataPekerjaan } from "@/lib/pekerjaanAkses";
import { DEFAULT_PRIORITAS, DEFAULT_SUMBER, DEFAULT_SECTIONS, DEFAULT_KATEGORI_KEGIATAN, normalisasiKategoriKegiatanList, normalisasiKategoriPekerjaan } from "@/lib/pekerjaanData";
import { DEFAULT_KATEGORI_VENDOR, DEFAULT_PERTANYAAN_VENDOR, DEFAULT_TUJUAN_KUNJUNGAN, SATUAN_MOQ } from "@/lib/vendorData";
import { DEFAULT_FIELD_EVALUASI, DEFAULT_FIELD_EVALUASI_VENDOR, DEFAULT_PERIODE_EVALUASI } from "@/lib/evaluasiData";
import { rapikanLabelList } from "@/lib/teks";
import { templateKategoriPeran } from "@/lib/peranPengguna";
import { statusTabBrand } from "@/lib/tabPekerjaan";
import { adalahPemilik } from "@/lib/akunBaru";
import { Building2, Tag, Pencil, Trash2, Home, Briefcase, Calendar, Factory, FileText, BarChart3, Plus, Lightbulb, BookOpen, List, StickyNote, Shapes, UserRound } from "lucide-react";

const IKON_TAB = {
  kalender: Calendar,
  vendor: Factory,
  laporan: FileText,
  evaluasi: BarChart3,
  ide: Lightbulb,
  buku: BookOpen,
  daftar: List,
  kontak: UserRound,
  catatan: StickyNote,
  papan: Shapes,
};

export default function BrandPage() {
  const [user, setUser] = useState(null);
  const [peran, setPeran] = useState("");
  const [loading, setLoading] = useState(true);
  const [pekerjaan, setPekerjaan] = useState([]);
  
  const [prioritasList, setPrioritasList] = useState(DEFAULT_PRIORITAS);
  const [sumberList, setSumberList] = useState(DEFAULT_SUMBER);
  const [kategoriPekerjaanList, setKategoriPekerjaanList] = useState(DEFAULT_KATEGORI_KEGIATAN);
  const [vendorKategoriList, setVendorKategoriList] = useState(DEFAULT_KATEGORI_VENDOR);
  const [vendorPertanyaanList, setVendorPertanyaanList] = useState(DEFAULT_PERTANYAAN_VENDOR);
  const [vendorTujuanList, setVendorTujuanList] = useState(DEFAULT_TUJUAN_KUNJUNGAN);
  const [vendorSatuanMoqList, setVendorSatuanMoqList] = useState(SATUAN_MOQ);
  const [fieldEvaluasiPekerjaanList, setFieldEvaluasiPekerjaanList] = useState(DEFAULT_FIELD_EVALUASI);
  const [fieldEvaluasiVendorList, setFieldEvaluasiVendorList] = useState(DEFAULT_FIELD_EVALUASI_VENDOR);
  const [periodeEvaluasiPekerjaanList, setPeriodeEvaluasiPekerjaanList] = useState(DEFAULT_PERIODE_EVALUASI);

  const [editMode, setEditMode] = useState(false);
  // Draft nama brand: kalau belum disentuh, yang tampil nama asli (nggak perlu
  // effect yang setState tiap brand berubah).
  const [editNamaDraft, setEditNamaDraft] = useState(null);
  const [confirmHapusBrand, setConfirmHapusBrand] = useState(false);
  const [selectedVendorId, setSelectedVendorId] = useState(null);
  // Undo di web: simpan data sebelum perubahan, tampilkan tombol urungkan.
  const [undoInfo, setUndoInfo] = useState(null);
  const undoTimer = useRef(null);
  // Template proyek milik user + form "Simpan jadi template".
  const [templateProyek, setTemplateProyek] = useState([]);
  const [showTemplate, setShowTemplate] = useState(false);
  const [namaTemplate, setNamaTemplate] = useState("");
  const [sertakanVendor, setSertakanVendor] = useState(true);
  const [sertakanKegiatan, setSertakanKegiatan] = useState(true);
  const [pesanTemplate, setPesanTemplate] = useState("");

  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const ptId = params.ptId;
  const brandId = params.brandId;
  const ownerParam = searchParams.get("owner");
  const tabParam = searchParams.get("tab") || "";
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
      setPekerjaan(Array.isArray(data?.pekerjaan) ? normalisasiKategoriPekerjaan(data.pekerjaan) : []);
      if (data?.prioritasList) setPrioritasList(rapikanLabelList(data.prioritasList));
      if (data?.sumberList) setSumberList(rapikanLabelList(data.sumberList));
      if (data?.kategoriPekerjaanList || data?.kategoriKegiatanList) setKategoriPekerjaanList(rapikanLabelList(normalisasiKategoriKegiatanList(data.kategoriPekerjaanList || data.kategoriKegiatanList)));
      else if (data?.peran) setKategoriPekerjaanList(templateKategoriPeran(data.peran, data?.peranTambahan));
      if (data?.vendorKategoriList) setVendorKategoriList(rapikanLabelList(data.vendorKategoriList));
      if (data?.vendorPertanyaanList) setVendorPertanyaanList(rapikanLabelList(data.vendorPertanyaanList));
      if (data?.vendorTujuanList) setVendorTujuanList(rapikanLabelList(data.vendorTujuanList));
      if (data?.vendorSatuanMoqList) setVendorSatuanMoqList(rapikanLabelList(data.vendorSatuanMoqList));
      if (data?.fieldEvaluasiPekerjaanList) setFieldEvaluasiPekerjaanList(rapikanLabelList(data.fieldEvaluasiPekerjaanList));
      if (data?.fieldEvaluasiVendorList) setFieldEvaluasiVendorList(rapikanLabelList(data.fieldEvaluasiVendorList));
      if (data?.periodeEvaluasiPekerjaanList) setPeriodeEvaluasiPekerjaanList(rapikanLabelList(data.periodeEvaluasiPekerjaanList));
      setTemplateProyek(Array.isArray(data?.templateProyek) ? data.templateProyek : []);
      setPeran(data?.peran || "");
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
  const brand = pt?.brands?.find((b) => b.id === brandId);

  const editNama = editNamaDraft ?? brand?.nama ?? "";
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

  const simpanSettings = async (updates) => {
    if (!akses.canEdit || !ownerUid) return;
    try {
      if (ownerUid === user?.uid) {
        await setDoc(doc(db, "users", ownerUid), updates, { merge: true });
      } else {
        await simpanDataPekerjaan({ ownerUid, ptId, updates });
      }
    } catch (err) {
      alert("Gagal menyimpan pengaturan pekerjaan: " + (err?.message || "koneksi bermasalah"));
    }
  };

  const handleTambahKegiatan = async (newKegiatan) => {
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => b.id === brandId ? { ...b, kegiatan: [...(b.kegiatan || []), newKegiatan] } : b) } : p);
    await simpanKeFirestore(updated);
  };

  // Edit kegiatan sekarang cuma punya satu pintu: halaman detail (?edit=1).

  const tampilkanUndo = (label, dataLama) => {
    setUndoInfo({ label, data: dataLama });
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setUndoInfo(null), 12000);
  };

  const batalkanPerubahan = async () => {
    if (!undoInfo?.data) return;
    const data = undoInfo.data;
    setUndoInfo(null);
    await simpanKeFirestore(data);
  };

  const geserTanggal = (tanggal, hari) => {
    if (!tanggal) return tanggal;
    const d = new Date(`${tanggal}T00:00:00`);
    d.setDate(d.getDate() + hari);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  const handleGeserKegiatan = async (kegId, hari) => {
    const sebelum = pekerjaan;
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => b.id === brandId ? { ...b, kegiatan: (b.kegiatan || []).map((k) => k.id === kegId ? { ...k, tanggalMulai: geserTanggal(k.tanggalMulai || k.tanggal, hari), tanggalSelesai: geserTanggal(k.tanggalSelesai || k.tanggal || k.tanggalMulai, hari), tanggal: geserTanggal(k.tanggal || k.tanggalMulai, hari), updatedAt: new Date().toISOString() } : k) } : b) } : p);
    await simpanKeFirestore(updated);
    tampilkanUndo(`Tanggal kegiatan digeser ${hari > 0 ? "+" : ""}${hari} hari.`, sebelum);
  };

  const handleSimpanTemplate = async () => {
    if (!namaTemplate.trim()) {
      setPesanTemplate("Nama template wajib diisi.");
      return;
    }
    const baru = buatTemplateDariBrand({
      nama: namaTemplate,
      brand,
      kategoriList: kategoriPekerjaanList,
      sertakanVendor,
      sertakanKegiatan,
    });
    const daftar = simpanTemplate(templateProyek, baru);
    setTemplateProyek(daftar);
    try {
      if (ownerUid === user?.uid) {
        await setDoc(doc(db, "users", ownerUid), { templateProyek: daftar }, { merge: true });
      } else {
        await simpanDataPekerjaan({ ownerUid, ptId, updates: { templateProyek: daftar } });
      }
      setPesanTemplate(`Template "${baru.nama}" tersimpan (${baru.jumlahVendor} vendor, ${baru.jumlahKegiatan} kegiatan).`);
      setNamaTemplate("");
      setShowTemplate(false);
      setTimeout(() => setPesanTemplate(""), 5000);
    } catch (err) {
      setPesanTemplate(`Gagal menyimpan template: ${err?.message || "koneksi bermasalah"}`);
    }
  };

  const handleImporData = async (jenis, items) => {
    if (!items || items.length === 0) return;
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => {
      if (b.id !== brandId) return b;
      if (jenis === "vendor") return { ...b, vendorList: gabungVendorImpor(b.vendorList || [], items) };
      return { ...b, kegiatan: [...(b.kegiatan || []), ...items] };
    }) } : p);
    await simpanKeFirestore(updated);
  };

  const handleToggleStatusKegiatan = async (kegId) => {
    const sebelum = pekerjaan;
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => b.id === brandId ? { ...b, kegiatan: (b.kegiatan || []).map((k) => k.id === kegId ? { ...k, status: k.status === "selesai" ? "belum" : "selesai", updatedAt: new Date().toISOString() } : k) } : b) } : p);
    await simpanKeFirestore(updated);
    tampilkanUndo("Status kegiatan diubah.", sebelum);
  };

  const handleHapusKegiatan = async (kegId) => {
    if (!akses.canEdit) return;
    if (!confirm("Hapus kegiatan ini? Data akan masuk history.")) return;

    // Arsipkan dulu ke history (prinsip: data nggak hilang).
    const keg = brand?.kegiatan?.find((k) => k.id === kegId);
    if (keg && ownerUid) {
      if (ownerUid === user?.uid) {
        const docRef = doc(db, "users", ownerUid);
        const docSnap = await getDoc(docRef);
        const data = docSnap.data() || {};
        const history = data.pekerjaanHistory || {};
        history[`${keg.tanggal || keg.tanggalMulai}_${keg.id}`] = { ...keg, deletedAt: new Date().toISOString() };
        await setDoc(docRef, { pekerjaanHistory: history }, { merge: true });
      } else {
        // Ambil history terbaru lewat data lokal; server akan merge.
        const history = {};
        history[`${keg.tanggal || keg.tanggalMulai}_${keg.id}`] = { ...keg, deletedAt: new Date().toISOString() };
        await simpanDataPekerjaan({ ownerUid, ptId, updates: { pekerjaanHistory: history } });
      }
    }

    const sebelum = pekerjaan;
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => b.id === brandId ? { ...b, kegiatan: (b.kegiatan || []).filter((k) => k.id !== kegId) } : b) } : p);
    await simpanKeFirestore(updated);
    tampilkanUndo("Kegiatan dihapus.", sebelum);
  };

  const handleSimpanNamaBrand = async () => {
    if (!editNama.trim()) return;
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => b.id === brandId ? { ...b, nama: editNama } : b) } : p);
    await simpanKeFirestore(updated);
    setEditMode(false);
  };

  const handleHapusBrand = async () => {
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).filter((b) => b.id !== brandId) } : p);
    await simpanKeFirestore(updated);
    setConfirmHapusBrand(false);
    router.push(`/dashboard/pekerjaan/${ptId}${ownerQuery}`);
  };

  const handleAddVendor = async (newVendor) => {
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => b.id === brandId ? { ...b, vendorList: [...(b.vendorList || []), newVendor] } : b) } : p);
    await simpanKeFirestore(updated);
  };

  const handleUpdateVendor = async (updatedVendor) => {
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => b.id === brandId ? { ...b, vendorList: (b.vendorList || []).map((v) => v.id === updatedVendor.id ? updatedVendor : v) } : b) } : p);
    await simpanKeFirestore(updated);
  };

  const handleDeleteVendor = async (vendorId) => {
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => b.id === brandId ? { ...b, vendorList: (b.vendorList || []).filter((v) => v.id !== vendorId) } : b) } : p);
    await simpanKeFirestore(updated);
    setSelectedVendorId(null);
  };

  const handleUpdateLaporan = async (newLaporanData) => {
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => b.id === brandId ? { ...b, laporanData: newLaporanData } : b) } : p);
    await simpanKeFirestore(updated);
  };

  const handleUpdateEvaluasi = async (newEvaluasiData) => {
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => b.id === brandId ? { ...b, evaluasiData: newEvaluasiData } : b) } : p);
    await simpanKeFirestore(updated);
  };

  const handleUpdateInsightData = async (newInsightData) => {
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => b.id === brandId ? { ...b, insightData: newInsightData } : b) } : p);
    await simpanKeFirestore(updated);
  };

  const handleUpdateDumpIdeas = async (newIdeas) => {
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => b.id === brandId ? { ...b, dumpIdeas: newIdeas } : b) } : p);
    await simpanKeFirestore(updated);
  };

  // Atur Tab hanya untuk pemilik brand.
  const handleUpdateTabConfig = async (configBaru) => {
    if (!akses.owner) return;
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => b.id === brandId ? { ...b, tabConfig: configBaru } : b) } : p);
    await simpanKeFirestore(updated);
  };

  // Data tab pustaka/buatan disimpan di kolom brand.tabData[tabId].
  const handleUpdateTabData = async (tabId, value) => {
    if (!akses.canEdit) return;
    if (tabId === "ide") {
      await handleUpdateDumpIdeas(value);
      return;
    }
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => b.id === brandId ? { ...b, tabData: { ...(b.tabData || {}), [tabId]: value } } : b) } : p);
    await simpanKeFirestore(updated);
  };

  // Simpan beberapa tab sekaligus (mis. catat pembayaran tagihan + baris Arus Kas).
  const handleUpdateBeberapaTabData = async (patch) => {
    if (!akses.canEdit) return;
    if (!patch || typeof patch !== "object") return;
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => b.id === brandId ? { ...b, tabData: { ...(b.tabData || {}), ...patch } } : b) } : p);
    await simpanKeFirestore(updated);
  };

  const handleUpdateBukuList = async (newBuku) => {
    const updated = pekerjaan.map((p) => p.id === ptId ? { ...p, brands: (p.brands || []).map((b) => b.id === brandId ? { ...b, bukuList: newBuku } : b) } : p);
    await simpanKeFirestore(updated);
  };

  if (loading || akses.loading) return <div className="p-6">Loading...</div>;

  if (ownerParam && !akses.canView) {
    return (
      <div className="card bg-white shadow border border-gray-200 max-w-md mx-auto mt-10">
        <div className="card-body p-8 text-center text-gray-400">
          <Tag size={40} className="mx-auto mb-2 opacity-50" />
          <p className="text-sm mb-1">Kamu belum punya akses ke brand ini.</p>
          <p className="text-xs mb-4">Minta pemilik pekerjaan memberi izin akses.</p>
          <button className="btn btn-primary btn-sm" onClick={() => router.push("/dashboard/pekerjaan")}>← Balik ke Pekerjaan</button>
        </div>
      </div>
    );
  }

  if (!pt || !brand) {
    return (
      <div className="card bg-white shadow border border-gray-200 max-w-md mx-auto mt-10">
        <div className="card-body p-8 text-center text-gray-400">
          <Tag size={40} className="mx-auto mb-2 opacity-50" />
          <p className="text-sm mb-4">Brand tidak ditemukan.</p>
          <button className="btn btn-primary btn-sm" onClick={() => router.push("/dashboard/pekerjaan")}>← Balik ke Pekerjaan</button>
        </div>
      </div>
    );
  }

  const vendorList = brand.vendorList || [];
  const selectedVendor = selectedVendorId ? vendorList.find((v) => v.id === selectedVendorId) : null;
  // Susunan tab mengikuti peran + aturan "Atur Tab" yang tersimpan di brand.
  const pemilikData = adalahPemilik(ownerUid);
  const statusTab = statusTabBrand({ peran, pemilik: pemilikData, tabConfig: brand.tabConfig });
  const daftarTab = statusTab.aktif;
  // Tab aktif dibaca dari ?tab=... di URL, jadi Refresh dan tombol Back tetap di tab yang sama.
  const tabDiminta = tabParam || "kalender";
  const tabSekarang = daftarTab.some((t) => t.id === tabDiminta) ? tabDiminta : (daftarTab[0]?.id || "kalender");
  const definisiTab = daftarTab.find((t) => t.id === tabSekarang) || null;
  const gantiTab = (tabId, vendorId = null) => {
    setSelectedVendorId(vendorId);
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", tabId);
    router.push(`/dashboard/pekerjaan/${ptId}/${brandId}?${next.toString()}`, { scroll: false });
  };
  const jumlahTab = (id) => {
    if (id === "vendor") return ` (${vendorList.length})`;
    if (id === "ide") return ` (${(brand.dumpIdeas || []).length})`;
    if (id === "buku") return ` (${(brand.bukuList || []).length})`;
    const def = daftarTab.find((t) => t.id === id);
    if (["daftar", "catatan"].includes(def?.komponen)) {
      const isi = brand.tabData?.[id];
      return Array.isArray(isi) ? ` (${isi.length})` : "";
    }
    return "";
  };
  // Kegiatan semua brand di PT ini, buat cek bentrok PIC / brand.
  const semuaKegiatanPt = (pt.brands || []).flatMap((b) =>
    (b.kegiatan || []).map((k) => ({ ...k, brandId: b.id, brandNama: b.nama }))
  );

  return (
    <div className="max-w-6xl mx-auto">
      <div className="text-sm breadcrumbs mb-4 text-gray-500" data-html2canvas-ignore="true">
        <ul>
          <li><a onClick={() => router.push("/dashboard")} className="cursor-pointer flex items-center gap-1 hover:text-primary"><Home size={14} /> Dashboard</a></li>
          <li><a onClick={() => router.push("/dashboard/pekerjaan")} className="cursor-pointer flex items-center gap-1 hover:text-primary"><Briefcase size={14} /> Pekerjaan</a></li>
          <li><a onClick={() => router.push(`/dashboard/pekerjaan/${ptId}${ownerQuery}`)} className="cursor-pointer flex items-center gap-1 hover:text-primary"><Building2 size={14} /> {pt.nama}</a></li>
          <li className="flex items-center gap-1"><Tag size={14} /> {brand.nama}</li>
        </ul>
      </div>

      {editMode ? (
        <div className="mb-4 flex flex-1 items-center gap-2" data-html2canvas-ignore="true">
          <input type="text" className="input input-bordered text-gray-800 bg-white flex-1 max-w-md" value={editNama} onChange={(e) => setEditNama(e.target.value)} autoFocus />
          <button className="btn btn-primary btn-sm" onClick={handleSimpanNamaBrand}>Simpan</button>
          <button className="btn btn-ghost btn-sm text-gray-700" onClick={() => { setEditMode(false); setEditNama(brand.nama); }}>Batal</button>
        </div>
      ) : (
        <PageHeader
          icon={Tag}
          title={brand.nama}
          actions={
            <>
              {!akses.owner && (
                <span className={`badge badge-sm ${akses.canEdit ? "badge-success" : "badge-ghost"}`}>
                  {akses.canEdit ? "Bisa edit" : "Hanya lihat"}
                </span>
              )}
              <ExportPDFButton
                targetId="export-area-konten"
                fileName={`${brand.nama}_${tabSekarang}.pdf`}
                title={`${brand.nama} - ${definisiTab?.label || tabSekarang}`}
              />
              {akses.canEdit && (
                <ImporData
                  jenisList={["kegiatan", "vendor"]}
                  konteks={{ kategoriList: kategoriPekerjaanList, prioritasList, sumberList, vendorList, vendorKategoriList }}
                  onImpor={handleImporData}
                />
              )}
              {akses.canEdit && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm gap-1 text-stone-700"
                  data-html2canvas-ignore="true"
                  onClick={() => { setShowTemplate(true); setPesanTemplate(""); }}
                  title="Simpan brand ini (kategori, vendor, kegiatan rutin) jadi template proyek"
                >
                  <BookOpen size={14} /> Simpan Template
                </button>
              )}
              {akses.canEdit && (
                <button className="btn btn-ghost btn-sm text-stone-400 hover:text-stone-800" onClick={() => { setEditNamaDraft(null); setEditMode(true); }} title="Edit Nama"><Pencil size={16} /></button>
              )}
              {akses.canEdit && (
                <button className="btn btn-ghost btn-sm text-stone-400 hover:text-error" onClick={() => setConfirmHapusBrand(true)} title="Hapus Brand"><Trash2 size={16} /></button>
              )}
            </>
          }
        />
      )}

      {showTemplate && (
        <div className="card mb-4 border border-stone-300 bg-white shadow-sm" data-html2canvas-ignore="true">
          <div className="card-body p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-stone-800">Simpan jadi Template Proyek</p>
                <p className="text-[11px] text-stone-500">Brand baru nanti bisa dibuat dari template ini. Isinya tetap bisa diedit dan dihapus.</p>
              </div>
              <button type="button" className="btn btn-ghost btn-xs text-stone-500" onClick={() => setShowTemplate(false)}>×</button>
            </div>
            <input
              type="text"
              className="input input-bordered input-sm mt-3 w-full max-w-md bg-white text-gray-800"
              placeholder="Nama template (mis. Proyek Kontroling Produksi)"
              value={namaTemplate}
              onChange={(e) => setNamaTemplate(e.target.value)}
              autoFocus
            />
            <div className="mt-2 flex flex-wrap gap-4 text-xs text-stone-700">
              <label className="flex items-center gap-1.5"><input type="checkbox" className="checkbox checkbox-xs" checked={sertakanVendor} onChange={(e) => setSertakanVendor(e.target.checked)} /> Sertakan daftar vendor ({vendorList.length})</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" className="checkbox checkbox-xs" checked={sertakanKegiatan} onChange={(e) => setSertakanKegiatan(e.target.checked)} /> Sertakan kegiatan rutin ({(brand.kegiatan || []).length})</label>
            </div>
            <p className="mt-2 text-[11px] text-stone-500">Kegiatan disimpan sebagai urutan hari dari awal proyek, jadi tanggalnya menyesuaikan saat dipakai di brand baru.</p>
            <div className="mt-3 flex gap-2">
              <button type="button" className="btn btn-primary btn-sm" onClick={handleSimpanTemplate}>Simpan Template</button>
              <button type="button" className="btn btn-ghost btn-sm text-stone-600" onClick={() => setShowTemplate(false)}>Batal</button>
            </div>
          </div>
        </div>
      )}

      {pesanTemplate && (
        <div className="alert alert-info mb-4 py-2 text-xs" data-html2canvas-ignore="true">{pesanTemplate}</div>
      )}

      {confirmHapusBrand && (
        <div className="bg-red-50 border border-red-200 rounded p-3 mb-4" data-html2canvas-ignore="true">
          <p className="text-sm text-error mb-2">Yakin mau hapus <strong>{brand.nama}</strong>? Semua kegiatan akan hilang.</p>
          <div className="flex gap-2">
            <button className="btn btn-error btn-sm" onClick={handleHapusBrand}>Ya, Hapus</button>
            <button className="btn btn-ghost btn-sm text-gray-700" onClick={() => setConfirmHapusBrand(false)}>Batal</button>
          </div>
        </div>
      )}

      {!akses.canEdit && (
        <div className="alert alert-info py-2 text-xs mb-4" data-html2canvas-ignore="true">
          Mode hanya lihat. Kamu bisa membuka semua isi pekerjaan, tapi perubahan hanya bisa dilakukan pemilik atau user dengan izin edit.
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2" data-html2canvas-ignore="true">
        <div className="tabs tabs-boxed w-full max-w-full flex-wrap border border-gray-200 bg-white p-1 shadow">
          {daftarTab.map((tab) => {
            const Ikon = IKON_TAB[tab.ikon] || List;
            const aktif = tabSekarang === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`tab max-w-full shrink-0 whitespace-normal text-left ${aktif ? "tab-active bg-stone-800 font-semibold text-white" : "text-gray-600"}`}
                onClick={() => gantiTab(tab.id)}
              >
                <Ikon size={16} className="mr-2" /> {tab.label}{jumlahTab(tab.id)}
              </button>
            );
          })}
        </div>
        {akses.owner && (
          <AturTab
            peran={peran}
            pemilik={pemilikData}
            tabConfig={brand.tabConfig}
            onSimpan={handleUpdateTabConfig}
            canEdit={akses.canEdit}
          />
        )}
      </div>

      <div id="export-area-konten" data-cetak-area="true">
        {tabSekarang === "kalender" && (
          <KalenderPekerjaan 
            kegiatan={brand.kegiatan || []} 
            kegiatanLain={semuaKegiatanPt}
            brandId={brand.id}
            brandNama={brand.nama}
            canEdit={akses.canEdit}
            onAdd={handleTambahKegiatan} 
            onClickKegiatan={(id) => router.push(`/dashboard/pekerjaan/${ptId}/${brandId}/${id}${ownerQuery}`)}
            onEditKegiatan={(keg) => router.push(`/dashboard/pekerjaan/${ptId}/${brandId}/${keg.id}?${ownerParam ? `owner=${ownerParam}&` : ""}edit=1`)}
            onDeleteKegiatan={handleHapusKegiatan}
            onToggleStatusKegiatan={handleToggleStatusKegiatan}
            onGeserKegiatan={handleGeserKegiatan}
            vendorList={vendorList}
            onBukaVendor={(id) => gantiTab("vendor", id)}
            prioritasList={prioritasList} 
            sumberList={sumberList} 
            kategoriList={kategoriPekerjaanList} 
            onUpdateKategoriList={(u) => { const rapi = normalisasiKategoriKegiatanList(u); setKategoriPekerjaanList(rapi); simpanSettings({ kategoriPekerjaanList: rapi }); }} 
            onUpdatePrioritasList={(u) => { setPrioritasList(u); simpanSettings({ prioritasList: u }); }}
            onUpdateSumberList={(u) => { setSumberList(u); simpanSettings({ sumberList: u }); }}
          />
        )}

        {definisiTab?.komponen === "vendor" && (
          selectedVendor ? (
            <VendorDetail vendor={selectedVendor} canEdit={akses.canEdit} kategoriVendorList={vendorKategoriList} tujuanKunjunganList={vendorTujuanList} fieldEvaluasiVendorList={fieldEvaluasiVendorList} periodeEvaluasiList={periodeEvaluasiPekerjaanList} onUpdateVendor={handleUpdateVendor} onDeleteVendor={handleDeleteVendor} onBack={() => setSelectedVendorId(null)} />
          ) : (
            <VendorManager vendorList={vendorList} canEdit={akses.canEdit} kategoriVendorList={vendorKategoriList} pertanyaanVendorList={vendorPertanyaanList} tujuanKunjunganList={vendorTujuanList} satuanMoqList={vendorSatuanMoqList} onAddVendor={handleAddVendor} onDeleteVendor={handleDeleteVendor} onClickVendor={setSelectedVendorId} onUpdateKategoriVendor={(u) => { setVendorKategoriList(u); simpanSettings({ vendorKategoriList: u }); }} onUpdatePertanyaanVendor={(u) => { setVendorPertanyaanList(u); simpanSettings({ vendorPertanyaanList: u }); }} onUpdateTujuanKunjungan={(u) => { setVendorTujuanList(u); simpanSettings({ vendorTujuanList: u }); }} onUpdateSatuanMoq={(u) => { setVendorSatuanMoqList(u); simpanSettings({ vendorSatuanMoqList: u }); }} />
          )
        )}

        {definisiTab?.komponen === "laporan" && (
          <LaporanPekerjaan 
            kegiatanList={brand.kegiatan || []} 
            vendorList={vendorList} // <-- TAMBAHAN PROP VENDOR
            laporanData={brand.laporanData || {}} 
            onUpdateLaporan={handleUpdateLaporan} 
            prioritasList={prioritasList} 
            sumberList={sumberList} 
            kategoriList={kategoriPekerjaanList}
            ptNama={pt?.nama || ""}
            brandNama={brand?.nama || ""}
          />
        )}

        {definisiTab?.komponen === "evaluasi" && (
          <EvaluasiPekerjaan kegiatanList={brand.kegiatan || []} laporanData={brand.laporanData || {}} evaluasiData={brand.evaluasiData || {}} vendorList={vendorList} insightData={brand.insightData || []} tujuanKunjunganList={vendorTujuanList} kategoriVendorList={vendorKategoriList} prioritasList={prioritasList} sumberList={sumberList} kategoriList={kategoriPekerjaanList} fieldEvaluasiList={fieldEvaluasiPekerjaanList} periodeEvaluasiList={periodeEvaluasiPekerjaanList} fieldEvaluasiVendorList={fieldEvaluasiVendorList} onUpdateEvaluasi={handleUpdateEvaluasi} onUpdateInsightData={handleUpdateInsightData} onUpdateFieldEvaluasi={(u) => { setFieldEvaluasiPekerjaanList(u); simpanSettings({ fieldEvaluasiPekerjaanList: u }); }} onUpdatePeriodeEvaluasi={(u) => { setPeriodeEvaluasiPekerjaanList(u); simpanSettings({ periodeEvaluasiPekerjaanList: u }); }} onUpdateFieldEvaluasiVendor={(u) => { setFieldEvaluasiVendorList(u); simpanSettings({ fieldEvaluasiVendorList: u }); }} />
        )}

        {definisiTab?.komponen === "dumpIdeas" && (
          <DumpIdeas ideList={brand.dumpIdeas || []} onUpdate={handleUpdateDumpIdeas} brandNama={brand.nama} />
        )}

        {definisiTab?.komponen === "buku" && (
          <BukuProyek
            bukuList={brand.bukuList || []}
            onUpdate={handleUpdateBukuList}
            canEdit={akses.canEdit}
            brandNama={brand.nama}
            brand={brand}
            vendorList={vendorList}
            kegiatanList={brand.kegiatan || []}
          />
        )}

        {["daftar", "catatan", "papan"].includes(definisiTab?.komponen) && (
          definisiTab.komponen === "daftar" ? (
            <TabDaftar
              definisi={definisiTab}
              data={brand.tabData?.[tabSekarang] || []}
              onUpdate={(nilai) => handleUpdateTabData(tabSekarang, nilai)}
              onUpdateBanyak={handleUpdateBeberapaTabData}
              semuaData={brand.tabData || {}}
              canEdit={akses.canEdit}
            />
          ) : definisiTab.komponen === "catatan" ? (
            <TabCatatan
              definisi={definisiTab}
              data={brand.tabData?.[tabSekarang] || []}
              onUpdate={(nilai) => handleUpdateTabData(tabSekarang, nilai)}
              canEdit={akses.canEdit}
            />
          ) : (
            <TabPapan
              definisi={definisiTab}
              data={brand.tabData?.[tabSekarang] || null}
              onUpdate={(nilai) => handleUpdateTabData(tabSekarang, nilai)}
              canEdit={akses.canEdit}
            />
          )
        )}
      </div>

      {undoInfo && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-stone-700 bg-stone-900 px-4 py-2 text-xs text-white shadow-lg" data-html2canvas-ignore="true">
          {undoInfo.label}
          <button className="ml-3 font-semibold text-amber-300 hover:underline" onClick={batalkanPerubahan}>
            ↩ Urungkan
          </button>
          <button className="ml-2 text-stone-400 hover:text-white" onClick={() => setUndoInfo(null)} title="Tutup">
            ×
          </button>
        </div>
      )}
    </div>
  );
}

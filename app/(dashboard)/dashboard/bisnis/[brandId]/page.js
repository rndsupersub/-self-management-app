// app/(dashboard)/dashboard/bisnis/[brandId]/page.js
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import KalenderPekerjaan from "@/components/KalenderPekerjaan";
import VendorManager from "@/components/VendorManager";
import VendorDetail from "@/components/VendorDetail";
import LaporanPekerjaan from "@/components/LaporanPekerjaan";
import EvaluasiPekerjaan from "@/components/EvaluasiPekerjaan";
import DumpIdeas from "@/components/DumpIdeas";
import ExportPDFButton from "@/components/ExportPDFButton";
import PageHeader from "@/components/PageHeader";
import { DEFAULT_BISNIS_BRANDS, DEFAULT_BISNIS_BRANDS_BARU, DEFAULT_BISNIS_PRIORITAS, DEFAULT_BISNIS_SUMBER, DEFAULT_BISNIS_SECTIONS, DEFAULT_BISNIS_KATEGORI, DEFAULT_BISNIS_VENDOR_KATEGORI, DEFAULT_BISNIS_VENDOR_PERTANYAAN, DEFAULT_BISNIS_VENDOR_TUJUAN, DEFAULT_BISNIS_VENDOR_SATUAN_MOQ, DEFAULT_BISNIS_FIELD_EVALUASI, DEFAULT_BISNIS_FIELD_EVALUASI_VENDOR, DEFAULT_BISNIS_PERIODE_EVALUASI } from "@/lib/bisnisData";
import { isAkunBaru, TEMPLATE_VERSION } from "@/lib/akunBaru";
import { pakaiTemplate, perluTulisTemplate } from "@/lib/templateAkun";
import { rapikanLabelList } from "@/lib/teks";
import { Building2, Tag, Pencil, Trash2, Home, Briefcase, Calendar, Factory, FileText, BarChart3, Lightbulb } from "lucide-react";

export default function BisnisBrandPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [brands, setBrands] = useState([]);
  
  const [prioritasList, setPrioritasList] = useState(DEFAULT_BISNIS_PRIORITAS);
  const [sumberList, setSumberList] = useState(DEFAULT_BISNIS_SUMBER);
  const [kategoriList, setKategoriList] = useState(DEFAULT_BISNIS_KATEGORI);
  const [vendorKategoriList, setVendorKategoriList] = useState(DEFAULT_BISNIS_VENDOR_KATEGORI);
  const [vendorPertanyaanList, setVendorPertanyaanList] = useState(DEFAULT_BISNIS_VENDOR_PERTANYAAN);
  const [vendorTujuanList, setVendorTujuanList] = useState(DEFAULT_BISNIS_VENDOR_TUJUAN);
  const [vendorSatuanMoqList, setVendorSatuanMoqList] = useState(DEFAULT_BISNIS_VENDOR_SATUAN_MOQ);
  const [fieldEvaluasiList, setFieldEvaluasiList] = useState(DEFAULT_BISNIS_FIELD_EVALUASI);
  const [fieldEvaluasiVendorList, setFieldEvaluasiVendorList] = useState(DEFAULT_BISNIS_FIELD_EVALUASI_VENDOR);
  const [periodeEvaluasiList, setPeriodeEvaluasiList] = useState(DEFAULT_BISNIS_PERIODE_EVALUASI);

  const [editMode, setEditMode] = useState(false);
  // Draft nama brand: kalau belum disentuh, yang tampil nama asli.
  const [editNamaDraft, setEditNamaDraft] = useState(null);
  const [confirmHapusBrand, setConfirmHapusBrand] = useState(false);
  const [activeTab, setActiveTab] = useState("kalender");
  const [selectedVendorId, setSelectedVendorId] = useState(null);

  const router = useRouter();
  const params = useParams();
  const brandId = params.brandId;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) { router.push("/login"); return; }
      setUser(user);
      const docRef = doc(db, "users", user.uid);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = { ...docSnap.data(), _uid: user.uid };
        const brandsSekarang = Array.isArray(data.bisnisBrands)
          ? pakaiTemplate(data, data.bisnisBrands, DEFAULT_BISNIS_BRANDS, DEFAULT_BISNIS_BRANDS_BARU)
          : (isAkunBaru(data) ? DEFAULT_BISNIS_BRANDS_BARU : DEFAULT_BISNIS_BRANDS);
        setBrands(brandsSekarang);
        if (perluTulisTemplate(data, data.bisnisBrands, DEFAULT_BISNIS_BRANDS)) {
          await setDoc(docRef, {
            bisnisBrands: brandsSekarang,
            templateVersion: TEMPLATE_VERSION,
          }, { merge: true });
        }
        if (data.bisnisPrioritasList) setPrioritasList(rapikanLabelList(data.bisnisPrioritasList));
        if (data.bisnisSumberList) setSumberList(rapikanLabelList(data.bisnisSumberList));
        if (data.bisnisKategoriList) setKategoriList(rapikanLabelList(data.bisnisKategoriList));
        if (data.bisnisVendorKategoriList) setVendorKategoriList(rapikanLabelList(data.bisnisVendorKategoriList));
        if (data.bisnisVendorPertanyaanList) setVendorPertanyaanList(rapikanLabelList(data.bisnisVendorPertanyaanList));
        if (data.bisnisVendorTujuanList) setVendorTujuanList(rapikanLabelList(data.bisnisVendorTujuanList));
        if (data.bisnisVendorSatuanMoqList) setVendorSatuanMoqList(rapikanLabelList(data.bisnisVendorSatuanMoqList));
        if (data.bisnisFieldEvaluasiList) setFieldEvaluasiList(rapikanLabelList(data.bisnisFieldEvaluasiList));
        if (data.bisnisFieldEvaluasiVendorList) setFieldEvaluasiVendorList(rapikanLabelList(data.bisnisFieldEvaluasiVendorList));
        if (data.bisnisPeriodeEvaluasiList) setPeriodeEvaluasiList(rapikanLabelList(data.bisnisPeriodeEvaluasiList));
      } else {
        setBrands(DEFAULT_BISNIS_BRANDS_BARU);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [router]);

  const brand = brands.find((b) => b.id === brandId);

  const editNama = editNamaDraft ?? brand?.nama ?? "";
  const setEditNama = setEditNamaDraft;

  const simpanBrands = async (updatedBrands) => {
    setBrands(updatedBrands);
    await setDoc(doc(db, "users", user.uid), { bisnisBrands: updatedBrands }, { merge: true });
  };

  const simpanSettings = async (updates) => {
    await setDoc(doc(db, "users", user.uid), updates, { merge: true });
  };

  const updateBrandData = async (updatedBrandData) => {
    await simpanBrands(brands.map((b) => b.id === brandId ? { ...b, ...updatedBrandData, updatedAt: new Date().toISOString() } : b));
  };

  // Undo di web: simpan data sebelum perubahan, tampilkan tombol urungkan.
  const [undoInfo, setUndoInfo] = useState(null);
  const undoTimer = useRef(null);

  const tampilkanUndo = (label, dataLama) => {
    setUndoInfo({ label, data: dataLama });
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setUndoInfo(null), 12000);
  };

  const batalkanPerubahan = async () => {
    if (!undoInfo?.data) return;
    const data = undoInfo.data;
    setUndoInfo(null);
    await simpanBrands(data);
  };

  const geserTanggal = (tanggal, hari) => {
    if (!tanggal) return tanggal;
    const d = new Date(`${tanggal}T00:00:00`);
    d.setDate(d.getDate() + hari);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  const handleGeserKegiatan = async (kegId, hari) => {
    const sebelum = brands;
    await updateBrandData({
      kegiatan: (brand.kegiatan || []).map((k) =>
        k.id === kegId
          ? {
              ...k,
              tanggalMulai: geserTanggal(k.tanggalMulai || k.tanggal, hari),
              tanggalSelesai: geserTanggal(k.tanggalSelesai || k.tanggal || k.tanggalMulai, hari),
              tanggal: geserTanggal(k.tanggal || k.tanggalMulai, hari),
              updatedAt: new Date().toISOString(),
            }
          : k
      ),
    });
    tampilkanUndo(`Tanggal kegiatan digeser ${hari > 0 ? "+" : ""}${hari} hari.`, sebelum);
  };

  const handleTambahKegiatan = async (newKegiatan) => {
    await updateBrandData({ kegiatan: [...(brand.kegiatan || []), newKegiatan] });
  };

  // Edit kegiatan cuma satu pintu: halaman detail (?edit=1).

  const handleHapusKegiatan = async (kegId) => {
    if (!confirm("Hapus kegiatan ini? Data akan masuk history.")) return;

    // Arsipkan dulu ke history (prinsip: data nggak hilang).
    const keg = brand?.kegiatan?.find((k) => k.id === kegId);
    if (keg) {
      const docRef = doc(db, "users", user.uid);
      const docSnap = await getDoc(docRef);
      const data = docSnap.data() || {};
      const history = data.bisnisHistory || {};
      history[`${keg.tanggal || keg.tanggalMulai}_${keg.id}`] = { ...keg, deletedAt: new Date().toISOString() };
      await setDoc(docRef, { bisnisHistory: history }, { merge: true });
    }

    const sebelum = brands;
    await updateBrandData({ kegiatan: (brand.kegiatan || []).filter((k) => k.id !== kegId) });
    tampilkanUndo("Kegiatan dihapus.", sebelum);
  };

  // ========== TAMBAHAN BARU: FUNGSI TOGGLE STATUS ==========
  const handleToggleStatusKegiatan = async (kegId) => {
    const keg = (brand.kegiatan || []).find((k) => k.id === kegId);
    if (!keg) return;
    const newStatus = keg.status === "selesai" ? "belum" : "selesai";
    const sebelum = brands;
    await updateBrandData({
      kegiatan: (brand.kegiatan || []).map((k) =>
        k.id === kegId ? { ...k, status: newStatus, updatedAt: new Date().toISOString() } : k
      )
    });
    tampilkanUndo("Status kegiatan diubah.", sebelum);
  };
  // ========================================================

  const handleSimpanNamaBrand = async () => {
    if (!editNama.trim()) return;
    await simpanBrands(brands.map((b) => b.id === brandId ? { ...b, nama: editNama } : b));
    setEditMode(false);
  };

  const handleHapusBrand = async () => {
    await simpanBrands(brands.filter((b) => b.id !== brandId));
    setConfirmHapusBrand(false);
    router.push("/dashboard/bisnis");
  };

  if (loading) return <div className="p-6">Loading...</div>;
  if (!brand) return <div className="p-6 text-center">Brand tidak ditemukan.</div>;

  const vendorList = brand.vendorList || [];
  const selectedVendor = selectedVendorId ? vendorList.find((v) => v.id === selectedVendorId) : null;
  // Kegiatan semua brand bisnis, buat cek bentrok PIC / brand.
  const semuaKegiatanBisnis = (brands || []).flatMap((b) =>
    (b.kegiatan || []).map((k) => ({ ...k, brandId: b.id, brandNama: b.nama }))
  );

  return (
    <div className="max-w-6xl mx-auto">
      <div className="text-sm breadcrumbs mb-4 text-gray-500" data-html2canvas-ignore="true">
        <ul>
          <li><a onClick={() => router.push("/dashboard")} className="cursor-pointer flex items-center gap-1 hover:text-primary"><Home size={14} /> Dashboard</a></li>
          <li><a onClick={() => router.push("/dashboard/bisnis")} className="cursor-pointer flex items-center gap-1 hover:text-primary"><Briefcase size={14} /> Bisnis</a></li>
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
              <ExportPDFButton
                targetId="export-area-konten"
                fileName={`Bisnis_${brand.nama}_${activeTab}.pdf`}
                title={`Bisnis - ${brand.nama}`}
              />
              <button className="btn btn-ghost btn-sm text-stone-400 hover:text-stone-800" onClick={() => { setEditNamaDraft(null); setEditMode(true); }} title="Edit Nama"><Pencil size={16} /></button>
              <button className="btn btn-ghost btn-sm text-stone-400 hover:text-error" onClick={() => setConfirmHapusBrand(true)} title="Hapus Brand"><Trash2 size={16} /></button>
            </>
          }
        />
      )}

      {confirmHapusBrand && (
        <div className="bg-red-50 border border-red-200 rounded p-3 mb-4" data-html2canvas-ignore="true">
          <p className="text-sm text-error mb-2">Yakin mau hapus <strong>{brand.nama}</strong>?</p>
          <div className="flex gap-2">
            <button className="btn btn-error btn-sm" onClick={handleHapusBrand}>Ya, Hapus</button>
            <button className="btn btn-ghost btn-sm text-gray-700" onClick={() => setConfirmHapusBrand(false)}>Batal</button>
          </div>
        </div>
      )}

      <div className="tabs tabs-boxed bg-white shadow border border-gray-200 mb-4 p-1 w-fit" data-html2canvas-ignore="true">
        <button className={`tab ${activeTab === "kalender" ? "tab-active bg-stone-800 text-white font-semibold" : "text-gray-600"}`} onClick={() => { setActiveTab("kalender"); setSelectedVendorId(null); }}><Calendar size={16} className="mr-2" /> Kalender</button>
        <button className={`tab ${activeTab === "vendor" ? "tab-active bg-stone-800 text-white font-semibold" : "text-gray-600"}`} onClick={() => setActiveTab("vendor")}><Factory size={16} className="mr-2" /> Vendor ({vendorList.length})</button>
        <button className={`tab ${activeTab === "laporan" ? "tab-active bg-stone-800 text-white font-semibold" : "text-gray-600"}`} onClick={() => setActiveTab("laporan")}><FileText size={16} className="mr-2" /> Laporan</button>
        <button className={`tab ${activeTab === "evaluasi" ? "tab-active bg-stone-800 text-white font-semibold" : "text-gray-600"}`} onClick={() => setActiveTab("evaluasi")}><BarChart3 size={16} className="mr-2" /> Evaluasi</button>
        <button className={`tab ${activeTab === "ide" ? "tab-active bg-stone-800 text-white font-semibold" : "text-gray-600"}`} onClick={() => { setActiveTab("ide"); setSelectedVendorId(null); }}><Lightbulb size={16} className="mr-2" /> Dump Ideas ({(brand.dumpIdeas || []).length})</button>
      </div>

      <div id="export-area-konten" data-cetak-area="true">
        {activeTab === "kalender" && (
          <>
            <KalenderPekerjaan 
              kegiatan={brand.kegiatan || []} 
              kegiatanLain={semuaKegiatanBisnis}
              brandId={brand.id}
              brandNama={brand.nama}
              onAdd={handleTambahKegiatan} 
              onClickKegiatan={(id) => router.push(`/dashboard/bisnis/${brandId}/${id}`)} 
              onEditKegiatan={(keg) => router.push(`/dashboard/bisnis/${brandId}/${keg.id}?edit=1`)}
              onDeleteKegiatan={handleHapusKegiatan}
              onToggleStatusKegiatan={handleToggleStatusKegiatan}
              onGeserKegiatan={handleGeserKegiatan}
              vendorList={vendorList}
              onBukaVendor={(id) => { setActiveTab("vendor"); setSelectedVendorId(id); }}
              prioritasList={prioritasList} 
              sumberList={sumberList} 
              kategoriList={kategoriList} 
              onUpdateKategoriList={(u) => { setKategoriList(u); simpanSettings({ bisnisKategoriList: u }); }} 
              onUpdatePrioritasList={(u) => { setPrioritasList(u); simpanSettings({ bisnisPrioritasList: u }); }}
              onUpdateSumberList={(u) => { setSumberList(u); simpanSettings({ bisnisSumberList: u }); }}
            />
          </>
        )}

        {activeTab === "vendor" && (
          selectedVendor ? (
            <VendorDetail vendor={selectedVendor} kategoriVendorList={vendorKategoriList} tujuanKunjunganList={vendorTujuanList} fieldEvaluasiVendorList={fieldEvaluasiVendorList} periodeEvaluasiList={periodeEvaluasiList} onUpdateVendor={(v) => updateBrandData({ vendorList: (brand.vendorList || []).map((item) => item.id === v.id ? v : item) })} onDeleteVendor={(id) => { updateBrandData({ vendorList: (brand.vendorList || []).filter((v) => v.id !== id) }); setSelectedVendorId(null); }} onBack={() => setSelectedVendorId(null)} />
          ) : (
            <VendorManager vendorList={vendorList} kategoriVendorList={vendorKategoriList} pertanyaanVendorList={vendorPertanyaanList} tujuanKunjunganList={vendorTujuanList} satuanMoqList={vendorSatuanMoqList} onAddVendor={(v) => updateBrandData({ vendorList: [...(brand.vendorList || []), v] })} onDeleteVendor={(id) => updateBrandData({ vendorList: (brand.vendorList || []).filter((v) => v.id !== id) })} onClickVendor={setSelectedVendorId} onUpdateKategoriVendor={(u) => { setVendorKategoriList(u); simpanSettings({ bisnisVendorKategoriList: u }); }} onUpdatePertanyaanVendor={(u) => { setVendorPertanyaanList(u); simpanSettings({ bisnisVendorPertanyaanList: u }); }} onUpdateTujuanKunjungan={(u) => { setVendorTujuanList(u); simpanSettings({ bisnisVendorTujuanList: u }); }} onUpdateSatuanMoq={(u) => { setVendorSatuanMoqList(u); simpanSettings({ bisnisVendorSatuanMoqList: u }); }} />
          )
        )}

        {activeTab === "laporan" && (
          <LaporanPekerjaan 
            kegiatanList={brand.kegiatan || []} 
            vendorList={vendorList}
            laporanData={brand.laporanData || {}} 
            onUpdateLaporan={(data) => updateBrandData({ laporanData: data })} 
            prioritasList={prioritasList} 
            sumberList={sumberList} 
            kategoriList={kategoriList}
            brandNama={brand?.nama || ""}
          />
        )}

        {activeTab === "evaluasi" && (
          <EvaluasiPekerjaan kegiatanList={brand.kegiatan || []} laporanData={brand.laporanData || {}} evaluasiData={brand.evaluasiData || {}} vendorList={vendorList} insightData={brand.insightData || []} tujuanKunjunganList={vendorTujuanList} kategoriVendorList={vendorKategoriList} prioritasList={prioritasList} sumberList={sumberList} kategoriList={kategoriList} fieldEvaluasiList={fieldEvaluasiList} periodeEvaluasiList={periodeEvaluasiList} fieldEvaluasiVendorList={fieldEvaluasiVendorList} onUpdateEvaluasi={(data) => updateBrandData({ evaluasiData: data })} onUpdateInsightData={(data) => updateBrandData({ insightData: data })} onUpdateFieldEvaluasi={(u) => { setFieldEvaluasiList(u); simpanSettings({ bisnisFieldEvaluasiList: u }); }} onUpdatePeriodeEvaluasi={(u) => { setPeriodeEvaluasiList(u); simpanSettings({ bisnisPeriodeEvaluasiList: u }); }} onUpdateFieldEvaluasiVendor={(u) => { setFieldEvaluasiVendorList(u); simpanSettings({ bisnisFieldEvaluasiVendorList: u }); }} />
        )}

        {activeTab === "ide" && (
          <DumpIdeas ideList={brand.dumpIdeas || []} onUpdate={(list) => updateBrandData({ dumpIdeas: list })} brandNama={brand.nama} />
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

// app/(dashboard)/dashboard/belajar/[...slug]/page.js
"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import BelajarUpload from "@/components/BelajarUpload";
import KaryaMingguan from "@/components/KaryaMingguan";
import KalenderBelajar from "@/components/KalenderBelajar";
import { DEFAULT_KATEGORI, DEFAULT_KATEGORI_BARU, DEFAULT_TARGET_HARIAN, DEFAULT_TARGET_HARIAN_BARU, WARNA_OPTIONS, findItem, updateItem, addItem, deleteItem, generateId, kategoriPunyaKaryaMingguan, syncLogToMateri, hapusLogDariMateri, getWarnaStyle, getSubKategoriSiblings } from "@/lib/belajarData";
import { isAkunBaru, TEMPLATE_VERSION } from "@/lib/akunBaru";
import { pakaiTemplate, perluTulisTemplate } from "@/lib/templateAkun";
import PageHeader from "@/components/PageHeader";
import { getTanggalHariIniLokal } from "@/lib/tanggalLokal";
import { BookOpen, Home, Pencil, Trash2, ArrowRight, Palette, Folder, Link, FileText, ChevronRight, CheckCircle2 } from "lucide-react";

export default function BelajarDetailPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [kategori, setKategori] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ nama: "" });
  const [activeTab, setActiveTab] = useState("materi");
  const [logHarian, setLogHarian] = useState({});
  const [targetHarian, setTargetHarian] = useState(DEFAULT_TARGET_HARIAN);
  const [showColorPicker, setShowColorPicker] = useState(false);

  const router = useRouter();
  const params = useParams();
  const slug = params?.slug || [];
  const path = Array.isArray(slug) ? slug : [];
  const kunciPath = path.join("/");

  // Pengaman: biar tab nggak mental ke materi pas nambah catatan
  const prevPathRef = useRef("");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) { router.push("/login"); return; }
      setUser(user);
      const docRef = doc(db, "users", user.uid);
      const docSnap = await getDoc(docRef);
      if (!docSnap.exists()) {
        await signOut(auth);
        router.replace("/login");
        return;
      }

      const data = { ...docSnap.data(), _uid: user.uid };
      const akunBaru = isAkunBaru(data);
      const kategoriSekarang = Array.isArray(data.belajar?.kategori)
        ? pakaiTemplate(data, data.belajar.kategori, DEFAULT_KATEGORI, DEFAULT_KATEGORI_BARU)
        : (akunBaru ? DEFAULT_KATEGORI_BARU : DEFAULT_KATEGORI);
      setKategori(kategoriSekarang);

      if (data.belajarLogHarian && typeof data.belajarLogHarian === "object") setLogHarian(data.belajarLogHarian);

      const targetSekarang = data.belajarTargetHarian
        ? pakaiTemplate(data, data.belajarTargetHarian, DEFAULT_TARGET_HARIAN, DEFAULT_TARGET_HARIAN_BARU)
        : (akunBaru ? DEFAULT_TARGET_HARIAN_BARU : DEFAULT_TARGET_HARIAN);
      setTargetHarian(targetSekarang);

      const perluSimpanBelajar =
        !Array.isArray(data.belajar?.kategori) ||
        perluTulisTemplate(data, data.belajar?.kategori, DEFAULT_KATEGORI) ||
        perluTulisTemplate(data, data.belajarTargetHarian, DEFAULT_TARGET_HARIAN);
      if (perluSimpanBelajar) {
        await setDoc(docRef, {
          belajar: { ...(data.belajar || {}), kategori: kategoriSekarang },
          belajarTargetHarian: targetSekarang,
          templateVersion: TEMPLATE_VERSION,
        }, { merge: true });
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [router]);

  // Reset tab saat pindah halaman disengaja (sinkronisasi dengan URL), jadi
  // memang butuh effect, bukan nilai turunan.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const currentPath = kunciPath;
    // Cuma reset tab kalau URL berubah (pindah halaman), bukan pas data kategori berubah
    if (prevPathRef.current !== currentPath) {
      const result = findItem(kategori, path);
      const itm = result?.item || null;
      const lvl = path.length;
      const hasParts = itm?.parts && Array.isArray(itm.parts) && itm.parts.length > 0;
      const hasFitur = itm?.fitur && Array.isArray(itm.fitur) && itm.fitur.length > 0;
      const isGroup = hasParts || hasFitur;
      const isLeaf4 = lvl === 4 && !isGroup;
      const isLeaf5Plus = lvl >= 5 && !isGroup;
      
      if (isLeaf4 || isLeaf5Plus) setActiveTab("hasil-belajar");
      else setActiveTab("materi");
      
      setShowColorPicker(false);
      setShowForm(false);
      prevPathRef.current = currentPath;
    }
    // path dipakai untuk level; kunciPath mewakili isi path yang sama.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kunciPath, kategori]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const simpanKategori = async (newKategori) => {
    setKategori(newKategori);
    if (user?.uid) await setDoc(doc(db, "users", user.uid), { belajar: { kategori: newKategori } }, { merge: true });
  };

  const handleUpdateLog = async (newLogHarian, meta = {}) => {
    const { action, log } = meta || {};
    let newKategori = kategori;
    if ((action === "add" || action === "edit") && log && log.sumber !== "materi" && kategori) {
      newKategori = syncLogToMateri(kategori, log);
    } else if (action === "delete" && log && log.sumber !== "materi" && kategori) {
      newKategori = hapusLogDariMateri(kategori, log);
    }
    setLogHarian(newLogHarian);
    if (newKategori !== kategori) setKategori(newKategori);
    if (user?.uid) await setDoc(doc(db, "users", user.uid), { belajarLogHarian: newLogHarian, belajar: { kategori: newKategori } }, { merge: true });
  };

  const handleUpdateTarget = async (newTarget) => {
    setTargetHarian(newTarget);
    if (user?.uid) await setDoc(doc(db, "users", user.uid), { belajarTargetHarian: newTarget }, { merge: true });
  };

  const result = findItem(kategori, path);
  const item = result?.item || null;
  const level = path.length;
  const kategoriUtama = path[0] || null;
  const subKategoriUtama = path[1] || null;
  const punyaKaryaMingguan = kategoriPunyaKaryaMingguan(kategoriUtama);
  const subKategoriSiblings = getSubKategoriSiblings(kategori, kategoriUtama, subKategoriUtama);

  // Deep link ke kategori custom bisa selesai loading setelah effect path
  // pertama jalan. Validasi tab sekali lagi saat data sudah siap supaya
  // halaman leaf tidak kosong karena activeTab masih "materi".
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (loading || !item) return;
    const hasParts = Array.isArray(item.parts) && item.parts.length > 0;
    const hasFitur = Array.isArray(item.fitur) && item.fitur.length > 0;
    const isGroup = hasParts || hasFitur;
    const isLeaf = (level === 4 || level >= 5) && !isGroup;
    if (isLeaf && activeTab === "materi") setActiveTab("hasil-belajar");
    else if (!isLeaf && activeTab === "hasil-belajar") setActiveTab("materi");
  }, [loading, item, activeTab, level]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const handleTambah = async () => {
    if (!formData.nama.trim() || !item) return;
    const newItem = { id: generateId("item"), nama: formData.nama };
    if (level === 1) newItem.subKategori = [];
    else if (level === 2) newItem.tools = [];
    else if (level === 3) { newItem.fitur = []; if (punyaKaryaMingguan) newItem.karyaMingguan = []; }
    else { newItem.materi = ""; newItem.gdriveUrl = ""; newItem.catatan = ""; }
    await simpanKategori(addItem(kategori, path, newItem));
    setFormData({ nama: "" });
    setShowForm(false);
  };

  const handleHapus = async (itemId, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (!confirm("Hapus item ini? Semua isi di dalamnya akan hilang.")) return;
    await simpanKategori(deleteItem(kategori, [...path, itemId]));
  };

  const handleRename = async (itemId, currentNama, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const newNama = window.prompt("Ganti nama jadi:", (currentNama || "").replace(/^[^\w\s]+\s/, ''));
    if (!newNama || !newNama.trim() || newNama.trim() === currentNama) return;
    await simpanKategori(updateItem(kategori, [...path, itemId], { nama: newNama.trim() }));
  };

  const handleUpdateItem = async (updatedFields) => {
    await simpanKategori(updateItem(kategori, path, updatedFields));
  };

  const handleUpdateWarnaTool = async (warnaId) => {
    await simpanKategori(updateItem(kategori, path, { warna: warnaId }));
    setShowColorPicker(false);
  };

  if (loading) return <div className="p-6">Loading...</div>;

  if (!item) {
    return (
      <div className="card bg-white shadow border border-gray-200 max-w-md mx-auto mt-10">
        <div className="card-body p-8 text-center text-gray-400">
          <BookOpen size={40} className="mx-auto mb-2 opacity-50" />
          <p className="text-sm mb-4">Item tidak ditemukan.</p>
          <button className="btn btn-primary btn-sm" onClick={() => router.push("/dashboard/belajar")}>← Balik ke Belajar</button>
        </div>
      </div>
    );
  }

  const renderBreadcrumb = () => {
    const items = [{ id: null, nama: "Dashboard", path: "/dashboard", icon: <Home size={14} /> }, { id: null, nama: "Belajar", path: "/dashboard/belajar", icon: <BookOpen size={14} /> }];
    let currentPath = "/dashboard/belajar";
    path.forEach((id, idx) => {
      currentPath += `/${id}`;
      const subResult = findItem(kategori, path.slice(0, idx + 1));
      if (subResult?.item) {
        const cleanName = (subResult.item.nama || "").replace(/^[^\w\s]+\s/, '');
        items.push({ id, nama: cleanName, path: currentPath, icon: <Folder size={14} /> });
      }
    });
    return (
      <div className="text-sm breadcrumbs mb-4 text-gray-500" data-html2canvas-ignore="true">
        <ul>
          {items.map((b, idx) => (
            <li key={idx}>
              {idx < items.length - 1 ? (<a onClick={() => router.push(b.path)} className="cursor-pointer flex items-center gap-1 hover:text-primary">{b.icon} {b.nama}</a>) : (<span className="flex items-center gap-1">{b.icon} {b.nama}</span>)}
            </li>
          ))}
        </ul>
      </div>
    );
  };

  const renderList = (items) => {
    const arr = Array.isArray(items) ? items : [];
    if (arr.length === 0) {
      return (
        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-8 text-center text-gray-400">
            <Folder size={40} className="mx-auto mb-2 opacity-50" />
            <p className="text-sm">Belum ada item di sini. Klik &quot;+ Tambah&quot; untuk mulai.</p>
          </div>
        </div>
      );
    }
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {arr.map((sub, idx) => {
          if (!sub) return null;
          const subId = sub.id || `item-${idx}`;
          const subPath = [...path, subId].join("/");
          const cleanSubName = (sub.nama || "").replace(/^[^\w\s]+\s/, '') || "(tanpa nama)";
          return (
            <div key={subId} className="card bg-white shadow border border-gray-200 hover:shadow-lg transition cursor-pointer" onClick={() => router.push(`/dashboard/belajar/${subPath}`)}>
              <div className="card-body p-4">
                <div className="flex justify-between items-start gap-2">
                  <h2 className="card-title text-base text-gray-800 flex-1 flex items-center gap-2"><Folder size={18} className="text-stone-600"/> {cleanSubName}</h2>
                  <div className="flex gap-1 shrink-0" data-html2canvas-ignore="true">
                    <button className="btn btn-ghost btn-xs text-stone-400 hover:text-stone-800" onClick={(e) => handleRename(sub.id, sub.nama, e)} title="Rename"><Pencil size={14} /></button>
                    <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={(e) => handleHapus(sub.id, e)} title="Hapus"><Trash2 size={14} /></button>
                  </div>
                </div>
                <div className="card-actions justify-end mt-2"><span className="text-gray-400 text-xs flex items-center gap-1 hover:text-primary transition">Buka <ArrowRight size={12}/></span></div>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderTabs = (tabs) => (
    <div className="tabs tabs-boxed bg-white shadow border border-gray-200 mb-4 p-1 w-fit" data-html2canvas-ignore="true">
      {tabs.map((t) => (
        <button key={t.id} className={`tab ${activeTab === t.id ? "tab-active bg-stone-800 text-white font-semibold" : "text-gray-600"}`} onClick={() => setActiveTab(t.id)}>
          {t.icon && <span className="mr-2">{t.icon}</span>}
          {t.label}
        </button>
      ))}
    </div>
  );

  const renderContent = () => {
    if (level === 1) {
      return (
        <>
          {renderTabs([{ id: "materi", label: "Materi", icon: <BookOpen size={16}/> }, { id: "kalender", label: "Kalender", icon: <FileText size={16}/> }])}
          {activeTab === "materi" && (
            <>
              <div className="flex justify-between items-center mb-4" data-html2canvas-ignore="true">
                <h2 className="text-lg font-bold text-gray-800">Sub-kategori</h2>
                <button className="btn btn-primary btn-sm" onClick={() => setShowForm(!showForm)}>+ Tambah</button>
              </div>
              {renderList(item.subKategori || [])}
            </>
          )}
          {activeTab === "kalender" && (
            <KalenderBelajar kategoriId={kategoriUtama} subKategoriId="" kategoriData={kategori} logHarian={logHarian} targetHarian={targetHarian} onUpdateLog={handleUpdateLog} onUpdateTarget={handleUpdateTarget} subKategoriSiblings={subKategoriSiblings} onPindahSubKategori={(id) => router.push(`/dashboard/belajar/${kategoriUtama}/${id}`)} />
          )}
        </>
      );
    }

    if (level === 2) {
      return (
        <>
          {renderTabs([{ id: "materi", label: "Materi", icon: <BookOpen size={16}/> }, { id: "kalender", label: "Kalender", icon: <FileText size={16}/> }])}
          {activeTab === "materi" && (
            <>
              <div className="flex justify-between items-center mb-4" data-html2canvas-ignore="true">
                <h2 className="text-lg font-bold text-gray-800">Tools</h2>
                <button className="btn btn-primary btn-sm" onClick={() => setShowForm(!showForm)}>+ Tambah Tool</button>
              </div>
              {renderList(item.tools || [])}
            </>
          )}
          {activeTab === "kalender" && (
            <KalenderBelajar kategoriId={kategoriUtama} subKategoriId={subKategoriUtama} kategoriData={kategori} logHarian={logHarian} targetHarian={targetHarian} onUpdateLog={handleUpdateLog} onUpdateTarget={handleUpdateTarget} subKategoriSiblings={subKategoriSiblings} onPindahSubKategori={(id) => router.push(`/dashboard/belajar/${kategoriUtama}/${id}`)} />
          )}
        </>
      );
    }

    if (level === 3) {
      const warnaTool = item.warna || "gray";
      const style = getWarnaStyle(warnaTool);
      return (
        <>
          {renderTabs([{ id: "materi", label: "Materi", icon: <BookOpen size={16}/> }, { id: "kalender", label: "Kalender", icon: <FileText size={16}/> }])}
          {activeTab === "materi" && (
            <>
              <div className="flex justify-between items-center mb-4 flex-wrap gap-2" data-html2canvas-ignore="true">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-gray-800">Fitur</h2>
                  <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 rounded px-2 py-1">
                    <span className={`w-3 h-3 rounded-full ${style.bg}`} />
                    <span className="text-xs text-gray-500">Warna bar</span>
                    <button className="btn btn-ghost btn-xs text-gray-600" onClick={() => setShowColorPicker(!showColorPicker)} title="Ubah warna tool"><Palette size={14} /></button>
                  </div>
                </div>
                <button className="btn btn-primary btn-sm" onClick={() => setShowForm(!showForm)}>+ Tambah Fitur</button>
              </div>
              {showColorPicker && (
                <div className="card bg-white shadow border border-stone-300 mb-4">
                  <div className="card-body p-4">
                    <p className="text-xs font-semibold text-stone-700 mb-2 flex items-center gap-1"><Palette size={14} /> Pilih Warna untuk Tool &quot;{(item.nama || "").replace(/^[^\w\s]+\s/, '')}&quot;</p>
                    <div className="flex flex-wrap gap-2">
                      {WARNA_OPTIONS.map((w) => (
                        <button key={w.id} className={`w-8 h-8 rounded ${w.bg} border-2 ${warnaTool === w.id ? "border-gray-800 ring-2 ring-gray-400" : "border-white"}`} onClick={() => handleUpdateWarnaTool(w.id)} title={w.label} />
                      ))}
                    </div>
                    <div className="flex justify-end mt-3"><button className="btn btn-ghost btn-xs text-gray-600" onClick={() => setShowColorPicker(false)}>Tutup</button></div>
                  </div>
                </div>
              )}
              {renderList(item.fitur || [])}
              {punyaKaryaMingguan && (
                <div className="mt-6"><KaryaMingguan karyaMingguan={item.karyaMingguan || []} onUpdate={(newKarya) => { handleUpdateItem({ karyaMingguan: newKarya }); }} /></div>
              )}
            </>
          )}
          {activeTab === "kalender" && (
            <KalenderBelajar kategoriId={kategoriUtama} subKategoriId={subKategoriUtama} kategoriData={kategori} logHarian={logHarian} targetHarian={targetHarian} onUpdateLog={handleUpdateLog} onUpdateTarget={handleUpdateTarget} subKategoriSiblings={subKategoriSiblings} onPindahSubKategori={(id) => router.push(`/dashboard/belajar/${kategoriUtama}/${id}`)} />
          )}
        </>
      );
    }

    if (level >= 4) {
      const hasParts = item.parts && Array.isArray(item.parts) && item.parts.length > 0;
      const hasFitur = item.fitur && Array.isArray(item.fitur) && item.fitur.length > 0;
      const isGroup = hasParts || hasFitur;

      if (isGroup) {
        const isParts = hasParts;
        const childrenList = isParts ? item.parts : item.fitur;
        return (
          <>
            {renderTabs([{ id: "materi", label: "Materi", icon: <BookOpen size={16}/> }, { id: "kalender", label: "Kalender", icon: <FileText size={16}/> }])}
            {activeTab === "materi" && (
              <>
                <div className="flex justify-between items-center mb-4" data-html2canvas-ignore="true">
                  <h2 className="text-lg font-bold text-gray-800">{isParts ? "Part" : "Fitur"}</h2>
                  <button className="btn btn-primary btn-sm" onClick={() => setShowForm(!showForm)}>{isParts ? "+ Tambah Part" : "+ Tambah Fitur"}</button>
                </div>
                {renderList(childrenList)}
              </>
            )}
            {activeTab === "kalender" && (
              <KalenderBelajar kategoriId={kategoriUtama} subKategoriId={subKategoriUtama} kategoriData={kategori} logHarian={logHarian} targetHarian={targetHarian} onUpdateLog={handleUpdateLog} onUpdateTarget={handleUpdateTarget} subKategoriSiblings={subKategoriSiblings} onPindahSubKategori={(id) => router.push(`/dashboard/belajar/${kategoriUtama}/${id}`)} />
            )}
          </>
        );
      }

      return (
        <>
          <div className="flex justify-between items-center mb-4 flex-wrap gap-2" data-html2canvas-ignore="true">
            <p className="text-xs text-gray-500 italic">Ini halaman leaf. Mau tambah sub-fitur di sini? Klik tombol →</p>
            <button className="btn btn-outline btn-xs" onClick={() => setShowForm(!showForm)}>+ Tambah Fitur</button>
          </div>
          {renderTabs([{ id: "hasil-belajar", label: "Hasil Belajar", icon: <CheckCircle2 size={16}/> }, { id: "kalender", label: "Kalender", icon: <FileText size={16}/> }])}
          {activeTab === "hasil-belajar" && (
            <BelajarUpload item={item} onUpdate={handleUpdateItem} path={path} kategoriId={kategoriUtama} kategoriData={kategori} logHarian={logHarian} onUpdateLog={handleUpdateLog} today={getTanggalHariIniLokal()} mode="hasil-belajar" />
          )}
          {activeTab === "kalender" && (
            <KalenderBelajar kategoriId={kategoriUtama} subKategoriId={subKategoriUtama} kategoriData={kategori} logHarian={logHarian} targetHarian={targetHarian} onUpdateLog={handleUpdateLog} onUpdateTarget={handleUpdateTarget} subKategoriSiblings={subKategoriSiblings} onPindahSubKategori={(id) => router.push(`/dashboard/belajar/${kategoriUtama}/${id}`)} />
          )}
        </>
      );
    }

    return null;
  };

  const cleanItemName = (item.nama || "").replace(/^[^\w\s]+\s/, '') || "(tanpa nama)";

  return (
    <div className="max-w-6xl mx-auto">
      {renderBreadcrumb()}
      <PageHeader
        icon={BookOpen}
        title={cleanItemName}
        actions={
          level === 3 ? (
            <div className="flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2 py-1">
              <span className={`w-3 h-3 rounded-full ${getWarnaStyle(item.warna || "gray").bg}`} />
              <button className="btn btn-ghost btn-xs text-gray-600" onClick={() => setShowColorPicker(!showColorPicker)}><Palette size={14} /> Warna</button>
            </div>
          ) : null
        }
      />

      {showForm && (
        <div className="card bg-white shadow border border-gray-200 mb-4" data-html2canvas-ignore="true">
          <div className="card-body p-4">
            <p className="text-xs font-semibold text-stone-700 mb-2">Tambah item baru</p>
            <input type="text" className="input input-bordered w-full text-gray-800 bg-white" placeholder="Nama item" value={formData.nama} onChange={(e) => setFormData({ nama: e.target.value })} autoFocus />
            <div className="flex gap-2 mt-3">
              <button className="btn btn-primary btn-sm flex-1" onClick={handleTambah}>Tambah</button>
              <button className="btn btn-ghost btn-sm text-gray-700" onClick={() => setShowForm(false)}>Batal</button>
            </div>
          </div>
        </div>
      )}

      {renderContent()}
    </div>
  );
}
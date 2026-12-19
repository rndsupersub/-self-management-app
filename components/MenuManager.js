// components/MenuManager.js
"use client";
import { useState, useEffect } from "react";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { WARNA_OPTIONS } from "@/lib/belajarData";
import { Settings, List, Eye, Archive, RotateCcw, GripVertical, Lock, Pencil, Trash2, Undo2, Plus, X, Check, UserRound } from "lucide-react";
import ModalPortal from "@/components/ModalPortal";
import { PERAN_PENGGUNA, cariPeran, kategoriPeranSetelahGanti, terapkanPeranKeMenus, templatePekerjaanPeran } from "@/lib/peranPengguna";

function SortableRow({ menu, onRename, onHide, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: menu.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  return (
    <div ref={setNodeRef} style={style} className="flex items-center gap-2 bg-base-200 p-2 rounded">
      <span {...attributes} {...listeners} className="cursor-grab select-none px-1" title="Geser untuk reorder"><GripVertical size={16} /></span>
      <span className="flex-1 text-sm truncate">{menu.label.replace(/^[^\w\s]+\s/, '')}</span>
      {menu.required && <span className="text-xs badge badge-ghost"><Lock size={12} /></span>}
      {menu.type === "custom" && <span className="text-xs badge badge-ghost badge-xs">custom</span>}
      <button className="btn btn-ghost btn-xs" onClick={() => onRename(menu)} title="Rename"><Pencil size={14} /></button>
      {!menu.required && (
        <>
          <button className="btn btn-ghost btn-xs" onClick={() => onHide(menu)} title="Sembunyikan"><Eye size={14} /></button>
          <button className="btn btn-ghost btn-xs text-error" onClick={() => onDelete(menu)} title="Hapus"><Trash2 size={14} /></button>
        </>
      )}
    </div>
  );
}

export default function MenuManager({ menus = [], activities = [], menusCustom = {}, menusManual = [], peran = "", peranTambahan = [], user, onUpdate, onUpdateCustom }) {
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState("aktif");
  const [peranPilihan, setPeranPilihan] = useState("");
  const [peranTambahanPilihan, setPeranTambahanPilihan] = useState(Array.isArray(peranTambahan) ? peranTambahan : []);
  const [menyimpanPeran, setMenyimpanPeran] = useState(false);
  const [errorPeran, setErrorPeran] = useState("");
  // Salinan menu untuk diedit; selama belum diubah, pakai data props.
  const [draftMenus, setLocalMenus] = useState(null);
  const localMenus = draftMenus ?? menus;
  const [arsip, setArsip] = useState([]);
  const [toast, setToast] = useState(null);
  const [customName, setCustomName] = useState("");
  const [customIcon, setCustomIcon] = useState("");
  const [customWarna, setCustomWarna] = useState("gray");
  const [customKaryaMingguan, setCustomKaryaMingguan] = useState(false);

  useEffect(() => {
    if (!user?.uid) return;
    (async () => {
      const { doc, getDoc } = await import("firebase/firestore");
      const { db } = await import("@/lib/firebase");
      const snap = await getDoc(doc(db, "users", user.uid));
      if (snap.exists()) setArsip(snap.data().menusArsip || []);
    })();
  }, [user?.uid]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  async function saveArsip(newArsip) {
    setArsip(newArsip);
    if (!user) return;
    const { doc, setDoc } = await import("firebase/firestore");
    const { db } = await import("@/lib/firebase");
    await setDoc(doc(db, "users", user.uid), { menusArsip: newArsip }, { merge: true });
  }

  async function saveMenusCustom(newMenusCustom) {
    if (onUpdateCustom) onUpdateCustom(newMenusCustom);
  }

  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const handleDragEnd = (e) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIndex = localMenus.findIndex((m) => m.id === active.id);
    const newIndex = localMenus.findIndex((m) => m.id === over.id);
    const before = [...localMenus];
    const newOrder = arrayMove(localMenus, oldIndex, newIndex).map((m, i) => ({ ...m, order: i }));
    setLocalMenus(newOrder);
    onUpdate(newOrder, arsip);
    setToast({ msg: "Urutan menu diubah", undoFn: () => { setLocalMenus(before); onUpdate(before, arsip); } });
  };

  const handleRename = (menu) => {
    const newName = window.prompt("Ganti nama menu jadi:", menu.label.replace(/^[^\w\s]+\s/, ''));
    if (!newName || !newName.trim()) return;
    const before = [...localMenus];
    const updated = localMenus.map((m) => m.id === menu.id ? { ...m, label: newName.trim() } : m);
    setLocalMenus(updated);
    onUpdate(updated, arsip);
    if (menu.type === "custom" && menusCustom[menu.id]) {
      saveMenusCustom({ ...menusCustom, [menu.id]: { ...menusCustom[menu.id], nama: newName.trim() } });
    }
    setToast({ msg: `Menu diganti ke "${newName.trim()}"`, undoFn: () => { setLocalMenus(before); onUpdate(before, arsip); } });
  };

  const handleHide = (menu) => {
    const before = [...localMenus];
    const updated = localMenus.map((m) => m.id === menu.id ? { ...m, visible: false } : m);
    setLocalMenus(updated); onUpdate(updated, arsip);
    setToast({ msg: `Menu disembunyikan`, undoFn: () => { setLocalMenus(before); onUpdate(before, arsip); } });
  };

  const handleShow = (menu) => {
    const updated = localMenus.map((m) => m.id === menu.id ? { ...m, visible: true } : m);
    setLocalMenus(updated); onUpdate(updated, arsip);
  };

  const handleDelete = (menu) => {
    if (!confirm(`Hapus menu "${menu.label}"? Bisa di-restore dari tab Arsip.`)) return;
    const before = [...localMenus]; const beforeArsip = [...arsip]; const beforeCustom = { ...menusCustom };
    const updated = localMenus.filter((m) => m.id !== menu.id);
    const newArsip = [...arsip, { ...menu, deletedAt: new Date().toISOString() }];
    setLocalMenus(updated); saveArsip(newArsip); onUpdate(updated, newArsip);
    if (menu.type === "custom" && menusCustom[menu.id]) {
      const newCustom = { ...menusCustom }; delete newCustom[menu.id]; saveMenusCustom(newCustom);
    }
    setToast({ msg: `Menu dipindah ke Arsip`, undoFn: () => { setLocalMenus(before); saveArsip(beforeArsip); onUpdate(before, beforeArsip); if (menu.type === "custom") saveMenusCustom(beforeCustom); } });
  };

  const handleRestore = (menu) => {
    const newArsip = arsip.filter((m) => m.id !== menu.id);
    const restored = { ...menu, visible: true, order: localMenus.length }; delete restored.deletedAt;
    const updated = [...localMenus, restored];
    setLocalMenus(updated); saveArsip(newArsip); onUpdate(updated, newArsip);
    if (menu.type === "custom" && !menusCustom[menu.id]) {
      saveMenusCustom({ ...menusCustom, [menu.id]: { id: menu.id, nama: menu.label, warna: menu.warna || "gray", subKategori: [], fiturKaryaMingguan: menu.fiturKaryaMingguan || false, createdAt: new Date().toISOString() } });
    }
    setToast({ msg: `Menu dipulihkan` });
  };

  const handleReset = async () => {
    if (!confirm("Reset semua menu ke default?")) return;
    const { DEFAULT_MENUS } = await import("@/lib/defaultData");
    const fresh = DEFAULT_MENUS.map((m) => ({ ...m }));
    setLocalMenus(fresh); onUpdate(fresh, arsip, { resetManual: true }); saveMenusCustom({});
    setToast({ msg: "Menu di-reset ke default" });
  };

  const handleTerapkanPeran = async () => {
    if (!peranPilihan || !user?.uid || menyimpanPeran) return;
    setMenyimpanPeran(true);
    setErrorPeran("");
    const tambahan = peranPilihan === "lainnya" ? peranTambahanPilihan : [];
    const menusBaru = terapkanPeranKeMenus(localMenus, peranPilihan, menusManual, tambahan);
    const { sections, sumberList } = templatePekerjaanPeran(peranPilihan, tambahan);
    try {
      const { doc, getDoc, setDoc } = await import("firebase/firestore");
      const { db } = await import("@/lib/firebase");
      const snap = await getDoc(doc(db, "users", user.uid));
      const dataLama = snap.exists() ? snap.data() : {};
      const kategoriLama = dataLama.kategoriPekerjaanList || dataLama.kategoriKegiatanList || [];
      const kategoriPekerjaanList = kategoriPeranSetelahGanti(
        kategoriLama,
        peran || "",
        Array.isArray(peranTambahan) ? peranTambahan : [],
        peranPilihan,
        tambahan
      );
      await setDoc(
        doc(db, "users", user.uid),
        { peran: peranPilihan, peranDipilih: true, peranTambahan: tambahan, menus: menusBaru, sections, sumberList, kategoriPekerjaanList },
        { merge: true }
      );
      setLocalMenus(menusBaru);
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("menusDiperbarui", {
            detail: { menus: menusBaru, peran: peranPilihan, peranTambahan: tambahan },
          })
        );
      }
      setToast({ msg: "Peran disimpan. Menu bawaan disesuaikan." });
    } catch (err) {
      console.error("[peran] Gagal menyimpan pilihan:", err);
      setErrorPeran("Gagal menyimpan peran. Coba lagi.");
    } finally {
      setMenyimpanPeran(false);
    }
  };

  const handleAddCustom = () => {
    if (!customName.trim()) return;
    const id = `custom_${Date.now()}`;
    const label = customIcon.trim() ? `${customIcon.trim()} ${customName.trim()}` : customName.trim();
    const newMenu = { id, label, type: "custom", required: false, visible: true, order: localMenus.length, warna: customWarna, fiturKaryaMingguan: customKaryaMingguan };
    const updated = [...localMenus, newMenu];
    setLocalMenus(updated); onUpdate(updated, arsip);
    saveMenusCustom({ ...menusCustom, [id]: { id, nama: label, warna: customWarna, subKategori: [], fiturKaryaMingguan: customKaryaMingguan, createdAt: new Date().toISOString() } });
    setCustomName(""); setCustomIcon(""); setCustomWarna("gray"); setCustomKaryaMingguan(false);
    setToast({ msg: `Menu ditambahkan` });
  };

  const aktifMenus = localMenus.filter((m) => m.visible !== false).sort((a, b) => (a.order || 0) - (b.order || 0));
  const hiddenMenus = localMenus.filter((m) => m.visible === false);

  return (
    <>
      <button className="btn btn-ghost btn-sm gap-1 px-2 sm:px-3" onClick={() => { setPeranPilihan(peran || ""); setPeranTambahanPilihan(Array.isArray(peranTambahan) ? peranTambahan : []); setErrorPeran(""); setIsOpen(true); }} title="Kelola Menu">
        <Settings size={16} /> <span className="hidden md:inline">Kelola Menu</span>
      </button>

      {isOpen && (
        <ModalPortal onClose={() => setIsOpen(false)}>
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-4"
            onClick={(e) => { if (e.target === e.currentTarget) setIsOpen(false); }}
          >
            <div
              className="card bg-base-100 my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden"
              role="dialog"
              aria-modal="true"
              aria-label="Kelola Menu"
            >
              <div className="card-body flex min-h-0 flex-col p-4">
                <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
                  <h2 className="card-title flex items-center gap-2"><Settings size={20} /> Kelola Menu</h2>
                  <button className="btn btn-ghost btn-sm" onClick={() => setIsOpen(false)} aria-label="Tutup kelola menu"><X size={18} /></button>
                </div>

              <div className="tabs tabs-boxed mb-3 w-fit max-w-full flex-wrap shrink-0">
                <button className={`tab ${tab === "aktif" ? "tab-active" : ""}`} onClick={() => setTab("aktif")}><List size={14} className="mr-1"/> Aktif ({aktifMenus.length})</button>
                <button className={`tab ${tab === "hidden" ? "tab-active" : ""}`} onClick={() => setTab("hidden")}><Eye size={14} className="mr-1"/> Disembunyikan ({hiddenMenus.length})</button>
                <button className={`tab ${tab === "arsip" ? "tab-active" : ""}`} onClick={() => setTab("arsip")}><Archive size={14} className="mr-1"/> Arsip ({arsip.length})</button>
                <button className={`tab ${tab === "peran" ? "tab-active" : ""}`} onClick={() => setTab("peran")}><UserRound size={14} className="mr-1"/> Peran</button>
                <button className={`tab ${tab === "reset" ? "tab-active" : ""}`} onClick={() => setTab("reset")}><RotateCcw size={14} className="mr-1"/> Reset</button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto space-y-2 pr-1">
                {tab === "aktif" && (
                  <>
                    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                      <SortableContext items={aktifMenus.map((m) => m.id)} strategy={verticalListSortingStrategy}>
                        {aktifMenus.map((m) => <SortableRow key={m.id} menu={m} onRename={handleRename} onHide={handleHide} onDelete={handleDelete} />)}
                      </SortableContext>
                    </DndContext>

                    <div className="border-t border-base-300 pt-3 mt-3">
                      <p className="text-xs font-semibold mb-2 flex items-center gap-1"><Plus size={14}/> Tambah Menu Custom</p>
                      <div className="space-y-2">
                        <div className="flex gap-1">
                          <input type="text" className="input input-bordered input-sm w-14" value={customIcon} onChange={(e) => setCustomIcon(e.target.value)} placeholder="Ikon" />
                          <input type="text" className="input input-bordered input-sm flex-1" value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="Nama menu..." />
                        </div>
                        <div>
                          <label className="text-xs text-gray-600 mb-1 block">Warna bar</label>
                          <div className="flex flex-wrap gap-1">
                            {WARNA_OPTIONS.map((w) => (
                              <button key={w.id} className={`w-6 h-6 rounded ${w.bg} border-2 ${customWarna === w.id ? "border-gray-800 ring-2 ring-gray-400" : "border-white"}`} onClick={() => setCustomWarna(w.id)} title={w.label} />
                            ))}
                          </div>
                        </div>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" className="checkbox checkbox-sm checkbox-primary" checked={customKaryaMingguan} onChange={(e) => setCustomKaryaMingguan(e.target.checked)} />
                          <span className="text-xs text-gray-700">Aktifkan Karya Mingguan</span>
                        </label>
                        <button className="btn btn-primary btn-sm w-full" onClick={handleAddCustom} disabled={!customName.trim()}><Plus size={14} className="mr-1"/> Tambah</button>
                      </div>
                    </div>
                  </>
                )}

                {tab === "hidden" && (hiddenMenus.length === 0 ? <p className="text-xs text-center py-4 text-gray-400">Kosong.</p> : hiddenMenus.map((m) => (
                  <div key={m.id} className="flex items-center gap-2 bg-base-200 p-2 rounded">
                    <span className="flex-1 text-sm truncate">{m.label.replace(/^[^\w\s]+\s/, '')}</span>
                    <button className="btn btn-ghost btn-xs" onClick={() => handleShow(m)}><Undo2 size={14} className="mr-1"/> Tampilkan</button>
                  </div>
                )))}

                {tab === "arsip" && (arsip.length === 0 ? <p className="text-xs text-center py-4 text-gray-400">Kosong.</p> : arsip.map((m) => (
                  <div key={m.id} className="flex items-center gap-2 bg-base-200 p-2 rounded">
                    <span className="flex-1 text-sm truncate">{m.label.replace(/^[^\w\s]+\s/, '')}</span>
                    <button className="btn btn-ghost btn-xs" onClick={() => handleRestore(m)}><Undo2 size={14} className="mr-1"/> Restore</button>
                  </div>
                )))}

                {tab === "peran" && (
                  <div className="space-y-3 py-1">
                    <div>
                      <p className="text-sm font-semibold text-stone-900">Peran Anda</p>
                      <p className="mt-0.5 text-xs text-stone-500">
                        Peran hanya mengatur menu bawaan yang tampil. Menu yang sudah
                        Anda ubah manual tidak ditimpa. Data tidak dihapus.
                      </p>
                      <p className="mt-2 text-xs text-stone-500">
                        Peran sekarang:{" "}
                        <span className="font-medium text-stone-800">
                          {cariPeran(peran)?.label || "Belum dipilih"}
                        </span>
                      </p>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      {PERAN_PENGGUNA.map((item) => {
                        const aktif = peranPilihan === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            aria-pressed={aktif}
                            onClick={() => {
                              setPeranPilihan(item.id);
                              if (item.id !== "lainnya") setPeranTambahanPilihan([]);
                            }}
                            className={`rounded-lg border px-3.5 py-3 text-left transition ${
                              aktif
                                ? "border-stone-900 bg-stone-900 text-white"
                                : "border-stone-200 bg-white text-stone-900 hover:border-stone-400"
                            }`}
                          >
                            <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                              {item.label}
                              {aktif && <Check size={15} />}
                            </span>
                            <span
                              className={`mt-0.5 block text-xs ${
                                aktif ? "text-white/70" : "text-stone-500"
                              }`}
                            >
                              {item.deskripsi}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {peranPilihan === "lainnya" && (
                      <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
                        <p className="text-xs font-semibold text-stone-700">
                          Pilih peran dasar yang ingin digabungkan (opsional)
                        </p>
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          {PERAN_PENGGUNA.filter((p) => p.id !== "lainnya").map((peranItem) => {
                            const aktif = peranTambahanPilihan.includes(peranItem.id);
                            return (
                              <label
                                key={peranItem.id}
                                className="flex items-center gap-2 text-sm text-stone-700"
                              >
                                <input
                                  type="checkbox"
                                  className="checkbox checkbox-sm"
                                  checked={aktif}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setPeranTambahanPilihan((prev) => [...prev, peranItem.id]);
                                    } else {
                                      setPeranTambahanPilihan((prev) =>
                                        prev.filter((id) => id !== peranItem.id)
                                      );
                                    }
                                  }}
                                />
                                {peranItem.label}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {errorPeran && (
                      <p className="text-xs font-medium text-red-700">{errorPeran}</p>
                    )}

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={handleTerapkanPeran}
                        disabled={!peranPilihan || menyimpanPeran || peranPilihan === peran}
                      >
                        {menyimpanPeran ? "Menyimpan..." : "Simpan peran"}
                      </button>
                      <span className="text-xs text-stone-500">
                        {peranPilihan && peranPilihan === peran
                          ? "Peran ini sedang dipakai."
                          : "Menu bawaan menyesuaikan peran baru."}
                      </span>
                    </div>
                  </div>
                )}

                {tab === "reset" && (
                  <div className="text-center py-4">
                    <p className="text-sm mb-2 font-semibold">Reset semua menu?</p>
                    <button className="btn btn-error btn-sm" onClick={handleReset}><RotateCcw size={14} className="mr-1"/> Reset ke Default</button>
                  </div>
                )}
              </div>
            </div>
          </div>
          </div>
        </ModalPortal>
      )}

      {toast && (
        <ModalPortal lockScroll={false}>
          <div className="fixed bottom-4 left-1/2 z-[90] flex -translate-x-1/2 items-center gap-3 rounded-xl bg-stone-900 px-4 py-2 text-xs text-white shadow-lg" role="status">
            <span>{toast.msg}</span>
            {toast.undoFn && (
              <button
                className="rounded-lg bg-white/15 px-2 py-1 font-semibold hover:bg-white/25"
                onClick={() => { toast.undoFn?.(); setToast(null); }}
              >
                Urungkan
              </button>
            )}
          </div>
        </ModalPortal>
      )}
    </>
  );
}
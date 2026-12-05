// components/ViewerManager.js
"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import {
  Building2,
  Copy,
  Crown,
  Eye,
  Link2,
  RefreshCw,
  ShieldCheck,
  Tag,
  Users,
  X,
} from "lucide-react";
import ModalPortal from "@/components/ModalPortal";

export default function ViewerManager({ user }) {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const muat = async () => {
    if (!user?.uid) return;
    setLoading(true);
    setError("");
    try {
      const snap = await getDoc(doc(db, "users", user.uid));
      const isi = snap.data() || {};
      setData({
        nama: isi.nama || isi.displayName || user.displayName || "Pemilik",
        pekerjaan: Array.isArray(isi.pekerjaan) ? isi.pekerjaan : [],
      });
    } catch (err) {
      setError("Gagal memuat daftar PT: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const buka = () => {
    setIsOpen(true);
    muat();
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const linkBos = user?.uid ? `${origin}/viewer/${user.uid}?role=bos` : "";
  const linkTim = user?.uid ? `${origin}/viewer/${user.uid}?role=tim` : "";
  const linkBrand = (ptId, brandId) =>
    user?.uid
      ? `${origin}/viewer/${user.uid}?role=tim&pt=${encodeURIComponent(ptId)}&brand=${encodeURIComponent(brandId)}`
      : "";

  const salin = async (teks, label) => {
    if (!teks) return;
    try {
      await navigator.clipboard.writeText(teks);
      setToast({ type: "success", msg: `Link ${label} disalin.` });
    } catch {
      window.prompt("Salin link ini:", teks);
    }
  };

  const jumlahPT = data?.pekerjaan?.length || 0;

  return (
    <>
      <button className="btn btn-ghost btn-sm gap-1" onClick={buka} title="Bagikan Viewer">
        <Eye size={16} /> <span className="hidden md:inline">Viewer</span>
      </button>

      {isOpen && (
        <ModalPortal onClose={() => setIsOpen(false)}>
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/50 p-2 sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsOpen(false);
            }}
          >
            <div
              className="card my-auto w-full max-w-2xl bg-base-100 max-h-[calc(100dvh-1rem)] overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-label="Bagikan Viewer"
            >
              <div className="card-body p-3 sm:p-4">
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="card-title flex items-center gap-2 text-base sm:text-lg">
                      <Eye size={20} /> Bagikan Viewer
                    </h2>
                    <p className="mt-0.5 text-xs text-stone-500">
                      Tanpa login. Penerima hanya bisa melihat Pekerjaan.
                    </p>
                  </div>
                  <button
                    className="btn btn-ghost btn-sm shrink-0"
                    onClick={() => setIsOpen(false)}
                    aria-label="Tutup viewer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="alert alert-info mb-3 py-2 text-xs">
                  <ShieldCheck size={15} className="shrink-0" />
                  <span>
                    Link ini read-only: tidak ada tombol edit, hapus, atau ubah status. Siapa pun yang punya link bisa melihat, jadi bagikan dengan hati-hati.
                  </span>
                </div>

                {error && <p className="mb-2 text-xs text-error">{error}</p>}

                <div className="space-y-3">
                  <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-100 text-amber-700">
                        <Crown size={16} />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-stone-800">Link Bos</p>
                        <p className="text-[11px] text-stone-500">Semua PT, semua brand, semua kegiatan.</p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        readOnly
                        value={linkBos}
                        className="input input-bordered input-sm w-full flex-1 bg-white text-xs text-stone-600"
                        onFocus={(e) => e.target.select()}
                      />
                      <button className="btn btn-sm btn-outline text-stone-700" onClick={() => salin(linkBos, "Bos")}>
                        <Copy size={14} /> Salin
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="grid h-8 w-8 place-items-center rounded-lg bg-sky-100 text-sky-700">
                        <Users size={16} />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-stone-800">Link Tim</p>
                        <p className="text-[11px] text-stone-500">Penerima memilih brand setelah masuk.</p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        readOnly
                        value={linkTim}
                        className="input input-bordered input-sm w-full flex-1 bg-white text-xs text-stone-600"
                        onFocus={(e) => e.target.select()}
                      />
                      <button className="btn btn-sm btn-outline text-stone-700" onClick={() => salin(linkTim, "Tim")}>
                        <Copy size={14} /> Salin
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-stone-200 bg-white p-3">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Link2 size={16} className="text-stone-500" />
                        <div>
                          <p className="text-sm font-bold text-stone-800">Link Tim per Brand</p>
                          <p className="text-[11px] text-stone-500">Langsung membuka brand tertentu, tanpa pilihan brand lain.</p>
                        </div>
                      </div>
                      <button className="btn btn-ghost btn-xs text-stone-500" onClick={muat} disabled={loading}>
                        <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Muat ulang
                      </button>
                    </div>

                    {loading ? (
                      <div className="py-6 text-center text-xs text-stone-400">
                        <span className="loading loading-spinner loading-sm" />
                        <p className="mt-2">Memuat PT dan brand...</p>
                      </div>
                    ) : jumlahPT === 0 ? (
                      <div className="rounded-lg border border-dashed border-stone-300 py-6 text-center text-xs italic text-stone-400">
                        Belum ada PT/brand. Tambah PT dulu supaya link tim bisa dibuat.
                      </div>
                    ) : (
                      <div className="max-h-[38vh] space-y-2 overflow-y-auto pr-1">
                        {data.pekerjaan.map((pt) => (
                          <div key={pt.id} className="rounded-lg border border-stone-200 bg-stone-50 p-2.5">
                            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-800">
                              <Building2 size={13} className="text-stone-500" /> {pt.nama}
                            </p>
                            {(!pt.brands || pt.brands.length === 0) ? (
                              <p className="text-[11px] italic text-stone-400">Belum ada brand.</p>
                            ) : (
                              <div className="space-y-1.5">
                                {pt.brands.map((brand) => (
                                  <div key={brand.id} className="flex flex-wrap items-center gap-2 rounded-md border border-stone-200 bg-white px-2 py-1.5">
                                    <Tag size={12} className="shrink-0 text-stone-400" />
                                    <span className="min-w-0 flex-1 truncate text-xs text-stone-700">{brand.nama}</span>
                                    <button
                                      type="button"
                                      className="btn btn-ghost btn-xs text-stone-600"
                                      onClick={() => salin(linkBrand(pt.id, brand.id), `Tim · ${brand.nama}`)}
                                    >
                                      <Copy size={12} /> Salin link
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <p className="mt-3 text-[10px] leading-relaxed text-stone-400">
                  Kalau PT atau brand bertambah, link Bos dan link Tim otomatis menampilkan data terbaru. Link per brand tetap mengarah ke brand itu.
                </p>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {toast && (
        <ModalPortal lockScroll={false}>
          <div
            className={`fixed bottom-4 left-1/2 z-[90] -translate-x-1/2 rounded px-4 py-2 text-sm shadow-lg ${
              toast.type === "success" ? "bg-success text-success-content" : "bg-error text-error-content"
            }`}
            role="status"
          >
            {toast.msg}
          </div>
        </ModalPortal>
      )}
    </>
  );
}

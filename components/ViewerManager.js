// components/ViewerManager.js
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Building2,
  Copy,
  Crown,
  Eye,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import ModalPortal from "@/components/ModalPortal";
import { ambilKodeViewer } from "@/lib/viewerKode";

export default function ViewerManager() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [scopes, setScopes] = useState([]);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const muat = async () => {
    setLoading(true);
    setError("");
    try {
      const json = await ambilKodeViewer();
      setScopes(Array.isArray(json.scopes) ? json.scopes : []);
    } catch (err) {
      setError(err?.message || "Gagal memuat kode viewer.");
    } finally {
      setLoading(false);
    }
  };

  const buka = () => {
    setIsOpen(true);
    muat();
  };

  const salin = async (kode, label) => {
    try {
      await navigator.clipboard.writeText(String(kode));
      setToast({ type: "success", msg: `Kode ${label} disalin: ${kode}` });
    } catch {
      window.prompt(`Kode ${label}:`, String(kode));
    }
  };

  const bos = scopes.filter((scope) => scope.role === "bos");
  const tim = scopes.filter((scope) => scope.role === "tim");
  const bisnis = scopes.filter((scope) => scope.role === "bisnis");

  const grupTim = [];
  tim.forEach((scope) => {
    let grup = grupTim.find((item) => item.ptId === scope.ptId);
    if (!grup) {
      grup = { ptId: scope.ptId, ptNama: scope.ptNama, items: [] };
      grupTim.push(grup);
    }
    grup.items.push(scope);
  });

  const barisKode = (scope) => (
    <div
      key={scope.key}
      className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 bg-white p-2.5"
    >
      <span className="min-w-0 flex-1 truncate text-xs font-semibold text-stone-700">
        {scope.label}
      </span>
      <span className="badge badge-lg border border-stone-300 bg-stone-100 font-mono text-base font-bold text-stone-900">
        {scope.kode}
      </span>
      <button
        type="button"
        className="btn btn-ghost btn-xs text-stone-600"
        onClick={() => salin(scope.kode, scope.label)}
        title="Salin kode"
      >
        <Copy size={13} /> Salin
      </button>
    </div>
  );

  return (
    <>
      <button className="btn btn-ghost btn-sm gap-1" onClick={buka} title="Kode Viewer">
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
              className="card my-auto max-h-[calc(100dvh-1rem)] w-full max-w-2xl overflow-y-auto bg-base-100"
              role="dialog"
              aria-modal="true"
              aria-label="Kode Viewer"
            >
              <div className="card-body p-3 sm:p-4">
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="card-title flex items-center gap-2 text-base sm:text-lg">
                      <Eye size={20} /> Kode Viewer
                    </h2>
                    <p className="mt-0.5 text-xs text-stone-500">
                      Bagikan kode sesuai bagiannya. Penerima hanya bisa melihat.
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
                    Kode dibuat otomatis dan berurutan: PT pertama 0, brand berikutnya 1, 2, dst.
                    Bisnis ikut urutan. Kode Bos PT hanya membuka PT itu, bukan PT lain atau Bisnis.
                  </span>
                </div>

                {error && <p className="mb-2 text-xs text-error">{error}</p>}

                {loading && scopes.length === 0 ? (
                  <div className="py-8 text-center text-xs text-stone-400">
                    <span className="loading loading-spinner loading-sm" />
                    <p className="mt-2">Menyiapkan kode viewer...</p>
                  </div>
                ) : scopes.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-stone-300 px-3 py-6 text-center text-xs italic text-stone-400">
                    Belum ada PT, brand, atau Bisnis. Tambah data dulu supaya kode viewer dibuat.
                  </p>
                ) : (
                  <div className="max-h-[58vh] space-y-3 overflow-y-auto pr-1">
                    <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                      <div className="mb-2 flex items-center gap-2">
                        <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-100 text-amber-700">
                          <Crown size={16} />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-stone-800">Bos PT</p>
                          <p className="text-[11px] text-stone-500">
                            Satu kode untuk satu PT. Semua brand di PT itu ikut, tapi Bisnis dan PT
                            lain tidak.
                          </p>
                        </div>
                      </div>
                      {bos.length === 0 ? (
                        <p className="text-xs italic text-stone-400">Belum ada PT.</p>
                      ) : (
                        <div className="space-y-1.5">{bos.map(barisKode)}</div>
                      )}
                    </div>

                    <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3">
                      <div className="mb-2 flex items-center gap-2">
                        <span className="grid h-8 w-8 place-items-center rounded-lg bg-sky-100 text-sky-700">
                          <Users size={16} />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-stone-800">Tim Brand Pekerjaan</p>
                          <p className="text-[11px] text-stone-500">
                            Satu kode untuk satu brand. Brand lain dan Bisnis tidak ikut terbuka.
                          </p>
                        </div>
                      </div>
                      {grupTim.length === 0 ? (
                        <p className="text-xs italic text-stone-400">Belum ada brand Pekerjaan.</p>
                      ) : (
                        <div className="space-y-2">
                          {grupTim.map((grup) => (
                            <div
                              key={grup.ptId}
                              className="rounded-lg border border-stone-200 bg-white p-2"
                            >
                              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-800">
                                <Building2 size={13} className="text-stone-500" /> {grup.ptNama}
                              </p>
                              <div className="space-y-1.5">{grup.items.map(barisKode)}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                      <div className="mb-2 flex items-center gap-2">
                        <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
                          <Briefcase size={16} />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-stone-800">Rekan Bisnis</p>
                          <p className="text-[11px] text-stone-500">
                            Khusus brand Bisnis. Kode baru otomatis dibuat kalau ada Bisnis baru.
                          </p>
                        </div>
                      </div>
                      {bisnis.length === 0 ? (
                        <p className="text-xs italic text-stone-400">Belum ada brand Bisnis.</p>
                      ) : (
                        <div className="space-y-1.5">{bisnis.map(barisKode)}</div>
                      )}
                    </div>

                    <div className="flex items-start gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-[11px] text-stone-500">
                      <KeyRound size={14} className="mt-0.5 shrink-0" />
                      <span>
                        Kode sederhana ini untuk kenyamanan viewer. Jangan tempel kode Bos di tempat
                        umum. Kalau ada PT/brand baru, kode lama tetap berlaku dan yang baru dapat
                        nomor berikutnya.
                      </span>
                    </div>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-3">
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs text-stone-500"
                    onClick={muat}
                    disabled={loading}
                  >
                    <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Muat ulang kode
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm text-stone-700"
                    onClick={() => router.push("/viewer")}
                  >
                    <Eye size={14} /> Buka halaman viewer
                  </button>
                </div>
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

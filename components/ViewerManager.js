// components/ViewerManager.js
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import {
  Briefcase,
  Building2,
  Copy,
  Crown,
  Eye,
  Link2,
  RefreshCw,
  ShieldCheck,
  Tag,
  Trash2,
  Users,
  X,
} from "lucide-react";
import ModalPortal from "@/components/ModalPortal";
import {
  ambilLinkViewer,
  buatLinkViewer,
  hapusLinkViewer,
  urlLinkViewer,
} from "@/lib/viewerAkses";

export default function ViewerManager({ user }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [links, setLinks] = useState([]);
  const [sibuk, setSibuk] = useState("");
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const segarkanLink = async () => {
    const json = await ambilLinkViewer();
    setLinks(Array.isArray(json.links) ? json.links : []);
  };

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
        bisnis: Array.isArray(isi.bisnisBrands) ? isi.bisnisBrands : [],
      });
      try {
        await segarkanLink();
      } catch (errLink) {
        setError("Gagal memuat link viewer: " + errLink.message);
      }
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

  const salinTeks = async (teks, label, senyap = false) => {
    if (!teks) return;
    try {
      await navigator.clipboard.writeText(teks);
      setToast({
        type: "success",
        msg: senyap ? `Link ${label} dibuat dan disalin.` : `Link ${label} disalin.`,
      });
    } catch {
      window.prompt(`Salin link ${label} ini:`, teks);
    }
  };

  const buatLink = async (spec, label, kunci) => {
    if (!user?.uid) return;
    setSibuk(kunci);
    setError("");
    try {
      const json = await buatLinkViewer(spec);
      await segarkanLink();
      await salinTeks(urlLinkViewer(user.uid, json.link.id), label, true);
    } catch (err) {
      setError(err?.message || "Gagal membuat link viewer.");
    } finally {
      setSibuk("");
    }
  };

  const gantiLink = async (spec, linkLama, label, kunci) => {
    if (!linkLama) {
      await buatLink(spec, label, kunci);
      return;
    }
    if (!confirm(`Ganti link ${label}? Link lama langsung tidak berlaku.`)) return;
    setSibuk(kunci);
    setError("");
    try {
      await hapusLinkViewer(linkLama.id);
      const json = await buatLinkViewer(spec);
      await segarkanLink();
      await salinTeks(urlLinkViewer(user.uid, json.link.id), label, true);
    } catch (err) {
      setError(err?.message || "Gagal mengganti link viewer.");
    } finally {
      setSibuk("");
    }
  };

  const cabutLink = async (link, label, kunci) => {
    if (!link) return;
    if (!confirm(`Cabut link ${label}? Siapa pun yang punya link ini tidak bisa membukanya lagi.`)) return;
    setSibuk(kunci);
    setError("");
    try {
      await hapusLinkViewer(link.id);
      await segarkanLink();
      setToast({ type: "success", msg: `Link ${label} dicabut.` });
    } catch (err) {
      setError(err?.message || "Gagal mencabut link viewer.");
    } finally {
      setSibuk("");
    }
  };

  const aksiLink = ({ link, spec, label, kunci }) => {
    const sibukDiSini = sibuk === kunci;
    if (!link) {
      return (
        <button
          type="button"
          className="btn btn-outline btn-sm w-full shrink-0 text-stone-700 sm:w-auto"
          onClick={() => buatLink(spec, label, kunci)}
          disabled={Boolean(sibuk)}
        >
          {sibukDiSini ? <span className="loading loading-spinner loading-xs" /> : <Link2 size={14} />}
          Buat link
        </button>
      );
    }

    const url = urlLinkViewer(user.uid, link.id);
    return (
      <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
        <input
          readOnly
          value={url}
          className="input input-bordered input-sm w-full flex-1 bg-white text-[11px] text-stone-600"
          onFocus={(e) => e.target.select()}
        />
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            className="btn btn-sm btn-outline text-stone-700"
            onClick={() => salinTeks(url, label)}
            title="Salin link"
          >
            <Copy size={14} /> Salin
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm text-stone-500"
            onClick={() => gantiLink(spec, link, label, kunci)}
            disabled={Boolean(sibuk)}
            title="Ganti link (link lama tidak berlaku)"
          >
            {sibukDiSini ? <span className="loading loading-spinner loading-xs" /> : <RefreshCw size={14} />}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm text-stone-400 hover:text-error"
            onClick={() => cabutLink(link, label, kunci)}
            disabled={Boolean(sibuk)}
            title="Cabut link"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    );
  };

  const cariLink = ({ role, scope, modul = "", ptId = "", brandId = "" }) =>
    links.find(
      (link) =>
        link.role === role &&
        link.scope === scope &&
        (link.modul || "") === modul &&
        (link.ptId || "") === ptId &&
        (link.brandId || "") === brandId
    );

  const linkBos = cariLink({ role: "bos", scope: "workspace" });
  const jumlahPT = data?.pekerjaan?.length || 0;
  const jumlahBisnis = data?.bisnis?.length || 0;
  const adaBrand = jumlahPT > 0 || jumlahBisnis > 0;

  // Link yang PT/brand-nya sudah dihapus tetap bisa dicabut dari sini.
  const idTerpakai = new Set(linkBos ? [linkBos.id] : []);
  (data?.pekerjaan || []).forEach((pt) => {
    const linkPT = cariLink({ role: "tim", scope: "pt", ptId: pt.id });
    if (linkPT) idTerpakai.add(linkPT.id);
    (pt.brands || []).forEach((brand) => {
      const linkBrand = cariLink({
        role: "tim",
        scope: "brand",
        modul: "pekerjaan",
        ptId: pt.id,
        brandId: brand.id,
      });
      if (linkBrand) idTerpakai.add(linkBrand.id);
    });
  });
  (data?.bisnis || []).forEach((brand) => {
    const linkBrand = cariLink({
      role: "tim",
      scope: "brand",
      modul: "bisnis",
      brandId: brand.id,
    });
    if (linkBrand) idTerpakai.add(linkBrand.id);
  });
  const linkLain = links.filter((link) => !idTerpakai.has(link.id));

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
              className="card my-auto max-h-[calc(100dvh-1rem)] w-full max-w-2xl overflow-y-auto bg-base-100"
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
                      Penerima hanya bisa melihat Pekerjaan dan Bisnis. Tidak perlu login.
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
                    Link viewer memakai token rahasia. Peran dan batas PT/brand ditentukan oleh link, bukan
                    oleh query yang bisa diubah orang lain. Jangan bagikan link Bos ke tim.
                  </span>
                </div>

                {error && <p className="mb-2 text-xs text-error">{error}</p>}

                {loading && !data ? (
                  <div className="py-8 text-center text-xs text-stone-400">
                    <span className="loading loading-spinner loading-sm" />
                    <p className="mt-2">Memuat PT, brand, dan link viewer...</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                      <div className="mb-2 flex items-center gap-2">
                        <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-100 text-amber-700">
                          <Crown size={16} />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-stone-800">Link Bos</p>
                          <p className="text-[11px] text-stone-500">
                            Semua PT, semua brand, dan semua kegiatan. PT/brand baru otomatis ikut.
                          </p>
                        </div>
                      </div>
                      {aksiLink({
                        link: linkBos,
                        spec: { role: "bos", scope: "workspace" },
                        label: "Bos",
                        kunci: "bos",
                      })}
                    </div>

                    <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3">
                      <div className="mb-2 flex items-center gap-2">
                        <span className="grid h-8 w-8 place-items-center rounded-lg bg-sky-100 text-sky-700">
                          <Users size={16} />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-stone-800">Link Tim per PT</p>
                          <p className="text-[11px] text-stone-500">
                            Melihat semua brand dalam satu PT. Brand baru di PT itu otomatis ikut.
                          </p>
                        </div>
                      </div>

                      {!data?.pekerjaan?.length ? (
                        <p className="rounded-lg border border-dashed border-stone-300 py-4 text-center text-xs italic text-stone-400">
                          Belum ada PT di Pekerjaan.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {data.pekerjaan.map((pt) => {
                            const kunci = `pt:${pt.id}`;
                            const linkPT = cariLink({ role: "tim", scope: "pt", ptId: pt.id });
                            return (
                              <div key={pt.id} className="rounded-lg border border-stone-200 bg-white p-2.5">
                                <p className="mb-1.5 flex min-w-0 items-center gap-1.5 text-xs font-bold text-stone-800">
                                  <Building2 size={13} className="shrink-0 text-stone-500" />
                                  <span className="truncate">{pt.nama}</span>
                                </p>
                                {aksiLink({
                                  link: linkPT,
                                  spec: { role: "tim", scope: "pt", ptId: pt.id },
                                  label: `Tim · ${pt.nama}`,
                                  kunci,
                                })}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-stone-200 bg-white p-3">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Link2 size={16} className="text-stone-500" />
                          <div>
                            <p className="text-sm font-bold text-stone-800">Link Tim per Brand</p>
                            <p className="text-[11px] text-stone-500">
                              Hanya membuka satu brand tertentu di Pekerjaan atau Bisnis.
                            </p>
                          </div>
                        </div>
                        <button className="btn btn-ghost btn-xs text-stone-500" onClick={muat} disabled={loading}>
                          <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Muat ulang
                        </button>
                      </div>

                      {!adaBrand ? (
                        <div className="rounded-lg border border-dashed border-stone-300 py-6 text-center text-xs italic text-stone-400">
                          Belum ada brand. Tambah PT/brand dulu supaya link tim bisa dibuat.
                        </div>
                      ) : (
                        <div className="max-h-[38vh] space-y-3 overflow-y-auto pr-1">
                          {data?.pekerjaan?.length > 0 && (
                            <div>
                              <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-stone-500">
                                <Building2 size={12} /> Pekerjaan
                              </p>
                              <div className="space-y-2">
                                {data.pekerjaan.map((pt) => (
                                  <div key={pt.id} className="rounded-lg border border-stone-200 bg-stone-50 p-2.5">
                                    <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-800">
                                      <Building2 size={13} className="text-stone-500" /> {pt.nama}
                                    </p>
                                    {!pt.brands?.length ? (
                                      <p className="text-[11px] italic text-stone-400">Belum ada brand.</p>
                                    ) : (
                                      <div className="space-y-1.5">
                                        {pt.brands.map((brand) => {
                                          const kunci = `brand:pekerjaan:${pt.id}:${brand.id}`;
                                          const linkBrand = cariLink({
                                            role: "tim",
                                            scope: "brand",
                                            modul: "pekerjaan",
                                            ptId: pt.id,
                                            brandId: brand.id,
                                          });
                                          return (
                                            <div
                                              key={brand.id}
                                              className="rounded-md border border-stone-200 bg-white p-2"
                                            >
                                              <p className="mb-1.5 flex min-w-0 items-center gap-1.5 text-xs text-stone-700">
                                                <Tag size={12} className="shrink-0 text-stone-400" />
                                                <span className="truncate">{brand.nama}</span>
                                              </p>
                                              {aksiLink({
                                                link: linkBrand,
                                                spec: {
                                                  role: "tim",
                                                  scope: "brand",
                                                  modul: "pekerjaan",
                                                  ptId: pt.id,
                                                  brandId: brand.id,
                                                },
                                                label: `Tim · ${pt.nama} · ${brand.nama}`,
                                                kunci,
                                              })}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {data?.bisnis?.length > 0 && (
                            <div>
                              <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-stone-500">
                                <Briefcase size={12} /> Bisnis
                              </p>
                              <div className="space-y-1.5">
                                {data.bisnis.map((brand) => {
                                  const kunci = `brand:bisnis:${brand.id}`;
                                  const linkBrand = cariLink({
                                    role: "tim",
                                    scope: "brand",
                                    modul: "bisnis",
                                    brandId: brand.id,
                                  });
                                  return (
                                    <div
                                      key={brand.id}
                                      className="rounded-md border border-stone-200 bg-white p-2"
                                    >
                                      <p className="mb-1.5 flex min-w-0 items-center gap-1.5 text-xs text-stone-700">
                                        <Tag size={12} className="shrink-0 text-stone-400" />
                                        <span className="truncate">{brand.nama}</span>
                                      </p>
                                      {aksiLink({
                                        link: linkBrand,
                                        spec: {
                                          role: "tim",
                                          scope: "brand",
                                          modul: "bisnis",
                                          brandId: brand.id,
                                        },
                                        label: `Tim · Bisnis · ${brand.nama}`,
                                        kunci,
                                      })}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {linkLain.length > 0 && (
                      <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                        <p className="mb-2 text-xs font-bold text-stone-700">Link lain / lama</p>
                        <div className="space-y-1.5">
                          {linkLain.map((link) => (
                            <div
                              key={link.id}
                              className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 bg-white px-2.5 py-2"
                            >
                              <span className="min-w-0 flex-1 truncate text-xs text-stone-600">
                                {link.label || "Link viewer"}
                              </span>
                              <button
                                type="button"
                                className="btn btn-ghost btn-xs text-stone-400 hover:text-error"
                                onClick={() => cabutLink(link, link.label || "viewer", `lain:${link.id}`)}
                                disabled={Boolean(sibuk)}
                                title="Cabut link"
                              >
                                <Trash2 size={13} /> Cabut
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-3">
                  <p className="max-w-xl text-[10px] leading-relaxed text-stone-400">
                    Kalau PT atau brand bertambah, link Bos dan link Tim per PT otomatis menampilkan data
                    terbaru. Link per brand tetap mengarah ke brand itu. Cabut link kalau sudah tidak dipakai.
                  </p>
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

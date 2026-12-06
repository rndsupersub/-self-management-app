// app/(viewer)/viewer/page.js
"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import {
  ArrowRight,
  Briefcase,
  Building2,
  Crown,
  Eye,
  KeyRound,
  LayoutDashboard,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { ambilHubViewer } from "@/lib/viewerKode";

const PERAN = {
  bos: {
    label: "Bos PT",
    judul: "Masuk sebagai Bos PT",
    deskripsi: "Melihat satu PT saja: semua brand di PT itu. Tidak bisa melihat PT lain atau Bisnis.",
    ikon: Crown,
    warna: "amber",
  },
  tim: {
    label: "Tim Brand",
    judul: "Masuk sebagai Tim Brand",
    deskripsi: "Melihat satu brand Pekerjaan saja. Brand lain dan Bisnis tidak ikut terbuka.",
    ikon: Users,
    warna: "sky",
  },
  bisnis: {
    label: "Rekan Bisnis",
    judul: "Masuk sebagai Rekan Bisnis",
    deskripsi: "Melihat satu brand Bisnis saja, khusus untuk rekan bisnis.",
    ikon: Briefcase,
    warna: "emerald",
  },
};

function ViewerLandingInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const ownerParam = searchParams.get("owner") || "";
  const roleParam = searchParams.get("role") || "";
  const role = PERAN[roleParam] ? roleParam : "";

  const [owners, setOwners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [akunLogin, setAkunLogin] = useState(null);

  const muat = async () => {
    setLoading(true);
    setError("");
    try {
      const json = await ambilHubViewer();
      setOwners(Array.isArray(json.owners) ? json.owners : []);
    } catch (err) {
      setError(err?.message || "Gagal memuat daftar workspace.");
    } finally {
      setLoading(false);
    }
  };

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    muat();
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setAkunLogin(null);
        return;
      }
      try {
        const snap = await getDoc(doc(db, "users", user.uid));
        setAkunLogin(
          snap.exists()
            ? { nama: snap.data().nama || user.displayName || user.email || "Pemilik" }
            : null
        );
      } catch (err) {
        setAkunLogin(null);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!ownerParam) return;
    router.replace(`/viewer/${encodeURIComponent(ownerParam)}`);
  }, [ownerParam, router]);

  const ownersTampil = useMemo(() => {
    if (!role) return [];
    if (role === "bisnis") return owners.filter((owner) => owner.jumlahBisnis > 0);
    if (role === "tim") {
      return owners.filter(
        (owner) => owner.jumlahPT > 0 && owner.jumlahBrandPekerjaan > 0
      );
    }
    return owners.filter((owner) => owner.jumlahPT > 0);
  }, [owners, role]);

  const pilihPeran = (peran) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("role", peran);
    next.delete("owner");
    router.replace(`/viewer?${next.toString()}`, { scroll: false });
  };

  const bukaWorkspace = (ownerUid) => {
    if (!role) return;
    router.push(`/viewer/${encodeURIComponent(ownerUid)}?role=${role}`);
  };

  if (ownerParam) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center py-16 text-center">
        <span className="loading loading-spinner loading-md" />
        <p className="mt-3 text-sm text-stone-500">Membuka viewer...</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="card border border-stone-200 bg-white shadow-sm">
        <div className="card-body p-4 sm:p-6">
          <div className="mb-4 flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-stone-900 text-white">
              <Eye size={20} />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-stone-900 sm:text-xl">Viewer Pekerjaan &amp; Bisnis</h1>
              <p className="mt-1 text-xs leading-relaxed text-stone-500 sm:text-sm">
                Pilih peran, pilih workspace, lalu masukkan kode viewer dari pemilik.
                Kode hanya membuka bagian yang memang dibagikan.
              </p>
            </div>
          </div>

          {akunLogin && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2">
              <p className="text-xs text-emerald-900">
                Login sebagai <b>{akunLogin.nama}</b>. Ini viewer publik, bukan workspace Anda.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-xs gap-1"
                onClick={() => router.push("/dashboard")}
              >
                <LayoutDashboard size={13} /> Buka Dashboard
              </button>
            </div>
          )}

          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-stone-400">
              Langkah 1
            </p>
            <h2 className="mb-2 text-sm font-bold text-stone-800">Pilih peran</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {Object.entries(PERAN).map(([id, info]) => {
                const Ikon = info.ikon;
                const aktif = role === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => pilihPeran(id)}
                    className={`card text-left transition ${
                      aktif
                        ? "border-2 border-stone-700 bg-stone-100"
                        : "border border-stone-200 bg-stone-50 hover:border-stone-400 hover:bg-white"
                    }`}
                  >
                    <div className="card-body p-3.5">
                      <span
                        className={`mb-2 grid h-9 w-9 place-items-center rounded-xl ${
                          info.warna === "amber"
                            ? "bg-amber-100 text-amber-700"
                            : info.warna === "sky"
                              ? "bg-sky-100 text-sky-700"
                              : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        <Ikon size={18} />
                      </span>
                      <h3 className="text-sm font-bold text-stone-900">{info.judul}</h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-stone-500">
                        {info.deskripsi}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {role && (
            <div className="mt-5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-400">
                    Langkah 2
                  </p>
                  <h2 className="text-sm font-bold text-stone-800">Pilih workspace</h2>
                  <p className="text-[11px] text-stone-500">
                    Kamu masuk sebagai {PERAN[role].label}. Pilih workspace milik siapa yang mau dilihat.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs text-stone-500"
                  onClick={muat}
                  disabled={loading}
                >
                  <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Muat ulang
                </button>
              </div>

              {loading && owners.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-300 py-8 text-center text-xs text-stone-400">
                  <span className="loading loading-spinner loading-sm" />
                  <p className="mt-2">Memuat workspace...</p>
                </div>
              ) : error && owners.length === 0 ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-error">
                  {error}
                </div>
              ) : ownersTampil.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-4 text-center">
                  <p className="text-sm font-semibold text-stone-700">Belum ada workspace untuk peran ini</p>
                  <p className="mt-1 text-xs text-stone-500">
                    {role === "bisnis"
                      ? "Belum ada brand Bisnis yang bisa dibagikan ke rekan bisnis."
                      : role === "tim"
                        ? "Belum ada brand Pekerjaan yang bisa dibagikan ke tim."
                        : "Belum ada PT yang bisa dibagikan ke Bos PT."}
                  </p>
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {ownersTampil.map((owner) => (
                    <button
                      key={owner.uid}
                      type="button"
                      onClick={() => bukaWorkspace(owner.uid)}
                      className="card border border-stone-200 bg-white text-left transition hover:border-stone-400 hover:bg-stone-50"
                    >
                      <div className="card-body flex-row items-center gap-3 p-3.5">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-stone-200 text-stone-700">
                          {role === "bisnis" ? <Briefcase size={18} /> : <Building2 size={18} />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-stone-900">{owner.nama}</p>
                          <p className="mt-0.5 flex flex-wrap gap-x-2 text-[10px] text-stone-500">
                            {role === "bisnis" ? (
                              <span>{owner.jumlahBisnis} brand Bisnis</span>
                            ) : role === "tim" ? (
                              <span>{owner.jumlahBrandPekerjaan} brand Pekerjaan</span>
                            ) : (
                              <>
                                <span>{owner.jumlahPT} PT</span>
                                <span>{owner.jumlahBrandPekerjaan} brand</span>
                                <span>{owner.jumlahKegiatan} kegiatan</span>
                              </>
                            )}
                          </p>
                        </div>
                        <ArrowRight size={15} className="shrink-0 text-stone-400" />
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {role && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-[11px] text-stone-500">
                  <KeyRound size={14} className="mt-0.5 shrink-0 text-stone-500" />
                  <span>
                    Setelah memilih PT/brand, masukkan kode viewer. Kode diberikan pemilik workspace
                    dan hanya berlaku untuk bagian itu.
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-stone-400">
        <span className="flex items-center gap-1">
          <ShieldCheck size={12} /> Viewer hanya bisa melihat. Tidak ada edit, hapus, atau ubah status.
        </span>
        <button className="link link-hover text-stone-600" onClick={() => router.push("/login")}>
          Ke Login
        </button>
      </div>
    </div>
  );
}

export default function ViewerLandingPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-xl flex-col items-center justify-center py-16">
          <span className="loading loading-spinner loading-md" />
          <p className="mt-3 text-sm text-stone-500">Membuka viewer...</p>
        </div>
      }
    >
      <ViewerLandingInner />
    </Suspense>
  );
}

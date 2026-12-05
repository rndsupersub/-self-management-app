// app/(viewer)/viewer/page.js
"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import {
  ArrowRight,
  Building2,
  Crown,
  Eye,
  LogIn,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";

function ringkasWorkspace(uid, data, namaCadangan) {
  const pekerjaan = Array.isArray(data?.pekerjaan) ? data.pekerjaan : [];
  const bisnis = Array.isArray(data?.bisnisBrands) ? data.bisnisBrands : [];
  const brandPekerjaan = pekerjaan.reduce(
    (n, pt) => n + (Array.isArray(pt?.brands) ? pt.brands.length : 0),
    0
  );
  const kegiatanPekerjaan = pekerjaan.reduce(
    (n, pt) =>
      n +
      (Array.isArray(pt?.brands)
        ? pt.brands.reduce(
            (m, brand) => m + (Array.isArray(brand?.kegiatan) ? brand.kegiatan.length : 0),
            0
          )
        : 0),
    0
  );
  const kegiatanBisnis = bisnis.reduce(
    (n, brand) => n + (Array.isArray(brand?.kegiatan) ? brand.kegiatan.length : 0),
    0
  );
  if (pekerjaan.length === 0 && bisnis.length === 0) return null;
  return {
    uid,
    nama: data?.nama || data?.displayName || namaCadangan || "Workspace saya",
    jumlahPT: pekerjaan.length,
    jumlahBrand: brandPekerjaan + bisnis.length,
    jumlahKegiatan: kegiatanPekerjaan + kegiatanBisnis,
    milikSaya: true,
  };
}

function ViewerLandingInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const ownerParam = searchParams.get("owner") || "";
  const roleParam = searchParams.get("role") || "";
  const role = roleParam === "bos" || roleParam === "tim" ? roleParam : "";

  const [loading, setLoading] = useState(true);
  const [userUid, setUserUid] = useState("");
  const [workspace, setWorkspace] = useState(null);
  const [error, setError] = useState("");

  const muatWorkspace = async (u) => {
    if (!u) {
      setWorkspace(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const snap = await getDoc(doc(db, "users", u.uid));
      if (!snap.exists()) {
        setWorkspace(null);
        return;
      }
      setWorkspace(ringkasWorkspace(u.uid, snap.data() || {}, u.displayName));
    } catch (err) {
      setWorkspace(null);
      setError(err?.message || "Gagal memuat workspace kamu.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUserUid(u?.uid || "");
      muatWorkspace(u);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!ownerParam) return;
    router.replace(`/viewer/${encodeURIComponent(ownerParam)}`);
  }, [ownerParam, router]);

  const pilihPeran = (peran) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("role", peran);
    next.delete("owner");
    router.replace(`/viewer?${next.toString()}`, { scroll: false });
  };

  const bukaWorkspace = () => {
    if (!role || !workspace) return;
    router.push(`/viewer/${encodeURIComponent(workspace.uid)}?role=${role}`);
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
                Viewer sekarang hanya bisa dibuka lewat link akses dari pemilik. Peran Bos/Tim dan batas
                PT/brand ditentukan oleh link, jadi tidak bisa diakali dari URL.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="rounded-xl border border-dashed border-stone-300 py-10 text-center text-xs text-stone-400">
              <span className="loading loading-spinner loading-sm" />
              <p className="mt-2">Memeriksa akun...</p>
            </div>
          ) : !userUid ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
                <h2 className="flex items-center gap-2 text-sm font-bold text-stone-800">
                  <ShieldCheck size={16} className="text-stone-600" /> Butuh link akses dari pemilik
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-stone-500">
                  Minta link Viewer ke pemilik workspace. Link Bos hanya untuk Bos, link Tim hanya membuka
                  PT/brand yang diizinkan. Orang lain tidak bisa mengaku sebagai Bos atau melihat data tim lain.
                </p>
                <ol className="mt-3 space-y-1.5 text-xs text-stone-600">
                  <li>1. Minta link Viewer (Bos atau Tim) ke pemilik workspace.</li>
                  <li>2. Buka link itu. Viewer langsung menampilkan data sesuai izin link.</li>
                  <li>3. Kalau link sudah dicabut, minta link baru ke pemilik.</li>
                </ol>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-primary btn-sm" onClick={() => router.push("/login")}>
                  <LogIn size={15} /> Login sebagai pemilik
                </button>
                <button className="btn btn-ghost btn-sm text-stone-600" onClick={() => router.push("/")}>
                  Ke beranda
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                Login sebagai pemilik. Ini hanya pratinjau workspace kamu sendiri. Untuk membagikan ke orang
                lain, pakai tombol <strong>Viewer</strong> di dashboard dan kirim link aksesnya.
              </div>

              <div>
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-stone-400">
                  Langkah 1
                </p>
                <h2 className="mb-2 text-sm font-bold text-stone-800">Pilih peran pratinjau</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => pilihPeran("bos")}
                    className={`card text-left transition ${
                      role === "bos"
                        ? "border-2 border-amber-400 bg-amber-50"
                        : "border border-stone-200 bg-stone-50 hover:border-stone-400 hover:bg-white"
                    }`}
                  >
                    <div className="card-body p-4">
                      <span className="mb-2 grid h-10 w-10 place-items-center rounded-xl bg-amber-100 text-amber-700">
                        <Crown size={20} />
                      </span>
                      <h3 className="text-base font-bold text-stone-900">Masuk sebagai Bos</h3>
                      <p className="mt-1 text-xs leading-relaxed text-stone-500">
                        Pratinjau semua Pekerjaan dan Bisnis, semua PT/brand, dan seluruh kegiatannya.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => pilihPeran("tim")}
                    className={`card text-left transition ${
                      role === "tim"
                        ? "border-2 border-sky-400 bg-sky-50"
                        : "border border-stone-200 bg-stone-50 hover:border-stone-400 hover:bg-white"
                    }`}
                  >
                    <div className="card-body p-4">
                      <span className="mb-2 grid h-10 w-10 place-items-center rounded-xl bg-sky-100 text-sky-700">
                        <Users size={20} />
                      </span>
                      <h3 className="text-base font-bold text-stone-900">Masuk sebagai Tim</h3>
                      <p className="mt-1 text-xs leading-relaxed text-stone-500">
                        Pratinjau pekerjaan pada satu brand. Pilih brand setelah workspace dibuka.
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {role && (
                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-400">
                        Langkah 2
                      </p>
                      <h2 className="text-sm font-bold text-stone-800">Pilih workspace</h2>
                      <p className="text-[11px] text-stone-500">
                        Kamu masuk sebagai {role === "bos" ? "Bos" : "Tim"}. Pilih workspace milik siapa yang
                        mau dilihat.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs text-stone-500"
                      onClick={() => {
                        const u = auth.currentUser;
                        muatWorkspace(u);
                      }}
                      disabled={loading}
                    >
                      <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Muat ulang
                    </button>
                  </div>

                  {error ? (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-error">
                      {error}
                    </div>
                  ) : !workspace ? (
                    <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-4 text-center">
                      <p className="text-sm font-semibold text-stone-700">Workspace kamu masih kosong</p>
                      <p className="mt-1 text-xs text-stone-500">
                        Tambah PT atau brand dulu di dashboard supaya bisa dilihat di viewer.
                      </p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={bukaWorkspace}
                      className="card w-full border border-stone-200 bg-white text-left transition hover:border-stone-400 hover:bg-stone-50"
                    >
                      <div className="card-body flex-row items-center gap-3 p-3.5">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-stone-200 text-stone-700">
                          <Building2 size={18} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-stone-900">
                            {workspace.nama}{" "}
                            <span className="badge badge-ghost badge-xs ml-1">Saya</span>
                          </p>
                          <p className="mt-0.5 flex flex-wrap gap-x-2 text-[10px] text-stone-500">
                            <span>{workspace.jumlahPT} PT</span>
                            <span>{workspace.jumlahBrand} brand</span>
                            <span>{workspace.jumlahKegiatan} kegiatan</span>
                          </p>
                        </div>
                        <ArrowRight size={15} className="shrink-0 text-stone-400" />
                      </div>
                    </button>
                  )}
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

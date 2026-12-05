// app/(viewer)/viewer/page.js
"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import {
  ArrowRight,
  Building2,
  Crown,
  Eye,
  Link as LinkIcon,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";

function ViewerLandingInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const ownerParam = searchParams.get("owner") || "";
  const roleParam = searchParams.get("role") || "";
  const role = roleParam === "bos" || roleParam === "tim" ? roleParam : "";

  const [owners, setOwners] = useState([]);
  const [ownerSaya, setOwnerSaya] = useState(null);
  const [loadingOwners, setLoadingOwners] = useState(true);
  const [errorOwners, setErrorOwners] = useState("");
  const [tautan, setTautan] = useState("");
  const [errorTautan, setErrorTautan] = useState("");
  const [membuka, setMembuka] = useState(Boolean(ownerParam));

  const muatOwners = async () => {
    setLoadingOwners(true);
    setErrorOwners("");
    try {
      const res = await fetch("/api/viewer/hub", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.ok === false) {
        throw new Error(json.error || "Gagal memuat daftar workspace.");
      }
      setOwners(Array.isArray(json.owners) ? json.owners : []);
    } catch (err) {
      setErrorOwners(err?.message || "Gagal memuat daftar workspace.");
    } finally {
      setLoadingOwners(false);
    }
  };

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    muatOwners();
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        setOwnerSaya(null);
        return;
      }
      try {
        const snap = await getDoc(doc(db, "users", u.uid));
        if (!snap.exists()) return;
        const data = snap.data() || {};
        const pekerjaan = Array.isArray(data.pekerjaan) ? data.pekerjaan : [];
        const bisnis = Array.isArray(data.bisnisBrands) ? data.bisnisBrands : [];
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
        if (pekerjaan.length === 0 && bisnis.length === 0) {
          setOwnerSaya(null);
          return;
        }
        setOwnerSaya({
          uid: u.uid,
          nama: data.nama || data.displayName || u.displayName || "Workspace saya",
          jumlahPT: pekerjaan.length,
          jumlahBrand: brandPekerjaan + bisnis.length,
          jumlahKegiatan: kegiatanPekerjaan + kegiatanBisnis,
          milikSaya: true,
        });
      } catch {
        setOwnerSaya(null);
      }
    });
    return () => unsubscribe();
  }, []);

  const ownersTampil = useMemo(() => {
    const peta = new Map();
    owners.forEach((owner) => peta.set(owner.uid, owner));
    if (ownerSaya) peta.set(ownerSaya.uid, { ...ownerSaya, ...(peta.get(ownerSaya.uid) || {}) });
    return [...peta.values()].sort((a, b) => {
      if (a.milikSaya && !b.milikSaya) return -1;
      if (!a.milikSaya && b.milikSaya) return 1;
      return String(a.nama || "").localeCompare(String(b.nama || ""), "id");
    });
  }, [owners, ownerSaya]);

  useEffect(() => {
    if (!ownerParam) return;
    const qs = roleParam === "bos" || roleParam === "tim" ? `?role=${roleParam}` : "";
    router.replace(`/viewer/${encodeURIComponent(ownerParam)}${qs}`);
  }, [ownerParam, roleParam, router]);

  useEffect(() => {
    // Kalau cuma ada satu workspace, setelah peran dipilih langsung masuk.
    if (role && !loadingOwners && ownersTampil.length === 1 && !ownerParam) {
      router.replace(`/viewer/${ownersTampil[0].uid}?role=${role}`);
    }
  }, [role, loadingOwners, ownersTampil, ownerParam, router]);

  const pilihPeran = (peran) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("role", peran);
    router.replace(`/viewer?${next.toString()}`, { scroll: false });
  };

  const bukaOwner = (ownerUid) => {
    if (!role) return;
    setMembuka(true);
    router.push(`/viewer/${encodeURIComponent(ownerUid)}?role=${role}`);
  };

  const bukaTautan = () => {
    const teks = tautan.trim();
    if (!teks) {
      setErrorTautan("Tempel link viewer atau kode owner dulu.");
      return;
    }
    setErrorTautan("");
    setMembuka(true);

    try {
      if (/^https?:\/\//i.test(teks)) {
        const url = new URL(teks);
        const ownerQuery = url.searchParams.get("owner");
        if (ownerQuery) {
          const r = url.searchParams.get("role");
          const qs = r === "bos" || r === "tim" ? `?role=${r}` : "";
          router.push(`/viewer/${encodeURIComponent(ownerQuery)}${qs}`);
          return;
        }
        const cocok = url.pathname.match(/\/viewer\/([^/?#]+)/i);
        if (!cocok) throw new Error("Link ini bukan link viewer.");
        const owner = decodeURIComponent(cocok[1]);
        const r = url.searchParams.get("role");
        const qs = r === "bos" || r === "tim" ? `?role=${r}` : "";
        router.push(`/viewer/${encodeURIComponent(owner)}${qs}`);
        return;
      }

      const owner = teks.replace(/^\/+|\/+$/g, "");
      router.push(`/viewer/${encodeURIComponent(owner)}`);
    } catch (err) {
      setMembuka(false);
      setErrorTautan(err?.message || "Link tidak bisa dibaca.");
    }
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
              <h1 className="text-lg font-bold text-stone-900 sm:text-xl">Masuk sebagai Viewer</h1>
              <p className="mt-1 text-xs leading-relaxed text-stone-500 sm:text-sm">
                Pilih peran di bawah. Tidak perlu login, dan tidak ada tombol edit atau hapus.
              </p>
            </div>
          </div>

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
                <h2 className="text-base font-bold text-stone-900">Masuk sebagai Bos</h2>
                <p className="mt-1 text-xs leading-relaxed text-stone-500">
                  Melihat semua Pekerjaan dan Bisnis, semua PT/brand, dan seluruh kegiatannya.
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
                <h2 className="text-base font-bold text-stone-900">Masuk sebagai Tim</h2>
                <p className="mt-1 text-xs leading-relaxed text-stone-500">
                  Melihat pekerjaan pada satu brand. Pilih brand setelah workspace dibuka.
                </p>
              </div>
            </button>
          </div>

          {role && (
            <div className="mt-5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-stone-800">
                  Pilih workspace
                </h2>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs text-stone-500"
                  onClick={muatOwners}
                  disabled={loadingOwners}
                >
                  <RefreshCw size={12} className={loadingOwners ? "animate-spin" : ""} /> Muat ulang
                </button>
              </div>

              {loadingOwners && ownersTampil.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-300 py-8 text-center text-xs text-stone-400">
                  <span className="loading loading-spinner loading-sm" />
                  <p className="mt-2">Memuat workspace...</p>
                </div>
              ) : errorOwners && ownersTampil.length === 0 ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-error">
                  {errorOwners}
                </div>
              ) : ownersTampil.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-4 text-center">
                  <p className="text-sm font-semibold text-stone-700">Belum ada workspace publik</p>
                  <p className="mt-1 text-xs text-stone-500">
                    Pemilik perlu mengaktifkan “Tampilkan di Viewer publik” lewat tombol Viewer di dashboard.
                  </p>
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {ownersTampil.map((owner) => (
                    <button
                      key={owner.uid}
                      type="button"
                      onClick={() => bukaOwner(owner.uid)}
                      className="card border border-stone-200 bg-white text-left transition hover:border-stone-400 hover:bg-stone-50"
                    >
                      <div className="card-body flex-row items-center gap-3 p-3.5">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-stone-200 text-stone-700">
                          <Building2 size={18} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-stone-900">
                            {owner.nama} {owner.milikSaya ? <span className="badge badge-ghost badge-xs ml-1">Saya</span> : null}
                          </p>
                          <p className="mt-0.5 flex flex-wrap gap-x-2 text-[10px] text-stone-500">
                            <span>{owner.jumlahPT} PT</span>
                            <span>{owner.jumlahBrand} brand</span>
                            <span>{owner.jumlahKegiatan} kegiatan</span>
                          </p>
                        </div>
                        <ArrowRight size={15} className="shrink-0 text-stone-400" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="card border border-stone-200 bg-white shadow-sm">
        <div className="card-body p-4 sm:p-5">
          <div className="mb-2 flex items-center gap-2">
            <LinkIcon size={16} className="text-stone-500" />
            <h2 className="text-sm font-bold text-stone-800">Punya link dari pemilik?</h2>
          </div>
          <p className="mb-2 text-xs text-stone-500">
            Link dipakai tim kerja untuk langsung membuka satu brand tertentu.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="input input-bordered flex flex-1 items-center gap-2 bg-white">
              <LinkIcon size={15} className="shrink-0 text-stone-400" />
              <input
                type="text"
                className="grow text-sm text-stone-800"
                placeholder="Tempel link viewer di sini..."
                value={tautan}
                onChange={(e) => setTautan(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && bukaTautan()}
              />
            </label>
            <button
              type="button"
              className="btn btn-outline btn-sm text-stone-700"
              onClick={bukaTautan}
              disabled={membuka || !tautan.trim()}
            >
              <ArrowRight size={15} /> Buka link
            </button>
          </div>
          {errorTautan && <p className="mt-2 text-xs text-error">{errorTautan}</p>}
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

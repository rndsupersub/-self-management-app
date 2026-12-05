// app/(dashboard)/viewer/page.js
"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, Link as LinkIcon, Search, ShieldCheck } from "lucide-react";

function ViewerLandingInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const ownerParam = searchParams.get("owner") || "";
  const roleParam = searchParams.get("role") || "";
  const [tautan, setTautan] = useState("");
  const [error, setError] = useState("");
  const [membuka, setMembuka] = useState(Boolean(ownerParam));

  useEffect(() => {
    if (!ownerParam) return;
    const qs = roleParam === "bos" || roleParam === "tim" ? `?role=${roleParam}` : "";
    router.replace(`/viewer/${encodeURIComponent(ownerParam)}${qs}`);
  }, [ownerParam, roleParam, router]);

  const bukaTautan = () => {
    const teks = tautan.trim();
    if (!teks) {
      setError("Tempel link viewer atau kode owner dulu.");
      return;
    }
    setError("");
    setMembuka(true);

    try {
      if (/^https?:\/\//i.test(teks)) {
        const url = new URL(teks);
        const ownerQuery = url.searchParams.get("owner");
        if (ownerQuery) {
          const role = url.searchParams.get("role");
          const qs = role === "bos" || role === "tim" ? `?role=${role}` : "";
          router.push(`/viewer/${encodeURIComponent(ownerQuery)}${qs}`);
          return;
        }
        const cocok = url.pathname.match(/\/viewer\/([^/?#]+)/i);
        if (!cocok) throw new Error("Link ini bukan link viewer.");
        const owner = decodeURIComponent(cocok[1]);
        const role = url.searchParams.get("role");
        const qs = role === "bos" || role === "tim" ? `?role=${role}` : "";
        router.push(`/viewer/${encodeURIComponent(owner)}${qs}`);
        return;
      }

      // Kode owner (UID) ditempel langsung.
      const owner = teks.replace(/^\/+|\/+$/g, "");
      router.push(`/viewer/${encodeURIComponent(owner)}`);
    } catch (err) {
      setMembuka(false);
      setError(err?.message || "Link tidak bisa dibaca.");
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
    <div className="mx-auto max-w-xl space-y-4">
      <div className="card border border-stone-200 bg-white shadow-sm">
        <div className="card-body p-4 sm:p-6">
          <div className="mb-4 flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-stone-900 text-white">
              <Eye size={20} />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-stone-900 sm:text-xl">Viewer Pekerjaan</h1>
              <p className="mt-1 text-xs leading-relaxed text-stone-500 sm:text-sm">
                Mode lihat tanpa login. Hanya menampilkan pekerjaan, tanpa tombol edit atau hapus.
              </p>
            </div>
          </div>

          <label className="mb-1 block text-xs font-semibold text-stone-600" htmlFor="tautan-viewer">
            Link viewer dari pemilik
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="input input-bordered flex flex-1 items-center gap-2 bg-white">
              <LinkIcon size={15} className="shrink-0 text-stone-400" />
              <input
                id="tautan-viewer"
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
              className="btn btn-primary btn-sm"
              onClick={bukaTautan}
              disabled={membuka || !tautan.trim()}
            >
              {membuka ? <span className="loading loading-spinner loading-xs" /> : <ArrowRight size={15} />}
              Buka
            </button>
          </div>

          {error && <p className="mt-2 text-xs text-error">{error}</p>}

          <div className="mt-5 grid gap-2 text-xs text-stone-500">
            <p className="flex items-start gap-2">
              <Search size={14} className="mt-0.5 shrink-0 text-stone-400" />
              <span>Minta link <b>Bos</b> untuk melihat semua PT, atau link <b>Tim</b> untuk melihat satu brand.</span>
            </p>
            <p className="flex items-start gap-2">
              <ShieldCheck size={14} className="mt-0.5 shrink-0 text-stone-400" />
              <span>Link viewer hanya membuka data Pekerjaan. Keuangan, hafalan, dan data lain tidak ikut terbuka.</span>
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-stone-400">
        <span>Butuh akses sebagai pemilik? Masuk lewat halaman login.</span>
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

// app/(viewer)/viewer/[ownerUid]/page.js
"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  RefreshCw,
  Tag,
  Users,
} from "lucide-react";
import ViewerBrandWorkspace from "@/components/ViewerBrandWorkspace";
import { ambilDaftarViewer, kunciSesiViewer, mintaDataViewer } from "@/lib/viewerKode";

const PERAN = {
  bos: { label: "Bos PT", ikon: Crown, warna: "amber" },
  tim: { label: "Tim Brand", ikon: Users, warna: "sky" },
  bisnis: { label: "Rekan Bisnis", ikon: Briefcase, warna: "emerald" },
};

function ViewerOwnerPageInner() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const ownerUid = params?.ownerUid || "";

  const roleParam = searchParams.get("role") || "";
  const role = PERAN[roleParam] ? roleParam : "";
  const ptId = searchParams.get("pt") || "";
  const brandId = searchParams.get("brand") || "";

  const [daftar, setDaftar] = useState(null);
  const [daftarLoading, setDaftarLoading] = useState(true);
  const [daftarError, setDaftarError] = useState("");
  const [data, setData] = useState(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState("");
  const [butuhKode, setButuhKode] = useState(false);
  const [kode, setKode] = useState("");
  const [lihatKode, setLihatKode] = useState(false);
  const [kodeError, setKodeError] = useState("");
  const [membuka, setMembuka] = useState(false);
  const [authSiap, setAuthSiap] = useState(false);
  const [pemilikLogin, setPemilikLogin] = useState(false);
  const permintaanRef = useRef(0);

  // Bos PT memakai satu scope untuk seluruh brand di PT itu, jadi pindah
  // brand tidak perlu memasukkan kode lagi.
  const brandScope = role === "tim" || role === "bisnis" ? brandId : "";

  const scopeAktif = useMemo(() => {
    if (role === "bos" && ptId) return { role: "bos", ptId, brandId: "" };
    if (role === "tim" && ptId && brandScope) {
      return { role: "tim", ptId, brandId: brandScope };
    }
    if (role === "bisnis" && brandScope) {
      return { role: "bisnis", ptId: "", brandId: brandScope };
    }
    return null;
  }, [role, ptId, brandScope]);

  const kunciSesi = useMemo(
    () =>
      scopeAktif
        ? kunciSesiViewer(ownerUid, scopeAktif.role, scopeAktif.ptId, scopeAktif.brandId)
        : "",
    [ownerUid, scopeAktif]
  );

  const ptDaftar = useMemo(
    () => (daftar?.pekerjaan || []).find((pt) => pt.id === ptId) || null,
    [daftar, ptId]
  );
  const brandDaftar = useMemo(() => {
    if (role === "bisnis") {
      return (daftar?.bisnis || []).find((brand) => brand.id === brandId) || null;
    }
    return (ptDaftar?.brands || []).find((brand) => brand.id === brandId) || null;
  }, [daftar, role, brandId, ptDaftar]);

  const ptData = data?.pekerjaan?.[0] || null;
  const brandData = useMemo(() => {
    if (!data) return null;
    if (role === "bisnis") return data?.bisnis?.[0] || null;
    if (role === "tim") return ptData?.brands?.[0] || null;
    return ptData?.brands?.find((brand) => brand.id === brandId) || null;
  }, [data, role, ptData, brandId]);

  const modulAktif = role === "bisnis" ? "bisnis" : "pekerjaan";
  const ownerNama = data?.ownerNama || daftar?.nama || "Pemilik";
  const namaScope =
    role === "bos"
      ? ptDaftar?.nama || ptData?.nama || "PT"
      : brandDaftar?.nama || brandData?.nama || "Brand";

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!ownerUid) return;
    let aktif = true;
    setDaftarLoading(true);
    setDaftarError("");
    ambilDaftarViewer(ownerUid)
      .then((json) => {
        if (aktif) setDaftar(json.owner || null);
      })
      .catch((err) => {
        if (aktif) setDaftarError(err?.message || "Gagal memuat daftar PT/brand.");
      })
      .finally(() => {
        if (aktif) setDaftarLoading(false);
      });
    return () => {
      aktif = false;
    };
  }, [ownerUid]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setAuthSiap(true);
      setPemilikLogin(Boolean(u && u.uid === ownerUid));
    });
    return () => unsubscribe();
  }, [ownerUid]);

  const muatData = useCallback(
    async (kodePakai = "") => {
      if (!scopeAktif) return false;
      const nomor = ++permintaanRef.current;
      setDataLoading(true);
      try {
        const json = await mintaDataViewer({
          owner: ownerUid,
          role: scopeAktif.role,
          ptId: scopeAktif.ptId,
          brandId: scopeAktif.brandId,
          kode: kodePakai,
        });
        if (permintaanRef.current !== nomor) return false;
        setData(json);
        setDataError("");
        setKodeError("");
        setButuhKode(false);
        return true;
      } catch (err) {
        if (permintaanRef.current !== nomor) return false;
        if (err?.status === 401 || err?.status === 403) {
          if (kunciSesi) sessionStorage.removeItem(kunciSesi);
          setData(null);
          setButuhKode(true);
          setKodeError(err?.message || "Kode viewer salah.");
        } else {
          setDataError(err?.message || "Gagal memuat data viewer.");
        }
        return false;
      } finally {
        if (permintaanRef.current === nomor) setDataLoading(false);
      }
    },
    [ownerUid, scopeAktif, kunciSesi]
  );

  /* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
  useEffect(() => {
    if (!scopeAktif) {
      setData(null);
      setButuhKode(false);
      setKode("");
      setKodeError("");
      setDataError("");
      return;
    }
    if (!authSiap) return;

    setData(null);
    setKode("");
    setKodeError("");
    setDataError("");

    if (pemilikLogin) {
      setButuhKode(false);
      muatData("");
      return;
    }

    const kodeSimpan = sessionStorage.getItem(kunciSesi) || "";
    if (kodeSimpan) {
      setButuhKode(false);
      muatData(kodeSimpan);
    } else {
      setButuhKode(true);
    }
    return () => {
      permintaanRef.current++;
    };
  }, [scopeAktif, authSiap, pemilikLogin, kunciSesi, muatData]);
  /* eslint-enable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */

  useEffect(() => {
    if (!scopeAktif || !data) return;
    const kodeSimpan = pemilikLogin ? "" : sessionStorage.getItem(kunciSesi) || "";
    if (!pemilikLogin && !kodeSimpan) return;
    const muatUlang = () => muatData(kodeSimpan);
    window.addEventListener("focus", muatUlang);
    const timer = window.setInterval(muatUlang, 45000);
    return () => {
      window.removeEventListener("focus", muatUlang);
      window.clearInterval(timer);
    };
  }, [scopeAktif, data, pemilikLogin, kunciSesi, muatData]);

  const gantiQuery = (patch) => {
    const next = new URLSearchParams(searchParams.toString());
    Object.entries(patch).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "") next.delete(key);
      else next.set(key, value);
    });
    const qs = next.toString();
    router.replace(`/viewer/${ownerUid}${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  const bukaDenganKode = async (e) => {
    e.preventDefault();
    const kodeBersih = kode.trim();
    if (!kodeBersih) {
      setKodeError("Isi kode viewer dulu.");
      return;
    }
    setMembuka(true);
    setKodeError("");
    const berhasil = await muatData(kodeBersih);
    if (berhasil && kunciSesi) {
      sessionStorage.setItem(kunciSesi, kodeBersih);
      setKode("");
    }
    setMembuka(false);
  };

  const muatUlangData = () => {
    const kodeSimpan = pemilikLogin ? "" : sessionStorage.getItem(kunciSesi) || "";
    muatData(kodeSimpan);
  };

  if (!role) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="card border border-stone-200 bg-white shadow-sm">
          <div className="card-body p-4 sm:p-6">
            <div className="mb-4 flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-stone-900 text-white">
                <Eye size={20} />
              </span>
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-stone-900 sm:text-xl">
                  Viewer {daftar?.nama ? daftar.nama : "Pekerjaan & Bisnis"}
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-stone-500 sm:text-sm">
                  Pilih peran dulu. Setelah itu pilih PT/brand, lalu masukkan kode viewer.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {Object.entries(PERAN).map(([id, info]) => {
                const Ikon = info.ikon;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => gantiQuery({ role: id, pt: "", brand: "" })}
                    className="card border border-stone-200 bg-stone-50 text-left transition hover:border-stone-400 hover:bg-white"
                  >
                    <div className="card-body p-4">
                      <span
                        className={`mb-2 grid h-10 w-10 place-items-center rounded-xl ${
                          info.warna === "amber"
                            ? "bg-amber-100 text-amber-700"
                            : info.warna === "sky"
                              ? "bg-sky-100 text-sky-700"
                              : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        <Ikon size={19} />
                      </span>
                      <h2 className="text-sm font-bold text-stone-900">{info.label}</h2>
                      <p className="mt-1 text-[11px] leading-relaxed text-stone-500">
                        {id === "bos"
                          ? "Satu PT saja, semua brand di dalamnya."
                          : id === "tim"
                            ? "Satu brand Pekerjaan saja."
                            : "Satu brand Bisnis, khusus rekan bisnis."}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const IkonPeran = PERAN[role].ikon;
  const daftarPT = daftar?.pekerjaan || [];
  const daftarBisnis = daftar?.bisnis || [];

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="card border border-stone-200 bg-white shadow-sm">
        <div className="card-body gap-3 p-3 sm:p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2.5">
              {(scopeAktif || role) && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm shrink-0 text-stone-600"
                  onClick={() => {
                    if (role === "bos" && brandId) {
                      gantiQuery({ brand: "" });
                    } else if (scopeAktif) {
                      gantiQuery({ pt: "", brand: "" });
                    } else {
                      gantiQuery({ role: "", pt: "", brand: "" });
                    }
                  }}
                  title={scopeAktif ? "Kembali" : "Ganti peran"}
                >
                  <ArrowLeft size={16} />
                  <span className="hidden sm:inline">{scopeAktif ? "Kembali" : "Ganti peran"}</span>
                </button>
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h1
                    className="truncate text-base font-bold text-stone-900 sm:text-lg"
                    title={`Pekerjaan & Bisnis ${ownerNama}`}
                  >
                    Pekerjaan &amp; Bisnis {ownerNama}
                  </h1>
                  <span
                    className={`badge badge-sm border ${
                      role === "bos"
                        ? "border-amber-300 bg-amber-50 text-amber-800"
                        : role === "tim"
                          ? "border-sky-300 bg-sky-50 text-sky-800"
                          : "border-emerald-300 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    <IkonPeran size={12} className="mr-1" />
                    {PERAN[role].label}
                  </span>
                  <span className="badge badge-ghost badge-sm">Hanya lihat</span>
                </div>
                <p className="mt-0.5 text-[11px] text-stone-500 sm:text-xs">
                  {!scopeAktif
                    ? role === "bos"
                      ? "Pilih satu PT. Kamu tidak bisa membuka PT lain atau Bisnis."
                      : role === "tim"
                        ? "Pilih satu brand Pekerjaan. Brand lain tidak ikut terbuka."
                        : "Pilih satu brand Bisnis. Modul lain tidak ikut terbuka."
                    : butuhKode
                      ? `Masukkan kode viewer untuk ${namaScope}.`
                      : role === "bos"
                        ? `Satu PT saja: ${namaScope}. Tidak ada Bisnis atau PT lain.`
                        : `Satu brand saja: ${namaScope}.`}
                </p>
              </div>
            </div>

            {pemilikLogin && (
              <button
                type="button"
                className="btn btn-outline btn-xs gap-1 text-stone-600"
                onClick={() => router.push("/dashboard")}
              >
                <LayoutDashboard size={13} />
                <span className="hidden sm:inline">Dashboard</span>
              </button>
            )}

            {data && (
              <button
                type="button"
                className="btn btn-outline btn-xs text-stone-600"
                onClick={muatUlangData}
                disabled={dataLoading}
              >
                <RefreshCw size={13} className={dataLoading ? "animate-spin" : ""} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}
          </div>

          {data && dataError && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-800">
              Gagal refresh: {dataError}. Data yang tampil mungkin sudah agak lama.
            </p>
          )}
        </div>
      </div>

      {!scopeAktif && (
        <>
          {daftarLoading ? (
            <div className="card border border-stone-200 bg-white shadow-sm">
              <div className="card-body p-4">
                <div className="skeleton h-6 w-40 rounded" />
                <div className="skeleton mt-3 h-20 w-full rounded-xl" />
              </div>
            </div>
          ) : daftarError ? (
            <div className="card border border-red-200 bg-red-50 shadow-sm">
              <div className="card-body items-center p-5 text-center">
                <p className="text-sm font-semibold text-red-800">Gagal memuat daftar</p>
                <p className="mt-1 text-xs text-red-700">{daftarError}</p>
                <button className="btn btn-primary btn-sm mt-3" onClick={() => router.refresh()}>
                  Coba lagi
                </button>
              </div>
            </div>
          ) : role === "bos" ? (
            <div className="card border border-stone-200 bg-white shadow-sm">
              <div className="card-body p-4 sm:p-5">
                <h2 className="mb-1 flex items-center gap-2 text-base font-bold text-stone-800">
                  <Building2 size={18} /> Pilih PT
                </h2>
                <p className="mb-3 text-[11px] text-stone-500">
                  Bos PT hanya melihat PT yang dipilih, termasuk semua brand di dalamnya.
                </p>
                {daftarPT.length === 0 ? (
                  <p className="py-6 text-center text-sm italic text-stone-400">Belum ada PT.</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {daftarPT.map((pt) => (
                      <button
                        key={pt.id}
                        type="button"
                        className="card border border-stone-200 bg-stone-50 text-left transition hover:border-stone-400 hover:bg-white"
                        onClick={() => gantiQuery({ role: "bos", pt: pt.id, brand: "" })}
                      >
                        <div className="card-body flex-row items-center gap-3 p-3.5">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-stone-200 text-stone-700">
                            <Building2 size={18} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-stone-900">{pt.nama}</p>
                            <p className="text-[11px] text-stone-500">{pt.brands.length} brand</p>
                          </div>
                          <ArrowRightIcon />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : role === "tim" ? (
            <div className="card border border-stone-200 bg-white shadow-sm">
              <div className="card-body p-4 sm:p-5">
                <h2 className="mb-1 flex items-center gap-2 text-base font-bold text-stone-800">
                  <Users size={18} /> Pilih brand Pekerjaan
                </h2>
                <p className="mb-3 text-[11px] text-stone-500">
                  Tim brand hanya melihat brand yang dipilih. PT lain dan Bisnis tidak terbuka.
                </p>
                {daftarPT.filter((pt) => pt.brands.length > 0).length === 0 ? (
                  <p className="py-6 text-center text-sm italic text-stone-400">Belum ada brand.</p>
                ) : (
                  <div className="space-y-3">
                    {daftarPT
                      .filter((pt) => pt.brands.length > 0)
                      .map((pt) => (
                        <div key={pt.id} className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                          <p className="mb-2 flex items-center gap-1.5 text-sm font-bold text-stone-800">
                            <Building2 size={15} className="text-stone-500" /> {pt.nama}
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {pt.brands.map((brand) => (
                              <button
                                key={brand.id}
                                type="button"
                                className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-left text-sm text-stone-700 transition hover:border-stone-400 hover:bg-stone-100"
                                onClick={() =>
                                  gantiQuery({ role: "tim", pt: pt.id, brand: brand.id })
                                }
                              >
                                <span className="flex min-w-0 items-center gap-2">
                                  <Tag size={14} className="shrink-0 text-stone-500" />
                                  <span className="truncate">{brand.nama}</span>
                                </span>
                                <span className="shrink-0 text-[10px] text-stone-400">Buka</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="card border border-stone-200 bg-white shadow-sm">
              <div className="card-body p-4 sm:p-5">
                <h2 className="mb-1 flex items-center gap-2 text-base font-bold text-stone-800">
                  <Briefcase size={18} /> Pilih brand Bisnis
                </h2>
                <p className="mb-3 text-[11px] text-stone-500">
                  Rekan bisnis hanya melihat brand Bisnis yang dipilih.
                </p>
                {daftarBisnis.length === 0 ? (
                  <p className="py-6 text-center text-sm italic text-stone-400">Belum ada brand Bisnis.</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {daftarBisnis.map((brand) => (
                      <button
                        key={brand.id}
                        type="button"
                        className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-3 text-left text-sm text-stone-700 transition hover:border-stone-400 hover:bg-white"
                        onClick={() => gantiQuery({ role: "bisnis", pt: "", brand: brand.id })}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <Briefcase size={15} className="shrink-0 text-stone-500" />
                          <span className="truncate font-semibold">{brand.nama}</span>
                        </span>
                        <span className="shrink-0 text-[10px] text-stone-400">Buka</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {scopeAktif && !authSiap && (
        <div className="card border border-stone-200 bg-white shadow-sm">
          <div className="card-body p-4">
            <div className="skeleton h-6 w-40 rounded" />
            <div className="skeleton mt-3 h-20 w-full rounded-xl" />
          </div>
        </div>
      )}

      {scopeAktif && authSiap && butuhKode && !data && (
        <div className="card border border-stone-200 bg-white shadow-sm">
          <div className="card-body p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-stone-900 text-white">
                <KeyRound size={18} />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-stone-800">Masukkan kode viewer</h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  {PERAN[role].label} · {namaScope}
                </p>
              </div>
            </div>

            <form onSubmit={bukaDenganKode} className="mt-4 flex flex-col gap-2 sm:flex-row">
              <div className="relative w-full flex-1">
                <input
                  type={lihatKode ? "text" : "password"}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  className="input input-bordered w-full bg-white pr-10 text-center text-lg font-bold tracking-[0.3em] text-stone-800 sm:text-left sm:tracking-normal"
                  placeholder="Kode dari pemilik"
                  value={kode}
                  onChange={(e) => setKode(e.target.value)}
                  maxLength={40}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setLihatKode((v) => !v)}
                  className="absolute inset-y-0 right-0 z-10 flex w-10 items-center justify-center text-stone-400 hover:text-stone-700"
                  title={lihatKode ? "Sembunyikan kode" : "Lihat kode"}
                  aria-label={lihatKode ? "Sembunyikan kode" : "Lihat kode"}
                >
                  {lihatKode ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <button
                type="submit"
                className="btn btn-primary w-full sm:w-auto"
                disabled={membuka || !kode.trim()}
              >
                {membuka ? <span className="loading loading-spinner loading-xs" /> : <KeyRound size={16} />}
                Buka viewer
              </button>
            </form>

            {kodeError && <p className="mt-2 text-xs text-error">{kodeError}</p>}

            <p className="mt-3 text-[10px] leading-relaxed text-stone-500">
              Kode diatur pemilik workspace dan hanya membuka bagian ini. Bisa berupa angka,
              huruf, atau simbol. Minta kode ke pemilik.
            </p>
          </div>
        </div>
      )}

      {scopeAktif && authSiap && dataLoading && !data && !butuhKode && (
        <div className="card border border-stone-200 bg-white shadow-sm">
          <div className="card-body p-4">
            <div className="skeleton h-6 w-40 rounded" />
            <div className="skeleton mt-3 h-32 w-full rounded-xl" />
          </div>
        </div>
      )}

      {scopeAktif && authSiap && dataError && !data && !butuhKode && (
        <div className="card border border-stone-200 bg-white shadow-sm">
          <div className="card-body items-center p-6 text-center">
            <Eye size={38} className="mb-2 text-stone-300" />
            <h2 className="text-base font-bold text-stone-800">Viewer tidak bisa dibuka</h2>
            <p className="mt-1 text-sm text-stone-500">{dataError}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button className="btn btn-primary btn-sm" onClick={muatUlangData}>
                Coba lagi
              </button>
              <button
                className="btn btn-ghost btn-sm text-stone-600"
                onClick={() => gantiQuery({ pt: "", brand: "" })}
              >
                Pilih bagian lain
              </button>
            </div>
          </div>
        </div>
      )}

      {data && role === "bos" && !brandId && ptData && (
        <div className="card border border-stone-200 bg-white shadow-sm">
          <div className="card-body p-4 sm:p-5">
            <h2 className="mb-1 flex flex-wrap items-center gap-2 text-base font-bold text-stone-800">
              <Tag size={18} /> {ptData.nama}{" "}
              <span className="text-xs font-normal text-stone-400">— pilih brand</span>
            </h2>
            <p className="mb-3 text-[11px] text-stone-500">
              Semua brand di PT ini. Tidak ada Bisnis atau PT lain yang ikut terbuka.
            </p>
            {ptData.brands.length === 0 ? (
              <p className="py-6 text-center text-sm italic text-stone-400">
                Belum ada brand di PT ini.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {ptData.brands.map((brand) => (
                  <button
                    key={brand.id}
                    type="button"
                    className="card border border-stone-200 bg-stone-50 text-left transition hover:border-stone-400 hover:bg-white"
                    onClick={() => gantiQuery({ brand: brand.id })}
                  >
                    <div className="card-body flex-row items-center gap-3 p-3.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-stone-200 text-stone-700">
                        <Tag size={18} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-stone-900">{brand.nama}</p>
                        <p className="text-[11px] text-stone-500">
                          {brand.kegiatan.length} kegiatan
                        </p>
                      </div>
                      <ArrowRightIcon />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {data && brandId && !brandData && (
        <div className="card border border-stone-200 bg-white shadow-sm">
          <div className="card-body items-center p-6 text-center">
            <Tag size={36} className="mb-2 text-stone-300" />
            <p className="text-sm font-semibold text-stone-800">Brand tidak ditemukan</p>
            <p className="mt-1 text-xs text-stone-500">Mungkin brand sudah dihapus atau diganti.</p>
            <button
              className="btn btn-primary btn-sm mt-4"
              onClick={() => gantiQuery({ brand: "" })}
            >
              Pilih brand lain
            </button>
          </div>
        </div>
      )}

      {brandData && (
        <ViewerBrandWorkspace
          key={`${modulAktif}-${brandData.id}`}
          brand={brandData}
          modul={modulAktif}
          ptNama={role === "bisnis" ? "Bisnis" : ptData?.nama || ""}
          config={modulAktif === "bisnis" ? data?.config?.bisnis : data?.config?.pekerjaan}
        />
      )}
    </div>
  );
}

function ArrowRightIcon() {
  return <span className="shrink-0 text-stone-300">›</span>;
}

export default function ViewerOwnerPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl space-y-3">
          <div className="skeleton h-16 w-full rounded-2xl" />
          <div className="skeleton h-32 w-full rounded-2xl" />
        </div>
      }
    >
      <ViewerOwnerPageInner />
    </Suspense>
  );
}

// app/(viewer)/viewer/[ownerUid]/page.js
"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  ClipboardList,
  Crown,
  Eye,
  Folder,
  Link as LinkIcon,
  RefreshCw,
  Tag,
  Users,
} from "lucide-react";
import { formatRentang } from "@/lib/pekerjaanData";
import { parseTanggalLokal } from "@/lib/tanggalLokal";

const WARNA_BADGE = {
  red: "bg-red-100 text-error border-red-300",
  yellow: "bg-yellow-100 text-yellow-700 border-yellow-300",
  blue: "bg-stone-200 text-stone-700 border-stone-300",
  gray: "bg-gray-100 text-gray-700 border-gray-300",
  orange: "bg-orange-100 text-orange-700 border-orange-300",
  purple: "bg-purple-100 text-purple-700 border-purple-300",
  green: "bg-green-100 text-green-700 border-green-300",
  brown: "bg-amber-100 text-amber-700 border-amber-300",
  pink: "bg-pink-100 text-pink-700 border-pink-300",
};

const kelasBadge = (warna) => WARNA_BADGE[warna] || WARNA_BADGE.gray;

function formatTanggalViewer(nilai, gaya = "pendek") {
  if (!nilai) return "-";
  const d = parseTanggalLokal(nilai);
  if (!d) return nilai;
  return d.toLocaleDateString("id-ID",
    gaya === "panjang"
      ? { weekday: "long", day: "numeric", month: "long", year: "numeric" }
      : { day: "numeric", month: "short", year: "numeric" }
  );
}

function formatRentangViewer(mulai, selesai, gaya = "pendek") {
  try {
    const hasil = formatRentang(mulai, selesai, gaya);
    if (hasil && hasil !== "-") return hasil;
  } catch {}
  return formatTanggalViewer(mulai, gaya);
}

function cariMeta(daftar, id) {
  return (Array.isArray(daftar) ? daftar : []).find((item) => item.id === id) || null;
}

function ViewerOwnerPageInner() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const ownerUid = params?.ownerUid || "";

  const roleParam = searchParams.get("role");
  const role = roleParam === "bos" || roleParam === "tim" ? roleParam : "";
  const modulParam =
    searchParams.get("modul") === "bisnis"
      ? "bisnis"
      : searchParams.get("modul") === "pekerjaan"
        ? "pekerjaan"
        : "";
  const ptId = searchParams.get("pt") || "";
  const brandId = searchParams.get("brand") || "";
  const kegId = searchParams.get("keg") || "";
  const modul = modulParam || (ptId ? "pekerjaan" : "");
  const scopeModul = role === "tim" ? modul : "";
  const scopePt = role === "tim" && scopeModul !== "bisnis" ? ptId : "";
  const scopeBrand = role === "tim" ? brandId : "";
  const kunciData = `${ownerUid}|${role}|${scopeModul}|${scopePt}|${scopeBrand}`;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(role));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const permintaanRef = useRef(0);

  const muat = useCallback(async ({ senyap = false } = {}) => {
    if (!ownerUid || !role) return;
    const nomor = ++permintaanRef.current;
    if (senyap) setRefreshing(true);
    else setLoading(true);

    try {
      const q = new URLSearchParams({ owner: ownerUid, role });
      if (role === "tim") {
        if (scopeModul === "bisnis") {
          q.set("modul", "bisnis");
          if (scopeBrand) q.set("brand", scopeBrand);
        } else if (scopeModul === "pekerjaan") {
          q.set("modul", "pekerjaan");
          if (scopePt) q.set("pt", scopePt);
          if (scopeBrand) q.set("brand", scopeBrand);
        }
      }
      const res = await fetch(`/api/viewer?${q.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.ok === false) {
        throw new Error(json.error || "Gagal memuat data viewer.");
      }
      if (permintaanRef.current !== nomor) return;
      setData(json);
      setError("");
    } catch (err) {
      if (permintaanRef.current !== nomor) return;
      setError(err?.message || "Gagal memuat data viewer.");
    } finally {
      if (permintaanRef.current === nomor) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [ownerUid, role, scopeModul, scopePt, scopeBrand]);

  /* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
  useEffect(() => {
    if (!role) {
      setLoading(false);
      setRefreshing(false);
      setData(null);
      setError("");
      return;
    }
    setData(null);
    setError("");
    setRefreshing(false);
    setLoading(true);
    muat();
    return () => {
      permintaanRef.current++;
    };
  }, [role, kunciData, muat]);
  /* eslint-enable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */

  useEffect(() => {
    if (!role) return;
    const onFocus = () => muat({ senyap: true });
    window.addEventListener("focus", onFocus);
    const timer = window.setInterval(onFocus, 45000);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.clearInterval(timer);
    };
  }, [role, muat]);

  const gantiQuery = (patch) => {
    const next = new URLSearchParams(searchParams.toString());
    Object.entries(patch).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "") next.delete(key);
      else next.set(key, value);
    });
    const qs = next.toString();
    router.replace(`/viewer/${ownerUid}${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  const pekerjaan = useMemo(() => data?.pekerjaan || [], [data]);
  const bisnis = useMemo(() => data?.bisnis || [], [data]);
  const indeks = useMemo(() => data?.indeks || [], [data]);

  const modulAktif = useMemo(() => {
    if (modulParam) return modulParam;
    if (ptId) return "pekerjaan";
    if (brandId && bisnis.some((brand) => brand.id === brandId)) return "bisnis";
    if (data?.modul) return data.modul;
    return "";
  }, [modulParam, ptId, brandId, bisnis, data]);

  const selectedPT = useMemo(() => {
    if (!data || modulAktif !== "pekerjaan") return null;
    if (role === "tim") {
      return pekerjaan[0] || null;
    }
    return pekerjaan.find((pt) => pt.id === ptId) || null;
  }, [data, role, pekerjaan, ptId, modulAktif]);

  const selectedBrand = useMemo(() => {
    if (!data) return null;
    if (modulAktif === "bisnis") {
      if (role === "tim") return bisnis[0] || null;
      return bisnis.find((brand) => brand.id === brandId) || null;
    }
    if (!selectedPT) return null;
    if (role === "tim") return selectedPT.brands?.[0] || null;
    return selectedPT.brands?.find((brand) => brand.id === brandId) || null;
  }, [data, selectedPT, role, brandId, modulAktif, bisnis]);

  const selectedKegiatan = useMemo(() => {
    if (!selectedBrand || !kegId) return null;
    return selectedBrand.kegiatan?.find((keg) => keg.id === kegId) || null;
  }, [selectedBrand, kegId]);

  const metaAktif = modulAktif === "bisnis" ? data?.metaBisnis : data?.meta;

  const kembali = () => {
    if (selectedKegiatan) {
      gantiQuery({ keg: "" });
      return;
    }
    if (role === "tim") {
      // Tim scoped tidak diberi jalan ke brand lain dari halaman ini.
      return;
    }
    if (brandId) gantiQuery({ brand: "", keg: "" });
    else if (ptId) gantiQuery({ pt: "", brand: "", keg: "" });
    else if (modulAktif) gantiQuery({ modul: "", pt: "", brand: "", keg: "" });
  };

  const judulHalaman = data?.ownerNama
    ? `Pekerjaan & Bisnis ${data.ownerNama}`
    : "Viewer Pekerjaan & Bisnis";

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
                <h1 className="text-lg font-bold text-stone-900 sm:text-xl">Masuk sebagai Viewer</h1>
                <p className="mt-1 text-xs leading-relaxed text-stone-500 sm:text-sm">
                  Hanya bisa melihat bagian Pekerjaan dan Bisnis. Tidak ada tombol edit atau hapus.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => gantiQuery({ role: "bos", modul: "", pt: "", brand: "", keg: "" })}
                className="card border border-stone-200 bg-stone-50 text-left transition hover:border-stone-400 hover:bg-white"
              >
                <div className="card-body p-4">
                  <span className="mb-2 grid h-10 w-10 place-items-center rounded-xl bg-amber-100 text-amber-700">
                    <Crown size={20} />
                  </span>
                  <h2 className="text-base font-bold text-stone-900">Masuk sebagai Bos</h2>
                  <p className="mt-1 text-xs leading-relaxed text-stone-500">
                    Melihat semua Pekerjaan dan Bisnis: semua PT, semua brand, dan seluruh kegiatannya.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => gantiQuery({ role: "tim", modul: "", pt: "", brand: "", keg: "" })}
                className="card border border-stone-200 bg-stone-50 text-left transition hover:border-stone-400 hover:bg-white"
              >
                <div className="card-body p-4">
                  <span className="mb-2 grid h-10 w-10 place-items-center rounded-xl bg-sky-100 text-sky-700">
                    <Users size={20} />
                  </span>
                  <h2 className="text-base font-bold text-stone-900">Masuk sebagai Tim</h2>
                  <p className="mt-1 text-xs leading-relaxed text-stone-500">
                    Melihat pekerjaan pada satu brand, baik dari Pekerjaan maupun Bisnis.
                  </p>
                </div>
              </button>
            </div>

            <div className="alert alert-info mt-4 py-2 text-xs">
              <Eye size={14} className="shrink-0" />
              <span>Mode viewer hanya menampilkan data Pekerjaan dan Bisnis. Data lain tidak ikut ditampilkan.</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="mx-auto max-w-5xl space-y-3">
        <div className="skeleton h-16 w-full rounded-2xl" />
        <div className="skeleton h-32 w-full rounded-2xl" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card border border-stone-200 bg-white shadow-sm">
          <div className="card-body items-center p-6 text-center">
            <Eye size={38} className="mb-2 text-stone-300" />
            <h1 className="text-base font-bold text-stone-800">Viewer tidak bisa dibuka</h1>
            <p className="mt-1 text-sm text-stone-500">{error}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button className="btn btn-primary btn-sm" onClick={() => muat()}>
                Coba lagi
              </button>
              <button className="btn btn-ghost btn-sm text-stone-600" onClick={() => router.replace(`/viewer/${ownerUid}`)}>
                Ganti peran
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const badgePeran = role === "bos" ? "Bos" : "Tim";
  const tampilKembali =
    role === "tim"
      ? Boolean(selectedKegiatan)
      : Boolean(selectedKegiatan || brandId || ptId || modulAktif);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      {/* HEADER VIEWER */}
      <div className="card border border-stone-200 bg-white shadow-sm">
        <div className="card-body gap-3 p-3 sm:p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2.5">
              {tampilKembali && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm shrink-0 text-stone-600"
                  onClick={kembali}
                  title="Kembali"
                >
                  <ArrowLeft size={16} />
                  <span className="hidden sm:inline">Kembali</span>
                </button>
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h1 className="truncate text-base font-bold text-stone-900 sm:text-lg" title={judulHalaman}>
                    {judulHalaman}
                  </h1>
                  <span className={`badge badge-sm border ${role === "bos" ? "border-amber-300 bg-amber-50 text-amber-800" : "border-sky-300 bg-sky-50 text-sky-800"}`}>
                    {role === "bos" ? <Crown size={12} className="mr-1" /> : <Users size={12} className="mr-1" />}
                    {badgePeran}
                  </span>
                  <span className="badge badge-ghost badge-sm">Hanya lihat</span>
                </div>
                <p className="mt-0.5 text-[11px] text-stone-500 sm:text-xs">
                  {data?.mode === "pilih-brand"
                    ? "Pilih brand Pekerjaan atau Bisnis yang mau dilihat."
                    : role === "bos"
                      ? modulAktif
                        ? `Modul ${modulAktif === "bisnis" ? "Bisnis" : "Pekerjaan"} — semua brand yang ada.`
                        : "Semua Pekerjaan dan Bisnis yang ada."
                      : `Pekerjaan/Bisnis pada brand ini saja.`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {data && (
                <span className="hidden text-[10px] text-stone-400 sm:inline">
                  Diperbarui {data.updatedAt ? new Date(data.updatedAt).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "-"}
                </span>
              )}
              <button
                type="button"
                className="btn btn-outline btn-xs text-stone-600"
                onClick={() => muat({ senyap: true })}
                disabled={refreshing}
              >
                <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>
          </div>

          {/* BREADCRUMB */}
          {data && (
            <div className="flex flex-wrap items-center gap-1 text-[11px] text-stone-500">
              {role === "bos" ? (
                <button
                  type="button"
                  className="hover:text-stone-800"
                  onClick={() => gantiQuery({ modul: "", pt: "", brand: "", keg: "" })}
                >
                  Semua
                </button>
              ) : (
                <span>Tim</span>
              )}
              {modulAktif && (
                <>
                  <span>/</span>
                  {role === "bos" ? (
                    <button
                      type="button"
                      className="font-medium text-stone-700 hover:text-stone-900"
                      onClick={() => gantiQuery({ modul: modulAktif, pt: "", brand: "", keg: "" })}
                    >
                      {modulAktif === "bisnis" ? "Bisnis" : "Pekerjaan"}
                    </button>
                  ) : (
                    <span className="font-medium text-stone-700">
                      {modulAktif === "bisnis" ? "Bisnis" : "Pekerjaan"}
                    </span>
                  )}
                </>
              )}
              {selectedPT && (
                <>
                  <span>/</span>
                  <span className="truncate font-medium text-stone-700">{selectedPT.nama}</span>
                </>
              )}
              {selectedBrand && (
                <>
                  <span>/</span>
                  <span className="truncate font-medium text-stone-700">{selectedBrand.nama}</span>
                </>
              )}
              {selectedKegiatan && (
                <>
                  <span>/</span>
                  <span className="truncate font-medium text-stone-700">{selectedKegiatan.judul}</span>
                </>
              )}
            </div>
          )}

          {error && data && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-800">
              Gagal refresh: {error}. Data yang tampil mungkin sudah agak lama.
            </p>
          )}
        </div>
      </div>

      {/* TIM: PILIH BRAND */}
      {data?.mode === "pilih-brand" && (
        <div className="card border border-stone-200 bg-white shadow-sm">
          <div className="card-body p-4 sm:p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-stone-800">
              <Users size={18} /> Pilih brand
            </h2>
            {indeks.length === 0 ? (
              <p className="py-6 text-center text-sm italic text-stone-400">Belum ada PT atau brand.</p>
            ) : (
              <div className="space-y-3">
                {indeks.map((grup) => (
                  <div key={`${grup.modul}-${grup.ptId || "bisnis"}`} className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                    <p className="mb-2 flex items-center gap-1.5 text-sm font-bold text-stone-800">
                      {grup.modul === "bisnis" ? (
                        <Briefcase size={15} className="text-stone-500" />
                      ) : (
                        <Building2 size={15} className="text-stone-500" />
                      )}
                      {grup.modul === "bisnis" ? "Bisnis" : grup.ptNama}
                    </p>
                    {grup.brands.length === 0 ? (
                      <p className="text-xs italic text-stone-400">Belum ada brand.</p>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {grup.brands.map((brand) => (
                          <button
                            key={`${grup.modul}-${brand.id}`}
                            type="button"
                            className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-left text-sm text-stone-700 transition hover:border-stone-400 hover:bg-stone-100"
                            onClick={() =>
                              gantiQuery({
                                modul: grup.modul,
                                pt: grup.modul === "pekerjaan" ? grup.ptId : "",
                                brand: brand.id,
                                keg: "",
                              })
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
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* BOS: PILIH PT (PEKERJAAN) */}
      {data?.mode === "semua" && !ptId && !brandId && modulAktif !== "bisnis" && (
        <div className="card border border-stone-200 bg-white shadow-sm">
          <div className="card-body p-4 sm:p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-stone-800">
              <Building2 size={18} /> Pekerjaan <span className="text-xs font-normal text-stone-400">— pilih PT</span>
            </h2>
            {pekerjaan.length === 0 ? (
              <p className="py-6 text-center text-sm italic text-stone-400">Belum ada PT.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {pekerjaan.map((pt) => (
                  <button
                    key={pt.id}
                    type="button"
                    className="card border border-stone-200 bg-stone-50 text-left transition hover:border-stone-400 hover:bg-white"
                    onClick={() => gantiQuery({ modul: "pekerjaan", pt: pt.id, brand: "", keg: "" })}
                  >
                    <div className="card-body flex-row items-center gap-3 p-3.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-stone-200 text-stone-700">
                        <Building2 size={19} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-stone-900">{pt.nama}</p>
                        <p className="text-[11px] text-stone-500">
                          {pt.brands.length} brand · {pt.brands.reduce((n, b) => n + b.kegiatan.length, 0)} kegiatan
                        </p>
                      </div>
                      <ChevronKanan />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* BOS: PILIH BRAND (BISNIS) */}
      {data?.mode === "semua" && !ptId && !brandId && (modulAktif === "bisnis" || !modulAktif) && (
        <div className="card border border-stone-200 bg-white shadow-sm">
          <div className="card-body p-4 sm:p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-stone-800">
              <Briefcase size={18} /> Bisnis <span className="text-xs font-normal text-stone-400">— pilih brand</span>
            </h2>
            {bisnis.length === 0 ? (
              <p className="py-6 text-center text-sm italic text-stone-400">Belum ada brand di Bisnis.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {bisnis.map((brand) => (
                  <button
                    key={brand.id}
                    type="button"
                    className="card border border-stone-200 bg-stone-50 text-left transition hover:border-stone-400 hover:bg-white"
                    onClick={() => gantiQuery({ modul: "bisnis", pt: "", brand: brand.id, keg: "" })}
                  >
                    <div className="card-body flex-row items-center gap-3 p-3.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-stone-200 text-stone-700">
                        <Briefcase size={18} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-stone-900">{brand.nama}</p>
                        <p className="text-[11px] text-stone-500">{brand.kegiatan.length} kegiatan</p>
                      </div>
                      <ChevronKanan />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PT TIDAK DITEMUKAN */}
      {data?.mode === "semua" && ptId && !selectedPT && modulAktif !== "bisnis" && (
        <div className="card border border-stone-200 bg-white shadow-sm">
          <div className="card-body items-center p-6 text-center">
            <Building2 size={36} className="mb-2 text-stone-300" />
            <p className="text-sm font-semibold text-stone-800">PT tidak ditemukan</p>
            <p className="mt-1 text-xs text-stone-500">Mungkin PT sudah dihapus atau link-nya sudah berubah.</p>
            <button className="btn btn-primary btn-sm mt-4" onClick={() => gantiQuery({ modul: "", pt: "", brand: "", keg: "" })}>
              Lihat semua
            </button>
          </div>
        </div>
      )}

      {/* BOS: PILIH BRAND (PEKERJAAN) */}
      {data?.mode === "semua" && modulAktif === "pekerjaan" && selectedPT && !brandId && (
        <div className="card border border-stone-200 bg-white shadow-sm">
          <div className="card-body p-4 sm:p-5">
            <h2 className="mb-3 flex flex-wrap items-center gap-2 text-base font-bold text-stone-800">
              <Tag size={18} /> {selectedPT.nama} <span className="text-xs font-normal text-stone-400">— pilih brand</span>
            </h2>
            {selectedPT.brands.length === 0 ? (
              <p className="py-6 text-center text-sm italic text-stone-400">Belum ada brand di PT ini.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {selectedPT.brands.map((brand) => (
                  <button
                    key={brand.id}
                    type="button"
                    className="card border border-stone-200 bg-stone-50 text-left transition hover:border-stone-400 hover:bg-white"
                    onClick={() => gantiQuery({ modul: "pekerjaan", pt: selectedPT.id, brand: brand.id, keg: "" })}
                  >
                    <div className="card-body flex-row items-center gap-3 p-3.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-stone-200 text-stone-700">
                        <Tag size={18} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-stone-900">{brand.nama}</p>
                        <p className="text-[11px] text-stone-500">{brand.kegiatan.length} kegiatan</p>
                      </div>
                      <ChevronKanan />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* BRAND TIDAK DITEMUKAN */}
      {data && brandId && !selectedBrand && (data.mode === "semua" || data.mode === "brand") && (
        <div className="card border border-stone-200 bg-white shadow-sm">
          <div className="card-body items-center p-6 text-center">
            <Tag size={36} className="mb-2 text-stone-300" />
            <p className="text-sm font-semibold text-stone-800">Brand tidak ditemukan</p>
            <p className="mt-1 text-xs text-stone-500">Mungkin brand sudah dihapus atau link-nya sudah berubah.</p>
            <button
              className="btn btn-primary btn-sm mt-4"
              onClick={() => (role === "tim" ? router.replace(`/viewer/${ownerUid}`, { scroll: false }) : gantiQuery({ brand: "", keg: "" }))}
            >
              {role === "tim" ? "Ganti peran" : "Lihat brand lain"}
            </button>
          </div>
        </div>
      )}

      {/* DAFTAR KEGIATAN */}
      {selectedBrand && !kegId && (
        <div className="card border border-stone-200 bg-white shadow-sm">
          <div className="card-body p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex min-w-0 items-center gap-2 text-base font-bold text-stone-800">
                <ClipboardList size={18} className="shrink-0" />
                <span className="truncate">{selectedBrand.nama}</span>
                <span className="text-xs font-normal text-stone-400">— kegiatan</span>
              </h2>
              <span className="badge badge-ghost badge-sm">{selectedBrand.kegiatan.length} kegiatan</span>
            </div>

            {selectedBrand.kegiatan.length === 0 ? (
              <p className="py-6 text-center text-sm italic text-stone-400">Belum ada kegiatan.</p>
            ) : (
              <div className="space-y-2">
                {selectedBrand.kegiatan
                  .slice()
                  .sort((a, b) => String(b.tanggalMulai || b.tanggal || "").localeCompare(String(a.tanggalMulai || a.tanggal || "")))
                  .map((keg) => {
                    const kategori = cariMeta(metaAktif?.kategoriList, keg.kategori);
                    const prioritas = cariMeta(metaAktif?.prioritasList, keg.prioritas);
                    const sumber = cariMeta(metaAktif?.sumberList, keg.sumber);
                    return (
                      <button
                        key={keg.id}
                        type="button"
                        className="w-full rounded-xl border border-stone-200 bg-stone-50 p-3 text-left transition hover:border-stone-400 hover:bg-white"
                        onClick={() => gantiQuery({ modul: modulAktif, pt: modulAktif === "pekerjaan" ? (selectedPT?.id || ptId) : "", brand: selectedBrand.id, keg: keg.id })}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className={`min-w-0 flex-1 text-sm font-bold ${keg.status === "selesai" ? "text-stone-400 line-through" : "text-stone-800"}`}>
                            {keg.judul}
                          </p>
                          {keg.status === "selesai" && (
                            <span className="badge badge-sm border border-green-300 bg-green-100 text-green-700">Selesai</span>
                          )}
                        </div>
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-stone-500">
                          <Calendar size={12} /> {formatRentangViewer(keg.tanggalMulai, keg.tanggalSelesai, "pendek")}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {kategori && <span className={`rounded border px-2 py-0.5 text-[10px] ${kelasBadge(kategori.warna)}`}>{kategori.emoji ? `${kategori.emoji} ` : ""}{kategori.label}</span>}
                          {prioritas && <span className={`rounded border px-2 py-0.5 text-[10px] ${kelasBadge(prioritas.warna)}`}>{prioritas.label}</span>}
                          {sumber && <span className={`rounded border px-2 py-0.5 text-[10px] ${kelasBadge(sumber.warna)}`}>{sumber.label}</span>}
                        </div>
                      </button>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* KEGIATAN TIDAK DITEMUKAN */}
      {selectedBrand && kegId && !selectedKegiatan && (
        <div className="card border border-stone-200 bg-white shadow-sm">
          <div className="card-body items-center p-6 text-center">
            <ClipboardList size={36} className="mb-2 text-stone-300" />
            <p className="text-sm font-semibold text-stone-800">Kegiatan tidak ditemukan</p>
            <p className="mt-1 text-xs text-stone-500">Mungkin kegiatan sudah dihapus atau link-nya sudah berubah.</p>
            <button className="btn btn-primary btn-sm mt-4" onClick={() => gantiQuery({ keg: "" })}>
              Lihat kegiatan lain
            </button>
          </div>
        </div>
      )}

      {/* DETAIL KEGIATAN */}
      {selectedKegiatan && (
        <div className="space-y-3">
          <div className="card border border-stone-200 bg-white shadow-sm">
            <div className="card-body p-4 sm:p-5">
              <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                <h1 className="min-w-0 flex-1 text-lg font-bold text-stone-900 sm:text-xl">
                  {selectedKegiatan.judul}
                </h1>
                <span className={`badge badge-sm border ${selectedKegiatan.status === "selesai" ? "border-green-300 bg-green-100 text-green-700" : "border-stone-300 bg-stone-100 text-stone-600"}`}>
                  {selectedKegiatan.status === "selesai" ? "Selesai" : "Belum selesai"}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(() => {
                  const kategori = cariMeta(metaAktif?.kategoriList, selectedKegiatan.kategori);
                  return kategori ? <span className={`rounded border px-2 py-1 text-[10px] ${kelasBadge(kategori.warna)}`}>{kategori.emoji ? `${kategori.emoji} ` : ""}{kategori.label}</span> : null;
                })()}
                {(() => {
                  const prioritas = cariMeta(metaAktif?.prioritasList, selectedKegiatan.prioritas);
                  return prioritas ? <span className={`rounded border px-2 py-1 text-[10px] ${kelasBadge(prioritas.warna)}`}>{prioritas.label}</span> : null;
                })()}
                {(() => {
                  const sumber = cariMeta(metaAktif?.sumberList, selectedKegiatan.sumber);
                  return sumber ? <span className={`rounded border px-2 py-1 text-[10px] ${kelasBadge(sumber.warna)}`}>{sumber.label}</span> : null;
                })()}
              </div>

              <p className="mt-2 flex items-center gap-1 text-xs text-stone-500">
                <Calendar size={14} /> {formatRentangViewer(selectedKegiatan.tanggalMulai, selectedKegiatan.tanggalSelesai, "panjang")}
              </p>
              {selectedKegiatan.catatan && (
                <p className="mt-2 whitespace-pre-wrap rounded-lg bg-stone-50 p-2.5 text-sm text-stone-700">
                  {selectedKegiatan.catatan}
                </p>
              )}
            </div>
          </div>

          {(() => {
            const metaSections = Array.isArray(metaAktif?.sections) ? metaAktif.sections : [];
            const ids = new Set(metaSections.map((s) => s.id));
            const dariKegiatan = Object.keys(selectedKegiatan.sections || {})
              .filter((id) => !ids.has(id))
              .map((id) => ({ id, label: id, deskripsi: "" }));
            const daftarSection = [...metaSections, ...dariKegiatan];

            if (daftarSection.length === 0) {
              return (
                <div className="card border border-stone-200 bg-white shadow-sm">
                  <div className="card-body items-center p-5 text-center text-stone-400">
                    <Folder size={28} className="mb-1 opacity-60" />
                    <p className="text-xs">Belum ada section untuk kegiatan ini.</p>
                  </div>
                </div>
              );
            }

            return daftarSection.map((section) => {
              const catatan = selectedKegiatan.sections?.[section.id] || [];
              return (
                <div key={section.id} className="card border border-stone-200 bg-white shadow-sm">
                  <div className="card-body p-4 sm:p-5">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-sm font-bold text-stone-800">
                        <Folder size={15} /> {section.label}
                      </h3>
                      <span className="text-[10px] text-stone-400">{catatan.length} catatan</span>
                    </div>
                    {section.deskripsi && <p className="mb-2 text-[11px] text-stone-500">{section.deskripsi}</p>}
                    {catatan.length === 0 ? (
                      <p className="text-xs italic text-stone-400">Belum ada catatan di section ini.</p>
                    ) : (
                      <div className="space-y-2">
                        {catatan.map((cat) => (
                          <div key={cat.id} className="rounded-lg border border-stone-200 bg-stone-50 p-2.5">
                            <p className="whitespace-pre-wrap text-sm text-stone-800">{cat.teks}</p>
                            {cat.createdAt && (
                              <p className="mt-1 text-[10px] text-stone-400">
                                {formatTanggalViewer(cat.createdAt, "panjang")}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            });
          })()}

          {selectedKegiatan.gdriveUrl && (
            <div className="card border border-stone-200 bg-white shadow-sm">
              <div className="card-body p-4 sm:p-5">
                <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-stone-800">
                  <LinkIcon size={15} /> Link GDrive
                </h3>
                <a
                  href={selectedKegiatan.gdriveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link link-primary break-all text-sm"
                >
                  {selectedKegiatan.gdriveUrl}
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ChevronKanan() {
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

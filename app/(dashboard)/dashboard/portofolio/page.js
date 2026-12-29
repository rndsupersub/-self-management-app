// app/(dashboard)/dashboard/portofolio/page.js
// Ringkasan portofolio: satu layar untuk semua PT & brand.
// Hanya membaca data yang sudah ada (pekerjaan, bisnisBrands); tidak menulis
// apa pun. Klik brand langsung masuk ke halamannya.
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, onSnapshot } from "firebase/firestore";
import PageHeader from "@/components/PageHeader";
import ExportPDFButton from "@/components/ExportPDFButton";
import { ringkasanPortofolio } from "@/lib/ringkasanPortofolio";
import { isAkunBaru } from "@/lib/akunBaru";
import { pakaiTemplate } from "@/lib/templateAkun";
import { DEFAULT_PT, DEFAULT_PT_BARU, bersihkanTemplatePemilikPekerjaan } from "@/lib/pekerjaanData";
import { DEFAULT_BISNIS_BRANDS, DEFAULT_BISNIS_BRANDS_BARU, bersihkanTemplatePemilikBisnis } from "@/lib/bisnisData";
import { formatRupiah } from "@/lib/pembayaranVendor";
import { getTanggalHariIniLokal } from "@/lib/tanggalLokal";
import { Briefcase, Building2, Tag, AlertTriangle, Wallet, CheckCircle2, Clock, CalendarDays, Home, ArrowRight } from "lucide-react";

const KARTU = [
  { id: "jalan", label: "Sedang Jalan", ikon: Clock, warna: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  { id: "belum", label: "Belum Mulai", ikon: CalendarDays, warna: "border-stone-200 bg-stone-50 text-stone-600" },
  { id: "selesai", label: "Selesai", ikon: CheckCircle2, warna: "border-sky-200 bg-sky-50 text-sky-700" },
  { id: "lewat", label: "Lewat Tanggal", ikon: AlertTriangle, warna: "border-red-200 bg-red-50 text-red-700" },
];

export default function PortofolioPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pekerjaan, setPekerjaan] = useState([]);
  const [bisnisBrands, setBisnisBrands] = useState([]);
  const [jalur, setJalur] = useState("semua");
  const [ptId, setPtId] = useState("semua");
  const router = useRouter();

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      if (!u) {
        router.push("/login");
        return;
      }
      setUser(u);
    });
    return () => unsubAuth();
  }, [router]);

  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(
      doc(db, "users", user.uid),
      (snap) => {
        const data = { ...(snap.data() || {}), _uid: user.uid };
        const akunBaru = isAkunBaru(data);
        const pekerjaanMentah = Array.isArray(data.pekerjaan)
          ? pakaiTemplate(data, data.pekerjaan, DEFAULT_PT, DEFAULT_PT_BARU)
          : (akunBaru ? DEFAULT_PT_BARU : DEFAULT_PT);
        const bisnisMentah = Array.isArray(data.bisnisBrands)
          ? pakaiTemplate(data, data.bisnisBrands, DEFAULT_BISNIS_BRANDS, DEFAULT_BISNIS_BRANDS_BARU)
          : (akunBaru ? DEFAULT_BISNIS_BRANDS_BARU : DEFAULT_BISNIS_BRANDS);
        setPekerjaan(akunBaru ? bersihkanTemplatePemilikPekerjaan(pekerjaanMentah) : pekerjaanMentah);
        setBisnisBrands(akunBaru ? bersihkanTemplatePemilikBisnis(bisnisMentah) : bisnisMentah);
        setLoading(false);
      },
      (err) => {
        console.error("[portofolio] gagal memuat data:", err);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [user]);

  const ringkasan = useMemo(
    () => ringkasanPortofolio({ pekerjaan, bisnisBrands, hariIni: getTanggalHariIniLokal() }),
    [pekerjaan, bisnisBrands]
  );

  // PT yang dipilih sudah dihapus → kembali ke Semua PT.
  const ptAktif = ringkasan.pt.find((p) => p.id === ptId) || null;
  const ptTerpilih = ptAktif ? ptAktif.id : "semua";

  const brandTampil = useMemo(() => {
    const hasil = [];
    if (jalur === "semua" || jalur === "pekerjaan") {
      ringkasan.pt.forEach((pt) => {
        if (jalur === "pekerjaan" && ptTerpilih !== "semua" && pt.id !== ptTerpilih) return;
        pt.brands.forEach((b) => hasil.push(b));
      });
    }
    if (jalur === "semua" || jalur === "bisnis") {
      ringkasan.bisnis.forEach((b) => hasil.push(b));
    }
    return hasil;
  }, [ringkasan, jalur, ptTerpilih]);

  const totalTampil = useMemo(() => {
    const t = { brand: brandTampil.length, kegiatan: 0, jalan: 0, belum: 0, selesai: 0, lewat: 0, bentrok: 0, belumLunas: 0, totalBelumLunas: 0 };
    brandTampil.forEach((b) => {
      t.kegiatan += b.totalKegiatan;
      t.jalan += b.jalan;
      t.belum += b.belum;
      t.selesai += b.selesai;
      t.lewat += b.lewat;
      t.bentrok += b.bentrok;
      t.belumLunas += b.jumlahBelumLunas;
      t.totalBelumLunas += b.totalBelumLunas;
    });
    return t;
  }, [brandTampil]);

  if (loading) return <div className="p-6 text-sm text-stone-500">Memuat ringkasan...</div>;

  return (
    <div className="mx-auto max-w-6xl" id="export-area-konten" data-cetak-area="true">
      <div className="mb-4 flex items-center gap-1 text-sm text-gray-500" data-html2canvas-ignore="true">
        <button type="button" onClick={() => router.push("/dashboard")} className="flex cursor-pointer items-center gap-1 hover:text-primary">
          <Home size={14} /> Dashboard
        </button>
        <span>/</span>
        <span className="flex items-center gap-1"><Briefcase size={14} /> Portofolio</span>
      </div>

      <PageHeader
        icon={Briefcase}
        title="Ringkasan Portofolio"
        description="Semua PT dan brand dalam satu layar: kegiatan, jadwal bentrok, dan pembayaran vendor yang belum lunas."
        actions={
          <ExportPDFButton
            targetId="export-area-konten"
            fileName="Portofolio.pdf"
            title="Ringkasan Portofolio"
          />
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-1.5" data-html2canvas-ignore="true">
        {[
          { id: "semua", label: "Semua" },
          { id: "pekerjaan", label: "Pekerjaan" },
          { id: "bisnis", label: "Bisnis" },
        ].map((p) => (
          <button
            key={p.id}
            type="button"
            className={`btn btn-xs ${jalur === p.id ? "btn-neutral" : "btn-ghost text-stone-600"}`}
            onClick={() => setJalur(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>

      {jalur === "pekerjaan" && ringkasan.pt.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-1.5" data-html2canvas-ignore="true">
          <button
            type="button"
            className={`btn btn-xs ${ptTerpilih === "semua" ? "btn-neutral" : "btn-ghost text-stone-600"}`}
            onClick={() => setPtId("semua")}
          >
            Semua PT
          </button>
          {ringkasan.pt.map((pt) => (
            <button
              key={pt.id}
              type="button"
              className={`btn btn-xs ${ptTerpilih === pt.id ? "btn-neutral" : "btn-ghost text-stone-600"}`}
              onClick={() => setPtId(pt.id)}
            >
              {pt.nama}
            </button>
          ))}
        </div>
      )}

      {/* Ringkasan angka */}
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        <div className="rounded-xl border border-stone-200 bg-white p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-400">Brand</p>
          <p className="text-xl font-bold text-stone-800">{totalTampil.brand}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-400">Kegiatan</p>
          <p className="text-xl font-bold text-stone-800">{totalTampil.kegiatan}</p>
        </div>
        {KARTU.map((k) => (
          <div key={k.id} className={`rounded-xl border p-3 ${k.warna}`}>
            <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide">
              <k.ikon size={12} /> {k.label}
            </p>
            <p className="text-xl font-bold">{totalTampil[k.id]}</p>
          </div>
        ))}
        <div className={`rounded-xl border p-3 ${totalTampil.bentrok > 0 ? "border-amber-200 bg-amber-50 text-amber-800" : "border-stone-200 bg-white text-stone-600"}`}>
          <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide">
            <AlertTriangle size={12} /> Bentrok
          </p>
          <p className="text-xl font-bold">{totalTampil.bentrok}</p>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white p-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
          <Wallet size={14} /> Pembayaran vendor belum lunas
        </p>
        <p className="text-xs text-stone-500">
          {totalTampil.belumLunas} tagihan · <strong className="text-stone-800">{formatRupiah(totalTampil.totalBelumLunas)}</strong>
        </p>
      </div>

      {brandTampil.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          Belum ada brand untuk ditampilkan. Tambahkan dari menu Pekerjaan atau Bisnis.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {brandTampil.map((b) => (
            <button
              key={`${b.jalur}:${b.id}`}
              type="button"
              onClick={() => router.push(b.href)}
              className="group rounded-2xl border border-stone-200 bg-white p-4 text-left shadow-sm transition hover:border-stone-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-bold text-stone-800">
                    <Tag size={15} className="shrink-0 text-stone-500" />
                    <span className="truncate">{b.nama}</span>
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-stone-500">
                    <Building2 size={12} /> {b.jalur === "bisnis" ? "Bisnis" : b.ptNama}
                    <span className="mx-0.5">·</span> {b.totalKegiatan} kegiatan
                    {b.totalVendor > 0 && <> · {b.totalVendor} vendor</>}
                  </p>
                </div>
                <ArrowRight size={15} className="mt-1 shrink-0 text-stone-300 transition group-hover:text-stone-700" />
              </div>

              <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
                {KARTU.map((k) => (
                  <div key={k.id} className={`rounded-lg border px-1 py-1.5 ${k.warna}`}>
                    <p className="text-[9px] font-semibold leading-tight">{k.label}</p>
                    <p className="text-base font-bold leading-tight">{b[k.id]}</p>
                  </div>
                ))}
              </div>

              <div className="mt-3 space-y-1 border-t border-stone-100 pt-2 text-[11px]">
                <p className={b.bentrok > 0 ? "font-semibold text-amber-700" : "text-stone-500"}>
                  {b.bentrok > 0 ? ` ${b.bentrok} kegiatan bentrok jadwal` : "✓ Tidak ada jadwal bentrok"}
                </p>
                {b.jumlahBelumLunas > 0 ? (
                  <p className="text-stone-600">
                     {b.jumlahBelumLunas} pembayaran belum lunas · <strong>{formatRupiah(b.totalBelumLunas)}</strong>
                  </p>
                ) : (
                  <p className="text-stone-500">✓ Tidak ada pembayaran vendor yang belum lunas</p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

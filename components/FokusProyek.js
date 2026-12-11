// components/FokusProyek.js
// Ringkasan jadwal proyek di dashboard utama: apa yang sedang berjalan,
// apa yang telat, apa yang mulai besok, dan apa yang baru selesai.
// Sumber data sama dengan Time Schedule brand (pekerjaan + bisnis).
"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Clock, AlertTriangle, CalendarClock, CheckCircle2, Briefcase, ArrowRight } from "lucide-react";

function hariIni() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function geser(tanggal, jumlah) {
  const d = new Date(`${tanggal}T00:00:00`);
  d.setDate(d.getDate() + jumlah);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function tglPendek(tanggal) {
  if (!tanggal) return "-";
  const d = new Date(`${tanggal}T00:00:00`);
  if (Number.isNaN(d.getTime())) return tanggal;
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

const BAGIAN = [
  { id: "berjalan", judul: "Sedang Berjalan", emoji: "⏳", warna: "text-emerald-700 bg-emerald-50 border-emerald-200" },
  { id: "telat", judul: "Telat", emoji: "⚠️", warna: "text-red-700 bg-red-50 border-red-200" },
  { id: "besok", judul: "Mulai Besok", emoji: "🕓", warna: "text-amber-700 bg-amber-50 border-amber-200" },
  { id: "selesai", judul: "Baru Selesai", emoji: "✅", warna: "text-stone-600 bg-stone-100 border-stone-200" },
];

export default function FokusProyek({ pekerjaan = [], bisnisBrands = [] }) {
  const router = useRouter();

  const kegiatan = useMemo(() => {
    const hasil = [];
    (pekerjaan || []).forEach((pt) => {
      (pt.brands || []).forEach((brand) => {
        (brand.kegiatan || []).forEach((keg) => {
          hasil.push({
            ...keg,
            brandNama: brand.nama,
            lokasi: `PT ${pt.nama} · ${brand.nama}`,
            href: `/dashboard/pekerjaan/${pt.id}/${brand.id}`,
          });
        });
      });
    });
    (bisnisBrands || []).forEach((brand) => {
      (brand.kegiatan || []).forEach((keg) => {
        hasil.push({
          ...keg,
          brandNama: brand.nama,
          lokasi: `Bisnis ${brand.nama}`,
          href: `/dashboard/bisnis/${brand.id}`,
        });
      });
    });
    return hasil;
  }, [pekerjaan, bisnisBrands]);

  const kelompok = useMemo(() => {
    const today = hariIni();
    const besok = geser(today, 1);
    const hasil = { berjalan: [], telat: [], besok: [], selesai: [] };

    kegiatan.forEach((keg) => {
      const mulai = keg.tanggalMulai || keg.tanggal;
      const selesai = keg.tanggalSelesai || keg.tanggal || mulai;
      if (!mulai) return;

      if (keg.status === "selesai") {
        if (selesai >= geser(today, -7) && selesai <= today) hasil.selesai.push(keg);
        return;
      }
      if (selesai < today) hasil.telat.push(keg);
      else if (mulai <= today && selesai >= today) hasil.berjalan.push(keg);
      else if (mulai === besok) hasil.besok.push(keg);
    });

    Object.keys(hasil).forEach((id) => {
      hasil[id].sort((a, b) =>
        String(a.tanggalSelesai || a.tanggal || "").localeCompare(String(b.tanggalSelesai || b.tanggal || ""))
      );
    });
    return hasil;
  }, [kegiatan]);

  const totalAktif = kegiatan.filter((k) => k.status !== "selesai").length;

  if (kegiatan.length === 0) {
    return (
      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
          <Briefcase size={16} /> Fokus Jadwal Proyek
        </div>
        <p className="mt-2 text-sm text-gray-500">
          Belum ada kegiatan proyek. Tambahkan dari menu Pekerjaan atau Bisnis.
        </p>
        <button
          className="mt-3 btn btn-sm btn-outline text-gray-700"
          onClick={() => router.push("/dashboard/pekerjaan")}
        >
          Buka Pekerjaan <ArrowRight size={14} className="ml-1" />
        </button>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-gray-800">
            <Briefcase size={16} /> Fokus Jadwal Proyek
          </h2>
          <p className="text-xs text-gray-500">
            {totalAktif} kegiatan aktif · {kelompok.selesai.length} selesai 7 hari terakhir
          </p>
        </div>
        <div className="flex gap-2" data-html2canvas-ignore="true">
          <button className="btn btn-xs btn-ghost text-gray-600" onClick={() => router.push("/dashboard/pekerjaan")}>
            Pekerjaan
          </button>
          <button className="btn btn-xs btn-ghost text-gray-600" onClick={() => router.push("/dashboard/bisnis")}>
            Bisnis
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {BAGIAN.map((bagian) => {
          const daftar = kelompok[bagian.id] || [];
          return (
            <div key={bagian.id} className={`rounded-xl border p-3 ${bagian.warna}`}>
              <p className="flex items-center justify-between text-xs font-bold">
                <span>{bagian.emoji} {bagian.judul}</span>
                <span className="rounded-full bg-white/70 px-2 py-0.5 text-[11px]">{daftar.length}</span>
              </p>
              {daftar.length === 0 ? (
                <p className="mt-2 text-[11px] opacity-70">Tidak ada.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {daftar.slice(0, 3).map((keg) => (
                    <li key={`${keg.href}-${keg.id}`}>
                      <button
                        type="button"
                        className="w-full text-left text-[11px] leading-tight hover:underline"
                        onClick={() => router.push(keg.href)}
                        title={`${keg.judul} — ${keg.lokasi}`}
                      >
                        <span className="block truncate font-semibold">{keg.judul || "Tanpa nama"}</span>
                        <span className="block truncate opacity-80">
                          {keg.lokasi} · {tglPendek(keg.tanggalMulai || keg.tanggal)}–{tglPendek(keg.tanggalSelesai || keg.tanggal)}
                        </span>
                      </button>
                    </li>
                  ))}
                  {daftar.length > 3 && (
                    <li>
                      <button
                        type="button"
                        className="text-[11px] font-semibold hover:underline"
                        onClick={() => router.push(daftar[3].href)}
                      >
                        +{daftar.length - 3} kegiatan lain
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

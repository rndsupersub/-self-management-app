// components/FokusProyek.js
// Ringkasan jadwal proyek di dashboard utama: apa yang sedang berjalan,
// apa yang telat, apa yang mulai besok, dan apa yang baru selesai.
// Bertingkat seperti prinsip website: Pekerjaan / Bisnis → PT → brand.
// Supersub dan Velqo tidak dicampur, dan PT/brand baru otomatis ikut muncul.
"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, ArrowRight } from "lucide-react";

const KUNCI_SIMPAN = "fokus-jadwal-lingkup";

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

// Nama PT bisa sudah berawalan "PT". Jangan sampai jadi "PT PT Elfiqa".
function labelPt(nama) {
  const teks = String(nama || "").trim();
  if (!teks) return "PT";
  return /^pt\b/i.test(teks) ? teks : `PT ${teks}`;
}

const BAGIAN = [
  { id: "berjalan", judul: "Sedang Berjalan", emoji: "⏳", warna: "text-emerald-700 bg-emerald-50 border-emerald-200" },
  { id: "telat", judul: "Telat", emoji: "⚠️", warna: "text-red-700 bg-red-50 border-red-200" },
  { id: "besok", judul: "Mulai Besok", emoji: "🕓", warna: "text-amber-700 bg-amber-50 border-amber-200" },
  { id: "selesai", judul: "Baru Selesai", emoji: "✅", warna: "text-stone-600 bg-stone-100 border-stone-200" },
];

const AWAL = { jalur: "pekerjaan", ptId: null, brandId: null };

function bacaPilihan() {
  if (typeof window === "undefined") return AWAL;
  try {
    const simpan = window.localStorage.getItem(KUNCI_SIMPAN);
    if (!simpan) return AWAL;
    const isi = JSON.parse(simpan);
    if (!isi || typeof isi !== "object") return AWAL;
    return {
      jalur: isi.jalur === "bisnis" ? "bisnis" : "pekerjaan",
      ptId: typeof isi.ptId === "string" ? isi.ptId : null,
      brandId: typeof isi.brandId === "string" ? isi.brandId : null,
    };
  } catch {
    return AWAL;
  }
}

export default function FokusProyek({ pekerjaan = [], bisnisBrands = [] }) {
  const router = useRouter();
  // Pilihan bertingkat, tersimpan di perangkat ini seperti filter kalender.
  const [pilihan, setPilihan] = useState(bacaPilihan);

  const kegiatan = useMemo(() => {
    const hasil = [];
    (pekerjaan || []).forEach((pt) => {
      (pt.brands || []).forEach((brand) => {
        (brand.kegiatan || []).forEach((keg) => {
          hasil.push({
            ...keg,
            lingkupId: `brand:${pt.id}:${brand.id}`,
            ptId: pt.id,
            brandId: brand.id,
            jalur: "pekerjaan",
            lokasi: `${labelPt(pt.nama)} · ${brand.nama}`,
            href: `/dashboard/pekerjaan/${pt.id}/${brand.id}`,
          });
        });
      });
    });
    (bisnisBrands || []).forEach((brand) => {
      (brand.kegiatan || []).forEach((keg) => {
        hasil.push({
          ...keg,
          lingkupId: `bisnis:${brand.id}`,
          ptId: null,
          brandId: brand.id,
          jalur: "bisnis",
          lokasi: `Bisnis ${brand.nama}`,
          href: `/dashboard/bisnis/${brand.id}`,
        });
      });
    });
    return hasil;
  }, [pekerjaan, bisnisBrands]);

  // Pilihan yang PT/brandnya sudah dihapus kembali ke tingkat di atasnya.
  const ptAktif = (pekerjaan || []).find((pt) => pt.id === pilihan.ptId) || null;
  const jalur = pilihan.jalur;
  const ptId = jalur === "pekerjaan" && ptAktif ? ptAktif.id : null;
  const brandList = jalur === "pekerjaan" ? (ptAktif?.brands || []) : (bisnisBrands || []);
  const brandAktif = brandList.some((b) => b.id === pilihan.brandId) ? pilihan.brandId : null;

  const simpanPilihan = (baru) => {
    setPilihan(baru);
    try {
      window.localStorage.setItem(KUNCI_SIMPAN, JSON.stringify(baru));
    } catch {
      // localStorage bisa diblokir; pilihan tetap jalan di sesi ini.
    }
  };

  const pilihJalur = (baru) => simpanPilihan({ jalur: baru, ptId: null, brandId: null });
  const pilihPt = (id) => simpanPilihan({ jalur: "pekerjaan", ptId: id, brandId: null });
  const pilihBrand = (id) => simpanPilihan({ ...pilihan, jalur, ptId, brandId: id });

  const tersaring = kegiatan.filter((k) => {
    if (k.jalur !== jalur) return false;
    if (jalur === "pekerjaan" && ptId && k.ptId !== ptId) return false;
    if (brandAktif && k.brandId !== brandAktif) return false;
    return true;
  });

  const kelompok = (() => {
    const today = hariIni();
    const besok = geser(today, 1);
    const hasil = { berjalan: [], telat: [], besok: [], selesai: [] };

    tersaring.forEach((keg) => {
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
  })();

  const totalAktif = tersaring.filter((k) => k.status !== "selesai").length;
  // Label brand hanya perlu saat lebih dari satu brand tampil bersamaan.
  const brandTampil = new Set(tersaring.map((k) => k.lingkupId));
  const pisahBrand = brandTampil.size > 1;

  const keterangan = [
    jalur === "pekerjaan" ? "Pekerjaan" : "Bisnis",
    jalur === "pekerjaan" ? (ptAktif ? labelPt(ptAktif.nama) : "Semua PT") : null,
    brandAktif ? brandList.find((b) => b.id === brandAktif)?.nama : "Semua brand",
  ]
    .filter(Boolean)
    .join(" · ");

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

  const tombolLingkup = (aktif, label, onClick, judul) => (
    <button
      key={label}
      type="button"
      title={judul}
      className={`btn btn-xs shrink-0 ${aktif ? "btn-neutral" : "btn-ghost text-gray-600"}`}
      onClick={onClick}
    >
      {label}
    </button>
  );

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-gray-800">
            <Briefcase size={16} /> Fokus Jadwal Proyek
          </h2>
          <p className="text-xs text-gray-500">
            {keterangan} · {totalAktif} kegiatan aktif · {kelompok.selesai.length} selesai 7 hari terakhir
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

      {/* Tingkat 1: Pekerjaan atau Bisnis. */}
      <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto pb-1" data-html2canvas-ignore="true">
        {tombolLingkup(jalur === "pekerjaan", "🏢 Pekerjaan", () => pilihJalur("pekerjaan"), "Jadwal PT dan brand pekerjaan")}
        {tombolLingkup(jalur === "bisnis", "💼 Bisnis", () => pilihJalur("bisnis"), "Jadwal brand bisnis")}
      </div>

      {/* Tingkat 2: PT di dalam Pekerjaan. */}
      {jalur === "pekerjaan" && (pekerjaan || []).length > 0 && (
        <div className="-mx-1 mt-1.5 flex gap-1.5 overflow-x-auto pb-1" data-html2canvas-ignore="true">
          {tombolLingkup(!ptAktif, "Semua PT", () => pilihJalur("pekerjaan"), "Semua PT dan brand")}
          {(pekerjaan || []).map((pt) =>
            tombolLingkup(ptAktif?.id === pt.id, labelPt(pt.nama), () => pilihPt(pt.id), `Brand di ${labelPt(pt.nama)}`)
          )}
        </div>
      )}

      {/* Tingkat 3: brand. Pilih satu, atau "Semua brand" untuk keduanya. */}
      {((jalur === "pekerjaan" && ptAktif) || (jalur === "bisnis" && brandList.length > 0)) && (
        <div className="-mx-1 mt-1.5 flex gap-1.5 overflow-x-auto pb-1" data-html2canvas-ignore="true">
          {tombolLingkup(!brandAktif, "Semua brand", () => pilihBrand(null), "Tampilkan semua brand")}
          {brandList.map((brand) =>
            tombolLingkup(brandAktif === brand.id, brand.nama, () => pilihBrand(brand.id), `Jadwal ${brand.nama}`)
          )}
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {BAGIAN.map((bagian) => {
          const daftar = kelompok[bagian.id] || [];
          const batas = 3;
          const tampil = [];
          let grupTerakhir = null;
          let jumlahKegiatan = 0;
          for (const keg of daftar) {
            if (jumlahKegiatan >= batas) break;
            if (pisahBrand && keg.lokasi !== grupTerakhir) {
              tampil.push({ jenis: "label", teks: keg.lokasi, kunci: `l-${tampil.length}-${keg.lokasi}` });
              grupTerakhir = keg.lokasi;
            }
            tampil.push({ jenis: "kegiatan", keg, kunci: `${keg.href}-${keg.id}-${jumlahKegiatan}` });
            jumlahKegiatan += 1;
          }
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
                  {tampil.map((baris) =>
                    baris.jenis === "label" ? (
                      <li key={baris.kunci} className="pt-1 text-[10px] font-bold uppercase tracking-wide opacity-70">
                        {baris.teks}
                      </li>
                    ) : (
                      <li key={baris.kunci}>
                        <button
                          type="button"
                          className="w-full text-left text-[11px] leading-tight hover:underline"
                          onClick={() => router.push(baris.keg.href)}
                          title={`${baris.keg.judul} — ${baris.keg.lokasi}`}
                        >
                          <span className="block truncate font-semibold">{baris.keg.judul || "Tanpa nama"}</span>
                          <span className="block truncate opacity-80">
                            {!pisahBrand ? `${baris.keg.lokasi} · ` : ""}
                            {tglPendek(baris.keg.tanggalMulai || baris.keg.tanggal)}–
                            {tglPendek(baris.keg.tanggalSelesai || baris.keg.tanggal)}
                          </span>
                        </button>
                      </li>
                    )
                  )}
                  {daftar.length > batas && (
                    <li>
                      <button
                        type="button"
                        className="text-[11px] font-semibold hover:underline"
                        onClick={() => router.push(daftar[batas].href)}
                      >
                        +{daftar.length - batas} kegiatan lain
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

// components/RencanaKeuangan.js
// Bacaan Rencana untuk dompet pengeluaran dan goal yang sudah ada.
// Tidak membuat saldo atau transaksi baru; angka dihitung dari data lama.
"use client";

import { Target, Wallet, Calendar } from "lucide-react";
import {
  formatRupiah,
  formatTanggalRencana,
  getTanggalHariIni,
  hitungProgressGoal,
  hitungProgressWallet,
  hitungSisaBulanTenggat,
  hitungTerbayarRencana,
} from "@/lib/keuanganData";

const SATUAN_PERIODE = {
  mingguan: "per minggu",
  "2mingguan": "per 2 minggu",
  bulanan: "per bulan",
  alltime: "per periode",
};

export default function RencanaKeuangan({
  dompetList = [],
  goalsList = [],
  keuanganTransaksi = {},
  compact = false,
}) {
  const hariIni = getTanggalHariIni();

  const kewajiban = (Array.isArray(dompetList) ? dompetList : [])
    .filter((d) => d?.tipe === "spending" && Number(d.targetTotal) > 0)
    .map((d) => {
      const total = Number(d.targetTotal) || 0;
      const terbayar = hitungTerbayarRencana(
        keuanganTransaksi,
        d.id,
        d.rencanaMulai || "",
        hariIni
      );
      const periode = hitungProgressWallet(d, keuanganTransaksi);
      const persen = Math.max(0, Math.min(100, Math.round((terbayar / total) * 100)));
      return {
        ...d,
        total,
        terbayar,
        persen,
        sisa: Math.max(total - terbayar, 0),
        realisasiPeriode: periode.realisasi || 0,
        budgetPeriode: periode.budget || 0,
      };
    });

  const tabungan = (Array.isArray(goalsList) ? goalsList : [])
    .filter((g) => g?.tenggat)
    .map((g) => {
      const progress = hitungProgressGoal(g, dompetList, keuanganTransaksi);
      const sisaDana = Math.max((progress.target || 0) - (progress.saldo || 0), 0);
      const sisaBulan = hitungSisaBulanTenggat(g.tenggat, hariIni);
      return {
        ...g,
        ...progress,
        sisaDana,
        sisaBulan,
        saranBulanan: sisaBulan > 0 ? Math.ceil(sisaDana / sisaBulan) : 0,
      };
    });

  if (kewajiban.length === 0 && tabungan.length === 0) return null;

  const isi = (
    <>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <h3 className="flex items-center gap-1 text-sm font-bold text-gray-800">
          <Target size={16} /> Rencana
        </h3>
        <span className="text-[11px] text-gray-500">
          Total dan kewajiban dihitung dari transaksi yang sudah ada.
        </span>
      </div>

      <div className="space-y-3">
        {kewajiban.map((d) => {
          const lewat = d.budgetPeriode > 0 && d.realisasiPeriode > d.budgetPeriode;
          return (
            <div key={`rencana-dompet-${d.id}`} className="rounded border border-gray-200 bg-gray-50 p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="flex items-center gap-1 text-sm font-semibold text-gray-800">
                  <Wallet size={14} /> {d.nama}
                </span>
                <span className="text-xs text-gray-500">
                  {d.persen}% dari {formatRupiah(d.total)}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Terbayar {formatRupiah(d.terbayar)} · sisa {formatRupiah(d.sisa)}
              </p>
              <progress className="progress w-full h-2 mt-1" value={d.persen} max="100" />
              <p className="mt-1 text-xs text-gray-500">
                Kewajiban {SATUAN_PERIODE[d.periode] || "per periode"}: {formatRupiah(d.budgetPeriode)} · Pakai periode ini: {formatRupiah(d.realisasiPeriode)}
                {lewat ? ` · lewat ${formatRupiah(d.realisasiPeriode - d.budgetPeriode)}` : ""}
              </p>
              {(d.rencanaMulai || d.rencanaTenggat) && (
                <p className="mt-1 flex items-center gap-1 text-[11px] text-gray-400">
                  <Calendar size={12} />
                  {d.rencanaMulai ? `Dihitung sejak ${formatTanggalRencana(d.rencanaMulai)}` : ""}
                  {d.rencanaMulai && d.rencanaTenggat ? " · " : ""}
                  {d.rencanaTenggat ? `Tenggat ${formatTanggalRencana(d.rencanaTenggat)}` : ""}
                </p>
              )}
            </div>
          );
        })}

        {tabungan.map((g) => (
          <div key={`rencana-goal-${g.id}`} className="rounded border border-gray-200 bg-gray-50 p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="flex items-center gap-1 text-sm font-semibold text-gray-800">
                <Target size={14} /> {g.nama}
              </span>
              <span className="text-xs text-gray-500">{g.persen}% dari {formatRupiah(g.target)}</span>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-gray-500">
              <Calendar size={12} /> Tenggat {formatTanggalRencana(g.tenggat)}
              {g.sisaBulan > 0 ? ` · ${g.sisaBulan} bulan lagi` : " · sudah lewat"}
              {" · "}terkumpul {formatRupiah(g.saldo)} · sisa {formatRupiah(g.sisaDana)}
            </p>
            {g.sisaBulan > 0 && g.sisaDana > 0 && (
              <p className="mt-1 text-xs text-gray-500">
                Perlu ditabung sekitar <b className="text-gray-700">{formatRupiah(g.saranBulanan)} per bulan</b>.
              </p>
            )}
          </div>
        ))}
      </div>
    </>
  );

  if (compact) {
    return <div className="rounded border border-gray-200 bg-white p-4">{isi}</div>;
  }

  return (
    <div className="card bg-white shadow border border-gray-200">
      <div className="card-body p-4">{isi}</div>
    </div>
  );
}

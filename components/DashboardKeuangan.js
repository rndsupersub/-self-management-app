// components/DashboardKeuangan.js
"use client";

import { useMemo, useState } from "react";
import { DEFAULT_DOMPET, DEFAULT_GOALS, DEFAULT_SETTING, DEFAULT_KATEGORI, formatRupiah, hitungCash, hitungTotalTabungan, daftarPemakaianTabungan, formatTanggalPendek, hitungPengeluaranMingguIni, hitungHealthScore, hitungProgressWallet, getWalletStatus, hitungProgressGoal, generateSmartAlert, namaKategoriTransaksi, getBulanRange, getTanggalHariIni, tambahHari } from "@/lib/keuanganData";
import { Wallet, ArrowUpRight, Calendar, Activity, HeartPulse, Target, Landmark, MessageSquare, TrendingUp, BarChart3, Bell, CheckCircle2, AlertTriangle, Info, ChevronLeft, ChevronRight } from "lucide-react";
import GrafikGaris from "@/components/GrafikGaris";
import RencanaKeuangan from "@/components/RencanaKeuangan";
import { segmenPeriode, ringkasPeriode } from "@/lib/riwayatKeuangan";
import { formatTanggalLokal, parseTanggalLokal } from "@/lib/tanggalLokal";
import { MODE_PERIODE_DASHBOARD, getRentangDashboard, geserAcuan, labelKartuPeriode, bisaMajuPeriode } from "@/lib/periodeDashboard";

export default function DashboardKeuangan({ dompetList = DEFAULT_DOMPET, goalsList = DEFAULT_GOALS, keuanganTransaksi = {}, setting = DEFAULT_SETTING, kategoriList = DEFAULT_KATEGORI }) {
  const [timeRange, setTimeRange] = useState("6-bulan"); // "1-bulan", "3-bulan", "6-bulan", "1-tahun"
  const hariIni = getTanggalHariIni();
  const [modePeriode, setModePeriode] = useState("bulan");
  const [acuan, setAcuan] = useState(() => getTanggalHariIni());

  // Periode acuan dashboard: bisa mundur ke kemarin, bulan lalu, tahun lalu.
  // Rentang dihitung lokal (WIB), sama seperti tab Riwayat.
  const rentang = useMemo(() => getRentangDashboard(modePeriode, acuan), [modePeriode, acuan]);
  const labelKartu = useMemo(
    () => labelKartuPeriode(modePeriode, acuan, rentang, hariIni),
    [modePeriode, acuan, rentang, hariIni]
  );
  const bisaMaju = useMemo(
    () => bisaMajuPeriode(modePeriode, acuan, hariIni),
    [modePeriode, acuan, hariIni]
  );
  const labelMinggu = useMemo(() => {
    const r = getRentangDashboard("minggu", acuan);
    return labelKartuPeriode("minggu", acuan, r, hariIni);
  }, [acuan, hariIni]);

  // Untuk periode yang sudah lewat, angka mengikuti posisi akhir periode itu.
  // Untuk periode berjalan, tetap pakai hari ini (perilaku lama).
  const tanggalPotong = rentang.selesai < hariIni ? rentang.selesai : hariIni;
  const sampaiTanggal = tanggalPotong < hariIni ? tanggalPotong : null;

  const periode = useMemo(() => ringkasPeriode(keuanganTransaksi, rentang), [keuanganTransaksi, rentang]);
  const pengeluaranPeriode = periode.total.keluar + periode.total.sedekah + periode.total.pakai_tabungan;

  const cash = useMemo(() => hitungCash(keuanganTransaksi, sampaiTanggal), [keuanganTransaksi, sampaiTanggal]);
  const tabunganSaya = useMemo(
    () => hitungTotalTabungan(keuanganTransaksi, sampaiTanggal),
    [keuanganTransaksi, sampaiTanggal]
  );
  const totalAset = cash + tabunganSaya;
  const pemakaianTabungan = useMemo(
    () => daftarPemakaianTabungan(keuanganTransaksi, { kategoriList, dompetList, sampaiTanggal }),
    [keuanganTransaksi, kategoriList, dompetList, sampaiTanggal]
  );
  const pengeluaranMinggu = useMemo(() => hitungPengeluaranMingguIni(keuanganTransaksi, acuan), [keuanganTransaksi, acuan]);
  const healthScore = useMemo(
    () => hitungHealthScore(dompetList, goalsList, keuanganTransaksi, setting, tanggalPotong),
    [dompetList, goalsList, keuanganTransaksi, setting, tanggalPotong]
  );

  const dompetData = useMemo(() => {
    return (dompetList || [])
      .filter((d) => d?.tipe !== "pemasukan")
      .map((d) => {
        const progress = hitungProgressWallet(d, keuanganTransaksi, tanggalPotong, sampaiTanggal, goalsList);
        const status = getWalletStatus(d, progress.persen, setting);
        return { ...d, ...progress, status };
      });
  }, [dompetList, keuanganTransaksi, setting, tanggalPotong, sampaiTanggal, goalsList]);

  // Uang masuk per dompet pemasukan (gaji harian, mingguan, bulanan, dll) untuk
  // periode yang dipilih. Transaksi masuk lama yang belum punya dompet
  // pemasukan tetap ditampilkan di baris terpisah supaya semua uang terlihat.
  const dompetPemasukan = useMemo(() => {
    const daftar = (dompetList || []).filter((d) => d?.tipe === "pemasukan");
    const totalPerDompet = {};
    let totalTanpaDompet = 0;
    const idPemasukan = new Set(daftar.map((d) => d.id));
    periode.list.forEach((t) => {
      if (t.jenis !== "masuk") return;
      const nominal = Number(t.nominal) || 0;
      if (idPemasukan.has(t.walletId)) {
        totalPerDompet[t.walletId] = (totalPerDompet[t.walletId] || 0) + nominal;
      } else {
        totalTanpaDompet += nominal;
      }
    });
    const hasil = daftar.map((d) => ({ ...d, totalMasuk: totalPerDompet[d.id] || 0 }));
    if (totalTanpaDompet > 0) {
      hasil.push({ id: "_belum_bersumber", nama: "Belum masuk dompet pemasukan", totalMasuk: totalTanpaDompet });
    }
    return hasil;
  }, [dompetList, periode]);

  const goalsData = useMemo(() => {
    return (goalsList || []).map((g) => {
      const progress = hitungProgressGoal(g, dompetList, keuanganTransaksi, sampaiTanggal);
      return { ...g, ...progress };
    });
  }, [goalsList, dompetList, keuanganTransaksi, sampaiTanggal]);

  const topPengeluaran = useMemo(() => {
    const flat = periode.list.filter((t) => t.jenis === "keluar" || t.jenis === "sedekah" || t.jenis === "pakai_tabungan");

    // Resolusi kategori satu sumber: lib/keuanganData
    // (kategoriId → kategori lama → nama dompet), sama seperti tab Riwayat.
    const grouped = {};
    flat.forEach((t) => {
      const key = namaKategoriTransaksi(t, kategoriList, dompetList);
      if (!grouped[key]) grouped[key] = 0;
      grouped[key] += parseInt(t.nominal) || 0;
    });
    return Object.entries(grouped).map(([kategori, total]) => ({ kategori, total })).sort((a, b) => b.total - a.total).slice(0, 5);
  }, [periode, kategoriList, dompetList]);

  // Tren: 1 bulan → per minggu (biar bukan cuma satu batang), 3/6/12 bulan → per bulan.
  // Ujung tren mengikuti periode yang dipilih, bukan selalu hari ini.
  // Segmen dihitung segmenPeriode — sumber yang sama dengan tab Riwayat.
  const tren = useMemo(() => {
    const acuanTren = parseTanggalLokal(tanggalPotong) || new Date();
    // Grafik garis: satu titik per minggu/bulan, tanpa pembanding (garis
    // periode lalu hanya dipakai di tab Riwayat).
    const bentuk = (s) => ({
      label: s.label,
      sekarangMasuk: s.masuk,
      sekarangKeluar: s.keluar + s.sedekah + (s.pakai_tabungan || 0),
      laluMasuk: null,
      laluKeluar: null,
    });

    if (timeRange === "1-bulan") {
      const bulan = getBulanRange(formatTanggalLokal(acuanTren));
      return segmenPeriode(
        keuanganTransaksi,
        { mulai: bulan.tanggalMulai, selesai: bulan.tanggalSelesai },
        "minggu"
      ).map(bentuk);
    }

    const jumlahBulan = timeRange === "3-bulan" ? 3 : timeRange === "6-bulan" ? 6 : 12;
    const mulai = new Date(acuanTren.getFullYear(), acuanTren.getMonth() - (jumlahBulan - 1), 1);
    const selesai = new Date(acuanTren.getFullYear(), acuanTren.getMonth() + 1, 0);
    return segmenPeriode(
      keuanganTransaksi,
      { mulai: formatTanggalLokal(mulai), selesai: formatTanggalLokal(selesai) },
      "bulan"
    ).map(bentuk);
  }, [keuanganTransaksi, timeRange, tanggalPotong]);

  const alerts = useMemo(
    () => generateSmartAlert(dompetList, goalsList, keuanganTransaksi, setting, tanggalPotong),
    [dompetList, goalsList, keuanganTransaksi, setting, tanggalPotong]
  );

  const jumlahBulanTren = timeRange === "3-bulan" ? 3 : timeRange === "6-bulan" ? 6 : 12;
  const namaBulanTren = (parseTanggalLokal(tanggalPotong) || new Date()).toLocaleDateString("id-ID", {
    month: "short",
    year: "numeric",
  });
  const labelTren =
    timeRange === "1-bulan" ? labelKartu : `${jumlahBulanTren} bulan s.d. ${namaBulanTren}`;

  const pilihHariIni = () => { setModePeriode("hari"); setAcuan(hariIni); };
  const pilihKemarin = () => { setModePeriode("hari"); setAcuan(tambahHari(hariIni, -1)); };
  const pilihBulanLalu = () => { setModePeriode("bulan"); setAcuan(geserAcuan("bulan", hariIni, -1)); };
  const pilihTahunLalu = () => { setModePeriode("tahun"); setAcuan(geserAcuan("tahun", hariIni, -1)); };

  return (
    <div className="space-y-4">
      {/* PILIH PERIODE */}
      <div className="card bg-white shadow border border-gray-200" data-html2canvas-ignore="true">
        <div className="card-body p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Calendar size={14} className="text-gray-500" />
              <span className="text-xs text-gray-500">Periode</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className="btn btn-ghost btn-xs btn-square"
                  aria-label="Periode sebelumnya"
                  onClick={() => setAcuan(geserAcuan(modePeriode, acuan, -1))}
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="text-xs font-semibold text-gray-700 min-w-[140px] text-center">
                  {rentang.label}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs btn-square"
                  aria-label="Periode berikutnya"
                  disabled={!bisaMaju}
                  onClick={() => setAcuan(geserAcuan(modePeriode, acuan, 1))}
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
            <div className="tabs tabs-boxed bg-base-200 p-1 max-w-full flex-wrap">
              {MODE_PERIODE_DASHBOARD.map((m) => (
                <button
                  key={m.kunci}
                  type="button"
                  className={`tab tab-xs whitespace-nowrap ${modePeriode === m.kunci ? "tab-active bg-stone-800 text-white font-semibold" : "text-gray-600"}`}
                  onClick={() => setModePeriode(m.kunci)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              className="input input-bordered input-xs text-gray-800 bg-white"
              value={acuan}
              onChange={(e) => { if (e.target.value) setAcuan(e.target.value); }}
              aria-label="Tanggal acuan"
            />
            <button type="button" className="btn btn-ghost btn-xs text-gray-600" onClick={pilihHariIni}>Hari ini</button>
            <button type="button" className="btn btn-ghost btn-xs text-gray-600" onClick={pilihKemarin}>Kemarin</button>
            <button type="button" className="btn btn-ghost btn-xs text-gray-600" onClick={pilihBulanLalu}>Bulan lalu</button>
            <button type="button" className="btn btn-ghost btn-xs text-gray-600" onClick={pilihTahunLalu}>Tahun lalu</button>
            <span className="text-[10px] text-gray-400">
              Data tidak berubah; ini hanya menggeser tampilan periode.
            </span>
          </div>
        </div>
      </div>

      {/* 6 KARTU RINGKASAN */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        <div className={`card shadow border ${cash < 0 ? "bg-red-50 border-red-300" : cash < 300000 ? "bg-yellow-50 border-yellow-300" : "bg-white border-gray-200"}`}>
          <div className="card-body p-4">
            <p className="text-xs text-gray-500 mb-1 flex items-center gap-1"><Wallet size={14}/> Cash Tersedia</p>
            <p className={`text-xl font-bold ${cash < 0 ? "text-error" : cash < 300000 ? "text-yellow-700" : "text-gray-800"}`}>{formatRupiah(cash)}</p>
            {sampaiTanggal && <p className="text-[10px] text-gray-400 mt-1">per {tanggalPotong}</p>}
          </div>
        </div>

        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-4">
            <p className="text-xs text-gray-500 mb-1 flex items-center gap-1"><Landmark size={14}/> Tabungan Saya</p>
            <p className="text-xl font-bold text-stone-700">{formatRupiah(tabunganSaya)}</p>
            <p className="text-[10px] text-gray-400 mt-1">
              Semua setoran − pakai tabungan{sampaiTanggal ? ` · per ${tanggalPotong}` : ""}
            </p>
            {pemakaianTabungan.length > 0 && (
              <div className="mt-2 border-t border-gray-100 pt-1.5 space-y-0.5">
                <p className="text-[10px] font-semibold text-gray-500">Pemakaian tabungan terakhir:</p>
                {pemakaianTabungan.slice(0, 5).map((p) => (
                  <p key={p.id} className="text-[10px] text-gray-600 break-words">
                    {formatTanggalPendek(p.tanggal)} · {p.namaDompet} · {p.namaUntuk || p.namaKategori} · {formatRupiah(p.nominal)}
                    {p.catatan ? ` · ${p.catatan}` : ""}
                  </p>
                ))}
                {pemakaianTabungan.length > 5 && (
                  <p className="text-[10px] text-gray-400">+{pemakaianTabungan.length - 5} pemakaian lain</p>
                )}
                <p className="text-[10px] text-gray-400">Rincian per dompet ada di Kelola Dompet.</p>
              </div>
            )}
          </div>
        </div>

        <div className={`card shadow border ${totalAset < 0 ? "bg-red-50 border-red-300" : "bg-white border-gray-200"}`}>
          <div className="card-body p-4">
            <p className="text-xs text-gray-500 mb-1 flex items-center gap-1"><Wallet size={14}/> Total Aset</p>
            <p className={`text-xl font-bold ${totalAset < 0 ? "text-error" : "text-gray-800"}`}>{formatRupiah(totalAset)}</p>
            <p className="text-[10px] text-gray-400 mt-1">
              Cash Tersedia + Tabungan Saya{sampaiTanggal ? ` · per ${tanggalPotong}` : ""}
            </p>
          </div>
        </div>

        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-4">
            <p className="text-xs text-gray-500 mb-1 flex items-center gap-1"><ArrowUpRight size={14}/> Pengeluaran {labelKartu}</p>
            <p className="text-xl font-bold text-gray-800">{formatRupiah(pengeluaranPeriode)}</p>
            <p className="text-[10px] text-gray-400 mt-1">{rentang.label}</p>
          </div>
        </div>

        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-4">
            <p className="text-xs text-gray-500 mb-1 flex items-center gap-1"><Calendar size={14}/> Pengeluaran {labelMinggu}</p>
            <p className="text-xl font-bold text-gray-800">{formatRupiah(pengeluaranMinggu)}</p>
          </div>
        </div>

        <div className={`card shadow border ${healthScore.warna === "green" ? "bg-green-50 border-green-300" : healthScore.warna === "orange" ? "bg-orange-50 border-orange-300" : "bg-red-50 border-red-300"}`}>
          <div className="card-body p-4">
            <p className="text-xs text-gray-500 mb-1 flex items-center gap-1"><Activity size={14}/> Health Score</p>
            <div className="flex items-baseline gap-2">
              <p className={`text-2xl font-bold ${healthScore.warna === "green" ? "text-green-700" : healthScore.warna === "orange" ? "text-orange-700" : "text-error"}`}>{healthScore.total}</p>
              <span className="text-xs text-gray-500">/ 100</span>
            </div>
            <p className="text-xs mt-1 flex items-center gap-1">
              {healthScore.warna === "green" ? <CheckCircle2 size={12} className="text-green-600"/> : healthScore.warna === "orange" ? <AlertTriangle size={12} className="text-orange-600"/> : <AlertTriangle size={12} className="text-error"/>} {healthScore.kategori}
            </p>
            {sampaiTanggal && <p className="text-[10px] text-gray-400 mt-1">per {tanggalPotong}</p>}
          </div>
        </div>
      </div>

      <RencanaKeuangan
        dompetList={dompetList}
        goalsList={goalsList}
        keuanganTransaksi={keuanganTransaksi}
      />

      {/* ARUS UANG PERIODE: MASUK, KELUAR, TABUNGAN, SEDEKAH */}
      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-3">
          <p className="text-xs text-gray-500 mb-2">Arus uang {labelKartu} · {rentang.label}</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs [&>div]:min-w-0 [&>div]:break-words">
            <div className="rounded border border-green-200 bg-green-50 p-2">
              <p className="text-green-700">Uang Masuk</p>
              <p className="font-bold text-green-800">{formatRupiah(periode.total.masuk)}</p>
            </div>
            <div className="rounded border border-red-200 bg-red-50 p-2">
              <p className="text-error">Uang Keluar</p>
              <p className="font-bold text-red-800">{formatRupiah(periode.total.keluar)}</p>
            </div>
            <div className="rounded border border-stone-200 bg-stone-100 p-2">
              <p className="text-stone-700">Ditabung</p>
              <p className="font-bold text-stone-900">{formatRupiah(periode.total.tabungan)}</p>
            </div>
            <div className="rounded border border-orange-200 bg-orange-50 p-2">
              <p className="text-orange-700">Sedekah</p>
              <p className="font-bold text-orange-800">{formatRupiah(periode.total.sedekah)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* HEALTH SCORE BREAKDOWN */}
      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          <h3 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-1"><HeartPulse size={16}/> Rincian Health Score</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 [&>div]:min-w-0">
            <div className="bg-stone-100 rounded p-2 border border-stone-200"><p className="text-xs text-gray-600 flex items-center gap-1"><Wallet size={12}/> Budget</p><p className="text-base font-bold text-stone-700">{healthScore.breakdown.budgetScore} / 40</p></div>
            <div className="bg-stone-100 rounded p-2 border border-stone-200"><p className="text-xs text-gray-600 flex items-center gap-1"><Target size={12}/> Goals</p><p className="text-base font-bold text-stone-800">{healthScore.breakdown.goalsScore} / 30</p></div>
            <div className="bg-green-50 rounded p-2 border border-green-200"><p className="text-xs text-gray-600 flex items-center gap-1"><Landmark size={12}/> Tabungan</p><p className="text-base font-bold text-green-700">{healthScore.breakdown.tabunganScore} / 20</p></div>
            <div className="bg-orange-50 rounded p-2 border border-orange-200"><p className="text-xs text-gray-600 flex items-center gap-1"><MessageSquare size={12}/> Konsistensi</p><p className="text-base font-bold text-orange-700">{healthScore.breakdown.konsistensiScore} / 10</p></div>
          </div>
        </div>
      </div>

      {/* STATUS DOMPET */}
      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          <h3 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-1"><Wallet size={16}/> Status Dompet ({dompetData.length})</h3>
          <div className="space-y-2">
            {dompetData.map((d) => (
              <div key={d.id} className="p-3 rounded border border-gray-200 bg-gray-50">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-sm font-semibold text-gray-800">{d.nama}</span>
                  <span className="text-xs flex items-center gap-1">
                    {d.status.warna === "red" ? <AlertTriangle size={12} className="text-error"/> : d.status.warna === "yellow" ? <AlertTriangle size={12} className="text-yellow-500"/> : <CheckCircle2 size={12} className="text-green-500"/>} {d.status.label}
                  </span>
                </div>
                <progress className={`progress w-full h-2 ${d.status.warna === "red" ? "progress-error" : d.status.warna === "yellow" ? "progress-warning" : "progress-success"}`} value={Math.min(d.persen, 100)} max="100" />
                <div className="flex justify-between text-xs text-gray-500 mt-1"><span>{d.tipe === "target" ? "Terkumpul " : ""}{formatRupiah(d.realisasi)}{d.budget > 0 ? ` / ${formatRupiah(d.budget)}` : " · tanpa budget"}</span><span>{d.budget > 0 ? `${d.persen}%` : ""}</span></div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* UANG MASUK PER DOMPET PEMASUKAN */}
      {dompetPemasukan.length > 0 && (
        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-4">
            <h3 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-1"><Wallet size={16}/> Uang Masuk per Dompet ({labelKartu})</h3>
            <div className="space-y-2">
              {dompetPemasukan.map((d) => (
                <div key={d.id} className="flex justify-between items-center p-2 rounded border border-gray-200 bg-gray-50">
                  <span className="text-sm text-gray-700">{d.nama}</span>
                  <span className="text-sm font-semibold text-green-700">{formatRupiah(d.totalMasuk)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PROGRESS GOALS */}
      {goalsData.length > 0 && (
        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-4">
            <h3 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-1"><Target size={16}/> Progress Goals ({goalsData.length})</h3>
            <div className="space-y-3">
              {goalsData.map((goal) => (
                <div key={goal.id}>
                  <div className="flex justify-between text-xs mb-1"><span className="font-medium text-gray-700">{goal.nama}</span><span className="text-gray-500">{formatRupiah(goal.saldo)} / {formatRupiah(goal.target)} ({goal.persen}%)</span></div>
                  <progress className={`progress w-full h-2 ${goal.persen >= 100 ? "progress-success" : goal.persen >= 50 ? "progress-primary" : "progress-warning"}`} value={goal.persen} max="100" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TOP 5 PENGELUARAN */}
      {topPengeluaran.length > 0 && (
        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-4">
            <h3 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-1"><TrendingUp size={16}/> Top 5 Pengeluaran ({labelKartu})</h3>
            <div className="space-y-2">
              {topPengeluaran.map((item, idx) => (
                <div key={item.kategori} className="flex justify-between items-center p-2 rounded border border-gray-200 bg-gray-50"><span className="text-sm text-gray-700">{idx + 1}. {item.kategori}</span><span className="text-sm font-semibold text-error">{formatRupiah(item.total)}</span></div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ANALYTICS BULANAN */}
      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          <div className="flex flex-wrap justify-between items-center mb-3 gap-2">
            <h3 className="text-sm font-bold text-gray-800 flex items-center gap-1"><BarChart3 size={16}/> Tren Keuangan</h3>
            <select className="select select-bordered select-xs text-gray-800 bg-white" value={timeRange} onChange={(e) => setTimeRange(e.target.value)}>
              <option value="1-bulan">Bulanan (per minggu)</option>
              <option value="3-bulan">Triwulan (3 bulan)</option>
              <option value="6-bulan">Semester (6 bulan)</option>
              <option value="1-tahun">Tahunan (12 bulan)</option>
            </select>
          </div>
          <GrafikGaris
            data={tren}
            labelSekarang={labelTren}
            labelLalu="Periode sebelumnya"
          />
        </div>
      </div>

      {/* SMART ALERT */}
      {alerts.length > 0 && (
        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-4">
            <h3 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-1"><Bell size={16}/> Smart Alert ({alerts.length})</h3>
            <div className="space-y-2">
              {alerts.map((alert, idx) => (
                <div key={idx} className={`rounded p-2 border text-xs flex items-start gap-1 ${alert.tipe === "danger" ? "bg-red-50 border-red-200 text-red-800" : alert.tipe === "warning" ? "bg-yellow-50 border-yellow-200 text-yellow-800" : alert.tipe === "success" ? "bg-green-50 border-green-200 text-green-800" : "bg-stone-100 border-stone-200 text-stone-800"}`}>
                  {alert.tipe === "danger" ? <AlertTriangle size={14} className="mt-0.5 shrink-0"/> : alert.tipe === "warning" ? <AlertTriangle size={14} className="mt-0.5 shrink-0"/> : alert.tipe === "success" ? <CheckCircle2 size={14} className="mt-0.5 shrink-0"/> : <Info size={14} className="mt-0.5 shrink-0"/>} {alert.pesan}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

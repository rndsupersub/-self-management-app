// components/EvaluasiPekerjaan.js
"use client";

import { useState, useMemo } from "react";
import { getPeriodeRange, formatTanggalPendek, normalizeEvaluasiData, analisisKunjunganVendor } from "@/lib/evaluasiData";
import { narasiKegiatan, narasiRingkasanPeriode, narasiKunjunganVendor } from "@/lib/laporanData";
import { Calendar, AlertTriangle, CalendarDays, Pencil, Plus, Save, Trash2, Settings, RefreshCw, List, FileText, Factory, Eye, EyeOff, CheckCircle2, X, Inbox, Link as LinkIcon, Building, ThumbsUp, ThumbsDown, Clock, Monitor, FolderOpen, HelpCircle } from "lucide-react";
import { DEFAULT_TUJUAN_KUNJUNGAN, PROGRESS_KUNJUNGAN, getStatusKunjungan, getProgressKunjungan, getLabelStatusKunjungan, getWarnaStatusKunjungan, getLabelProgressKunjungan, getWarnaProgressKunjungan, getBadgeClass, formatTanggal } from "@/lib/vendorData";
import FilterMulti from "@/components/FilterMulti";

const getTodayLocalDate = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const adjustDate = (dateStr, type, amount) => {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dateObj = new Date(y, m - 1, d);
  
  if (type === "days") dateObj.setDate(dateObj.getDate() + amount);
  else if (type === "months") dateObj.setMonth(dateObj.getMonth() + amount);
  else if (type === "years") dateObj.setFullYear(dateObj.getFullYear() + amount);

  const newY = dateObj.getFullYear();
  const newM = String(dateObj.getMonth() + 1).padStart(2, "0");
  const newD = String(dateObj.getDate()).padStart(2, "0");
  return `${newY}-${newM}-${newD}`;
};

const formatTanggalPanjangLokal = (dateStr) => {
  if (!dateStr || dateStr === "Data Lama") return dateStr;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString("id-ID", { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
};

export default function EvaluasiPekerjaan({
  kegiatanList = [],
  laporanData = {},
  evaluasiData = {},
  vendorList = [],
  tujuanKunjunganList = DEFAULT_TUJUAN_KUNJUNGAN,
  periodeEvaluasiList = [],
  onUpdateEvaluasi,
  onUpdatePeriodeEvaluasi,
}) {
  const [mainTab, setMainTab] = useState("evaluasi"); 

  const [activePeriode, setActivePeriode] = useState(periodeEvaluasiList[0]?.id || "bulanan");
  const [selectedDate, setSelectedDate] = useState(getTodayLocalDate());
  
  // Sama seperti laporan: data diturunkan dari evaluasi tersimpan, edit masuk
  // ke draft periode ini.
  const [draftEvaluasi, setDraftEvaluasi] = useState(null); 
  const [editingIndex, setEditingIndex] = useState(null); 
  
  const [showHistory, setShowHistory] = useState(false);
  const [savedNotif, setSavedNotif] = useState(false);

  const [showAllVendorDetails, setShowAllVendorDetails] = useState(true);
  const [expandedVendors, setExpandedVendors] = useState({});
  const [hideEmptyVendors, setHideEmptyVendors] = useState(true);
  // Insight vendor: boleh pilih vendor tertentu dan rentang tanggal sendiri,
  // nggak cuma template bulanan/triwulan/semester/tahunan.
  const [vendorDipilih, setVendorDipilih] = useState([]);
  const [pakaiRentangTanggal, setPakaiRentangTanggal] = useState(false);
  const [mulaiInsight, setMulaiInsight] = useState("");
  const [selesaiInsight, setSelesaiInsight] = useState("");

  // Samakan dengan Laporan: tiap kotak evaluasi bisa disembunyikan biar
  // export PDF nggak dobel.
  const [kotakTertutup, setKotakTertutup] = useState({});
  const [tampilKotakTersembunyi, setTampilKotakTersembunyi] = useState(false);
  const toggleKotak = (index) =>
    setKotakTertutup((prev) => ({ ...prev, [index]: !prev[index] }));
  const [showKelolaFrekuensi, setShowKelolaFrekuensi] = useState(false);
  const [editingFrekuensiId, setEditingFrekuensiId] = useState(null);
  const [frekuensiForm, setFrekuensiForm] = useState({ label: "", tipe: "bulanan", customStart: "", customEnd: "" });

  const periodeAktif = useMemo(() => {
    const def = periodeEvaluasiList.find((p) => p.id === activePeriode);
    if (!def) return null;
    return getPeriodeRange(def.tipe, selectedDate, def);
  }, [activePeriode, selectedDate, periodeEvaluasiList]);

  // Rentang yang benar-benar dipakai tab Insight Vendor.
  const rentangInsight = useMemo(() => {
    if (pakaiRentangTanggal && mulaiInsight && selesaiInsight) {
      const mulai = mulaiInsight <= selesaiInsight ? mulaiInsight : selesaiInsight;
      const selesai = mulaiInsight <= selesaiInsight ? selesaiInsight : mulaiInsight;
      return {
        mulai,
        selesai,
        label: `${formatTanggalPendek(mulai)} – ${formatTanggalPendek(selesai)}`,
      };
    }
    return periodeAktif
      ? {
          mulai: periodeAktif.periodeMulai,
          selesai: periodeAktif.periodeSelesai,
          label: periodeAktif.label,
        }
      : null;
  }, [pakaiRentangTanggal, mulaiInsight, selesaiInsight, periodeAktif]);

  const toggleRentangTanggal = () => {
    if (!pakaiRentangTanggal && periodeAktif) {
      setMulaiInsight(periodeAktif.periodeMulai);
      setSelesaiInsight(periodeAktif.periodeSelesai);
    }
    setPakaiRentangTanggal((v) => !v);
  };

  const key = periodeAktif?.key;

  // Data lama (single `fields`) & data Telegram lama (key bulanan untuk semua
  // periode) dinormalisasi biar kebaca dengan skema `reports` + key yang benar.
  const evaluasiDataNormalized = useMemo(() => normalizeEvaluasiData(evaluasiData), [evaluasiData]);

  const evaluasiTersimpan = useMemo(() => {
    if (!key) return null;
    return evaluasiDataNormalized?.[activePeriode]?.[key] || null;
  }, [evaluasiDataNormalized, activePeriode, key]);

  // Migrasi data lama (single `fields`) tetap kebaca.
  const daftarEvaluasiTersimpan = useMemo(() => {
    if (evaluasiTersimpan?.reports) return evaluasiTersimpan.reports;
    if (evaluasiTersimpan?.fields) {
      return [{
        tanggal: "Data Lama",
        ringkasan: evaluasiTersimpan.fields.ringkasan || "",
        kendala: evaluasiTersimpan.fields.kendala || "",
        solusi: evaluasiTersimpan.fields.solusi || "",
        gdriveUrl: "",
      }];
    }
    return [];
  }, [evaluasiTersimpan]);

  const kunciEvaluasi = `${activePeriode}|${key || ""}`;
  const evaluationReports = draftEvaluasi?.key === kunciEvaluasi ? draftEvaluasi.list : daftarEvaluasiTersimpan;
  const setEvaluationReports = (next) =>
    setDraftEvaluasi({ key: kunciEvaluasi, list: typeof next === "function" ? next(evaluationReports) : next });

  // Dihitung setelah `evaluationReports` ada (hindari akses sebelum inisialisasi).
  const jumlahKotakTersembunyi = evaluationReports.filter((_, i) => kotakTertutup[i]).length;
  const semuaKotakTertutup =
    evaluationReports.length > 0 && evaluationReports.every((_, i) => kotakTertutup[i]);
  const toggleSemuaKotak = () =>
    setKotakTertutup(
      semuaKotakTertutup ? {} : Object.fromEntries(evaluationReports.map((_, i) => [i, true]))
    );

  const handlePrev = () => {
    setEditingIndex(null);
    const def = periodeEvaluasiList.find((p) => p.id === activePeriode);
    if (!def) return;
    if (def.tipe === "bulanan") setSelectedDate(adjustDate(selectedDate, "months", -1));
    else if (def.tipe === "triwulan") setSelectedDate(adjustDate(selectedDate, "months", -3));
    else if (def.tipe === "semester") setSelectedDate(adjustDate(selectedDate, "months", -6));
    else if (def.tipe === "tahunan") setSelectedDate(adjustDate(selectedDate, "years", -1));
  };

  const handleNext = () => {
    setEditingIndex(null);
    const def = periodeEvaluasiList.find((p) => p.id === activePeriode);
    if (!def) return;
    if (def.tipe === "bulanan") setSelectedDate(adjustDate(selectedDate, "months", 1));
    else if (def.tipe === "triwulan") setSelectedDate(adjustDate(selectedDate, "months", 3));
    else if (def.tipe === "semester") setSelectedDate(adjustDate(selectedDate, "months", 6));
    else if (def.tipe === "tahunan") setSelectedDate(adjustDate(selectedDate, "years", 1));
  };

  const handleToday = () => { setSelectedDate(getTodayLocalDate()); setEditingIndex(null); };
  const handleDateChange = (e) => { setSelectedDate(e.target.value); setEditingIndex(null); };

  // Auto-generate evaluasi pekerjaan: menulis kalimat yang bisa dibaca orang
  // luar (manajemen/BOD), bukan cuma "Status: belum" atau daftar tanggal.
  // Isinya kekinian: kegiatan, kunjungan vendor, kendala, dan langkah berikut.
  const handleAutoGenerate = () => {
    if (!periodeAktif) return;
    const start = periodeAktif.periodeMulai;
    const end = periodeAktif.periodeSelesai;
    // Evaluasi dibaca setelah periode berjalan, jadi acuan "sudah lewat target"
    // pakai akhir periode, bukan tanggal hari ini.
    const acuan = end;

    const kegiatanDiPeriode = (kegiatanList || []).filter((k) => {
      const mulai = k.tanggalMulai || k.tanggal;
      const selesai = k.tanggalSelesai || k.tanggal || k.tanggalMulai;
      if (!mulai || !selesai) return false;
      return mulai <= end && selesai >= start;
    });

    const vendorDiPeriode = (vendorList || [])
      .map((vendor) => ({
        vendor,
        logs: (vendor.logKunjungan || [])
          .filter((log) => log?.tanggal >= start && log?.tanggal <= end)
          .sort((a, b) =>
            String(a?.tanggal || "").localeCompare(String(b?.tanggal || ""))
          ),
      }))
      .filter((item) => item.logs.length > 0);

    const newReports = [];

    // 1. Ringkasan periode dulu: gambaran besar sebelum detail per kegiatan.
    if (kegiatanDiPeriode.length > 0) {
      const narasi = narasiRingkasanPeriode(kegiatanDiPeriode, vendorList, {
        label: periodeAktif.label,
        tanggalMulai: start,
        tanggalSelesai: end,
      });
      newReports.push({
        tanggal: end,
        judul: `📊 Ringkasan ${periodeAktif.label}`,
        ringkasan: narasi || `Belum ada kegiatan yang tercatat di ${periodeAktif.label}.`,
        kendala: "",
        solusi: "",
        gdriveUrl: "",
      });
    }

    // 2. Satu kotak per kegiatan: apa yang dikerjakan, sudah sampai mana,
    // kendalanya apa, langkah berikutnya apa.
    kegiatanDiPeriode.forEach((k) => {
      const narasi = narasiKegiatan(k, { acuan });
      const mulai = k.tanggalMulai || k.tanggal || start;
      newReports.push({
        tanggal: mulai >= start && mulai <= end ? mulai : start,
        judul: `📋 ${k.judul || "Kegiatan"}`,
        ringkasan: narasi.ringkasan,
        kendala: narasi.kendala,
        solusi: narasi.solusi,
        gdriveUrl: "",
      });
    });

    // 3. Satu kotak per vendor: hasil kunjungan, penyebab delay, dan saran.
    vendorDiPeriode.forEach(({ vendor, logs }) => {
      const narasi = narasiKunjunganVendor(vendor, logs, {
        tujuanList: tujuanKunjunganList,
      });
      newReports.push({
        tanggal: logs[logs.length - 1].tanggal,
        judul: `🏭 ${vendor.nama} — ${logs.length} kunjungan`,
        ringkasan: narasi.ringkasan,
        kendala: narasi.kendala,
        solusi: narasi.solusi,
        gdriveUrl: "",
      });
    });

    // 4. Kalau data kegiatan belum ada (mis. data lama), pakai laporan harian
    // yang sudah tersimpan supaya tombol ini tetap ada isinya.
    if (kegiatanDiPeriode.length === 0) {
      Object.values(laporanData?.harian || {})
        .filter((lap) => lap?.tanggal >= start && lap?.tanggal <= end)
        .sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)))
        .forEach((lap) => {
          const daftarIsi =
            Array.isArray(lap.reports) && lap.reports.length > 0
              ? lap.reports
              : [lap];
          daftarIsi.forEach((rep) => {
            const judul = rep.judul || `Laporan ${formatTanggalPendek(lap.tanggal)}`;
            const ringkasan = rep.fields?.ringkasan || rep.konten || "";
            const kendala = rep.fields?.kendala || "";
            const solusi = rep.fields?.solusi || "";
            if (!ringkasan && !kendala && !solusi) return;
            newReports.push({
              tanggal: lap.tanggal,
              judul: `📝 ${judul}`,
              ringkasan,
              kendala,
              solusi,
              gdriveUrl: rep.gdriveUrl || "",
            });
          });
        });
    }

    if (newReports.length === 0) {
      alert(
        `Tidak ada kegiatan, laporan, atau kunjungan vendor di ${periodeAktif.label}.`
      );
      return;
    }

    setEvaluationReports(newReports);
    setEditingIndex(null);
    setKotakTertutup({});
  };

  const handleUpdateReport = (index, field, value) => {
    const updated = [...evaluationReports];
    updated[index][field] = value;
    setEvaluationReports(updated);
  };

  const handleDeleteReport = (index) => {
    if (!confirm("Hapus kotak evaluasi tanggal ini?")) return;
    const updated = evaluationReports.filter((_, i) => i !== index);
    setEvaluationReports(updated);
    if (editingIndex === index) setEditingIndex(null);
  };

  const handleTambahKotakManual = () => {
    const today = getTodayLocalDate();
    setEvaluationReports([...evaluationReports, { tanggal: today, ringkasan: "", kendala: "", solusi: "", gdriveUrl: "" }]);
    setEditingIndex(evaluationReports.length); 
  };

  const handleBatalEdit = () => {
    if (evaluasiTersimpan?.reports) {
      setEvaluationReports(evaluasiTersimpan.reports);
    } else if (evaluasiTersimpan?.fields) {
      setEvaluationReports([{ tanggal: "Data Lama", ...evaluasiTersimpan.fields }]);
    } else {
      setEvaluationReports([]);
    }
    setEditingIndex(null);
  };

  const handleSimpan = () => {
    if (!onUpdateEvaluasi || !periodeAktif) return;
    const newData = JSON.parse(JSON.stringify(evaluasiDataNormalized || {}));
    if (!newData[activePeriode]) newData[activePeriode] = {};
    
    newData[activePeriode][periodeAktif.key] = { 
      periodeMulai: periodeAktif.periodeMulai, 
      periodeSelesai: periodeAktif.periodeSelesai, 
      label: periodeAktif.label, 
      tipe: periodeAktif.tipe, 
      reports: evaluationReports, 
      updatedAt: new Date().toISOString() 
    };
    
    onUpdateEvaluasi(newData);
    setEditingIndex(null); 
    setSavedNotif(true); setTimeout(() => setSavedNotif(false), 2000);
  };

  const handleEditHistory = (ev) => {
    const dateToSet = ev.tanggal || ev.tanggalMulai || (ev.key.length === 7 ? `${ev.key}-01` : ev.key);
    if (dateToSet) setSelectedDate(dateToSet);
    if (ev.reports) {
      setEvaluationReports(ev.reports);
    } else if (ev.fields) {
      setEvaluationReports([{ tanggal: "Data Lama", ...ev.fields }]);
    }
    setEditingIndex(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleHapusHistoryPekerjaan = (periodeKey) => {
    if (!confirm("Hapus history evaluasi pekerjaan periode ini?")) return;
    const newData = JSON.parse(JSON.stringify(evaluasiDataNormalized || {}));
    if (newData[activePeriode] && newData[activePeriode][periodeKey]) {
      delete newData[activePeriode][periodeKey];
      onUpdateEvaluasi(newData);
      if (periodeKey === key) {
        setEvaluationReports([]);
      }
    }
  };

  const handleBukaTambahFrekuensi = () => { setFrekuensiForm({ label: "", tipe: "bulanan", customStart: "", customEnd: "" }); setEditingFrekuensiId(null); };
  const handleBukaEditFrekuensi = (freq) => { setFrekuensiForm({ label: freq.label.replace(/^[^\w\s]+\s/, ''), tipe: freq.tipe || "bulanan", customStart: freq.customStart || "", customEnd: freq.customEnd || "" }); setEditingFrekuensiId(freq.id); };
  const handleSimpanFrekuensi = () => {
    if (!frekuensiForm.label.trim()) return;
    if (frekuensiForm.tipe === "custom" && (!frekuensiForm.customStart || !frekuensiForm.customEnd)) { alert("Isi tanggal mulai & selesai untuk custom."); return; }
    const newFreq = { id: editingFrekuensiId || `freq_${Date.now()}`, label: frekuensiForm.label, tipe: frekuensiForm.tipe, customStart: frekuensiForm.tipe === "custom" ? frekuensiForm.customStart : "", customEnd: frekuensiForm.tipe === "custom" ? frekuensiForm.customEnd : "" };
    let updated = editingFrekuensiId ? periodeEvaluasiList.map((f) => (f.id === editingFrekuensiId ? newFreq : f)) : [...periodeEvaluasiList, newFreq];
    onUpdatePeriodeEvaluasi(updated); handleBukaTambahFrekuensi();
  };
  const handleHapusFrekuensi = (id) => {
    if (periodeEvaluasiList.length <= 1) { alert("Minimal harus ada 1 frekuensi."); return; }
    if (!confirm("Hapus frekuensi ini?")) return;
    onUpdatePeriodeEvaluasi(periodeEvaluasiList.filter((f) => f.id !== id));
    if (activePeriode === id) { const sisa = periodeEvaluasiList.filter((f) => f.id !== id); setActivePeriode(sisa[0]?.id || "bulanan"); }
  };

  const historyList = useMemo(() => {
    const data = evaluasiDataNormalized?.[activePeriode] || {};
    return Object.entries(data).map(([k, val]) => ({ key: k, ...val })).sort((a, b) => b.key.localeCompare(a.key));
  }, [evaluasiDataNormalized, activePeriode]);

  const vendorInsights = useMemo(() => {
    if (!rentangInsight) return [];
    const { mulai, selesai } = rentangInsight;

    return vendorList
      .filter((vendor) =>
        vendorDipilih.length === 0 || vendorDipilih.includes(vendor.id)
      )
      .map((vendor) => {
        const logs = (vendor.logKunjungan || [])
          .filter((log) => log?.tanggal >= mulai && log?.tanggal <= selesai)
          .sort((a, b) =>
            String(a?.tanggal || "").localeCompare(String(b?.tanggal || ""))
          );

        const total = logs.length;
        // Insight pakai progress kunjungan (on track / delay / selesai), bukan
        // status layak-tidak layak. Analisis dipakai bareng dengan
        // auto-generate evaluasi vendor, jadi kesimpulannya selalu sama.
        const analisis = analisisKunjunganVendor(vendor, logs, {
          tujuanList: tujuanKunjunganList,
        });
        const progressKunjungan = PROGRESS_KUNJUNGAN.map((p) => ({
          ...p,
          jumlah: analisis.progress[p.id] || 0,
        }));

        return {
          vendor,
          logs: logs.slice().reverse(),
          total,
          progressKunjungan,
          tanpaProgress: analisis.progress.kosong,
          analisis,
        };
      })
      .filter((v) => (hideEmptyVendors ? v.total > 0 : true));
  }, [vendorList, rentangInsight, hideEmptyVendors, vendorDipilih, tujuanKunjunganList]);

  const toggleVendorDetail = (vendorId) => {
    setExpandedVendors(prev => ({ ...prev, [vendorId]: !prev[vendorId] }));
  };

  if (!periodeAktif) {
    return (<div className="alert alert-warning text-xs flex items-center gap-2" data-html2canvas-ignore="true"><AlertTriangle size={16} /> Frekuensi evaluasi belum ada. Tambahin dulu di <Settings size={14}/> Kelola Frekuensi.</div>);
  }

  return (
    <div className="space-y-4">
      {/* HEADER TAB FREKUENSI */}
      <div className="flex flex-wrap justify-between items-center gap-2" data-html2canvas-ignore="true">
        <div className="tabs tabs-boxed bg-white shadow border border-gray-200 p-1 w-fit">
          {periodeEvaluasiList.map((freq) => (<button key={freq.id} className={`tab ${activePeriode === freq.id ? "tab-active bg-stone-800 text-white font-semibold" : "text-gray-600"}`} onClick={() => { setActivePeriode(freq.id); setEditingIndex(null); }}>{freq.label}</button>))}
        </div>
        <button className="btn btn-ghost btn-xs text-gray-600 flex items-center gap-1" onClick={() => setShowKelolaFrekuensi(true)}><Settings size={14}/> Kelola Frekuensi</button>
      </div>

      {/* NAVIGASI PERIODE */}
      <div className="card bg-white shadow border border-gray-200" data-html2canvas-ignore="true">
        <div className="card-body p-4">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <div className="flex items-center gap-1">
              <button className="btn btn-ghost btn-sm text-gray-700" onClick={handlePrev}>‹</button>
              <h3 className="text-sm font-bold text-gray-800 min-w-[200px] text-center">{periodeAktif.label}</h3>
              <button className="btn btn-ghost btn-sm text-gray-700" onClick={handleNext}>›</button>
            </div>
            <div className="flex items-center gap-2">
              <input type="date" className="input input-bordered input-sm text-gray-800 bg-white" value={selectedDate} onChange={handleDateChange} />
              <button className="btn btn-outline btn-xs text-gray-700 flex items-center gap-1" onClick={handleToday}><CalendarDays size={14}/> Hari Ini</button>
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-2 flex items-center gap-1"><Calendar size={12}/> {formatTanggalPendek(periodeAktif.periodeMulai)} -- {formatTanggalPendek(periodeAktif.periodeSelesai)}</p>
        </div>
      </div>

      {/* TAB UTAMA: EVALUASI vs VENDOR INSIGHT */}
      <div className="flex gap-2 border-b border-gray-200 pb-2" data-html2canvas-ignore="true">
        <button className={`btn btn-sm ${mainTab === 'evaluasi' ? 'btn-primary' : 'btn-ghost text-gray-600'}`} onClick={() => setMainTab('evaluasi')}>
          <FileText size={16} className="mr-1"/> Evaluasi Kinerja
        </button>
        <button className={`btn btn-sm ${mainTab === 'vendor' ? 'btn-primary' : 'btn-ghost text-gray-600'}`} onClick={() => setMainTab('vendor')}>
          <Factory size={16} className="mr-1"/> Insight Vendor
        </button>
      </div>

      {/* ======================= KONTEN TAB EVALUASI (KOTAK-KOTAK) ======================= */}
      {mainTab === 'evaluasi' && (
        <div className="card bg-white shadow border border-gray-200 animate-fade-in">
          <div className="card-body p-4">
            <div className="flex flex-wrap justify-between items-center mb-4 gap-2">
              <h3 className="text-sm font-bold text-gray-800 flex items-center gap-1"><FileText size={16}/> Evaluasi Kinerja Pekerjaan ({periodeAktif.label})</h3>
              <div className="flex gap-1" data-html2canvas-ignore="true">
                {evaluationReports.length > 0 && (
                  <button className="btn btn-outline btn-xs text-gray-700 flex items-center gap-1" onClick={toggleSemuaKotak} title="Sembunyikan semua kotak biar nggak ikut ke PDF">
                    {semuaKotakTertutup ? <><Eye size={14}/> Tampilkan semua</> : <><EyeOff size={14}/> Sembunyikan semua</>}
                  </button>
                )}
                {jumlahKotakTersembunyi > 0 && (
                  <button className="btn btn-ghost btn-xs text-gray-600 flex items-center gap-1" onClick={() => setTampilKotakTersembunyi(!tampilKotakTersembunyi)}>
                    {tampilKotakTersembunyi ? <><EyeOff size={14}/> Sembunyikan lagi ({jumlahKotakTersembunyi})</> : <><Eye size={14}/> Tampilkan yang disembunyikan ({jumlahKotakTersembunyi})</>}
                  </button>
                )}
                <button className="btn btn-outline btn-xs text-gray-700 flex items-center gap-1" onClick={handleTambahKotakManual}><Plus size={14}/> Tambah Kotak</button>
                <button className="btn btn-outline btn-xs text-gray-700 flex items-center gap-1" onClick={handleAutoGenerate} title="Tarik data dari laporan"><RefreshCw size={14}/> Auto-generate</button>
              </div>
            </div>

            <p className="text-[11px] text-gray-500 leading-relaxed mb-3">
              Tiap kotak menjelaskan: apa yang dikerjakan, sudah sampai mana, kendalanya apa, dan langkah berikutnya. Ditulis dengan bahasa sehari-hari supaya bisa dibaca divisi lain, manajemen, dan BOD tanpa perlu tahu istilah internal.
            </p>

            {evaluationReports.length === 0 ? (
              <div className="text-center py-10 border-2 border-dashed border-gray-200 rounded-lg">
                <FileText size={40} className="mx-auto mb-2 text-gray-300"/>
                <p className="text-sm text-gray-500">Belum ada data evaluasi. Klik &ldquo;Auto-generate&rdquo; — isinya dirangkum otomatis dari kegiatan dan kunjungan vendor di periode ini.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {evaluationReports.map((report, index) => {
                  const isEditing = editingIndex === index;
                  // Kotak tersembunyi tidak dirender = tidak ikut ke PDF.
                  if (kotakTertutup[index] && !tampilKotakTersembunyi && !isEditing) return null;

                  return (
                    <div key={index} className={`card bg-gray-50 border shadow-sm ${kotakTertutup[index] ? "border-dashed border-gray-300 opacity-60" : "border-gray-200"}`}>
                      <div className="card-body p-4 space-y-3">
                        
                        {/* HEADER KOTAK */}
                        <div className="flex justify-between items-center border-b border-gray-200 pb-2">
                          <div className="flex items-center gap-2">
                            <Calendar size={16} className="text-primary"/>
                            {isEditing ? (
                              <input 
                                type="date" 
                                className="input input-ghost input-sm font-bold text-gray-800 p-0 h-auto min-h-0 focus:bg-white focus:border focus:px-2" 
                                value={report.tanggal} 
                                onChange={(e) => handleUpdateReport(index, 'tanggal', e.target.value)} 
                              />
                            ) : (
                              <h4 className="text-sm font-bold text-gray-800">{formatTanggalPanjangLokal(report.tanggal)}</h4>
                            )}
                          </div>
                          <div className="flex gap-1">
                            <button className="btn btn-ghost btn-xs text-gray-500" onClick={() => toggleKotak(index)} title={kotakTertutup[index] ? "Tampilkan (ikut ke PDF)" : "Sembunyikan dari PDF"}>{kotakTertutup[index] ? <Eye size={16}/> : <EyeOff size={16}/>}</button>
                            {!isEditing && (
                              <button className="btn btn-ghost btn-xs text-stone-400 hover:text-stone-800" onClick={() => setEditingIndex(index)} title="Edit Data"><Pencil size={16}/></button>
                            )}
                            <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={() => handleDeleteReport(index)} title="Hapus Kotak"><Trash2 size={16}/></button>
                          </div>
                        </div>

                        {/* ISI KOTAK */}
                        {isEditing ? (
                          <div className="animate-fade-in space-y-3">
                            <div>
                              <label className="text-xs font-semibold text-gray-600 mb-1 block">Judul Kotak</label>
                              <input type="text" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="mis. 📋 Perbaikan Mesin Press" value={report.judul || ""} onChange={(e) => handleUpdateReport(index, 'judul', e.target.value)} />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-gray-600 mb-1 block">Ringkasan Pekerjaan</label>
                              <textarea className="textarea textarea-bordered w-full text-sm text-gray-800 bg-white font-mono" rows="2" value={report.ringkasan} onChange={(e) => handleUpdateReport(index, 'ringkasan', e.target.value)} />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-gray-600 mb-1 block">Kendala</label>
                              <textarea className="textarea textarea-bordered w-full text-sm text-gray-800 bg-white font-mono" rows="2" value={report.kendala} onChange={(e) => handleUpdateReport(index, 'kendala', e.target.value)} />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-gray-600 mb-1 block">Solusi</label>
                              <textarea className="textarea textarea-bordered w-full text-sm text-gray-800 bg-white font-mono" rows="2" value={report.solusi} onChange={(e) => handleUpdateReport(index, 'solusi', e.target.value)} />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-gray-600 mb-1 block flex items-center gap-1"><FolderOpen size={14}/> Link Google Drive</label>
                              <input type="url" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="https://drive.google.com/..." value={report.gdriveUrl || ""} onChange={(e) => handleUpdateReport(index, 'gdriveUrl', e.target.value)} />
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {report.judul && (
                              <p className="text-sm font-bold text-gray-800">{report.judul}</p>
                            )}
                            {report.ringkasan && (
                              <div>
                                <p className="text-[10px] font-semibold text-gray-500 mb-0.5">Ringkasan Pekerjaan</p>
                                <p className="text-sm text-gray-800 whitespace-pre-wrap">{report.ringkasan}</p>
                              </div>
                            )}
                            {report.kendala && (
                              <div>
                                <p className="text-[10px] font-semibold text-gray-500 mb-0.5">Kendala</p>
                                <p className="text-sm text-gray-800 whitespace-pre-wrap">{report.kendala}</p>
                              </div>
                            )}
                            {report.solusi && (
                              <div>
                                <p className="text-[10px] font-semibold text-gray-500 mb-0.5">Solusi</p>
                                <p className="text-sm text-gray-800 whitespace-pre-wrap">{report.solusi}</p>
                              </div>
                            )}
                            {report.ringkasan && !report.kendala && !report.solusi && (
                              <p className="text-xs text-gray-400 italic">Tidak ada kendala yang tercatat di periode ini.</p>
                            )}
                            {report.gdriveUrl && (
                              <div>
                                <a href={report.gdriveUrl} target="_blank" rel="noopener noreferrer" className="text-xs link link-primary flex items-center gap-1"><LinkIcon size={12}/> Lihat GDrive</a>
                              </div>
                            )}
                            {!report.ringkasan && !report.kendala && !report.solusi && !report.gdriveUrl && (
                              <p className="text-xs text-gray-400 italic">Kosong. Klik Edit untuk mengisi.</p>
                            )}
                          </div>
                        )}

                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            
            {/* TOMBOL SIMPAN & BATAL (GLOBAL) */}
            <div className="flex gap-2 mt-6" data-html2canvas-ignore="true">
              <button className="btn btn-primary btn-sm flex-[2] flex items-center justify-center gap-2" onClick={handleSimpan} disabled={evaluationReports.length === 0}><Save size={16}/> Simpan Evaluasi Pekerjaan</button>
              <button className="btn btn-ghost btn-sm flex-1 text-gray-600 border border-gray-300" onClick={handleBatalEdit}>Batal</button>
            </div>
            {savedNotif && (<div className="alert alert-success py-2 text-xs flex items-center gap-1 mt-2" data-html2canvas-ignore="true"><CheckCircle2 size={14}/> Evaluasi berhasil disimpan!</div>)}
          </div>

          {/* HISTORY EVALUASI PEKERJAAN */}
          <div className="card-body p-4 border-t border-gray-200">
            <div className="flex justify-between items-center mb-3" data-html2canvas-ignore="true">
              <h3 className="text-sm font-bold text-gray-800 flex items-center gap-1"><List size={16}/> History Evaluasi Pekerjaan ({historyList.length})</h3>
              <button className="btn btn-ghost btn-xs text-gray-600 flex items-center gap-1" onClick={() => setShowHistory(!showHistory)}>{showHistory ? <><EyeOff size={14}/> Sembunyikan</> : <><Eye size={14}/> Tampilkan</>}</button>
            </div>
            {showHistory && (
              historyList.length === 0 ? (<p className="text-xs text-gray-400 italic text-center py-4">Belum ada evaluasi tersimpan.</p>) : (
                <div className="space-y-2">
                  {historyList.map((ev) => (
                    <details key={ev.key} className="border border-gray-200 rounded p-2 bg-gray-50">
                      <summary className="text-sm font-semibold text-gray-800 cursor-pointer flex justify-between items-center">
                        <span className="flex items-center gap-1"><Calendar size={14}/> {ev.label || ev.key}</span>
                        <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                          <button type="button" onClick={() => handleEditHistory(ev)} className="btn btn-ghost btn-xs text-stone-400 hover:text-stone-800" title="Edit History"><Pencil size={14}/></button>
                          <button type="button" onClick={() => handleHapusHistoryPekerjaan(ev.key)} className="btn btn-ghost btn-xs text-stone-400 hover:text-error" title="Hapus History"><Trash2 size={14}/></button>
                        </div>
                      </summary>
                      <div className="mt-2 space-y-2">
                        {ev.reports && ev.reports.map((rep, i) => (
                          <div key={i} className="bg-white p-2 rounded border border-gray-200 mb-2">
                            <p className="text-xs font-bold text-gray-700 flex items-center gap-1 mb-1"><Calendar size={12}/> {formatTanggalPanjangLokal(rep.tanggal)}</p>
                            {rep.judul && <p className="text-xs font-semibold text-gray-800 mb-1">{rep.judul}</p>}
                            {rep.ringkasan && <div className="mb-1"><span className="text-[10px] font-semibold text-gray-500">Ringkasan:</span> <p className="text-xs text-gray-700 whitespace-pre-wrap">{rep.ringkasan}</p></div>}
                            {rep.kendala && <div className="mb-1"><span className="text-[10px] font-semibold text-gray-500">Kendala:</span> <p className="text-xs text-gray-700 whitespace-pre-wrap">{rep.kendala}</p></div>}
                            {rep.solusi && <div><span className="text-[10px] font-semibold text-gray-500">Solusi:</span> <p className="text-xs text-gray-700 whitespace-pre-wrap">{rep.solusi}</p></div>}
                            {rep.gdriveUrl && <a href={rep.gdriveUrl} target="_blank" rel="noopener noreferrer" className="text-xs link link-primary mt-1 flex items-center gap-1"><LinkIcon size={10}/> GDrive</a>}
                          </div>
                        ))}
                        {ev.fields && (
                          <div className="bg-white p-2 rounded border border-gray-200">
                            <p className="text-xs font-bold text-gray-700 mb-1">Data Lama</p>
                            {ev.fields.ringkasan && <p className="text-xs text-gray-700 whitespace-pre-wrap">{ev.fields.ringkasan}</p>}
                            {ev.fields.kendala && <p className="text-xs text-gray-700 whitespace-pre-wrap">{ev.fields.kendala}</p>}
                            {ev.fields.solusi && <p className="text-xs text-gray-700 whitespace-pre-wrap">{ev.fields.solusi}</p>}
                          </div>
                        )}
                      </div>
                    </details>
                  ))}
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* ======================= KONTEN TAB VENDOR INSIGHT ======================= */}
      {mainTab === 'vendor' && (
        <div className="card bg-white shadow border border-gray-200 animate-fade-in">
          <div className="card-body p-4">
            <div className="flex flex-wrap justify-between items-center mb-3 gap-2">
              <div>
                <h3 className="text-sm font-bold text-gray-800 flex items-center gap-1"><Factory size={16}/> Insight Kunjungan Vendor</h3>
                {rentangInsight && (
                  <p className="text-[11px] text-gray-500 mt-0.5 flex items-center gap-1"><Calendar size={11}/> {rentangInsight.label}</p>
                )}
              </div>

              <div className="flex gap-2 items-center flex-wrap" data-html2canvas-ignore="true">
                <FilterMulti
                  label="Vendor"
                  labelSemua="Semua Vendor"
                  pilihan={(vendorList || []).map((v) => ({ id: v.id, label: v.nama || "Tanpa nama" }))}
                  nilai={vendorDipilih}
                  onChange={setVendorDipilih}
                />
                <button
                  className={`btn btn-xs flex items-center gap-1 ${pakaiRentangTanggal ? "btn-primary" : "btn-outline text-gray-700"}`}
                  onClick={toggleRentangTanggal}
                  title="Pilih rentang tanggal sendiri, termasuk satu hari saja"
                >
                  <Calendar size={14}/> {pakaiRentangTanggal ? "Pakai Periode" : "Pilih Tanggal"}
                </button>
                <button 
                  className="btn btn-outline btn-xs text-gray-700 flex items-center gap-1"
                  onClick={() => setShowAllVendorDetails(!showAllVendorDetails)}
                >
                  {showAllVendorDetails ? <><EyeOff size={14}/> Sembunyikan Semua Detail</> : <><Eye size={14}/> Tampilkan Semua Detail</>}
                </button>
                <label className="label cursor-pointer gap-2">
                  <span className="label-text text-xs text-gray-600">Sembunyikan vendor kosong</span>
                  <input type="checkbox" className="checkbox checkbox-xs" checked={hideEmptyVendors} onChange={(e) => setHideEmptyVendors(e.target.checked)} />
                </label>
              </div>
            </div>

            {pakaiRentangTanggal && (
              <div className="flex flex-wrap items-center gap-2 mb-3 bg-stone-50 border border-stone-200 rounded p-2" data-html2canvas-ignore="true">
                <input type="date" className="input input-bordered input-xs text-gray-800 bg-white" value={mulaiInsight} onChange={(e) => setMulaiInsight(e.target.value)} aria-label="Tanggal mulai insight" />
                <span className="text-xs text-gray-500">s.d.</span>
                <input type="date" className="input input-bordered input-xs text-gray-800 bg-white" value={selesaiInsight} onChange={(e) => setSelesaiInsight(e.target.value)} aria-label="Tanggal selesai insight" />
                <span className="text-[10px] text-gray-500">Isi tanggal yang sama untuk melihat satu hari saja. Kosongkan salah satu = kembali ke periode.</span>
              </div>
            )}

            {vendorInsights.length === 0 ? (<p className="text-sm text-gray-400 italic text-center py-4 flex flex-col items-center gap-2"><Inbox size={32} className="opacity-50"/> Belum ada kunjungan vendor di {pakaiRentangTanggal ? "rentang tanggal ini" : "periode ini"}{vendorDipilih.length > 0 ? " untuk vendor yang dipilih" : ""}.</p>) : (
              <div className="space-y-4">
                {vendorInsights.map(({ vendor, logs, total, progressKunjungan, tanpaProgress, analisis }) => {
                  const isExpanded = showAllVendorDetails && (expandedVendors[vendor.id] !== false);

                  return (
                    <div key={vendor.id} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                      
                      {/* HEADER VENDOR & STATS */}
                      <div className="flex flex-wrap justify-between items-center gap-4 mb-4 border-b border-gray-200 pb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <h4 className="text-base font-bold text-gray-800 flex items-center gap-2"><Factory size={18} className="text-primary"/> {vendor.nama}</h4>
                            <button 
                              onClick={() => toggleVendorDetail(vendor.id)}
                              className="btn btn-ghost btn-xs btn-square text-gray-500"
                              title={isExpanded ? "Sembunyikan detail" : "Tampilkan detail"}
                            >
                              {isExpanded ? <EyeOff size={16}/> : <Eye size={16}/>}
                            </button>
                          </div>
                          <p className="text-xs text-gray-500 mt-1">Total {total} Kunjungan di periode ini</p>
                        </div>
                        
                        {/* BADGES STATISTIK: PROGRESS KUNJUNGAN */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">Progress</span>
                          {progressKunjungan.map((p) => (
                            <span key={p.id} className={`text-xs px-2 py-1 rounded border flex items-center gap-1 font-semibold ${getBadgeClass(p.warna)}`}>
                              {p.id === "on_track" ? <CheckCircle2 size={12}/> : p.id === "delay" ? <Clock size={12}/> : <ThumbsUp size={12}/>}
                              {getLabelProgressKunjungan(p.id)}: {p.jumlah}
                            </span>
                          ))}
                          {tanpaProgress > 0 && (
                            <span className="text-xs px-2 py-1 rounded border bg-gray-100 text-gray-600 border-gray-300 flex items-center gap-1 font-semibold">
                              <Clock size={12}/> Belum diisi: {tanpaProgress}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* KESIMPULAN & SARAN: kenapa vendor ini dinilai begini */}
                      {(analisis.kesimpulan || analisis.solusi) && (
                        <div className="mb-3 rounded border border-stone-200 bg-white p-3 space-y-2">
                          <div>
                            <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">Kesimpulan</p>
                            <p className="text-xs text-gray-800 leading-relaxed">{analisis.kesimpulan}</p>
                          </div>
                          {analisis.solusi && (
                            <div>
                              <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">Saran</p>
                              <p className="text-xs text-gray-800 leading-relaxed">{analisis.solusi}</p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* TIMELINE LOG KUNJUNGAN (Bisa disembunyikan) */}
                      {isExpanded && (
                        <div className="space-y-2 animate-fade-in">
                          {logs.length === 0 ? (
                            <p className="text-xs text-gray-400 italic text-center py-2">Belum ada kunjungan.</p>
                          ) : (
                            logs.map((log) => (
                              <div key={log.id} className="bg-white p-3 rounded border border-gray-200 flex flex-col md:flex-row gap-3">
                                
                                {/* Tanggal & Metode */}
                                <div className="md:w-1/4 flex flex-col gap-1 shrink-0">
                                  <span className="text-xs font-semibold text-gray-800 flex items-center gap-1"><Calendar size={12}/> {formatTanggal(log.tanggal, "pendek")}</span>
                                  <span className="text-[10px] text-gray-500 flex items-center gap-1">
                                    {log.metode === "online" ? <><Monitor size={10}/> Online</> : <><Building size={10}/> Offline</>}
                                  </span>
                                </div>
                                
                                {/* Status & Progress */}
                                <div className="md:w-1/4 shrink-0 flex flex-wrap gap-1">
                                   <span className={`text-[10px] px-2 py-0.5 rounded border inline-flex items-center gap-1 ${getBadgeClass(getWarnaStatusKunjungan(getStatusKunjungan(log)))}`}>
                                     {getStatusKunjungan(log) === "layak" && <ThumbsUp size={10}/>}
                                     {getStatusKunjungan(log) === "tidak_layak" && <ThumbsDown size={10}/>}
                                     {getStatusKunjungan(log) === "belum_diketahui" && <HelpCircle size={10}/>}
                                     {getLabelStatusKunjungan(getStatusKunjungan(log))}
                                   </span>
                                   {getProgressKunjungan(log) && (
                                     <span className={`text-[10px] px-2 py-0.5 rounded border inline-flex items-center gap-1 ${getBadgeClass(getWarnaProgressKunjungan(getProgressKunjungan(log)))}`}>
                                       <Clock size={10}/>
                                       {getLabelProgressKunjungan(getProgressKunjungan(log))}
                                     </span>
                                   )}
                                </div>

                                {/* Catatan */}
                                <div className="flex-1">
                                  <p className="text-xs text-gray-700 whitespace-pre-wrap">{log.catatan || "-"}</p>
                                </div>

                              </div>
                            ))
                          )}
                        </div>
                      )}

                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL KELOLA FREKUENSI */}
      {showKelolaFrekuensi && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" data-html2canvas-ignore="true">
          <div className="card bg-white shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="card-body p-4">
              <div className="flex justify-between items-center mb-3"><h3 className="text-base font-bold text-gray-800 flex items-center gap-1"><Settings size={18}/> Kelola Frekuensi Evaluasi</h3><button className="btn btn-ghost btn-sm text-gray-700" onClick={() => setShowKelolaFrekuensi(false)}><X size={18}/></button></div>
              <div className="space-y-1 mb-4">
                {periodeEvaluasiList.map((freq) => (
                  <div key={freq.id} className="flex justify-between items-center bg-gray-50 rounded px-2 py-1 border border-gray-200">
                    <div className="flex-1"><p className="text-sm text-gray-700">{freq.label}</p><span className="text-[10px] text-gray-500">Tipe: {freq.tipe}{freq.tipe === "custom" && ` (${freq.customStart} s/d ${freq.customEnd})`}</span></div>
                    <div className="flex gap-1"><button className="btn btn-ghost btn-xs text-gray-600" onClick={() => handleBukaEditFrekuensi(freq)}><Pencil size={14}/></button><button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={() => handleHapusFrekuensi(freq.id)}><Trash2 size={14}/></button></div>
                  </div>
                ))}
              </div>
              <div className="bg-stone-100 rounded p-3 border border-stone-200 space-y-2">
                <p className="text-xs font-semibold text-stone-700 flex items-center gap-1">{editingFrekuensiId ? <><Pencil size={14}/> Edit Frekuensi</> : <><Plus size={14}/> Tambah Frekuensi Baru</>}</p>
                <input type="text" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="Nama frekuensi" value={frekuensiForm.label} onChange={(e) => setFrekuensiForm({ ...frekuensiForm, label: e.target.value })} />
                <select className="select select-bordered select-sm w-full text-gray-800 bg-white" value={frekuensiForm.tipe} onChange={(e) => setFrekuensiForm({ ...frekuensiForm, tipe: e.target.value })}>
                  <option value="bulanan">Bulanan (1 bulan)</option><option value="triwulan">Triwulan (3 bulan)</option><option value="semester">Semester (6 bulan)</option><option value="tahunan">Tahunan (12 bulan)</option><option value="custom">Custom (tanggal manual)</option>
                </select>
                {frekuensiForm.tipe === "custom" && (<div className="grid grid-cols-2 gap-2"><div><label className="text-xs text-gray-600 mb-1 block">Mulai</label><input type="date" className="input input-bordered input-sm w-full text-gray-800 bg-white" value={frekuensiForm.customStart} onChange={(e) => setFrekuensiForm({ ...frekuensiForm, customStart: e.target.value })} /></div><div><label className="text-xs text-gray-600 mb-1 block">Selesai</label><input type="date" className="input input-bordered input-sm w-full text-gray-800 bg-white" value={frekuensiForm.customEnd} onChange={(e) => setFrekuensiForm({ ...frekuensiForm, customEnd: e.target.value })} /></div></div>)}
                <div className="flex gap-2"><button className="btn btn-primary btn-sm flex-1 flex items-center justify-center gap-1" onClick={handleSimpanFrekuensi} disabled={!frekuensiForm.label.trim()}>{editingFrekuensiId ? <><Save size={14}/> Simpan</> : <><Plus size={14}/> Tambah</>}</button>{editingFrekuensiId && <button className="btn btn-ghost btn-sm text-gray-700" onClick={handleBukaTambahFrekuensi}>Batal</button>}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
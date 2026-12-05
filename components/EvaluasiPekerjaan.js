// components/EvaluasiPekerjaan.js
"use client";

import { useState, useMemo, useEffect } from "react";
import { getPeriodeRange, formatTanggalPendek, normalizeEvaluasiData, analisisKunjunganVendor } from "@/lib/evaluasiData";
import { narasiKegiatan, narasiRingkasanPeriode, narasiKunjunganVendor, normalizeLaporanData } from "@/lib/laporanData";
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
  const dateObj = new Date(y, m - 1, 1);

  if (type === "days") {
    dateObj.setDate(d + amount);
  } else {
    if (type === "months") dateObj.setMonth(dateObj.getMonth() + amount);
    else if (type === "years") dateObj.setFullYear(dateObj.getFullYear() + amount);
    // Clamp ke hari terakhir bulan tujuan (31 Jan + 1 bulan = 28/29 Feb).
    const hariTerakhir = new Date(dateObj.getFullYear(), dateObj.getMonth() + 1, 0).getDate();
    dateObj.setDate(Math.min(d, hariTerakhir));
  }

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

// Kata kunci otomatis: pisahkan dengan koma. Awali "-" untuk mengecualikan,
// mis. "jok set, -handgrips".
const pecahKataKunci = (teks) =>
  String(teks || "")
    .split(/[,;\n]/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

export default function EvaluasiPekerjaan({
  kegiatanList = [],
  laporanData = {},
  evaluasiData = {},
  vendorList = [],
  insightData = [],
  tujuanKunjunganList = DEFAULT_TUJUAN_KUNJUNGAN,
  kategoriVendorList = [],
  periodeEvaluasiList = [],
  // Dipakai auto-generate biar konteks kegiatan tampil sebagai label, bukan id.
  prioritasList = [],
  sumberList = [],
  kategoriList = [],
  onUpdateEvaluasi,
  onUpdatePeriodeEvaluasi,
  onUpdateInsightData,
  canEdit = true,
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
  // Tiga cara memilih vendor: semua, otomatis (kata kunci), atau manual.
  const [modeVendor, setModeVendor] = useState("semua");
  const [kataKunci, setKataKunci] = useState("");
  const [pakaiRentangTanggal, setPakaiRentangTanggal] = useState(false);
  const [mulaiInsight, setMulaiInsight] = useState("");
  const [selesaiInsight, setSelesaiInsight] = useState("");
  // Simpan insight seperti laporan/evaluasi: bisa diberi nama, dimuat lagi,
  // dihapus. Snapshot disimpan biar history tetap kebaca walau data berubah.
  const [namaInsight, setNamaInsight] = useState("");
  const [editingInsightId, setEditingInsightId] = useState(null);
  const [showFormInsight, setShowFormInsight] = useState(false);
  const [savedInsightNotif, setSavedInsightNotif] = useState(false);
  const [showHistoryInsight, setShowHistoryInsight] = useState(true);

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
    return getPeriodeRange(def.tipe, selectedDate || getTodayLocalDate(), def);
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

  // Sembunyikan kotak bersifat per periode. Reset saat pindah periode supaya
  // kotak yang disembunyikan di periode lain tidak ikut hilang dari tampilan.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setKotakTertutup({});
    setEditingIndex(null);
  }, [kunciEvaluasi]);
  /* eslint-enable react-hooks/set-state-in-effect */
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
  const handleDateChange = (e) => { if (!e.target.value) return; setSelectedDate(e.target.value); setEditingIndex(null); };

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
        judul: `Ringkasan ${periodeAktif.label}`,
        ringkasan: narasi || `Belum ada kegiatan yang tercatat di ${periodeAktif.label}.`,
        kendala: "",
        solusi: "",
        gdriveUrl: "",
      });
    }

    // 2. Satu kotak per kegiatan: apa yang dikerjakan, sudah sampai mana,
    // kendalanya apa, langkah berikutnya apa.
    kegiatanDiPeriode.forEach((k) => {
      // Kirim daftar konteks supaya label prioritas/sumber/kategori tampil
      // sebagai nama, bukan id mentah seperti "kat_keg_1794...".
      const narasi = narasiKegiatan(k, {
        acuan,
        prioritasList,
        sumberList,
        kategoriList,
      });
      const mulai = k.tanggalMulai || k.tanggal || start;
      newReports.push({
        tanggal: mulai >= start && mulai <= end ? mulai : start,
        judul: k.judul || "Kegiatan",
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
        judul: `${vendor.nama} — ${logs.length} kunjungan`,
        ringkasan: narasi.ringkasan,
        kendala: narasi.kendala,
        solusi: narasi.solusi,
        gdriveUrl: "",
      });
    });

    // 4. Kalau data kegiatan belum ada (mis. data lama), pakai laporan harian
    // yang sudah tersimpan supaya tombol ini tetap ada isinya.
    if (kegiatanDiPeriode.length === 0) {
      const laporanHarian = normalizeLaporanData(laporanData || {}).harian || {};
      Object.entries(laporanHarian)
        .map(([tanggal, lap]) => ({ ...lap, tanggal: lap?.tanggal || tanggal }))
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
              judul,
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
    const dateToSet = ev.periodeMulai || ev.tanggal || ev.tanggalMulai || (ev.key.length === 7 ? `${ev.key}-01` : ev.key);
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

  // Mode otomatis: vendor dipilih dari kata kunci proyek. Kata kunci dicek ke
  // nama vendor, kategori, catatan profil, tujuan kunjungan, dan catatan log.
  // Awalan "-" mengecualikan (mis. "jok set, -handgrips").
  const vendorOtomatis = useMemo(() => {
    const token = pecahKataKunci(kataKunci);
    const masuk = token.filter((t) => !t.startsWith("-"));
    const keluar = token
      .filter((t) => t.startsWith("-"))
      .map((t) => t.slice(1))
      .filter(Boolean);
    // Cuma berisi pengecualian (mis. "-handgrips")? Mulai dari semua vendor,
    // lalu buang yang cocok dengan kata yang dikecualikan.
    const mulaiDariSemua = masuk.length === 0 && keluar.length > 0;
    if (masuk.length === 0 && !mulaiDariSemua) return [];

    return (vendorList || []).filter((vendor) => {
      const kategori =
        (kategoriVendorList || []).find((k) => k.id === vendor.kategoriId)?.label || "";
      const tujuanLog = (vendor.logKunjungan || []).map((log) => {
        const tujuan =
          (tujuanKunjunganList || []).find((t) => t.id === log.tujuanId)?.label ||
          log.tujuanLabel ||
          "";
        return `${tujuan} ${log.catatan || ""}`;
      });
      const teks = [vendor.nama, kategori, vendor.catatan, ...tujuanLog]
        .join(" ")
        .toLowerCase();
      const cocokMasuk = mulaiDariSemua || masuk.some((k) => teks.includes(k));
      return cocokMasuk && !keluar.some((k) => teks.includes(k));
    });
  }, [vendorList, kataKunci, kategoriVendorList, tujuanKunjunganList]);

  const vendorUntukInsight = useMemo(() => {
    if (modeVendor === "semua") return vendorList || [];
    if (modeVendor === "manual") {
      return (vendorList || []).filter((v) => vendorDipilih.includes(v.id));
    }
    return vendorOtomatis;
  }, [modeVendor, vendorList, vendorDipilih, vendorOtomatis]);

  const vendorInsights = useMemo(() => {
    if (!rentangInsight) return [];
    const { mulai, selesai } = rentangInsight;

    return vendorUntukInsight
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
  }, [vendorUntukInsight, rentangInsight, hideEmptyVendors, tujuanKunjunganList]);

  const toggleVendorDetail = (vendorId) => {
    setExpandedVendors(prev => ({ ...prev, [vendorId]: !prev[vendorId] }));
  };

  // ---------- SIMPAN / MUAT / HAPUS INSIGHT VENDOR ----------
  const namaInsightOtomatis = () => {
    const bagian = [];
    if (modeVendor === "otomatis" && kataKunci.trim()) bagian.push(kataKunci.trim());
    else if (modeVendor === "manual" && vendorDipilih.length > 0)
      bagian.push(`${vendorDipilih.length} vendor`);
    else bagian.push("semua vendor");
    return `Insight ${bagian.join(" · ")} — ${rentangInsight?.label || "periode ini"}`;
  };

  const handleBukaSimpanInsight = () => {
    setNamaInsight((prev) => prev || namaInsightOtomatis());
    setShowFormInsight(true);
  };

  const handleSimpanInsight = () => {
    if (!onUpdateInsightData || !rentangInsight) return;
    const nama = (namaInsight || "").trim() || namaInsightOtomatis();
    const sekarang = new Date().toISOString();
    const item = {
      id: editingInsightId || `insight_${Date.now()}`,
      nama,
      dibuat: sekarang,
      diperbarui: sekarang,
      mode: modeVendor,
      kataKunci,
      vendorIds: vendorDipilih,
      mulai: rentangInsight.mulai,
      selesai: rentangInsight.selesai,
      pakaiRentang: Boolean(pakaiRentangTanggal),
      hanyaAdaKunjungan: hideEmptyVendors,
      rentangLabel: rentangInsight.label,
      jumlahVendor: vendorInsights.length,
      ringkasan: vendorInsights.map(({ vendor, total, analisis }) => ({
        vendorId: vendor.id,
        nama: vendor.nama,
        total,
        kesimpulan: analisis.kesimpulan,
        solusi: analisis.solusi,
        onTrack: analisis.progress.on_track,
        delay: analisis.progress.delay,
        selesai: analisis.progress.selesai,
        kosong: analisis.progress.kosong,
      })),
    };
    const daftar = editingInsightId
      ? (insightData || []).map((it) =>
          it.id === editingInsightId ? { ...it, ...item, dibuat: it.dibuat || sekarang } : it
        )
      : [item, ...(insightData || [])];
    onUpdateInsightData(daftar);
    setEditingInsightId(item.id);
    setNamaInsight(item.nama);
    setShowFormInsight(false);
    setSavedInsightNotif(true);
    setTimeout(() => setSavedInsightNotif(false), 2000);
  };

  const handleMuatInsight = (item) => {
    setModeVendor(item.mode || "semua");
    setKataKunci(item.kataKunci || "");
    setVendorDipilih(Array.isArray(item.vendorIds) ? item.vendorIds : []);
    setHideEmptyVendors(item.hanyaAdaKunjungan !== false);
    if (item.pakaiRentang && item.mulai && item.selesai) {
      setPakaiRentangTanggal(true);
      setMulaiInsight(item.mulai);
      setSelesaiInsight(item.selesai);
    } else {
      setPakaiRentangTanggal(false);
    }
    setEditingInsightId(item.id);
    setNamaInsight(item.nama || "");
    setShowFormInsight(false);
  };

  const handleHapusInsight = (id) => {
    if (!confirm("Hapus insight tersimpan ini?")) return;
    if (onUpdateInsightData) {
      onUpdateInsightData((insightData || []).filter((it) => it.id !== id));
    }
    if (editingInsightId === id) {
      setEditingInsightId(null);
      setNamaInsight("");
    }
  };

  const handleBatalInsight = () => {
    setModeVendor("semua");
    setKataKunci("");
    setVendorDipilih([]);
    setPakaiRentangTanggal(false);
    setMulaiInsight("");
    setSelesaiInsight("");
    setHideEmptyVendors(true);
    setEditingInsightId(null);
    setNamaInsight("");
    setShowFormInsight(false);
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
        {canEdit && (
          <button className="btn btn-ghost btn-xs text-gray-600 flex items-center gap-1" onClick={() => setShowKelolaFrekuensi(true)}><Settings size={14}/> Kelola Frekuensi</button>
        )}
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
                {canEdit && (
                  <>
                    <button className="btn btn-outline btn-xs text-gray-700 flex items-center gap-1" onClick={handleTambahKotakManual}><Plus size={14}/> Tambah Kotak</button>
                    <button className="btn btn-outline btn-xs text-gray-700 flex items-center gap-1" onClick={handleAutoGenerate} title="Tarik data dari laporan"><RefreshCw size={14}/> Auto-generate</button>
                  </>
                )}
              </div>
            </div>

            {evaluationReports.length === 0 ? (
              <div className="text-center py-10 border-2 border-dashed border-gray-200 rounded-lg">
                <FileText size={40} className="mx-auto mb-2 text-gray-300"/>
                <p className="text-sm text-gray-500">
                {canEdit
                  ? 'Belum ada data evaluasi. Klik "Auto-generate" - isinya dirangkum otomatis dari kegiatan dan kunjungan vendor di periode ini.'
                  : "Belum ada data evaluasi untuk periode ini."}
              </p>
              </div>
            ) : (
              <div className="space-y-4">
                {evaluationReports.map((report, index) => {
                  const isEditing = editingIndex === index;
                  // Kotak tersembunyi tidak dirender = tidak ikut ke PDF.
                  if (kotakTertutup[index] && !tampilKotakTersembunyi && !isEditing) return null;

                  return (
                    <div
                      key={index}
                      // Kotak yang disembunyikan tetap bisa dilihat di layar, tapi
                      // tidak boleh ikut ke PDF sama sekali (bukan cuma diredupkan).
                      data-html2canvas-ignore={kotakTertutup[index] ? "true" : undefined}
                      className={`card bg-gray-50 border shadow-sm ${kotakTertutup[index] ? "border-dashed border-gray-300 opacity-60 sembunyi-cetak" : "border-gray-200"}`}
                    >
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
                            {canEdit && !isEditing && (
                              <button className="btn btn-ghost btn-xs text-stone-400 hover:text-stone-800" onClick={() => setEditingIndex(index)} title="Edit Data"><Pencil size={16}/></button>
                            )}
                            {canEdit && (
                              <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={() => handleDeleteReport(index)} title="Hapus Kotak"><Trash2 size={16}/></button>
                            )}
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
            {canEdit && (
              <div className="flex gap-2 mt-6" data-html2canvas-ignore="true">
                <button className="btn btn-primary btn-sm flex-[2] flex items-center justify-center gap-2" onClick={handleSimpan} disabled={evaluationReports.length === 0}><Save size={16}/> Simpan Evaluasi Pekerjaan</button>
                <button className="btn btn-ghost btn-sm flex-1 text-gray-600 border border-gray-300" onClick={handleBatalEdit}>Batal</button>
              </div>
            )}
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
                          {canEdit && (
                        <button type="button" onClick={() => handleHapusHistoryPekerjaan(ev.key)} className="btn btn-ghost btn-xs text-stone-400 hover:text-error" title="Hapus History"><Trash2 size={14}/></button>
                      )}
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
                <div className="join" role="group" aria-label="Cara memilih vendor">
                  {[
                    { id: "semua", label: "Semua" },
                    { id: "otomatis", label: "Otomatis" },
                    { id: "manual", label: "Manual" },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      className={`btn btn-xs join-item ${modeVendor === mode.id ? "btn-primary" : "btn-outline text-gray-700"}`}
                      onClick={() => setModeVendor(mode.id)}
                      title={
                        mode.id === "otomatis"
                          ? "Pilih vendor otomatis dari kata kunci proyek"
                          : mode.id === "manual"
                          ? "Pilih vendor sendiri"
                          : "Tampilkan semua vendor"
                      }
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
                {modeVendor === "manual" && (
                  <FilterMulti
                    label="Vendor"
                    labelSemua="Semua Vendor"
                    pilihan={(vendorList || []).map((v) => ({ id: v.id, label: v.nama || "Tanpa nama" }))}
                    nilai={vendorDipilih}
                    onChange={setVendorDipilih}
                  />
                )}
                {modeVendor === "otomatis" && (
                  <input
                    type="text"
                    className="input input-bordered input-xs text-gray-800 bg-white w-64"
                    placeholder="kata kunci, mis. jok set, -handgrips"
                    value={kataKunci}
                    onChange={(e) => setKataKunci(e.target.value)}
                    aria-label="Kata kunci vendor otomatis"
                  />
                )}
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

            {modeVendor === "otomatis" && (
              <p className="text-[10px] text-gray-500 mb-2 leading-relaxed">
                Vendor dipilih otomatis dari kata kunci, dicocokkan ke nama vendor, kategori, profil, dan catatan kunjungan. Pisahkan dengan koma. Awali &ldquo;-&rdquo; untuk mengecualikan, mis. <span className="font-mono">jok set, -handgrips</span>.
              </p>
            )}
            {modeVendor === "manual" && vendorDipilih.length === 0 && (
              <p className="text-[10px] text-gray-500 mb-2">Pilih vendor lewat filter Vendor di atas, atau ganti ke mode Semua.</p>
            )}

            <div className="flex flex-wrap items-center gap-2 mb-3" data-html2canvas-ignore="true">
              {canEdit && (!showFormInsight ? (
                <button className="btn btn-outline btn-xs text-gray-700 flex items-center gap-1" onClick={handleBukaSimpanInsight} title={editingInsightId ? "Perbarui insight tersimpan" : "Simpan tampilan insight ini"}>
                  <Save size={14}/> {editingInsightId ? "Perbarui Insight" : "Simpan Insight"}
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 bg-stone-50 border border-stone-200 rounded p-2 w-full">
                  <input
                    type="text"
                    className="input input-bordered input-xs text-gray-800 bg-white flex-1 min-w-[220px]"
                    placeholder="Nama insight"
                    value={namaInsight}
                    onChange={(e) => setNamaInsight(e.target.value)}
                    aria-label="Nama insight"
                  />
                  <button className="btn btn-primary btn-xs" onClick={handleSimpanInsight} disabled={vendorInsights.length === 0}>
                    <Save size={14} className="mr-1"/> {editingInsightId ? "Simpan Perubahan" : "Simpan"}
                  </button>
                  <button className="btn btn-ghost btn-xs text-gray-600" onClick={() => setShowFormInsight(false)}>Batal</button>
                  <span className="text-[10px] text-gray-500">Menyimpan {vendorInsights.length} vendor · {rentangInsight?.label || "-"}</span>
                </div>
              ))}
              <button className="btn btn-ghost btn-xs text-gray-600 flex items-center gap-1" onClick={handleBatalInsight} title="Kembalikan tampilan ke semua vendor dan periode">
                <X size={14}/> Reset Tampilan
              </button>
              {savedInsightNotif && <span className="text-xs text-success flex items-center gap-1"><CheckCircle2 size={14}/> Insight tersimpan!</span>}
            </div>

            {vendorInsights.length === 0 ? (
              <p className="text-sm text-gray-400 italic text-center py-4 flex flex-col items-center gap-2">
                <Inbox size={32} className="opacity-50"/>
                {modeVendor === "otomatis" && !kataKunci.trim()
                  ? "Isi kata kunci dulu (mis. jok set, -handgrips) untuk memilih vendor otomatis."
                  : modeVendor === "manual" && vendorDipilih.length === 0
                  ? "Belum ada vendor yang dipilih."
                  : `Belum ada kunjungan vendor di ${pakaiRentangTanggal ? "rentang tanggal ini" : "periode ini"}${modeVendor === "otomatis" ? ` untuk kata kunci "${kataKunci}"` : ""}.`}
              </p>
            ) : (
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

            {/* HISTORY INSIGHT VENDOR */}
            <div className="mt-4 border-t border-gray-200 pt-3">
              <div className="flex justify-between items-center mb-2" data-html2canvas-ignore="true">
                <p className="text-xs font-semibold text-gray-700 flex items-center gap-1"><List size={14}/> History Insight Vendor ({(insightData || []).length})</p>
                <button className="btn btn-ghost btn-xs text-gray-600" onClick={() => setShowHistoryInsight(!showHistoryInsight)}>
                  {showHistoryInsight ? <><EyeOff size={14} className="mr-1"/> Sembunyikan</> : <><Eye size={14} className="mr-1"/> Tampilkan</>}
                </button>
              </div>
              {showHistoryInsight && (
                (insightData || []).length === 0 ? (
                  <p className="text-xs text-gray-400 italic text-center py-2">Belum ada insight tersimpan. Atur tampilan lalu klik &ldquo;Simpan Insight&rdquo;.</p>
                ) : (
                  <div className="space-y-2">
                    {(insightData || []).map((item) => (
                      <details key={item.id} className="border border-gray-200 rounded p-2 bg-white">
                        <summary className="text-sm font-semibold text-gray-800 cursor-pointer flex justify-between items-center gap-2">
                          <span className="flex items-center gap-1 min-w-0"><Calendar size={14} className="shrink-0"/> <span className="truncate">{item.nama}</span></span>
                          <span className="flex gap-1 shrink-0" onClick={(e) => e.stopPropagation()} data-html2canvas-ignore="true">
                            <button type="button" onClick={() => handleMuatInsight(item)} className="btn btn-ghost btn-xs text-stone-500 hover:text-stone-900" title="Muat insight ini"><RefreshCw size={14}/></button>
                            <button type="button" onClick={() => handleHapusInsight(item.id)} className="btn btn-ghost btn-xs text-stone-400 hover:text-error" title="Hapus insight"><Trash2 size={14}/></button>
                          </span>
                        </summary>
                        <div className="mt-2 space-y-2">
                          <p className="text-[10px] text-gray-500">
                            {item.rentangLabel || `${item.mulai} – ${item.selesai}`} · {
                              item.mode === "otomatis"
                                ? `otomatis (${item.kataKunci || "-"})`
                                : item.mode === "manual"
                                ? `${item.vendorIds?.length || 0} vendor manual`
                                : "semua vendor"
                            }
                            {item.diperbarui ? ` · disimpan ${new Date(item.diperbarui).toLocaleString("id-ID")}` : ""}
                          </p>
                          {(item.ringkasan || []).length === 0 ? (
                            <p className="text-xs text-gray-400 italic">Tidak ada vendor pada saat disimpan.</p>
                          ) : (
                            <div className="space-y-1">
                              {(item.ringkasan || []).map((r) => (
                                <div key={r.vendorId} className="bg-gray-50 p-2 rounded border border-gray-100">
                                  <p className="text-xs font-semibold text-gray-800">{r.nama} — {r.total} kunjungan</p>
                                  {r.kesimpulan && <p className="text-xs text-gray-700 leading-relaxed">{r.kesimpulan}</p>}
                                  {r.solusi && <p className="text-xs text-gray-600 leading-relaxed">Saran: {r.solusi}</p>}
                                </div>
                              ))}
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
        </div>
      )}

      {/* MODAL KELOLA FREKUENSI */}
      {canEdit && showKelolaFrekuensi && (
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
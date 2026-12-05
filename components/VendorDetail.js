// components/VendorDetail.js
"use client";

import { useState, useMemo } from "react";
import { METODE_KUNJUNGAN, STATUS_VENDOR, STATUS_KUNJUNGAN, PROGRESS_KUNJUNGAN, SATUAN_MOQ, DEFAULT_TUJUAN_KUNJUNGAN, generateId, formatTanggal, formatRupiah, getBadgeClass, getLabelMetode, getStatusKunjungan, getProgressKunjungan, getLabelStatusKunjungan, getWarnaStatusKunjungan, getLabelProgressKunjungan, getWarnaProgressKunjungan, normalisasiPenawaran, bersihkanPenawaran, penawaranUtama } from "@/lib/vendorData";
import PenawaranVendor from "@/components/PenawaranVendor";
import { DEFAULT_FIELD_EVALUASI_VENDOR, DEFAULT_PERIODE_EVALUASI, getPeriodeRange, formatTanggalPendek, autoGenerateEvaluasiVendor } from "@/lib/evaluasiData";
import { formatTanggalLokal, getTanggalHariIniLokal, parseTanggalLokal } from "@/lib/tanggalLokal";
import { Factory, ArrowLeft, Pencil, Trash2, Phone, User, Smartphone, Mail, MapPin, Wallet, Package, Banknote, MessageSquare, BarChart3, Eye, EyeOff, Calendar, RefreshCw, Save, CheckCircle2, List, Inbox, Target, Monitor, FolderOpen, Plus } from "lucide-react";
import FilterMulti from "@/components/FilterMulti";
import { statusVendorEfektif } from "@/lib/vendorStatus";
import { cocokPilihan } from "@/lib/filterMulti";

// Teks hasil auto-generate ditampilkan sebagai paragraf + daftar, bukan satu
// blok textarea. Baris berawalan "•" jadi poin, sisanya paragraf.
function TeksRapi({ teks }) {
  const baris = String(teks || "")
    .split("\n")
    .map((b) => b.trim())
    .filter(Boolean);
  if (baris.length === 0) return null;
  return (
    <div className="space-y-1.5">
      {baris.map((b, i) => {
        const poin = /^[•\-*]\s+/.test(b);
        return poin ? (
          <p key={i} className="text-sm text-gray-800 leading-relaxed flex gap-2">
            <span className="text-stone-400 shrink-0">•</span>
            <span>{b.replace(/^[•\-*]\s+/, "")}</span>
          </p>
        ) : (
          <p key={i} className="text-sm text-gray-800 leading-relaxed">{b}</p>
        );
      })}
    </div>
  );
}

// Tinggi textarea mengikuti isi, jadi tidak ada teks yang kepotong/scroll.
function barisTextarea(teks, min = 2, max = 18) {
  const total = String(teks || "")
    .split("\n")
    .reduce((n, baris) => n + Math.max(1, Math.ceil(baris.length / 70)), 0);
  return Math.min(max, Math.max(min, total));
}

export default function VendorDetail({
  vendor, kategoriVendorList = [], tujuanKunjunganList = DEFAULT_TUJUAN_KUNJUNGAN, fieldEvaluasiVendorList = DEFAULT_FIELD_EVALUASI_VENDOR, periodeEvaluasiList = DEFAULT_PERIODE_EVALUASI, onUpdateVendor, onDeleteVendor, onBack, canEdit = true,
}) {
  const daftarTujuan = Array.isArray(tujuanKunjunganList) ? tujuanKunjunganList : [];
  const [showFormKunjungan, setShowFormKunjungan] = useState(false);
  const [editingKunjunganId, setEditingKunjunganId] = useState(null);
  const [filterTujuan, setFilterTujuan] = useState([]);
  const [confirmHapusVendor, setConfirmHapusVendor] = useState(false);

  const [showEditProfil, setShowEditProfil] = useState(false);
  const [showEditPertanyaanAwal, setShowEditPertanyaanAwal] = useState(false);
  const [draftPertanyaanAwal, setDraftPertanyaanAwal] = useState(null);
  // Draft profil: selama belum diubah, tampilkan data vendor terbaru.
  const [draftProfil, setFormProfil] = useState(null);
  const [formKunjungan, setFormKunjungan] = useState({ tanggal: getTanggalHariIniLokal(), tujuanId: daftarTujuan[0]?.id || "scanning", metode: "offline", status: "belum_diketahui", progress: "", catatan: "", gdriveUrl: "" });

  const [activePeriode, setActivePeriode] = useState(periodeEvaluasiList[0]?.id || "bulanan");
  const [selectedDate, setSelectedDate] = useState(getTanggalHariIniLokal());
  // Draft evaluasi per periode (dulu disalin lewat effect).
  const [draftEval, setDraftEval] = useState(null);
  const [showHistoryEval, setShowHistoryEval] = useState(true);
  const [savedEvalNotif, setSavedEvalNotif] = useState(false);
  const [showEvalSection, setShowEvalSection] = useState(true);
  const [editEvalDraft, setEditEvalDraft] = useState(null);
  // Kotak hasil auto-generate: ringkasan + satu kotak per kunjungan.
  const [draftKotak, setDraftKotak] = useState(null);
  const [editKotakIndex, setEditKotakIndex] = useState(null);

  // Fungsi Filter Emoji dari Database
  const cleanText = (text) => {
    if (!text) return "";
    return text.replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').trim();
  };

  const formProfil = draftProfil ?? {
    nama: vendor?.nama || "",
    kategoriId: vendor?.kategoriId || "",
    kontakNama: vendor?.kontak?.nama || "",
    kontakTelp: vendor?.kontak?.telp || "",
    kontakEmail: vendor?.kontak?.email || "",
    alamat: vendor?.alamat || "",
    penawaran: normalisasiPenawaran(vendor),
    catatan: vendor?.catatan || "",
  };

  const periodeAktif = useMemo(() => {
    const def = periodeEvaluasiList.find((p) => p.id === activePeriode);
    if (!def) return null;
    return getPeriodeRange(def.tipe, selectedDate, def);
  }, [activePeriode, selectedDate, periodeEvaluasiList]);

  const evalKey = periodeAktif?.key;

  const evalTersimpan = useMemo(() => {
    if (!evalKey) return null;
    return vendor?.evaluasi?.[activePeriode]?.[evalKey] || null;
  }, [vendor, activePeriode, evalKey]);

  const kunciEval = `${activePeriode}|${evalKey || ""}`;

  const evalDefault = useMemo(() => {
    if (evalTersimpan?.fields) return evalTersimpan.fields;
    const kosong = {};
    fieldEvaluasiVendorList.forEach((f) => { kosong[f.id] = f.tipe === "score" ? 5 : ""; });
    return kosong;
  }, [evalTersimpan, fieldEvaluasiVendorList]);

  const evalValues = draftEval?.kunci === kunciEval ? draftEval.values : evalDefault;
  const setEvalValues = (next) =>
    setDraftEval({ kunci: kunciEval, values: typeof next === "function" ? next(evalValues) : next });

  const evalKotak = draftKotak?.kunci === kunciEval ? draftKotak.list : (evalTersimpan?.kotak || []);
  const setEvalKotak = (next) =>
    setDraftKotak({
      kunci: kunciEval,
      list: typeof next === "function" ? next(evalKotak) : next,
    });

  const isEditingEval = editEvalDraft?.kunci === kunciEval ? editEvalDraft.nilai : !evalTersimpan?.fields;
  const setIsEditingEval = (nilai) => setEditEvalDraft({ kunci: kunciEval, nilai });

  const filteredLog = (vendor?.logKunjungan || []).filter((log) => {
    if (!cocokPilihan(log.tujuanId, filterTujuan)) return false;
    return true;
  });

  const handleSimpanProfil = () => {
    if (!formProfil.nama.trim()) { alert("Nama vendor tidak boleh kosong."); return; }
    const penawaran = bersihkanPenawaran(formProfil.penawaran);
    const utama = penawaranUtama(penawaran);
    onUpdateVendor({
      ...vendor,
      nama: formProfil.nama,
      kategoriId: formProfil.kategoriId,
      kontak: { nama: formProfil.kontakNama, telp: formProfil.kontakTelp, email: formProfil.kontakEmail },
      alamat: formProfil.alamat,
      penawaran,
      // Simpan juga sebagai data utama supaya fitur lama (Telegram, evaluasi
      // harga, kartu ringkas) tetap punya nilai tanpa menghapus data lama.
      moq: utama ? { nilai: utama.moqNilai, satuan: utama.moqSatuan } : { nilai: 0, satuan: "pcs" },
      hpp: utama?.harga || 0,
      catatan: formProfil.catatan,
      updatedAt: new Date().toISOString(),
    });
    setShowEditProfil(false);
    setFormProfil(null);
  };

  const resetFormKunjungan = () => {
    setFormKunjungan({ tanggal: getTanggalHariIniLokal(), tujuanId: daftarTujuan[0]?.id || "scanning", metode: "offline", status: "belum_diketahui", progress: "", catatan: "", gdriveUrl: "" });
    setEditingKunjunganId(null); setShowFormKunjungan(false);
  };

  const handleSimpanKunjungan = () => {
    if (!formKunjungan.tanggal) return;
    // Snapshot label: kalau nanti tujuan dihapus dari daftar, log lama tetap
    // punya keterangan yang kebaca (data nggak hilang).
    const tujuanLabel = daftarTujuan.find((t) => t.id === formKunjungan.tujuanId)?.label || "";
    const statusLabel = getLabelStatusKunjungan(formKunjungan.status);
    const progressLabel = getLabelProgressKunjungan(formKunjungan.progress);
    const isiLog = { ...formKunjungan, tujuanLabel, statusLabel, progressLabel };
    let updatedLog;
    if (editingKunjunganId) {
      updatedLog = (vendor.logKunjungan || []).map((log) => log.id === editingKunjunganId ? { ...log, ...isiLog, updatedAt: new Date().toISOString() } : log);
    } else {
      updatedLog = [...(vendor.logKunjungan || []), { id: generateId("kunjungan"), ...isiLog, createdAt: new Date().toISOString() }];
    }
    onUpdateVendor({ ...vendor, logKunjungan: updatedLog, updatedAt: new Date().toISOString() });
    resetFormKunjungan();
  };

  const handleHapusKunjungan = (id) => {
    if (!confirm("Hapus kunjungan ini?")) return;
    onUpdateVendor({ ...vendor, logKunjungan: (vendor.logKunjungan || []).filter((log) => log.id !== id), updatedAt: new Date().toISOString() });
  };

  const handleEditKunjungan = (log) => {
    setFormKunjungan({ tanggal: log.tanggal, tujuanId: log.tujuanId, metode: log.metode, status: getStatusKunjungan(log), progress: getProgressKunjungan(log), catatan: log.catatan || "", gdriveUrl: log.gdriveUrl || "" });
    setEditingKunjunganId(log.id); setShowFormKunjungan(true);
  };

  const handleUbahStatus = (newStatus) => { onUpdateVendor({ ...vendor, status: newStatus, statusMode: "manual", updatedAt: new Date().toISOString() }); };
  // Status otomatis dihitung dari pertanyaan + kunjungan, tapi user boleh
  // mengunci manual kapan saja (misal vendor lama yang sudah punya status).
  const handleUbahModeStatus = (mode) => { onUpdateVendor({ ...vendor, statusMode: mode, updatedAt: new Date().toISOString() }); };

  // Pertanyaan awal disimpan per vendor (bukan template global), jadi edit di
  // sini tidak mengubah pertanyaan default untuk vendor berikutnya.
  const pertanyaanAwal = Array.isArray(vendor?.pertanyaanAwal) ? vendor.pertanyaanAwal : [];
  // Pertanyaan lama bisa belum punya `tipe`; anggap checkbox supaya jawaban
  // ya/tidak-nya tetap tampil dan bisa diedit.
  const tipePertanyaan = (q) => (q?.tipe === "short" || q?.tipe === "long" ? q.tipe : "checkbox");
  const jawabanYa = (q) => {
    const n = q?.jawaban;
    if (n === true || n === 1) return true;
    if (n === false || n === 0) return false;
    const t = String(n ?? "").trim().toLowerCase();
    if (["ya", "yes", "y", "true", "1", "iya", "bisa", "ada"].includes(t)) return true;
    if (["tidak", "no", "n", "false", "0", "nggak", "gak"].includes(t)) return false;
    return null;
  };
  const handleUbahPertanyaanDraft = (idx, patch) => {
    setDraftPertanyaanAwal((draft) => (draft || []).map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };
  const handleSimpanPertanyaanAwal = () => {
    const bersih = (draftPertanyaanAwal || []).filter((q) => String(q.pertanyaan || "").trim() !== "");
    onUpdateVendor({ ...vendor, pertanyaanAwal: bersih, updatedAt: new Date().toISOString() });
    setDraftPertanyaanAwal(null);
    setShowEditPertanyaanAwal(false);
  };

  const geserTanggalEval = (arah) => {
    const def = periodeEvaluasiList.find((p) => p.id === activePeriode);
    if (!def) return;
    // Geser pakai tanggal lokal, bukan toISOString(): di WIB jam 00:00–06:59
    // toISOString() masih tanggal kemarin, jadi periodenya bisa salah bulan.
    const d = parseTanggalLokal(selectedDate) || new Date();
    const hariAwal = d.getDate();
    d.setDate(1);
    if (def.tipe === "bulanan") d.setMonth(d.getMonth() + arah);
    else if (def.tipe === "triwulan") d.setMonth(d.getMonth() + arah * 3);
    else if (def.tipe === "semester") d.setMonth(d.getMonth() + arah * 6);
    else if (def.tipe === "tahunan") d.setFullYear(d.getFullYear() + arah);
    // Clamp: 31 Jan + 1 bulan harus jadi akhir Februari, bukan 3 Maret.
    const hariTerakhir = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(hariAwal, hariTerakhir));
    setSelectedDate(formatTanggalLokal(d));
  };

  const handlePrevEval = () => geserTanggalEval(-1);
  const handleNextEval = () => geserTanggalEval(1);

  const handleUpdateEvalValue = (fieldId, value) => { setEvalValues({ ...evalValues, [fieldId]: value }); };

  const handleAutoGenerateEval = () => {
    if (!periodeAktif) return;
    const hasil = autoGenerateEvaluasiVendor(
      vendor,
      periodeAktif.periodeMulai,
      periodeAktif.periodeSelesai,
      {
        tujuanList: daftarTujuan,
        fieldList: fieldEvaluasiVendorList,
        label: periodeAktif.label,
      }
    );
    if (hasil.kosong) {
      alert(
        `Belum ada kunjungan ke ${vendor?.nama || "vendor ini"} di ${periodeAktif.label}. Catat kunjungannya dulu, baru evaluasi bisa diisi otomatis.`
      );
      return;
    }
    setIsEditingEval(true);
    setEvalValues({ ...evalValues, ...hasil.fields });
    setEvalKotak(hasil.kotak || []);
    setEditKotakIndex(null);
  };

  const handleUpdateKotak = (index, field, value) => {
    setEvalKotak(evalKotak.map((k, i) => (i === index ? { ...k, [field]: value } : k)));
  };

  const handleTambahKotak = () => {
    setEvalKotak([
      ...evalKotak,
      {
        id: generateId("kotak"),
        tanggal: getTanggalHariIniLokal(),
        judul: "",
        ringkasan: "",
        kendala: "",
        solusi: "",
      },
    ]);
    setEditKotakIndex(evalKotak.length);
  };

  const handleHapusKotak = (index) => {
    if (!confirm("Hapus kotak evaluasi ini?")) return;
    setEvalKotak(evalKotak.filter((_, i) => i !== index));
    setEditKotakIndex(null);
  };

  const handleBatalEval = () => {
    const kosong = {};
    fieldEvaluasiVendorList.forEach((f) => {
      kosong[f.id] = f.tipe === "score" ? 5 : "";
    });
    setDraftEval(null);
    setDraftKotak(null);
    setEditKotakIndex(null);
    setEvalValues(evalTersimpan?.fields || kosong);
    setIsEditingEval(!evalTersimpan?.fields);
  };

  const handleSimpanEval = () => {
    if (!periodeAktif || !onUpdateVendor) return;
    const newEvaluasi = JSON.parse(JSON.stringify(vendor.evaluasi || {}));
    if (!newEvaluasi[activePeriode]) newEvaluasi[activePeriode] = {};
    newEvaluasi[activePeriode][periodeAktif.key] = { periodeMulai: periodeAktif.periodeMulai, periodeSelesai: periodeAktif.periodeSelesai, label: periodeAktif.label, tipe: periodeAktif.tipe, fields: evalValues, kotak: evalKotak, updatedAt: new Date().toISOString() };
    onUpdateVendor({ ...vendor, evaluasi: newEvaluasi, updatedAt: new Date().toISOString() });
    setDraftKotak(null);
    setEditKotakIndex(null);
    setSavedEvalNotif(true); setIsEditingEval(false);
    setTimeout(() => setSavedEvalNotif(false), 2000);
  };

  const handleHapusHistoryEval = (periodeKey) => {
    if (!confirm("Hapus history evaluasi periode ini? Tindakan ini tidak bisa dibatalkan.")) return;
    const newEvaluasi = JSON.parse(JSON.stringify(vendor.evaluasi || {}));
    if (newEvaluasi[activePeriode] && newEvaluasi[activePeriode][periodeKey]) {
      delete newEvaluasi[activePeriode][periodeKey];
      onUpdateVendor({ ...vendor, evaluasi: newEvaluasi, updatedAt: new Date().toISOString() });
      if (periodeKey === evalKey) {
        const empty = {}; fieldEvaluasiVendorList.forEach((f) => { empty[f.id] = f.tipe === "score" ? 5 : ""; });
        setEvalValues(empty); setIsEditingEval(true);
      }
    }
  };

  const historyEval = useMemo(() => {
    const data = vendor?.evaluasi?.[activePeriode] || {};
    return Object.entries(data).map(([k, val]) => ({ key: k, ...val })).sort((a, b) => b.key.localeCompare(a.key));
  }, [vendor, activePeriode]);

  if (!vendor) return null;

  const kategoriData = kategoriVendorList.find((k) => k.id === vendor.kategoriId);
  const statusInfo = statusVendorEfektif(vendor);
  const penawaranVendor = normalisasiPenawaran(vendor);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2" data-html2canvas-ignore="true">
        <button className="btn btn-ghost btn-sm text-gray-600" onClick={onBack}><ArrowLeft size={16} className="mr-1"/> Kembali ke List Vendor</button>
      </div>

      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          <div className="flex flex-wrap justify-between items-start gap-3">
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <h1 className="text-xl font-bold text-gray-800 flex items-center gap-2"><Factory className="text-primary" size={24}/> {vendor.nama}</h1>
                <span className={`text-xs px-2 py-0.5 rounded border ${getBadgeClass(statusInfo.warna)}`} title={statusInfo.alasan}>{statusInfo.label}</span>
              </div>
              {kategoriData && <p className="text-sm text-gray-500">{kategoriData.label}</p>}
            </div>
            <div className="flex gap-1" data-html2canvas-ignore="true">
              {canEdit && (
                <>
                  <button className="btn btn-ghost btn-xs text-stone-400 hover:text-stone-800" onClick={() => { setFormProfil(null); setShowEditProfil(true); }} title="Edit Profil Vendor"><Pencil size={16} /></button>
                  <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={() => setConfirmHapusVendor(true)} title="Hapus vendor"><Trash2 size={16} /></button>
                </>
              )}
            </div>
          </div>

          {confirmHapusVendor && (
            <div className="mt-3 bg-red-50 border border-red-200 rounded p-3" data-html2canvas-ignore="true">
              <p className="text-sm text-error mb-2">Yakin mau hapus vendor ini? Semua log kunjungan dan evaluasi bakal hilang.</p>
              <div className="flex gap-2">
                <button className="btn btn-error btn-sm" onClick={() => { onDeleteVendor(vendor.id); setConfirmHapusVendor(false); }}>Ya, Hapus</button>
                <button className="btn btn-ghost btn-sm text-gray-700" onClick={() => setConfirmHapusVendor(false)}>Batal</button>
              </div>
            </div>
          )}

          <div className="mt-3 rounded border border-stone-200 bg-stone-50 p-3 space-y-2" data-html2canvas-ignore="true">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className={`text-xs px-2 py-0.5 rounded border ${getBadgeClass(statusInfo.warna)}`}>{statusInfo.label}</span>
                <span className="text-[10px] text-gray-500">{statusInfo.mode === "manual" ? "manual" : "otomatis"}</span>
              </div>
              {canEdit && (
                <div className="flex gap-1">
                  <button className={`btn btn-xs ${statusInfo.mode === "otomatis" ? "btn-primary" : "btn-outline"}`} onClick={() => handleUbahModeStatus("otomatis")}>🤖 Otomatis</button>
                  <button className={`btn btn-xs ${statusInfo.mode === "manual" ? "btn-primary" : "btn-outline"}`} onClick={() => handleUbahModeStatus("manual")}>✍️ Manual</button>
                </div>
              )}
            </div>

            {statusInfo.skor !== null && (
              <div>
                <div className="flex justify-between text-[10px] text-gray-500 mb-1"><span>Skor otomatis</span><span>{statusInfo.skor}/100</span></div>
                <progress className="progress progress-neutral w-full h-2" value={statusInfo.skor} max="100" />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div className="bg-white rounded border border-stone-200 p-2">
                <p className="font-semibold text-stone-700">Pertanyaan (profiling)</p>
                <p className="text-gray-600">{statusInfo.pertanyaan.terjawab}/{statusInfo.pertanyaan.total} terjawab · skor {statusInfo.pertanyaan.skor === null ? "—" : `${statusInfo.pertanyaan.skor}/100`}</p>
              </div>
              <div className="bg-white rounded border border-stone-200 p-2">
                <p className="font-semibold text-stone-700">Kunjungan (realitas)</p>
                <p className="text-gray-600">{statusInfo.kunjungan.total} kunjungan · {statusInfo.kunjungan.layak} layak · {statusInfo.kunjungan.tidakLayak} tidak layak · skor {statusInfo.kunjungan.skor === null ? "—" : `${statusInfo.kunjungan.skor}/100`}</p>
              </div>
            </div>

            <p className="text-[10px] text-gray-600 leading-relaxed">{statusInfo.alasan}</p>
            <p className="text-[10px] text-gray-400">Ambang: Gold ≥{statusInfo.ambang.gold} + minimal {statusInfo.ambang.minimalKunjunganGold} kunjungan, Silver ≥{statusInfo.ambang.silver}, Bronze ≥{statusInfo.ambang.bronze}. Kunjungan berbobot {statusInfo.ambang.bobotKunjungan}%, pertanyaan {statusInfo.ambang.bobotPertanyaan}%.</p>

            {canEdit && statusInfo.mode === "manual" && (
              <div>
                <p className="text-[10px] font-semibold text-gray-600 mb-1">Kunci status manual:</p>
                <div className="flex flex-wrap gap-1">
                  {STATUS_VENDOR.map((s) => (
                    <button key={s.id} className={`btn btn-xs ${vendor.status === s.id ? "btn-primary" : "btn-outline"}`} onClick={() => handleUbahStatus(s.id)}>{s.label}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showEditProfil && canEdit && (
        <div className="card bg-white shadow border border-stone-300" data-html2canvas-ignore="true">
          <div className="card-body p-4">
            <h3 className="text-sm font-bold text-stone-700 mb-3 flex items-center gap-1"><Pencil size={16}/> Edit Profil Vendor</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Nama Vendor</label>
                <input type="text" className="input input-bordered input-sm w-full text-gray-800 bg-white" value={formProfil.nama} onChange={(e) => setFormProfil({ ...formProfil, nama: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Kategori</label>
                <select className="select select-bordered select-sm w-full text-gray-800 bg-white" value={formProfil.kategoriId} onChange={(e) => setFormProfil({ ...formProfil, kategoriId: e.target.value })}>
                  <option value="">-- Pilih Kategori --</option>
                  {kategoriVendorList.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Nama Kontak</label>
                <input type="text" className="input input-bordered input-sm w-full text-gray-800 bg-white" value={formProfil.kontakNama} onChange={(e) => setFormProfil({ ...formProfil, kontakNama: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">No. Telp / HP</label>
                <input type="text" className="input input-bordered input-sm w-full text-gray-800 bg-white" value={formProfil.kontakTelp} onChange={(e) => setFormProfil({ ...formProfil, kontakTelp: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Email</label>
                <input type="email" className="input input-bordered input-sm w-full text-gray-800 bg-white" value={formProfil.kontakEmail} onChange={(e) => setFormProfil({ ...formProfil, kontakEmail: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Alamat</label>
                <input type="text" className="input input-bordered input-sm w-full text-gray-800 bg-white" value={formProfil.alamat} onChange={(e) => setFormProfil({ ...formProfil, alamat: e.target.value })} />
              </div>
              <div className="md:col-span-2">
                <PenawaranVendor
                  value={formProfil.penawaran}
                  onChange={(penawaran) => setFormProfil({ ...formProfil, penawaran })}
                  satuanList={SATUAN_MOQ}
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Catatan</label>
                <textarea className="textarea textarea-bordered w-full text-sm text-gray-800 bg-white" rows="2" value={formProfil.catatan} onChange={(e) => setFormProfil({ ...formProfil, catatan: e.target.value })} />
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button className="btn btn-primary btn-sm flex-1" onClick={handleSimpanProfil}><Save size={16} className="mr-1"/> Simpan Perubahan</button>
              <button className="btn btn-ghost btn-sm text-gray-700" onClick={() => { setShowEditProfil(false); setFormProfil(null); }}>Batal</button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-4">
            <h3 className="text-sm font-bold text-gray-800 mb-2 flex items-center gap-1"><Phone size={16}/> Kontak</h3>
            <div className="text-sm text-gray-700 space-y-1">
              {vendor.kontak?.nama && <p className="flex items-center gap-1"><User size={14}/> {vendor.kontak.nama}</p>}
              {vendor.kontak?.telp && <p className="flex items-center gap-1"><Smartphone size={14}/> {vendor.kontak.telp}</p>}
              {vendor.kontak?.email && <p className="flex items-center gap-1"><Mail size={14}/> {vendor.kontak.email}</p>}
              {vendor.alamat && <p className="flex items-center gap-1"><MapPin size={14}/> {vendor.alamat}</p>}
              {!vendor.kontak?.nama && !vendor.kontak?.telp && !vendor.kontak?.email && !vendor.alamat && <p className="text-gray-400 italic text-xs">Belum ada info kontak.</p>}
            </div>
          </div>
        </div>

        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-4">
            <h3 className="text-sm font-bold text-gray-800 mb-2 flex items-center gap-1"><Wallet size={16}/> MOQ &amp; Harga</h3>
            <div className="space-y-2">
              {penawaranVendor.length === 0 ? (
                <p className="text-gray-400 italic text-xs">Belum diisi.</p>
              ) : (
                penawaranVendor.map((p) => (
                  <div key={p.id} className="rounded-lg border border-stone-200 bg-stone-50 p-2">
                    {p.nama && <p className="text-xs font-semibold text-stone-800 mb-1">{p.nama}</p>}
                    <p className="flex items-center gap-1 text-xs text-gray-700">
                      <Package size={13}/> MOQ: {p.moqNilai > 0 ? <strong>{p.moqNilai} {p.moqSatuan}</strong> : <span className="text-gray-400 italic">Belum diisi</span>}
                    </p>
                    <p className="flex items-center gap-1 text-xs text-gray-700">
                      <Banknote size={13}/> Harga: {p.harga > 0 ? <strong>{formatRupiah(p.harga)}</strong> : <span className="text-gray-400 italic">Belum diisi</span>}
                    </p>
                    {p.catatan && <p className="mt-1 text-[10px] text-gray-500 whitespace-pre-wrap">{p.catatan}</p>}
                  </div>
                ))
              )}
            </div>
            {vendor.catatan && (
              <div className="mt-3">
                <p className="text-xs font-semibold text-gray-600 mb-1 flex items-center gap-1"><MessageSquare size={12}/> Catatan:</p>
                <p className="text-xs text-gray-700 whitespace-pre-wrap bg-gray-50 p-2 rounded border border-gray-200">{vendor.catatan}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          <div className="flex flex-wrap justify-between items-center mb-3 gap-2">
            <h3 className="text-sm font-bold text-gray-800 flex items-center gap-1"><List size={16}/> Pertanyaan Awal Vendor ({pertanyaanAwal.length})</h3>
            <div className="flex gap-1" data-html2canvas-ignore="true">
              {canEdit && !showEditPertanyaanAwal && (
                <button className="btn btn-ghost btn-xs text-stone-400 hover:text-stone-800" onClick={() => { setDraftPertanyaanAwal(pertanyaanAwal.map((q) => ({ ...q }))); setShowEditPertanyaanAwal(true); }}>
                  <Pencil size={14} className="mr-1"/> Edit Jawaban
                </button>
              )}
              {canEdit && showEditPertanyaanAwal && (
                <>
                  <button className="btn btn-primary btn-xs" onClick={handleSimpanPertanyaanAwal}><Save size={14} className="mr-1"/> Simpan</button>
                  <button className="btn btn-ghost btn-xs text-gray-600" onClick={() => { setDraftPertanyaanAwal(null); setShowEditPertanyaanAwal(false); }}>Batal</button>
                </>
              )}
            </div>
          </div>

          {pertanyaanAwal.length === 0 && !showEditPertanyaanAwal && (
            <p className="text-xs text-gray-400 italic text-center py-2">Belum ada pertanyaan awal untuk vendor ini.</p>
          )}

          {!showEditPertanyaanAwal ? (
            <div className="space-y-2">
              {pertanyaanAwal.map((q) => (
                <div key={q.id} className="bg-gray-50 rounded p-2 border border-gray-200">
                  <p className="text-xs font-semibold text-gray-700">{q.pertanyaan}</p>
                  <p className="text-xs mt-1">
                    {tipePertanyaan(q) === "checkbox" ? (
                      <span className={`px-2 py-0.5 rounded border ${jawabanYa(q) === true ? "bg-green-100 text-green-700 border-green-300" : jawabanYa(q) === false ? "bg-red-100 text-error border-red-300" : "bg-gray-100 text-gray-500 border-gray-300"}`}>
                        {jawabanYa(q) === true ? "Ya" : jawabanYa(q) === false ? "Tidak" : "Belum dijawab"}
                      </span>
                    ) : (
                      <span className="text-gray-800 whitespace-pre-wrap">{q.jawaban || <span className="text-gray-400 italic">Belum dijawab</span>}</span>
                    )}
                  </p>
                  {tipePertanyaan(q) === "checkbox" && (
                    <p className="text-[10px] text-gray-500 mt-1">Ya = {q.dampak === "negatif" ? "nilai minus" : q.dampak === "netral" ? "netral (tidak dinilai)" : "nilai plus"} · bobot {q.bobot || 1}</p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2" data-html2canvas-ignore="true">
              {(draftPertanyaanAwal || []).map((q, idx) => (
                <div key={q.id} className="bg-gray-50 rounded p-2 border border-gray-200 space-y-2">
                  <div className="flex gap-1 items-center">
                    <select className="select select-bordered select-xs text-gray-800 bg-white" value={tipePertanyaan(q)} onChange={(e) => handleUbahPertanyaanDraft(idx, { tipe: e.target.value, jawaban: e.target.value === "checkbox" ? (typeof q.jawaban === "boolean" ? q.jawaban : null) : "" })}>
                      <option value="checkbox">Checkbox</option><option value="short">Pendek</option><option value="long">Panjang</option>
                    </select>
                    <input type="text" className="input input-bordered input-xs flex-1 text-gray-800 bg-white" value={q.pertanyaan} onChange={(e) => handleUbahPertanyaanDraft(idx, { pertanyaan: e.target.value })} />
                    <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={() => setDraftPertanyaanAwal((draftPertanyaanAwal || []).filter((_, i) => i !== idx))} title="Hapus pertanyaan dari vendor ini"><Trash2 size={14}/></button>
                  </div>
                  {tipePertanyaan(q) === "checkbox" && (
                    <div className="flex flex-wrap gap-1 items-center">
                      <select className="select select-bordered select-xs text-gray-800 bg-white" value={q.dampak || "positif"} onChange={(e) => handleUbahPertanyaanDraft(idx, { dampak: e.target.value })} title="Nilai jawaban Ya">
                        <option value="positif">Ya = nilai plus</option>
                        <option value="negatif">Ya = nilai minus</option>
                        <option value="netral">Netral</option>
                      </select>
                      <label className="text-[10px] text-gray-500">Bobot</label>
                      <input type="number" min="1" max="5" className="input input-bordered input-xs w-14 text-gray-800 bg-white" value={q.bobot || 1} onChange={(e) => handleUbahPertanyaanDraft(idx, { bobot: Math.max(1, Math.min(5, parseInt(e.target.value) || 1)) })} />
                    </div>
                  )}
                  {tipePertanyaan(q) === "checkbox" ? (
                    <div className="flex gap-1">
                      <button className={`btn btn-xs flex-1 ${q.jawaban === true ? "btn-success" : "btn-outline"}`} onClick={() => handleUbahPertanyaanDraft(idx, { jawaban: true })}>Ya</button>
                      <button className={`btn btn-xs flex-1 ${q.jawaban === false ? "btn-error" : "btn-outline"}`} onClick={() => handleUbahPertanyaanDraft(idx, { jawaban: false })}>Tidak</button>
                      <button className={`btn btn-xs ${typeof q.jawaban === "boolean" ? "btn-ghost text-gray-500" : "btn-outline"}`} onClick={() => handleUbahPertanyaanDraft(idx, { jawaban: null })}>Belum</button>
                    </div>
                  ) : tipePertanyaan(q) === "short" ? (
                    <input type="text" className="input input-bordered input-xs w-full text-gray-800 bg-white" value={q.jawaban || ""} onChange={(e) => handleUbahPertanyaanDraft(idx, { jawaban: e.target.value })} />
                  ) : (
                    <textarea className="textarea textarea-bordered w-full text-xs text-gray-800 bg-white" rows="2" value={q.jawaban || ""} onChange={(e) => handleUbahPertanyaanDraft(idx, { jawaban: e.target.value })} />
                  )}
                </div>
              ))}
              <button className="btn btn-ghost btn-xs text-stone-400 hover:text-stone-800" onClick={() => setDraftPertanyaanAwal([...(draftPertanyaanAwal || []), { id: generateId("q"), pertanyaan: "", tipe: "checkbox", dampak: "positif", bobot: 1, jawaban: null }])}>
                <Plus size={14} className="mr-1"/> Tambah Pertanyaan (khusus vendor ini)
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="card bg-white shadow border border-stone-200">
        <div className="card-body p-4">
          <div className="flex flex-wrap justify-between items-center mb-3 gap-2">
            <h3 className="text-sm font-bold text-gray-800 flex items-center gap-1"><BarChart3 size={16}/> Evaluasi Kinerja Vendor</h3>
            <div className="flex gap-1" data-html2canvas-ignore="true">
              <button className="btn btn-ghost btn-xs text-gray-600" onClick={() => setShowEvalSection(!showEvalSection)}>{showEvalSection ? <><EyeOff size={14} className="mr-1"/> Sembunyikan</> : <><Eye size={14} className="mr-1"/> Tampilkan</>}</button>
              {canEdit && !isEditingEval && evalTersimpan && <button className="btn btn-outline btn-xs text-stone-800 border-stone-800" onClick={() => setIsEditingEval(true)}><Pencil size={14} className="mr-1"/> Edit Evaluasi</button>}
            </div>
          </div>

          {showEvalSection && periodeAktif && (
            <>
              <div className="tabs tabs-boxed bg-gray-50 border border-gray-200 p-1 w-fit mb-3" data-html2canvas-ignore="true">
                {periodeEvaluasiList.map((freq) => (
                  <button key={freq.id} className={`tab ${activePeriode === freq.id ? "tab-active bg-stone-800 text-white" : ""}`} onClick={() => setActivePeriode(freq.id)}>{freq.label}</button>
                ))}
              </div>

              <div className="bg-gray-50 rounded p-3 border border-gray-200 mb-3" data-html2canvas-ignore="true">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div className="flex items-center gap-1">
                    <button className="btn btn-ghost btn-xs text-gray-700" onClick={handlePrevEval}>‹</button>
                    <h4 className="text-xs font-bold text-gray-800 min-w-[180px] text-center">{periodeAktif.label}</h4>
                    <button className="btn btn-ghost btn-xs text-gray-700" onClick={handleNextEval}>›</button>
                  </div>
                  <div className="flex items-center gap-1">
                    <input type="date" className="input input-bordered input-xs text-gray-800 bg-white" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
                  </div>
                </div>
                <p className="text-[10px] text-gray-500 mt-1 flex items-center gap-1"><Calendar size={10}/> {formatTanggalPendek(periodeAktif.periodeMulai)} -- {formatTanggalPendek(periodeAktif.periodeSelesai)}</p>
              </div>

              <div className="flex flex-wrap justify-end items-center gap-2 mb-2" data-html2canvas-ignore="true">
                {canEdit && isEditingEval && (
                  <button className="btn btn-ghost btn-xs text-gray-600" onClick={handleTambahKotak}><Plus size={14} className="mr-1"/> Tambah Kotak</button>
                )}
                {canEdit && (
                  <button className="btn btn-outline btn-xs text-gray-700" onClick={handleAutoGenerateEval} title="Buat kotak evaluasi otomatis dari log kunjungan: ringkasan periode, hasil tiap kunjungan, penyebab delay, dan langkah berikutnya"><RefreshCw size={14} className="mr-1"/> Auto-generate dari Log Kunjungan</button>
                )}
              </div>

              {evalKotak.length > 0 && (
                <div className="mb-3 space-y-2">
                  <p className="text-xs font-semibold text-stone-700 flex items-center gap-1"><List size={14}/> Rincian kunjungan ({evalKotak.length} kotak)</p>
                  {evalKotak.map((kotak, index) => {
                    const sedangEdit = editKotakIndex === index;
                    return (
                      <div key={kotak.id || index} className="rounded border border-stone-200 bg-white p-3">
                        <div className="flex justify-between items-start gap-2 border-b border-gray-100 pb-2 mb-2">
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Calendar size={14} className="text-stone-500" />
                              {sedangEdit ? (
                                <input type="date" className="input input-bordered input-xs text-gray-800 bg-white" value={kotak.tanggal || ""} onChange={(e) => handleUpdateKotak(index, "tanggal", e.target.value)} aria-label="Tanggal kotak" />
                              ) : (
                                <span className="text-xs font-semibold text-gray-700">{formatTanggal(kotak.tanggal, "pendek")}</span>
                              )}
                            </div>
                            {sedangEdit ? (
                              <input type="text" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="Judul kotak, mis. Kontrol Timeline — kunjungan langsung" value={kotak.judul || ""} onChange={(e) => handleUpdateKotak(index, "judul", e.target.value)} />
                            ) : (
                              <p className="text-sm font-bold text-gray-800">{kotak.judul || "Kotak evaluasi"}</p>
                            )}
                          </div>
                          <div className="flex gap-1 shrink-0" data-html2canvas-ignore="true">
                            {canEdit && (
                              <>
                                {sedangEdit ? (
                                  <button className="btn btn-ghost btn-xs text-stone-800" onClick={() => setEditKotakIndex(null)} title="Selesai edit kotak"><CheckCircle2 size={15}/></button>
                                ) : (
                                  <button className="btn btn-ghost btn-xs text-stone-400 hover:text-stone-800" onClick={() => setEditKotakIndex(index)} title="Edit kotak"><Pencil size={15}/></button>
                                )}
                                <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={() => handleHapusKotak(index)} title="Hapus kotak"><Trash2 size={15}/></button>
                              </>
                            )}
                          </div>
                        </div>
                        {sedangEdit ? (
                          <div className="space-y-2">
                            <div>
                              <label className="text-[10px] font-semibold text-gray-500 uppercase block mb-1">Hasil / ringkasan</label>
                              <textarea className="textarea textarea-bordered w-full text-sm text-gray-800 bg-white leading-relaxed" rows={barisTextarea(kotak.ringkasan)} value={kotak.ringkasan || ""} onChange={(e) => handleUpdateKotak(index, "ringkasan", e.target.value)} />
                            </div>
                            <div>
                              <label className="text-[10px] font-semibold text-gray-500 uppercase block mb-1">Kendala / penyebab</label>
                              <textarea className="textarea textarea-bordered w-full text-sm text-gray-800 bg-white leading-relaxed" rows={barisTextarea(kotak.kendala)} value={kotak.kendala || ""} onChange={(e) => handleUpdateKotak(index, "kendala", e.target.value)} />
                            </div>
                            <div>
                              <label className="text-[10px] font-semibold text-gray-500 uppercase block mb-1">Langkah berikutnya</label>
                              <textarea className="textarea textarea-bordered w-full text-sm text-gray-800 bg-white leading-relaxed" rows={barisTextarea(kotak.solusi)} value={kotak.solusi || ""} onChange={(e) => handleUpdateKotak(index, "solusi", e.target.value)} />
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <TeksRapi teks={kotak.ringkasan} />
                            {kotak.kendala && (
                              <div>
                                <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">Kendala / penyebab</p>
                                <TeksRapi teks={kotak.kendala} />
                              </div>
                            )}
                            {kotak.solusi && (
                              <div>
                                <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">Langkah berikutnya</p>
                                <TeksRapi teks={kotak.solusi} />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {!canEdit ? (
                <div className="space-y-2">
                  {evalTersimpan ? (
                    <>
                      {fieldEvaluasiVendorList.map((field) => (
                        <div key={field.id} className="rounded border border-stone-200 bg-white p-3">
                          <p className="text-xs font-semibold text-gray-600 mb-1">{field.label}</p>
                          {field.tipe === "score" ? (
                            <p className="text-sm font-semibold text-gray-800">{evalValues[field.id] ?? 5}/10</p>
                          ) : evalValues[field.id] ? (
                            <TeksRapi teks={evalValues[field.id]} />
                          ) : (
                            <p className="text-xs text-gray-400 italic">Belum diisi.</p>
                          )}
                        </div>
                      ))}
                      {evalTersimpan?.updatedAt && <p className="text-[10px] text-gray-500 mt-2 italic">Terakhir disimpan: {new Date(evalTersimpan.updatedAt).toLocaleString("id-ID")}</p>}
                    </>
                  ) : (
                    <p className="text-xs text-gray-400 italic text-center py-2">Belum ada evaluasi untuk periode ini.</p>
                  )}
                </div>
              ) : !isEditingEval && evalTersimpan ? (
                <div className="space-y-2">
                  {fieldEvaluasiVendorList.map((field) => (
                    <div key={field.id} className="rounded border border-stone-200 bg-white p-3">
                      <p className="text-xs font-semibold text-gray-600 mb-1">{field.label}</p>
                      {field.tipe === "score" ? (
                        <p className="text-sm font-semibold text-gray-800">{evalValues[field.id] ?? 5}/10</p>
                      ) : evalValues[field.id] ? (
                        <TeksRapi teks={evalValues[field.id]} />
                      ) : (
                        <p className="text-xs text-gray-400 italic">Belum diisi.</p>
                      )}
                    </div>
                  ))}
                  {evalTersimpan?.updatedAt && <p className="text-[10px] text-gray-500 mt-2 italic">Terakhir disimpan: {new Date(evalTersimpan.updatedAt).toLocaleString("id-ID")}</p>}
                </div>
              ) : (
                <div className="space-y-2" data-html2canvas-ignore="true">
                  {fieldEvaluasiVendorList.map((field) => (
                    <div key={field.id}>
                      <label className="text-xs font-semibold text-gray-600 mb-1 block">{field.label}</label>
                      {field.tipe === "score" ? (
                        <div className="flex items-center gap-3">
                          <input type="range" min="1" max="10" step="1" className="range range-primary range-sm flex-1" value={evalValues[field.id] || 5} onChange={(e) => handleUpdateEvalValue(field.id, parseInt(e.target.value))} />
                          <span className="badge badge-primary badge-sm font-bold w-10 text-center">{evalValues[field.id] || 5}</span>
                        </div>
                      ) : field.tipe === "text" ? (
                        <input type="text" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder={`Isi ${field.label}...`} value={evalValues[field.id] || ""} onChange={(e) => handleUpdateEvalValue(field.id, e.target.value)} />
                      ) : (
                        <textarea className="textarea textarea-bordered w-full text-sm text-gray-800 bg-white leading-relaxed" rows={barisTextarea(evalValues[field.id])} placeholder={`Isi ${field.label}...`} value={evalValues[field.id] || ""} onChange={(e) => handleUpdateEvalValue(field.id, e.target.value)} />
                      )}
                    </div>
                  ))}
                  <div className="flex gap-2 mt-4" data-html2canvas-ignore="true">
                    <button className="btn btn-primary btn-sm flex-1" onClick={handleSimpanEval}><Save size={16} className="mr-1"/> Simpan Evaluasi</button>
                    <button className="btn btn-ghost btn-sm text-gray-700" onClick={handleBatalEval}>Batal</button>
                  </div>
                  {savedEvalNotif && <div className="alert alert-success py-2 mt-2 text-xs flex items-center gap-1" data-html2canvas-ignore="true"><CheckCircle2 size={14}/> Evaluasi vendor berhasil disimpan!</div>}
                </div>
              )}

              <div className="mt-4 border-t border-gray-200 pt-3">
                <div className="flex justify-between items-center mb-2" data-html2canvas-ignore="true">
                  <p className="text-xs font-semibold text-gray-700 flex items-center gap-1"><List size={14}/> History Evaluasi Vendor ({historyEval.length})</p>
                  <button className="btn btn-ghost btn-xs text-gray-600" onClick={() => setShowHistoryEval(!showHistoryEval)}>{showHistoryEval ? <><EyeOff size={14} className="mr-1"/> Sembunyikan</> : <><Eye size={14} className="mr-1"/> Tampilkan</>}</button>
                </div>
                {showHistoryEval && (
                  <div className="space-y-2">
                    {historyEval.length === 0 ? (
                      <p className="text-xs text-gray-400 italic text-center py-2">Belum ada history.</p>
                    ) : (
                      <div className="space-y-2">
                        {historyEval.map((ev) => (
                          <details key={ev.key} className="border border-gray-200 rounded p-2 bg-white">
                            <summary className="text-sm font-semibold text-gray-800 cursor-pointer flex justify-between items-center">
                              <span className="flex items-center gap-1"><Calendar size={14}/> {ev.label || ev.key}</span>
                              {canEdit && (
                                <button onClick={(e) => { e.preventDefault(); handleHapusHistoryEval(ev.key); }} className="btn btn-ghost btn-xs text-stone-400 hover:text-error" title="Hapus History Periode Ini" data-html2canvas-ignore="true"><Trash2 size={14} /></button>
                              )}
                            </summary>
                            <div className="mt-2 space-y-2">
                              {fieldEvaluasiVendorList.map((f) => {
                                const val = ev.fields?.[f.id]; if (!val) return null;
                                return (
                                  <div key={f.id} className="bg-gray-50 p-2 rounded border border-gray-100">
                                    <p className="text-[10px] font-semibold text-gray-600">{f.label}</p>
                                    <p className="text-xs text-gray-800 whitespace-pre-wrap">{val}</p>
                                  </div>
                                );
                              })}
                              {(ev.kotak || []).map((k, i) => (
                                <div key={k.id || i} className="bg-gray-50 p-2 rounded border border-gray-100">
                                  <p className="text-[10px] font-semibold text-gray-600">{formatTanggal(k.tanggal, "pendek")} · {k.judul}</p>
                                  {k.ringkasan && <p className="text-xs text-gray-800 whitespace-pre-wrap">{k.ringkasan}</p>}
                                  {k.kendala && <p className="text-xs text-gray-700 whitespace-pre-wrap mt-1">Kendala: {k.kendala}</p>}
                                  {k.solusi && <p className="text-xs text-gray-700 whitespace-pre-wrap mt-1">Solusi: {k.solusi}</p>}
                                </div>
                              ))}
                            </div>
                          </details>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          <div className="flex flex-wrap justify-between items-center mb-3 gap-2">
            <h3 className="text-sm font-bold text-gray-800 flex items-center gap-1"><Calendar size={16}/> Log Kunjungan ({vendor.logKunjungan?.length || 0})</h3>
            <div className="flex gap-1" data-html2canvas-ignore="true">
              <FilterMulti
                label="Tujuan"
                labelSemua="Semua Tujuan"
                pilihan={daftarTujuan.map((t) => ({ id: t.id, label: cleanText(t.label) }))}
                nilai={filterTujuan}
                onChange={setFilterTujuan}
              />
              {canEdit && <button className="btn btn-primary btn-xs" onClick={() => { resetFormKunjungan(); setShowFormKunjungan(true); }}><Plus size={14} className="mr-1"/> Tambah</button>}
            </div>
          </div>
          {showFormKunjungan && (
            <div className="bg-stone-100 rounded p-3 mb-3 space-y-3 border border-stone-200" data-html2canvas-ignore="true">
              <p className="text-xs font-semibold text-stone-700 flex items-center gap-1"><Pencil size={14}/> {editingKunjunganId ? "Edit Kunjungan" : "Tambah Kunjungan"}</p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-gray-600 mb-1 block flex items-center gap-1"><Calendar size={14}/> Tanggal</label>
                  <input type="date" className="input input-bordered input-sm w-full text-gray-800 bg-white" value={formKunjungan.tanggal} onChange={(e) => setFormKunjungan({ ...formKunjungan, tanggal: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-gray-600 mb-1 block flex items-center gap-1"><Target size={14}/> Tujuan</label>
                  <select className="select select-bordered select-sm w-full text-gray-800 bg-white" value={formKunjungan.tujuanId} onChange={(e) => setFormKunjungan({ ...formKunjungan, tujuanId: e.target.value })}>
                    {daftarTujuan.map((t) => <option key={t.id} value={t.id}>{cleanText(t.label)}</option>)}
                    {formKunjungan.tujuanId && !daftarTujuan.some((t) => t.id === formKunjungan.tujuanId) && (
                      <option value={formKunjungan.tujuanId}>{"Tujuan lama (dihapus dari daftar)"}</option>
                    )}
                  </select>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                <div>
                  <label className="text-xs text-gray-600 mb-1 block flex items-center gap-1"><Monitor size={14}/> Metode</label>
                  <select className="select select-bordered select-sm w-full text-gray-800 bg-white" value={formKunjungan.metode} onChange={(e) => setFormKunjungan({ ...formKunjungan, metode: e.target.value })}>
                    {METODE_KUNJUNGAN.map((m) => <option key={m.id} value={m.id}>{cleanText(m.label)}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-600 mb-1 block flex items-center gap-1"><CheckCircle2 size={14}/> Status Kunjungan</label>
                  <select className="select select-bordered select-sm w-full text-gray-800 bg-white" value={formKunjungan.status} onChange={(e) => setFormKunjungan({ ...formKunjungan, status: e.target.value })}>
                    {STATUS_KUNJUNGAN.map((s) => <option key={s.id} value={s.id}>{cleanText(s.label)}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-600 mb-1 block flex items-center gap-1"><BarChart3 size={14}/> Progress</label>
                  <select className="select select-bordered select-sm w-full text-gray-800 bg-white" value={formKunjungan.progress} onChange={(e) => setFormKunjungan({ ...formKunjungan, progress: e.target.value })}>
                    <option value="">— Belum diisi</option>
                    {PROGRESS_KUNJUNGAN.map((p) => <option key={p.id} value={p.id}>{cleanText(p.label)}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs text-gray-600 mb-1 block flex items-center gap-1"><MessageSquare size={14}/> Catatan</label>
                <textarea className="textarea textarea-bordered w-full text-sm text-gray-800 bg-white" rows="2" placeholder="Catatan hasil kunjungan..." value={formKunjungan.catatan} onChange={(e) => setFormKunjungan({ ...formKunjungan, catatan: e.target.value })} />
              </div>

              <div>
                <label className="text-xs text-gray-600 mb-1 block flex items-center gap-1"><FolderOpen size={14}/> Link Google Drive (opsional)</label>
                <input type="url" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="https://drive.google.com/..." value={formKunjungan.gdriveUrl} onChange={(e) => setFormKunjungan({ ...formKunjungan, gdriveUrl: e.target.value })} />
              </div>

              <div className="flex gap-2">
                <button className="btn btn-primary btn-sm flex-1" onClick={handleSimpanKunjungan}>{editingKunjunganId ? <><Save size={16} className="mr-1"/> Simpan</> : <><Plus size={16} className="mr-1"/> Tambah</>}</button>
                <button className="btn btn-ghost btn-sm text-gray-700" onClick={resetFormKunjungan}>Batal</button>
              </div>
            </div>
          )}

          {filteredLog.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <Inbox size={40} className="mx-auto mb-2 opacity-50" />
              <p className="text-sm">{canEdit ? "Belum ada kunjungan. Klik \u0022+ Tambah\u0022 untuk mulai." : "Belum ada kunjungan."}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredLog.slice().sort((a, b) => String(b.tanggal || b.createdAt || "").localeCompare(String(a.tanggal || a.createdAt || ""))).map((log) => {
                const tujuanData = tujuanKunjunganList.find((t) => t.id === log.tujuanId);
                const statusLog = getStatusKunjungan(log);
                const progressLog = getProgressKunjungan(log);
                // Log lama bisa punya nilai hasil yang nggak masuk status/progress
                // (misal hasil kustom). Tetap ditampilkan supaya info nggak hilang.
                const hasilLama = log.hasil && !(log.hasil in { layak: 1, tidak_layak: 1, on_track: 1, delay: 1, selesai: 1 })
                  ? (log.hasilLabel || log.hasil)
                  : "";
                return (
                  <div key={log.id} className="p-3 rounded border border-gray-200 bg-gray-50">
                    <div className="flex justify-between items-start mb-1">
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-gray-800 flex items-center gap-1"><Calendar size={14}/> {formatTanggal(log.tanggal, "pendek")}</p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          <span className="text-xs px-2 py-0.5 rounded border bg-stone-200 text-stone-700 border-stone-300 flex items-center gap-1"><Target size={12}/> {cleanText(tujuanData?.label || log.tujuanLabel || log.tujuanId)}</span>
                          <span className="text-xs px-2 py-0.5 rounded border bg-gray-100 text-gray-700 border-gray-300 flex items-center gap-1"><Monitor size={12}/> {cleanText(getLabelMetode(log.metode))}</span>
                          <span className={`text-xs px-2 py-0.5 rounded border flex items-center gap-1 ${getBadgeClass(getWarnaStatusKunjungan(statusLog))}`}><CheckCircle2 size={12}/> {cleanText(log.statusLabel || getLabelStatusKunjungan(statusLog))}</span>
                          {progressLog && (
                            <span className={`text-xs px-2 py-0.5 rounded border flex items-center gap-1 ${getBadgeClass(getWarnaProgressKunjungan(progressLog))}`}><BarChart3 size={12}/> {cleanText(log.progressLabel || getLabelProgressKunjungan(progressLog))}</span>
                          )}
                          {hasilLama && (
                            <span className="text-xs px-2 py-0.5 rounded border bg-gray-100 text-gray-600 border-gray-300 flex items-center gap-1" title="Hasil kunjungan versi lama">{cleanText(hasilLama)}</span>
                          )}
                        </div>
                      </div>
                      {canEdit && (
                        <div className="flex gap-1" data-html2canvas-ignore="true">
                          <button className="btn btn-ghost btn-xs" onClick={() => handleEditKunjungan(log)} title="Edit"><Pencil size={14} /></button>
                          <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={() => handleHapusKunjungan(log.id)} title="Hapus"><Trash2 size={14} /></button>
                        </div>
                      )}
                    </div>
                    {log.catatan && <p className="text-xs text-gray-700 whitespace-pre-wrap bg-white p-2 rounded border border-gray-200 mt-2 flex items-start gap-1"><MessageSquare size={12} className="mt-0.5 shrink-0"/> {log.catatan}</p>}
                    {log.gdriveUrl && <a href={log.gdriveUrl} target="_blank" rel="noopener noreferrer" className="text-xs link link-primary mt-1 inline-flex items-center gap-1"><FolderOpen size={12}/> GDrive</a>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
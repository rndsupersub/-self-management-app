// components/KalenderPekerjaan.js
"use client";

import { useState, useMemo } from "react";
import { HOLIDAYS } from "@/lib/holidays";
import { generateId, DEFAULT_KATEGORI_KEGIATAN, WARNA_OPTIONS, getKategoriStyle, formatRentang, normalisasiKategoriKegiatanList, normalisasiKategoriKegiatanId } from "@/lib/pekerjaanData";
import { Settings, X, Calendar, Info, Pencil, Plus, CheckCircle2, Trash2, ArrowRight, FileText, Save, List, Circle, Eye, EyeOff, CheckSquare, Square } from "lucide-react";
import KelolaLabelKegiatan from "@/components/KelolaLabelKegiatan";
import FilterMulti from "@/components/FilterMulti";
import { cocokPilihan, daftarPilihan } from "@/lib/filterMulti";
import { getTanggalHariIniLokal, parseTanggalLokal } from "@/lib/tanggalLokal";
import { statusVendorEfektif } from "@/lib/vendorStatus";
import { cariSaranVendorKegiatanSemua, vendorEfektifKegiatan, PIC_TANPA_VENDOR, MODE_PIC_TANPA_VENDOR, normalisasiModeTanpaVendor, adalahModeTanpaVendor, infoPIC } from "@/lib/kegiatanVendor";
import { cariBentrok, hitungBentrokSemua, pesanBentrok } from "@/lib/bentrokJadwal";
import { adalahKegiatanPembayaran, ringkasPembayaran, jadwalPembayaran, rentangJadwalPembayaran, PILIHAN_DP, formatRupiah } from "@/lib/pembayaranVendor";

const BAYAR_KOSONG = {
  total: "",
  dpPersen: 0,
  tanggalDp: "",
  tanggalPelunasan: "",
  dpLunas: false,
  pelunasanLunas: false,
  rekeningJenis: "",
  rekeningNomor: "",
  rekeningNama: "",
};

// Nilai filter khusus untuk kegiatan yang tidak dihubungkan ke vendor.
// Tiap peran (R&D / belum ada PIC / produksi sendiri) punya nilai sendiri
// supaya bisa difilter terpisah.
const PIC_FILTER_PREFIX = "__pic_";
const picFilterId = (mode) => `${PIC_FILTER_PREFIX}${mode}`;

export default function KalenderPekerjaan({
  kegiatan = [],
  onAdd,
  onClickKegiatan,
  onEditKegiatan,
  onDeleteKegiatan,
  onToggleStatusKegiatan,
  prioritasList = [],
  sumberList = [],
  kategoriList = DEFAULT_KATEGORI_KEGIATAN,
  vendorList = [],
  onBukaVendor,
  onUpdateKategoriList,
  onUpdatePrioritasList,
  onUpdateSumberList,
  canEdit = true,
  // Data tambahan buat deteksi bentrok: kegiatan brand ini + brand lain.
  kegiatanLain = [],
  brandId = "",
  brandNama = "",
  // Geser tanggal langsung dari Gantt atau panel bentrok.
  onGeserKegiatan = null,
  // Ubah tanggal mulai/selesai langsung dari Gantt (tarik batang / ujung batang).
  onUbahTanggalKegiatan = null,
}) {
  // Kategori selalu dirapikan: Down payment/Pelunasan lama jadi "💳 Pembayaran".
  kategoriList = normalisasiKategoriKegiatanList(kategoriList);

  // Rentang tampil kegiatan: untuk kegiatan pembayaran (💳), tanggal mulai–selesai
  // mengikuti Tanggal Rencana DP dan Pelunasan.
  const rentangTampilKegiatan = (k) => {
    const r = rentangJadwalPembayaran(k);
    return {
      mulai: r?.mulai || k.tanggalMulai || k.tanggal,
      selesai: r?.selesai || k.tanggalSelesai || k.tanggal || k.tanggalMulai,
    };
  };

  // STATE TAMPILAN (KALENDER vs TIME SCHEDULE)
  const [viewMode, setViewMode] = useState("kalender");
  const [timeRange, setTimeRange] = useState("1-tahun");

  // Ringkasan teks di bawah time schedule bisa disembunyikan, supaya waktu
  // di-export ke PDF nggak dobel (grafik + daftar yang isinya sama).
  const [ringkasTertutup, setRingkasTertutup] = useState({});
  const [tampilRingkasTersembunyi, setTampilRingkasTersembunyi] = useState(false);
  const toggleRingkas = (id) =>
    setRingkasTertutup((prev) => ({ ...prev, [id]: !prev[id] }));

  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectStart, setSelectStart] = useState(null);
  const [selectEnd, setSelectEnd] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const [filterPrioritas, setFilterPrioritas] = useState([]);
  const [filterSumber, setFilterSumber] = useState([]);
  const [filterKategori, setFilterKategori] = useState([]);
  const [filterVendor, setFilterVendor] = useState([]);
  // Filter yang disimpan di browser, supaya kombinasi favorit bisa dipakai lagi.
  const kunciFilter = `kalender-filter:${brandId || "umum"}`;
  const [filterTersimpan, setFilterTersimpan] = useState(() => {
    if (typeof window === "undefined") return [];
    try {
      const simpan = JSON.parse(localStorage.getItem(kunciFilter) || "[]");
      return Array.isArray(simpan) ? simpan : [];
    } catch (e) {
      return [];
    }
  });
  const [dragInfo, setDragInfo] = useState(null);
  // Pratinjau tarik batang di Time Schedule: { id, mode: "geser"|"selesai", hari }.
  const [dragPreview, setDragPreview] = useState(null);
  // Kegiatan yang dikeluarkan dari PDF (default: semua masuk PDF).
  const [pdfDikecualikan, setPdfDikecualikan] = useState(() => new Set());

  const simpanFilterSekarang = () => {
    const nama = window.prompt("Nama tampilan filter:", `Filter ${filterTersimpan.length + 1}`);
    if (!nama) return;
    const baru = [
      ...filterTersimpan.filter((f) => f.nama !== nama),
      {
        nama,
        prioritas: filterPrioritas,
        sumber: filterSumber,
        kategori: filterKategori,
        vendor: filterVendor,
      },
    ];
    setFilterTersimpan(baru);
    try {
      localStorage.setItem(kunciFilter, JSON.stringify(baru));
    } catch (e) {
      // localStorage penuh atau dimatikan: filter tetap jalan di sesi ini.
    }
  };

  const hapusFilterTersimpan = (nama) => {
    const baru = filterTersimpan.filter((f) => f.nama !== nama);
    setFilterTersimpan(baru);
    try {
      localStorage.setItem(kunciFilter, JSON.stringify(baru));
    } catch (e) {}
  };

  const pakaiFilterTersimpan = (f) => {
    setFilterPrioritas(f.prioritas || []);
    setFilterSumber(f.sumber || []);
    setFilterKategori(f.kategori || []);
    setFilterVendor(f.vendor || []);
  };

  const [formData, setFormData] = useState({
    judul: "",
    kategori: kategoriList[0]?.id || "design",
    prioritas: prioritasList[0]?.id || "utama",
    sumber: sumberList[0]?.id || "gua",
    vendorId: "",
    vendorMode: "otomatis",
    catatan: "",
  });

  // Pengaturan Pembayaran Vendor di form Tambah Kegiatan (muncul saat kategori
  // "💳 Pembayaran" dipilih).
  const [formBayar, setFormBayar] = useState({ ...BAYAR_KOSONG });
  const kategoriBayarDipilih = normalisasiKategoriKegiatanId(formData.kategori) === "pembayaran";
  const totalBayarDraft = Number(String(formBayar.total).replace(/[^\d]/g, "")) || 0;
  const dpNominalDraft = Math.round((totalBayarDraft * (Number(formBayar.dpPersen) || 0)) / 100);
  const pelunasanDraft = totalBayarDraft - dpNominalDraft;

  const [showKelolaKategori, setShowKelolaKategori] = useState(false);
  const [editingKategoriId, setEditingKategoriId] = useState(null);
  const [kategoriForm, setKategoriForm] = useState({ label: "", emoji: "", warna: "gray", customHex: "" });

  // Relasi penanggung jawab efektif per kegiatan (otomatis / manual / R&D).
  // Dipakai bareng oleh filter, chip, time schedule, dan ringkasan supaya
  // semuanya konsisten.
  const relasiVendorMap = useMemo(() => {
    const map = new Map();
    kegiatan.forEach((k) => {
      const kategoriNama = kategoriList.find((kat) => kat.id === k.kategori)?.label || "";
      map.set(
        k.id,
        vendorEfektifKegiatan({ kegiatan: k, vendorList, kategoriNama })
      );
    });
    return map;
  }, [kegiatan, vendorList, kategoriList]);

  const filteredKegiatan = useMemo(() => {
    return kegiatan.filter((k) => {
      if (!cocokPilihan(k.prioritas, filterPrioritas)) return false;
      if (!cocokPilihan(k.sumber, filterSumber)) return false;
      const kategoriDipilih = daftarPilihan(filterKategori);
      if (kategoriDipilih.length > 0) {
        // Opsi "Pembayaran" mengenali kegiatan pembayaran (data rencana bayar
        // atau judul DP/pelunasan), jadi kegiatan lama juga ikut tersaring.
        const kategoriKeg = normalisasiKategoriKegiatanId(k.kategori);
        const cocok = kategoriDipilih.some((id) =>
          id === "__pembayaran__" ? adalahKegiatanPembayaran(k) : kategoriKeg === id
        );
        if (!cocok) return false;
      }
      // Filter PIC mengikuti relasi efektif, jadi vendor hasil otomatis ikut
      // ketemu walau kegiatan belum pernah disimpan dengan vendorId.
      const relasi = relasiVendorMap.get(k.id);
      const modeTanpaVendor = normalisasiModeTanpaVendor(relasi?.mode);
      const pic = modeTanpaVendor ? picFilterId(modeTanpaVendor) : relasi?.vendor?.id || "";
      if (!cocokPilihan(pic, filterVendor)) return false;
      return true;
    });
  }, [kegiatan, filterPrioritas, filterSumber, filterKategori, filterVendor, relasiVendorMap]);

  // ========== DETEKSI BENTROK JADWAL ==========
  // Brand sama atau PIC sama di tanggal yang tumpang tindih.
  const daftarSemuaKegiatan = useMemo(
    () => [
      ...kegiatan.map((k) => ({ ...k, brandId, brandNama })),
      ...(kegiatanLain || []),
    ],
    [kegiatan, kegiatanLain, brandId, brandNama]
  );

  const bentrokMap = useMemo(
    () => hitungBentrokSemua(daftarSemuaKegiatan),
    [daftarSemuaKegiatan]
  );

  const bentrokForm = useMemo(() => {
    if (!showForm || !selectStart) return [];
    const awal = selectStart < (selectEnd || selectStart) ? selectStart : (selectEnd || selectStart);
    const akhir = selectStart < (selectEnd || selectStart) ? (selectEnd || selectStart) : selectStart;
    const mode =
      formData.vendorMode === "manual" && formData.vendorId
        ? "manual"
        : normalisasiModeTanpaVendor(formData.vendorMode) || "otomatis";
    return cariBentrok(
      {
        id: "__baru__",
        judul: formData.judul,
        tanggalMulai: awal,
        tanggalSelesai: akhir,
        brandId,
        brandNama,
        vendorId: mode === "manual" ? formData.vendorId : "",
        vendorMode: mode,
      },
      daftarSemuaKegiatan
    );
  }, [showForm, selectStart, selectEnd, formData, daftarSemuaKegiatan, brandId, brandNama]);

  // --- LOGIKA KALENDER GRID ---
  const generateCalendar = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDay = firstDay.getDay();
    const totalDays = lastDay.getDate();
    const days = [];
    for (let i = 0; i < startDay; i++) days.push(null);
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push({ day: d, date: dateStr });
    }
    return days;
  };

  const nextMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  const prevMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  const nextYear = () => setCurrentMonth(new Date(currentMonth.getFullYear() + 1, currentMonth.getMonth(), 1));
  const prevYear = () => setCurrentMonth(new Date(currentMonth.getFullYear() - 1, currentMonth.getMonth(), 1));
  const goToToday = () => setCurrentMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const handleMonthChange = (e) => setCurrentMonth(new Date(currentMonth.getFullYear(), parseInt(e.target.value), 1));
  const handleYearChange = (e) => setCurrentMonth(new Date(parseInt(e.target.value), currentMonth.getMonth(), 1));

  const getKegiatanDiTanggal = (date) => {
    return filteredKegiatan.filter((k) => {
      const { mulai, selesai } = rentangTampilKegiatan(k);
      // Tanggal rencana DP / pelunasan otomatis tampil di tanggal tersebut,
      // walaupun di luar rentang tanggal kegiatan.
      if (jadwalPembayaran(k).some((j) => j.tanggal === date)) return true;
      if (!mulai || !selesai) return false;
      return date >= mulai && date <= selesai;
    });
  };

  const isInSelectRange = (date) => {
    if (!selectStart) return false;
    if (!selectEnd) return date === selectStart;
    const start = selectStart < selectEnd ? selectStart : selectEnd;
    const end = selectStart < selectEnd ? selectEnd : selectStart;
    return date >= start && date <= end;
  };

  const handleDateClick = (date) => {
    if (!canEdit) return;
    const kategoriBayar = normalisasiKategoriKegiatanId(formData.kategori) === "pembayaran";
    // Klik kalender tetap mengisi tanggal pembayaran: tanggal awal jadi DP,
    // tanggal akhir jadi pelunasan (1 tanggal = hanya DP).
    const isiTanggalBayar = (a, b) => {
      if (!kategoriBayar) return;
      const awal = a < b ? a : b;
      const akhir = a < b ? b : a;
      setFormBayar((prev) => ({
        ...prev,
        tanggalDp: awal,
        tanggalPelunasan: akhir !== awal ? akhir : "",
      }));
    };
    if (!selectStart) { setSelectStart(date); setSelectEnd(null); setShowForm(false); return; }
    if (!selectEnd && date === selectStart) { setSelectEnd(date); isiTanggalBayar(selectStart, date); setShowForm(true); return; }
    if (!selectEnd) { setSelectEnd(date); isiTanggalBayar(selectStart, date); setShowForm(true); return; }
    setSelectStart(date); setSelectEnd(null); setShowForm(false);
  };

  const handleAdd = () => {
    if (!formData.judul.trim() || !selectStart) return;
    const tanggalMulai = selectStart < (selectEnd || selectStart) ? selectStart : (selectEnd || selectStart);
    const tanggalSelesai = selectStart < (selectEnd || selectStart) ? (selectEnd || selectStart) : selectStart;
    const modePIC =
      formData.vendorMode === "manual" && formData.vendorId
        ? "manual"
        : normalisasiModeTanpaVendor(formData.vendorMode) || "otomatis";
    const pembayaranBaru =
      kategoriBayarDipilih && totalBayarDraft > 0 && PILIHAN_DP.includes(Number(formBayar.dpPersen))
        ? {
            total: totalBayarDraft,
            dpPersen: Number(formBayar.dpPersen),
            tanggalDp: formBayar.tanggalDp || "",
            tanggalPelunasan: formBayar.tanggalPelunasan || "",
            dpLunas: !!formBayar.dpLunas,
            pelunasanLunas: !!formBayar.pelunasanLunas,
            tanggalBayarDp: formBayar.dpLunas ? new Date().toLocaleDateString("sv-SE") : "",
            tanggalBayarPelunasan: formBayar.pelunasanLunas ? new Date().toLocaleDateString("sv-SE") : "",
            rekening: {
              jenis: (formBayar.rekeningJenis || "").trim(),
              nomor: (formBayar.rekeningNomor || "").trim(),
              nama: (formBayar.rekeningNama || "").trim(),
            },
          }
        : null;
    // Untuk kegiatan pembayaran, tanggal mulai–selesai mengikuti tanggal
    // rencana DP dan pelunasan (tanggal paling awal dan paling akhir).
    const tanggalBayarDraft = kategoriBayarDipilih
      ? [formBayar.tanggalDp, formBayar.tanggalPelunasan].filter(Boolean).sort()
      : [];
    const adaTanggalBayar = kategoriBayarDipilih && tanggalBayarDraft.length > 0;
    const tanggalMulaiFinal = adaTanggalBayar ? tanggalBayarDraft[0] : tanggalMulai;
    const tanggalSelesaiFinal = adaTanggalBayar
      ? tanggalBayarDraft[tanggalBayarDraft.length - 1]
      : tanggalSelesai;
    const newKegiatan = {
      id: generateId("keg"),
      judul: formData.judul,
      kategori: formData.kategori,
      ...(pembayaranBaru ? { pembayaran: pembayaranBaru } : {}),
      prioritas: formData.prioritas,
      sumber: formData.sumber,
      // Relasi ke vendor brand ini: bikin time schedule nyambung ke vendor
      // (nama + status otomatis), bukan cuma reminder tanggal.
      // Mode tanpa vendor = belum ada yang mengerjakan / R&D / produksi sendiri.
      vendorId: modePIC === "manual" ? formData.vendorId : "",
      vendorMode: modePIC,
      catatan: formData.catatan,
      tanggalMulai: tanggalMulaiFinal, tanggalSelesai: tanggalSelesaiFinal, tanggal: tanggalMulaiFinal,
      status: "belum",
      // Section dibikin lazy per section id (lihat DetailKegiatan),
      // jadi section baru otomatis kepake tanpa migrasi.
      sections: {},
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    onAdd(newKegiatan);
    setFormData({ judul: "", kategori: kategoriList[0]?.id || "design", prioritas: prioritasList[0]?.id || "utama", sumber: sumberList[0]?.id || "gua", vendorId: "", vendorMode: "otomatis", catatan: "" });
    setFormBayar({ ...BAYAR_KOSONG });
    setSelectStart(null); setSelectEnd(null); setShowForm(false);
  };

  const handleBatalSelect = () => { setSelectStart(null); setSelectEnd(null); setShowForm(false); setFormBayar({ ...BAYAR_KOSONG }); };

  // Format rentang tanggal: satu sumber logika, sama kayak halaman detail.
  const formatTanggalRange = (mulai, selesai) =>
    formatRentang(mulai, selesai, "pendek");

  // ========== VENDOR TERKAIT ==========
  // Satu kegiatan bisa nempel ke satu vendor di brand ini. Status yang
  // ditampilkan selalu status efektif (otomatis/manual), bukan field mentah.
  const chipVendor = (keg) => {
    const kelas = "inline-flex items-center gap-1 max-w-full text-[10px] px-1.5 py-0.5 rounded border border-stone-300 bg-stone-100 text-stone-700";
    const relasi = relasiVendorMap.get(keg.id);
    const vendor = relasi?.vendor;
    if (!vendor) {
      // Mode tanpa vendor = pilihan sadar user (R&D / belum ada PIC / produksi
      // sendiri), jadi tidak pernah diisi saran otomatis.
      const info = infoPIC(relasi?.mode);
      if (info) {
        return (
          <span className={`${kelas} text-stone-600`} title={`${info.label} — ${info.catatan}. Tidak dihubungkan ke vendor.`}>
            {info.emoji} {info.chip}
          </span>
        );
      }
      // Jangan diam-diam hilang: kasih tahu kalau tautannya menunjuk vendor
      // yang sudah tidak ada di brand ini, biar user bisa perbaiki.
      if (!keg.vendorId) return null;
      return (
        <span className={`${kelas} text-amber-700 border-amber-300 bg-amber-50`} title="Vendor yang dulu ditautkan sudah tidak ada di daftar brand ini. Buka detail kegiatan buat memilih ulang.">
          🏭 Vendor tidak ditemukan
        </span>
      );
    }
    const info = statusVendorEfektif(vendor);
    const otomatis = relasi?.mode === "otomatis";
    const judul = `${vendor.nama} — ${info.label}${info.skor === null ? "" : ` (skor ${info.skor}/100)`}. Relasi ${otomatis ? "otomatis dari bukti kunjungan/nama" : "dikunci manual"}.`;
    if (onBukaVendor) {
      return (
        <button type="button" className={`${kelas} hover:bg-stone-200`} title={`${judul} Klik buat buka vendor.`} onClick={(e) => { e.stopPropagation(); onBukaVendor(vendor.id); }}>
          <span className="shrink-0">{otomatis ? "🤖" : "✍️"}</span>
          <span className="truncate">🏭 {vendor.nama}</span>
          <span className="shrink-0 text-gray-500">{info.label}</span>
        </button>
      );
    }
    return (
      <span className={kelas} title={judul}>
        <span className="shrink-0">{otomatis ? "🤖" : "✍️"}</span>
        <span className="truncate">🏭 {vendor.nama}</span>
        <span className="shrink-0 text-gray-500">{info.label}</span>
      </span>
    );
  };

  // Penanda penting untuk kegiatan pembayaran vendor. Kegiatan tetap tampil
  // seperti kegiatan lain, hanya diberi chip 💳 dan rincian nominal.
  const badgePembayaran = (keg) => {
    if (!adalahKegiatanPembayaran(keg)) return null;
    const ringkas = ringkasPembayaran(keg);
    const jadwal = jadwalPembayaran(keg);
    const infoJadwal = jadwal
      .map((j) => `${j.label} ${formatRentang(j.tanggal, j.tanggal, "pendek")}${j.lunas ? " ✅" : ""}`)
      .join(" · ");
    return (
      <span
        className="inline-flex items-center gap-1 max-w-full rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] text-amber-800"
        title={`Kegiatan pembayaran${ringkas ? `: ${ringkas}` : ""}${infoJadwal ? ` — ${infoJadwal}` : ""}`}
      >
        💳 <span className="truncate">{ringkas || "Pembayaran"}</span>
        {infoJadwal && <span className="truncate text-amber-700">· {infoJadwal}</span>}
      </span>
    );
  };

  const getKategoriData = (kategoriId) =>
    kategoriList.find((k) => k.id === normalisasiKategoriKegiatanId(kategoriId)) || kategoriList[0];
  const getPrioritasData = (prioritasId) => prioritasList.find((p) => p.id === prioritasId);
  const getSumberData = (sumberId) => sumberList.find((s) => s.id === sumberId);

  const getBadgeClass = (warna) => {
    const map = { red: "bg-red-100 text-error border-red-300", yellow: "bg-yellow-100 text-yellow-700 border-yellow-300", blue: "bg-stone-200 text-stone-700 border-stone-300", gray: "bg-gray-100 text-gray-700 border-gray-300", orange: "bg-orange-100 text-orange-700 border-orange-300", purple: "bg-purple-100 text-purple-700 border-purple-300", green: "bg-green-100 text-green-700 border-green-300", brown: "bg-amber-100 text-amber-700 border-amber-300", pink: "bg-pink-100 text-pink-700 border-pink-300", teal: "bg-teal-100 text-teal-700 border-teal-300", indigo: "bg-indigo-100 text-indigo-700 border-indigo-300" };
    return map[warna] || map.gray;
  };

  const handleBukaTambahKategori = () => { setKategoriForm({ label: "", emoji: "", warna: "gray", customHex: "" }); setEditingKategoriId(null); };
  const handleBukaEditKategori = (kat) => {
    setKategoriForm({ label: kat.label.replace(/^[^\w\s]+\s/, ''), emoji: "", warna: kat.warna || "gray", customHex: kat.customHex || "" });
    setEditingKategoriId(kat.id);
  };
  const handleSimpanKategori = () => {
    if (!kategoriForm.label.trim()) return;
    const newKategori = { id: editingKategoriId || generateId("kat_keg"), label: kategoriForm.label.trim(), warna: kategoriForm.customHex ? "" : kategoriForm.warna, customHex: kategoriForm.customHex || "" };
    let updated = editingKategoriId ? kategoriList.map((k) => (k.id === editingKategoriId ? newKategori : k)) : [...kategoriList, newKategori];
    onUpdateKategoriList(updated); handleBukaTambahKategori();
  };
  const handleHapusKategori = (id) => {
    if (!confirm("Hapus kategori ini?")) return;
    onUpdateKategoriList(kategoriList.filter((k) => k.id !== id));
  };

  // --- LOGIKA TIME SCHEDULE (GANTT CHART) ---
  const timeScheduleData = useMemo(() => {
    if (viewMode !== "timeschedule") return { bars: [], columns: [], totalDays: 0 };

    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    let start = new Date(year, month, 1);
    let end = new Date(year, month + 1, 0);

    if (timeRange === "3-bulan") {
      const qMonth = Math.floor(month / 3) * 3;
      start = new Date(year, qMonth, 1);
      end = new Date(year, qMonth + 3, 0);
    } else if (timeRange === "6-bulan") {
      const halfMonth = month < 6 ? 0 : 6;
      start = new Date(year, halfMonth, 1);
      end = new Date(year, halfMonth + 6, 0);
    } else if (timeRange === "1-tahun") {
      start = new Date(year, 0, 1);
      end = new Date(year, 11, 31);
    }

    const toLocalDateStr = (d) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    };

    const startDateStr = toLocalDateStr(start);
    const endDateStr = toLocalDateStr(end);
    const totalDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;

    const jadwalDalamPeriode = (k) =>
      jadwalPembayaran(k).filter((j) => j.tanggal >= startDateStr && j.tanggal <= endDateStr);

    const filtered = filteredKegiatan.filter(k => {
      const { mulai: kStart, selesai: kEnd } = rentangTampilKegiatan(k);
      const kenaRentang = kStart && kEnd && kStart <= endDateStr && kEnd >= startDateStr;
      return kenaRentang || jadwalDalamPeriode(k).length > 0;
    });

    const bars = filtered.map(k => {
      const { mulai: kStart, selesai: kEnd } = rentangTampilKegiatan(k);
      let leftPct = 0;
      let widthPct = 0;
      const punyaBar = Boolean(kStart && kEnd && kStart <= endDateStr && kEnd >= startDateStr);
      if (punyaBar) {
        const clampedStart = kStart < startDateStr ? startDateStr : kStart;
        const clampedEnd = kEnd > endDateStr ? endDateStr : kEnd;
        const mulaiBar = parseTanggalLokal(clampedStart);
        const selesaiBar = parseTanggalLokal(clampedEnd);
        const leftDays = Math.round((mulaiBar - start) / (1000 * 60 * 60 * 24));
        const widthDays = Math.round((selesaiBar - mulaiBar) / (1000 * 60 * 60 * 24)) + 1;
        leftPct = (leftDays / totalDays) * 100;
        widthPct = (widthDays / totalDays) * 100;
        if (leftPct + widthPct > 100) {
          widthPct = 100 - leftPct;
        }
      }

      // Titik penanda tanggal rencana DP / pelunasan di Gantt.
      const penanda = jadwalDalamPeriode(k).map((j) => {
        const d = parseTanggalLokal(j.tanggal);
        const hari = (d - start) / (1000 * 60 * 60 * 24);
        return { ...j, leftPct: ((hari + 0.5) / totalDays) * 100 };
      });

      return { ...k, leftPct, widthPct, punyaBar, penanda, tanggalMulaiAsli: kStart || "", tanggalSelesaiAsli: kEnd || kStart || "" };
    });

    const columns = [];
    if (timeRange === "1-bulan") {
      let temp = new Date(start);
      while (temp <= end) {
        columns.push({ label: temp.getDate().toString(), days: 1 });
        temp.setDate(temp.getDate() + 1);
      }
    } else {
      let temp = new Date(start);
      while (temp <= end) {
        const mName = temp.toLocaleDateString("id-ID", { month: "short", year: "2-digit" });
        if (columns.length > 0) {
          const last = columns[columns.length - 1];
          if (last.label === mName) {
            last.days++;
          } else {
            columns.push({ label: mName, days: 1 });
          }
        } else {
          columns.push({ label: mName, days: 1 });
        }
        temp.setDate(temp.getDate() + 1);
      }
    }

    const hariAwal = parseTanggalLokal(startDateStr);
    const selisihHari = (a, b) => Math.round((parseTanggalLokal(a) - parseTanggalLokal(b)) / (1000 * 60 * 60 * 24));
    // Pembatas minggu (putus-putus) dan bulan (tegas) untuk rentang panjang.
    const pembatas = [];
    if (totalDays > 31) {
      for (let i = 1; i < totalDays; i += 1) {
        const d = new Date(hariAwal.getFullYear(), hariAwal.getMonth(), hariAwal.getDate() + i);
        const batasBulan = d.getDate() === 1;
        const batasMinggu = d.getDay() === 1;
        if (batasBulan || batasMinggu) pembatas.push({ leftPct: (i / totalDays) * 100, bulan: batasBulan });
      }
    }
    // Garis "hari ini" kalau hari ini ada di periode yang ditampilkan.
    const hariIniLokal = getTanggalHariIniLokal();
    let todayPct = null;
    if (hariIniLokal >= startDateStr && hariIniLokal <= endDateStr) {
      todayPct = ((selisihHari(hariIniLokal, startDateStr) + 0.5) / totalDays) * 100;
    }

    return { bars, columns, totalDays, pembatas, todayPct, startDateStr, endDateStr };
  }, [currentMonth, timeRange, filteredKegiatan, viewMode]);

  // Beban kerja per PIC di periode yang sedang dilihat.
  const bebanPIC = useMemo(() => {
    if (viewMode !== "timeschedule") return [];
    const hariIni = getTanggalHariIniLokal();
    const map = new Map();
    timeScheduleData.bars.forEach((k) => {
      const relasi = relasiVendorMap.get(k.id);
      const info = infoPIC(relasi?.mode);
      const nama = relasi?.vendor?.nama || (info ? `${info.emoji} ${info.label}` : "Belum ada PIC");
      const item = map.get(nama) || { nama, aktif: 0, selesai: 0, telat: 0 };
      if (k.status === "selesai") item.selesai += 1;
      else {
        item.aktif += 1;
        const akhir = rentangTampilKegiatan(k).selesai;
        if (akhir && akhir < hariIni) item.telat += 1;
      }
      map.set(nama, item);
    });
    return [...map.values()]
      .filter((x) => x.aktif > 0)
      .sort((a, b) => b.aktif - a.aktif || a.nama.localeCompare(b.nama));
  }, [viewMode, timeScheduleData, relasiVendorMap]);


  const semuaRingkasTertutup =
    timeScheduleData.bars.length > 0 &&
    timeScheduleData.bars.every((k) => ringkasTertutup[k.id]);
  const toggleSemuaRingkas = () =>
    setRingkasTertutup(
      semuaRingkasTertutup
        ? {}
        : Object.fromEntries(timeScheduleData.bars.map((k) => [k.id, true]))
    );

  const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const monthNames = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const currentYear = new Date().getFullYear();
  const years = []; for (let y = currentYear - 1; y <= currentYear + 5; y++) years.push(y);
  // Jangan pakai toISOString: di WIB (UTC+7) tanggalnya bisa mundur sehari.
  const todayStr = getTanggalHariIniLokal();

  const keTanggalStr = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  const geserHariTanggal = (tanggal, hari) => {
    const d = parseTanggalLokal(tanggal);
    if (!d || !Number.isFinite(hari)) return tanggal;
    d.setDate(d.getDate() + hari);
    return keTanggalStr(d);
  };

  // Tarik batang (geser tanggal) atau ujung batang (ubah tanggal selesai).
  // Selama ditarik, posisi batang dan tanggal di atasnya ikut berubah.
  const mulaiDragGantt = (e, k, mode) => {
    if (!canEdit) return;
    if (!onUbahTanggalKegiatan && !onGeserKegiatan) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const jalurEl = e.currentTarget.closest("[data-jalur-gantt]");
    const lebar = jalurEl?.getBoundingClientRect().width || 1;
    const perHari = lebar / Math.max(1, timeScheduleData.totalDays);
    const xAwal = e.clientX;
    const pointerId = e.pointerId;
    const mulaiAsal = k.tanggalMulaiAsli || rentangTampilKegiatan(k).mulai;
    const selesaiAsal = k.tanggalSelesaiAsli || rentangTampilKegiatan(k).selesai || mulaiAsal;
    const durasiHari = Math.max(
      0,
      Math.round((parseTanggalLokal(selesaiAsal) - parseTanggalLokal(mulaiAsal)) / (1000 * 60 * 60 * 24)) || 0
    );
    let hariTerakhir = 0;

    const hitungHari = (ev) => {
      let hari = Math.round((ev.clientX - xAwal) / perHari);
      if (mode === "selesai" && hari < -durasiHari) hari = -durasiHari;
      return hari;
    };
    const gerak = (ev) => {
      if (ev.pointerId !== pointerId) return;
      const hari = hitungHari(ev);
      if (hari === hariTerakhir) return;
      hariTerakhir = hari;
      setDragPreview({ id: k.id, mode, hari, mulaiAsal, selesaiAsal });
    };
    const selesai = (ev) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", gerak);
      window.removeEventListener("pointerup", selesai);
      window.removeEventListener("pointercancel", selesai);
      setDragPreview(null);
      const hari = hitungHari(ev);
      if (hari === 0) return;
      if (mode === "selesai") {
        if (onUbahTanggalKegiatan) {
          onUbahTanggalKegiatan(k.id, { tanggalMulai: mulaiAsal, tanggalSelesai: geserHariTanggal(selesaiAsal, hari) });
        } else if (onGeserKegiatan) {
          onGeserKegiatan(k.id, hari);
        }
        return;
      }
      if (onUbahTanggalKegiatan) {
        onUbahTanggalKegiatan(k.id, {
          tanggalMulai: geserHariTanggal(mulaiAsal, hari),
          tanggalSelesai: geserHariTanggal(selesaiAsal, hari),
        });
      } else if (onGeserKegiatan) {
        onGeserKegiatan(k.id, hari);
      }
    };
    window.addEventListener("pointermove", gerak);
    window.addEventListener("pointerup", selesai);
    window.addEventListener("pointercancel", selesai);
  };

  // Pilihan kegiatan yang masuk PDF (default semua).
  const masukPdf = (id) => !pdfDikecualikan.has(id);
  const togglePdf = (id) =>
    setPdfDikecualikan((prev) => {
      const baru = new Set(prev);
      if (baru.has(id)) baru.delete(id);
      else baru.add(id);
      return baru;
    });
  const aturSemuaPdf = (masuk) =>
    setPdfDikecualikan(masuk ? new Set() : new Set(timeScheduleData.bars.map((k) => k.id)));
  const jumlahMasukPdf = timeScheduleData.bars.filter((k) => masukPdf(k.id)).length;
  const labelPeriode = timeScheduleData.startDateStr
    ? formatTanggalRange(timeScheduleData.startDateStr, timeScheduleData.endDateStr)
    : "";
  const ringkasanFilter = (() => {
    const bagian = [];
    const kat = daftarPilihan(filterKategori);
    if (kat.length) {
      bagian.push(`Kategori: ${kat.map((id) => (id === "__pembayaran__" ? "Pembayaran" : kategoriList.find((k) => k.id === id)?.label || id)).join(", ")}`);
    }
    const pri = daftarPilihan(filterPrioritas);
    if (pri.length) bagian.push(`Prioritas: ${pri.map((id) => prioritasList.find((p) => p.id === id)?.label || id).join(", ")}`);
    const sum = daftarPilihan(filterSumber);
    if (sum.length) bagian.push(`Sumber: ${sum.map((id) => sumberList.find((s) => s.id === id)?.label || id).join(", ")}`);
    const ven = daftarPilihan(filterVendor);
    if (ven.length) {
      bagian.push(
        `PIC/Vendor: ${ven.map((id) => {
          if (String(id).startsWith(PIC_FILTER_PREFIX)) {
            const mode = String(id).slice(PIC_FILTER_PREFIX.length);
            return PIC_TANPA_VENDOR[mode]?.label || mode;
          }
          return vendorList.find((v) => v.id === id)?.nama || id;
        }).join(", ")}`
      );
    }
    return bagian.join(" · ");
  })();

  return (
    <div className="space-y-4" data-butuh-lanskap={viewMode === "timeschedule" ? "true" : undefined}>
      <div className="card bg-white shadow border border-gray-200" data-html2canvas-ignore="true">
        <div className="card-body p-3">
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs font-semibold text-gray-500">Filter:</span>
            <FilterMulti
              label="Kategori"
              labelSemua="Semua Kategori"
              pilihan={[
                { id: "__pembayaran__", label: "💳 Pembayaran" },
                ...kategoriList.map((k) => ({ id: k.id, label: k.label })),
              ]}
              nilai={filterKategori}
              onChange={setFilterKategori}
            />
            <FilterMulti
              label="Prioritas"
              labelSemua="Semua Prioritas"
              pilihan={prioritasList.map((p) => ({ id: p.id, label: p.label }))}
              nilai={filterPrioritas}
              onChange={setFilterPrioritas}
            />
            <FilterMulti
              label="Sumber"
              labelSemua="Semua Sumber"
              pilihan={sumberList.map((s) => ({ id: s.id, label: s.label }))}
              nilai={filterSumber}
              onChange={setFilterSumber}
            />
            <FilterMulti
              label="PIC / Vendor"
              labelSemua="Semua PIC"
              pilihan={[
                ...MODE_PIC_TANPA_VENDOR.map((id) => ({
                  id: picFilterId(id),
                  label: `${PIC_TANPA_VENDOR[id].emoji} ${PIC_TANPA_VENDOR[id].label}`,
                })),
                ...vendorList.map((v) => ({ id: v.id, label: v.nama })),
              ]}
              nilai={filterVendor}
              onChange={setFilterVendor}
            />
            {(daftarPilihan(filterPrioritas).length > 0 || daftarPilihan(filterSumber).length > 0 || daftarPilihan(filterKategori).length > 0 || daftarPilihan(filterVendor).length > 0) && (
              <button className="btn btn-ghost btn-xs text-gray-500" onClick={() => { setFilterPrioritas([]); setFilterSumber([]); setFilterKategori([]); setFilterVendor([]); }}><X size={14} /> Reset</button>
            )}
            {(daftarPilihan(filterPrioritas).length > 0 || daftarPilihan(filterSumber).length > 0 || daftarPilihan(filterKategori).length > 0 || daftarPilihan(filterVendor).length > 0) && (
              <button className="btn btn-ghost btn-xs text-gray-600" onClick={simpanFilterSekarang} title="Simpan kombinasi filter ini">
                💾 Simpan filter
              </button>
            )}
            {filterTersimpan.map((f) => (
              <span key={f.nama} className="inline-flex items-center gap-1 rounded-full border border-stone-300 bg-white px-2 py-0.5 text-[11px] text-stone-700">
                <button type="button" onClick={() => pakaiFilterTersimpan(f)} className="hover:underline" title="Pakai filter ini">
                  {f.nama}
                </button>
                <button type="button" onClick={() => hapusFilterTersimpan(f.nama)} className="text-stone-400 hover:text-error" title="Hapus filter">
                  ×
                </button>
              </span>
            ))}
            <div className="ml-auto flex items-center gap-1">
              {canEdit && (
                <KelolaLabelKegiatan
                  prioritasList={prioritasList}
                  sumberList={sumberList}
                  onUpdatePrioritasList={onUpdatePrioritasList || (() => {})}
                  onUpdateSumberList={onUpdateSumberList || (() => {})}
                />
              )}
              {canEdit && (
                <button className="btn btn-ghost btn-xs text-gray-600" onClick={() => setShowKelolaKategori(true)} title="Kelola Kategori">
                  <Settings size={14} className="mr-1" /> Kelola Kategori
                </button>
              )}
            </div>
            <span className="text-xs text-gray-400">{filteredKegiatan.length} kegiatan</span>
          </div>
        </div>
      </div>

      {bentrokMap.size > 0 && (
        <div className="alert alert-warning py-2 text-xs mb-3 flex items-start gap-2" data-html2canvas-ignore="true">
          <Info size={14} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">
              ⚠️ {bentrokMap.size} kegiatan bentrok jadwal (brand atau PIC sama di tanggal yang sama).
            </p>
            <ul className="mt-1 space-y-0.5">
              {[...bentrokMap.entries()].slice(0, 5).map(([id, daftar]) => {
                const keg = daftarSemuaKegiatan.find((x) => String(x.id) === String(id));
                return (
                  <li key={id} className="flex flex-wrap items-center gap-1.5">
                    <span>• <strong>{keg?.judul || "Tanpa nama"}</strong> — {pesanBentrok(daftar, 2)}</span>
                    {canEdit && onGeserKegiatan && keg?.id && (
                      <span className="inline-flex gap-1" data-html2canvas-ignore="true">
                        <button type="button" className="btn btn-xs btn-ghost px-1 py-0 h-auto text-[10px] text-amber-800" onClick={() => onGeserKegiatan(keg.id, 1)}>
                          +1 hari
                        </button>
                        <button type="button" className="btn btn-xs btn-ghost px-1 py-0 h-auto text-[10px] text-amber-800" onClick={() => onGeserKegiatan(keg.id, 7)}>
                          +7 hari
                        </button>
                        {onEditKegiatan && (
                          <button type="button" className="btn btn-xs btn-ghost px-1 py-0 h-auto text-[10px] text-amber-800" onClick={() => onEditKegiatan(keg)}>
                            Ubah
                          </button>
                        )}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
            {bentrokMap.size > 5 && <p>…dan {bentrokMap.size - 5} kegiatan lain.</p>}
          </div>
        </div>
      )}

      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          <div className="flex justify-center mb-4" data-html2canvas-ignore="true">
            <div className="tabs tabs-boxed bg-gray-100 p-1 w-fit">
              <button className={`tab tab-sm ${viewMode === 'kalender' ? 'tab-active bg-white shadow text-gray-800 font-semibold' : 'text-gray-500'}`} onClick={() => setViewMode('kalender')}>
                <Calendar size={14} className="mr-1"/> Kalender
              </button>
              <button className={`tab tab-sm ${viewMode === 'timeschedule' ? 'tab-active bg-white shadow text-gray-800 font-semibold' : 'text-gray-500'}`} onClick={() => setViewMode('timeschedule')}>
                <List size={14} className="mr-1"/> Time Schedule
              </button>
            </div>
          </div>

          <div className="flex flex-wrap justify-center sm:justify-between items-center gap-1.5 sm:gap-2 mb-4" data-html2canvas-ignore="true">
            <div className="flex items-center gap-1">
              <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={prevYear}>«</button>
              <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={prevMonth}>‹</button>
            </div>
            <div className="flex items-center gap-2">
              {viewMode === 'kalender' ? (
                <>
                  <select className="select select-bordered select-sm select-auto text-gray-800 bg-white" value={currentMonth.getMonth()} onChange={handleMonthChange}>
                    {monthNames.map((name, idx) => <option key={idx} value={idx}>{name}</option>)}
                  </select>
                  <select className="select select-bordered select-sm select-auto text-gray-800 bg-white" value={currentMonth.getFullYear()} onChange={handleYearChange}>
                    {years.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </>
              ) : (
                <>
                  <select className="select select-bordered select-sm select-auto text-gray-800 bg-white" value={timeRange} onChange={(e) => setTimeRange(e.target.value)}>
                    <option value="1-bulan">Bulanan</option>
                    <option value="3-bulan">Triwulan (3 Bulan)</option>
                    <option value="6-bulan">Semester (6 Bulan)</option>
                    <option value="1-tahun">Tahunan (12 Bulan)</option>
                  </select>
                  <select className="select select-bordered select-sm select-auto text-gray-800 bg-white" value={currentMonth.getFullYear()} onChange={handleYearChange}>
                    {years.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={nextMonth}>›</button>
              <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={nextYear}>»</button>
            </div>
          </div>

          <div className="flex justify-center mb-3" data-html2canvas-ignore="true">
            <button className="btn btn-outline btn-xs text-gray-700" onClick={goToToday}><Calendar size={14} className="mr-1"/> Hari Ini</button>
          </div>

          {viewMode === 'kalender' && (
            <>
              <div className="grid grid-cols-7 gap-1 mb-1">
                {dayNames.map((day) => <div key={day} className="text-center text-xs font-bold text-gray-600 bg-gray-100 py-2 rounded">{day}</div>)}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {generateCalendar().map((item, idx) => {
                  if (!item) return <div key={idx} className="aspect-square" />;
                  const kegiatanHariIni = getKegiatanDiTanggal(item.date);
                  const isSelected = isInSelectRange(item.date);
                  const isToday = item.date === todayStr;
                  const holiday = HOLIDAYS[item.date];
                  const isHolidayDate = !!holiday;

                  let boxClass = "bg-white text-gray-800 border-gray-200 hover:bg-gray-100";
                  if (isToday && !isSelected && !isHolidayDate) boxClass = "bg-yellow-50 text-gray-900 border-yellow-300 font-bold";
                  if (isHolidayDate && !isSelected) boxClass = "bg-error text-white border-error font-bold";
                  if (isSelected) boxClass = "bg-stone-200 text-stone-900 border-2 border-stone-800 font-bold ring-1 ring-stone-300";

                  return (
                    <button key={item.date} className={`rounded border ${boxClass} relative transition text-left p-0.5 sm:p-1 min-h-[76px] sm:min-h-[100px] flex flex-col`} onClick={() => handleDateClick(item.date)} title={holiday || ""}>
                      <span className="text-[10px] sm:text-xs font-semibold mb-0.5 sm:mb-1">{item.day}</span>
                      <div className="space-y-0.5 flex-1 overflow-hidden">
                        {kegiatanHariIni.slice(0, 3).map((k) => {
                          const { mulai, selesai } = rentangTampilKegiatan(k);
                          const isStart = item.date === mulai;
                          const isEnd = item.date === selesai;
                          // Semua penanda pembayaran di tanggal ini (DP dan/atau pelunasan).
                          const bayarHariIni = jadwalPembayaran(k).filter((j) => j.tanggal === item.date);
                          const kategoriData = getKategoriData(k.kategori);
                          const style = getKategoriStyle(kategoriData);
                          const barClass = style.isCustom ? `text-[10px] px-1 py-0.5 truncate text-white ${isStart && isEnd ? "rounded" : isStart ? "rounded-l" : isEnd ? "rounded-r" : ""}` : `${style.bg} ${style.text} text-[10px] px-1 py-0.5 truncate ${isStart && isEnd ? "rounded" : isStart ? "rounded-l" : isEnd ? "rounded-r" : ""}`;
                          const teksBayar = bayarHariIni
                            .map((j) => `${j.lunas ? "✅" : "💳"} ${j.singkat}`)
                            .join(" / ");
                          const teksBar = bayarHariIni.length > 0
                            ? `${teksBayar}${k.judul ? ` · ${k.judul}` : ""}`
                            : isStart
                              ? `${adalahKegiatanPembayaran(k) ? "💳 " : ""}${k.judul}`
                              : "\u00A0";
                          const judulBar = bayarHariIni.length > 0
                            ? bayarHariIni.map((j) => `${j.label}${k.judul ? ` — ${k.judul}` : ""} (${j.tanggal})${j.lunas ? " ✅" : ""}`).join(" · ")
                            : k.judul;
                          return (
                            <div key={k.id} className={barClass} style={style.isCustom ? style.inlineStyle : {}} onClick={(e) => { e.stopPropagation(); onClickKegiatan(k.id); }} title={judulBar}>
                              {teksBar}
                            </div>
                          );
                        })}
                        {kegiatanHariIni.length > 3 && <p className="text-[9px] text-gray-500 mt-0.5">+{kegiatanHariIni.length - 3} lagi</p>}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-3 mt-4 text-xs text-gray-600">
                <div className="flex items-center gap-1"><span className="w-4 h-4 rounded bg-error border border-error" /><span>Libur Nasional</span></div>
                <div className="flex items-center gap-1"><span className="w-4 h-4 rounded bg-yellow-50 border border-yellow-300" /><span>Hari Ini</span></div>
                <div className="flex items-center gap-1"><span className="w-4 h-4 rounded bg-stone-200 border-2 border-stone-800" /><span>Tanggal Dipilih</span></div>
                {kategoriList.map((k) => {
                  const style = getKategoriStyle(k);
                  return (<div key={k.id} className="flex items-center gap-1"><span className={`w-4 h-4 rounded ${style.isCustom ? "" : style.bg}`} style={style.isCustom ? style.inlineStyle : {}} /><span>{k.label}</span></div>);
                })}
              </div>

              {selectStart && !selectEnd && (
                <div className="mt-3 alert alert-info py-2 text-xs flex items-center gap-1" data-html2canvas-ignore="true">
                  <Info size={14} className="mr-1"/> Tanggal mulai: <strong>{selectStart}</strong>. Klik tanggal akhir, atau klik tanggal yang sama buat 1 hari.
                </div>
              )}
            </>
          )}

          {viewMode === 'timeschedule' && (
            <div className="md:hidden pdf-timeschedule-mobile space-y-2 pb-4 animate-fade-in">
              <p className="text-[11px] text-gray-500">Tampilan kartu untuk layar kecil.</p>
              {timeScheduleData.bars.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[11px] text-gray-600">
                  <span>{jumlahMasukPdf} dari {timeScheduleData.bars.length} kegiatan masuk PDF</span>
                  <span className="flex gap-1">
                    <button type="button" className="btn btn-ghost btn-xs text-gray-600" onClick={() => aturSemuaPdf(true)}>Pilih semua</button>
                    <button type="button" className="btn btn-ghost btn-xs text-gray-600" onClick={() => aturSemuaPdf(false)}>Kosongkan</button>
                  </span>
                </div>
              )}
              {timeScheduleData.bars.length === 0 ? (
                <p className="text-sm text-center py-6 text-gray-500 italic">Tidak ada kegiatan di periode ini.</p>
              ) : (
                timeScheduleData.bars.map((k) => {
                  const info = infoPIC(relasiVendorMap.get(k.id)?.mode);
                  const vendor = relasiVendorMap.get(k.id)?.vendor;
                  const terpilihPdf = masukPdf(k.id);
                  return (
                    <div
                      key={k.id}
                      data-html2canvas-ignore={terpilihPdf ? undefined : "true"}
                      className="rounded border border-gray-200 bg-white p-3"
                      onClick={() => onClickKegiatan(k.id)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-sm font-semibold ${k.status === "selesai" ? "line-through text-gray-400" : "text-gray-800"}`}>
                          {k.judul}
                          {bentrokMap.has(k.id) && <span className="ml-1 text-amber-600">⚠️</span>}
                        </p>
                        <span className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            className={`shrink-0 p-0.5 ${terpilihPdf ? "text-stone-700" : "text-stone-300"}`}
                            onClick={(e) => { e.stopPropagation(); togglePdf(k.id); }}
                            title={terpilihPdf ? "Masuk PDF (klik untuk keluarkan)" : "Tidak masuk PDF (klik untuk masukkan)"}
                          >
                            {terpilihPdf ? <CheckSquare size={14} /> : <Square size={14} />}
                          </button>
                          {canEdit && (
                            <button
                              className={`w-6 h-6 shrink-0 rounded-full flex items-center justify-center ${k.status === "selesai" ? "bg-green-500 text-white" : "bg-gray-200 text-gray-600"}`}
                              onClick={(e) => { e.stopPropagation(); onToggleStatusKegiatan(k.id); }}
                              title={k.status === "selesai" ? "Tandai belum selesai" : "Tandai selesai"}
                            >
                              {k.status === "selesai" ? <CheckCircle2 size={13} /> : <Circle size={13} />}
                            </button>
                          )}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-gray-500">
                        {formatTanggalRange(rentangTampilKegiatan(k).mulai, rentangTampilKegiatan(k).selesai)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-gray-500">
                        👤 {vendor?.nama || (info ? `${info.emoji} ${info.label}` : "Belum ada PIC")}
                      </p>
                      {adalahKegiatanPembayaran(k) && <div className="mt-1">{badgePembayaran(k)}</div>}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {viewMode === 'timeschedule' && (
            <div className="hidden md:block pdf-timeschedule-desktop overflow-x-auto pb-4 animate-fade-in">
              <div className="ts-min-lebar min-w-[1000px]">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[11px] text-gray-600" data-html2canvas-ignore="true">
                  <div>
                    <span className="font-semibold text-gray-700">Periode: {labelPeriode}</span>
                    {ringkasanFilter && <span className="ml-2">Filter: {ringkasanFilter}</span>}
                    <span className="ml-2">· {jumlahMasukPdf} dari {timeScheduleData.bars.length} kegiatan masuk PDF</span>
                  </div>
                  <div className="flex gap-1">
                    <button type="button" className="btn btn-ghost btn-xs text-gray-600" onClick={() => aturSemuaPdf(true)} title="Centang semua kegiatan untuk PDF">Pilih semua</button>
                    <button type="button" className="btn btn-ghost btn-xs text-gray-600" onClick={() => aturSemuaPdf(false)} title="Keluarkan semua kegiatan dari PDF">Kosongkan</button>
                  </div>
                </div>
                <div className="pdf-tampil mb-2 text-[11px] text-gray-700">
                  <p className="text-sm font-bold text-gray-800">Time Schedule — {labelPeriode}</p>
                  <p>Filter: {ringkasanFilter || "Semua kegiatan"} · {jumlahMasukPdf} kegiatan dicentang untuk PDF · garis merah = hari ini.</p>
                </div>
                <div className="text-[10px] text-gray-500 mb-1" data-html2canvas-ignore="true">
                  Tarik batang untuk geser tanggal, tarik ujung kanan batang untuk ubah tanggal selesai. Centang kegiatan yang mau masuk PDF.
                </div>
                <div className="flex border-b border-gray-300 mb-2 pb-1">
                  <div className="w-[320px] shrink-0 font-bold text-gray-700 text-sm px-2">Nama Kegiatan</div>
                  <div className="flex-1 flex border-l border-gray-200 relative">
                    {timeScheduleData.columns.map((col, i) => (
                      <div key={i} className="text-center text-xs font-semibold text-gray-600 border-r border-gray-200 truncate px-1" style={{ width: `${(col.days / timeScheduleData.totalDays) * 100}%` }}>
                        {col.label}
                      </div>
                    ))}
                    {timeScheduleData.todayPct !== null && (
                      <span className="absolute -top-0.5 z-20 -translate-x-1/2 rounded bg-red-500 px-1 text-[9px] font-semibold text-white whitespace-nowrap" style={{ left: `${timeScheduleData.todayPct}%` }}>
                        Hari ini
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  {timeScheduleData.bars.length === 0 ? (
                    <p className="text-sm text-center py-6 text-gray-500 italic">Tidak ada kegiatan di periode ini.</p>
                  ) : (
                    timeScheduleData.bars.map((k) => {
                      const kategoriData = getKategoriData(k.kategori);
                      const style = getKategoriStyle(kategoriData);
                      const terpilihPdf = masukPdf(k.id);
                      const dragIni = dragPreview && dragPreview.id === k.id ? dragPreview : null;
                      // Kegiatan tanpa vendor efektif tapi punya bukti kunjungan:
                      // tampilkan saran biar relasinya kelihatan dari jadwal.
                      const relasiKeg = relasiVendorMap.get(k.id);
                      const saranList = !adalahModeTanpaVendor(relasiKeg?.mode) && !relasiKeg?.vendor
                        ? cariSaranVendorKegiatanSemua({ kegiatan: k, vendorList, kategoriNama: kategoriData?.label || "" }).filter((s) => s.kuat)
                        : [];
                      const saran = saranList[0] || null;
                      const penandaList = k.penanda || [];
                      const kegiatanBayar = adalahKegiatanPembayaran(k);
                      
                      return (
                        <div key={k.id} data-html2canvas-ignore={terpilihPdf ? undefined : "true"} className="flex items-center group py-1 hover:bg-gray-50 rounded">
                          <div className="w-[320px] shrink-0 px-2 flex items-center justify-between border-r border-gray-200 pr-2">
                                                        <div className="flex items-start gap-2 pr-2 min-w-0">
                               <button
                                 type="button"
                                 data-html2canvas-ignore="true"
                                 onClick={() => togglePdf(k.id)}
                                 title={terpilihPdf ? "Masuk PDF (klik untuk keluarkan)" : "Tidak masuk PDF (klik untuk masukkan)"}
                                 className={`shrink-0 mt-0.5 transition ${terpilihPdf ? "text-stone-700" : "text-stone-300 hover:text-stone-500"}`}
                               >
                                 {terpilihPdf ? <CheckSquare size={14} /> : <Square size={14} />}
                               </button>
                               <div className={`w-2 h-2 rounded-full shrink-0 mt-1 ${style.isCustom ? '' : style.bg}`} style={style.isCustom ? style.inlineStyle : {}} />
                               <div className="min-w-0">
                                 <span 
                                   className={`text-xs font-semibold leading-tight ${k.status === "selesai" ? "line-through text-gray-400" : "text-gray-800"}`}
                                   title={k.judul}
                                   style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                                 >
                                   {k.judul}
                                   {bentrokMap.has(k.id) && <span className="text-amber-600"> ⚠️</span>}
                                 </span>
                                 {chipVendor(k) && <div className="mt-0.5">{chipVendor(k)}</div>}
                                 {adalahKegiatanPembayaran(k) && <div className="mt-0.5">{badgePembayaran(k)}</div>}
                                 {saran && (
                                   <div className="mt-0.5">
                                     <button
                                       type="button"
                                       className="inline-flex items-center gap-1 max-w-full text-[10px] px-1.5 py-0.5 rounded border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                       title={`${saran.alasan}${saranList.length > 1 ? ` Vendor lain: ${saranList.slice(1).map((s) => s.vendor.nama).join(", ")}.` : ""} Klik buat cek & hubungkan.`}
                                       onClick={(e) => { e.stopPropagation(); onClickKegiatan(k.id); }}
                                     >
                                       🔗 Saran: <span className="truncate">{saran.vendor.nama}</span>
                                       {saranList.length > 1 && <span className="shrink-0">+{saranList.length - 1}</span>}
                                     </button>
                                   </div>
                                 )}
                               </div>
                             </div>
                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" data-html2canvas-ignore="true">
                              {canEdit && (
                                <>
                                  <button
                                    className={`w-5 h-5 rounded-full flex items-center justify-center transition ${k.status === "selesai" ? "bg-green-500 text-white" : "bg-gray-200 text-gray-500 hover:bg-gray-300"}`}
                                    onClick={() => onToggleStatusKegiatan(k.id)}
                                    title={k.status === "selesai" ? "Tandai Belum Selesai" : "Tandai Selesai"}
                                  >
                                    {k.status === "selesai" ? <CheckCircle2 size={12} /> : <Circle size={12} />}
                                  </button>
                                  <button className="btn btn-ghost btn-xs text-stone-400 hover:text-stone-800 px-1 py-0 h-auto" onClick={() => onEditKegiatan(k)} title="Edit">
                                    <Pencil size={12} />
                                  </button>
                                  <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error px-1 py-0 h-auto" onClick={() => onDeleteKegiatan(k.id)} title="Hapus">
                                    <Trash2 size={12} />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          <div data-jalur-gantt="true" className={`flex-1 relative bg-gray-50/50 border-l border-gray-200 ${penandaList.length > 0 ? "h-12" : "h-10"}`}>
                            <div className="absolute inset-0 flex pointer-events-none">
                              {timeScheduleData.columns.map((col, i) => (
                                <div key={i} className="border-r border-gray-200 border-dashed h-full" style={{ width: `${(col.days / timeScheduleData.totalDays) * 100}%` }} />
                              ))}
                            </div>
                            {timeScheduleData.pembatas.map((g, i) => (
                              <div
                                key={`pembatas-${i}`}
                                className={`absolute top-0 bottom-0 pointer-events-none ${g.bulan ? "border-l border-stone-300" : "border-l border-dashed border-stone-200"}`}
                                style={{ left: `${g.leftPct}%` }}
                              />
                            ))}
                            {timeScheduleData.todayPct !== null && (
                              <div className="absolute top-0 bottom-0 z-20 w-px bg-red-500 pointer-events-none" style={{ left: `${timeScheduleData.todayPct}%` }} />
                            )}
                            
                            {k.punyaBar && (() => {
                              const hariGeser = dragIni && dragIni.mode === "geser" ? dragIni.hari : 0;
                              const hariSelesai = dragIni && dragIni.mode === "selesai" ? dragIni.hari : 0;
                              let kiri = k.leftPct + (hariGeser / timeScheduleData.totalDays) * 100;
                              let lebarBar = k.widthPct + (hariSelesai / timeScheduleData.totalDays) * 100;
                              const minLebar = 100 / Math.max(1, timeScheduleData.totalDays);
                              if (lebarBar < minLebar) lebarBar = minLebar;
                              if (kiri < 0) kiri = 0;
                              if (kiri + lebarBar > 100) kiri = Math.max(0, 100 - lebarBar);
                              if (kiri + lebarBar > 100) lebarBar = 100 - kiri;
                              const bisaTarik = Boolean(canEdit && (onUbahTanggalKegiatan || onGeserKegiatan));
                              const previewMulai = dragIni
                                ? (dragIni.mode === "selesai" ? dragIni.mulaiAsal : geserHariTanggal(dragIni.mulaiAsal, dragIni.hari))
                                : "";
                              const previewSelesai = dragIni ? geserHariTanggal(dragIni.selesaiAsal, dragIni.hari) : "";
                              return (
                                <div
                                  className={`absolute rounded text-[10px] text-white flex items-center select-none touch-none ${penandaList.length > 0 ? "top-1/2 -translate-y-1/2 h-2.5 opacity-70" : "top-1 bottom-1 px-1.5 shadow-sm"} ${style.isCustom ? '' : style.bg} ${dragIni ? "ring-2 ring-stone-900/50 z-30" : "z-10"} ${bisaTarik ? "cursor-grab active:cursor-grabbing" : ""}`}
                                  style={{
                                    left: `${kiri}%`,
                                    width: `${lebarBar}%`,
                                    minWidth: penandaList.length > 0 ? undefined : "12px",
                                    ...(style.isCustom ? style.inlineStyle : {}),
                                  }}
                                  title={`${k.judul} (${rentangTampilKegiatan(k).mulai} - ${rentangTampilKegiatan(k).selesai})${bisaTarik ? " — tarik batang untuk geser tanggal, tarik ujung kanan untuk ubah tanggal selesai" : ""}`}
                                  onPointerDown={bisaTarik ? (e) => mulaiDragGantt(e, k, "geser") : undefined}
                                >
                                  <span className="truncate pointer-events-none">{penandaList.length === 0 ? <>{kegiatanBayar ? "💳 " : ""}{k.judul}</> : null}</span>
                                  {bisaTarik && (
                                    <span
                                      role="separator"
                                      aria-label="Tarik untuk ubah tanggal selesai"
                                      title="Tarik ujung kanan untuk ubah tanggal selesai"
                                      data-html2canvas-ignore="true"
                                      className="absolute right-0 top-0 z-20 h-full w-2.5 translate-x-1/2 cursor-ew-resize rounded-full border border-stone-300 bg-white/80 shadow-sm opacity-70 group-hover:opacity-100 pointer-events-auto"
                                      onPointerDown={(e) => mulaiDragGantt(e, k, "selesai")}
                                    />
                                  )}
                                  {dragIni && (
                                    <div
                                      className="absolute -top-7 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-md bg-stone-900 px-2 py-0.5 text-[10px] font-semibold text-white shadow-lg pointer-events-none"
                                      data-html2canvas-ignore="true"
                                    >
                                      {formatTanggalRange(previewMulai, previewSelesai)}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                            {penandaList.map((j, idx) => {
                              const posisi = j.leftPct < 8 ? "0%" : j.leftPct > 92 ? "-100%" : "-50%";
                              const lane = j.jenis === "dp" ? "top-0.5" : "bottom-0.5";
                              return (
                              <div
                                key={`${j.jenis}-${j.tanggal}-${idx}`}
                                className={`absolute ${lane} flex items-center z-20 pointer-events-none`}
                                style={{ left: `${j.leftPct}%`, transform: `translateX(${posisi})` }}
                                title={`${j.label}${k.judul ? ` · ${k.judul}` : ""} (${j.tanggal})${j.lunas ? " · sudah dibayar" : ""}`}
                              >
                                <span className={`whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[9px] font-semibold shadow-sm ${j.lunas ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                                  {j.lunas ? "✓ " : ""}{j.singkat}
                                </span>
                              </div>
                            )})}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {bebanPIC.length > 0 && (
                  <div className="mt-6 rounded border border-gray-200 bg-white p-3">
                    <h4 className="text-xs font-bold text-gray-700 mb-2">👥 Beban Kerja per PIC</h4>
                    <div className="space-y-1.5">
                      {bebanPIC.map((pic) => {
                        const maks = bebanPIC[0]?.aktif || 1;
                        return (
                          <div key={pic.nama} className="flex items-center gap-2 text-[11px]">
                            <span className="w-40 shrink-0 truncate text-gray-700" title={pic.nama}>{pic.nama}</span>
                            <div className="flex-1 h-2 rounded bg-gray-100 overflow-hidden">
                              <div className="h-full rounded bg-stone-500" style={{ width: `${Math.max(8, (pic.aktif / maks) * 100)}%` }} />
                            </div>
                            <span className="shrink-0 text-gray-600">{pic.aktif} aktif</span>
                            {pic.telat > 0 && <span className="shrink-0 text-red-600">⚠️ {pic.telat} telat</span>}
                            {pic.selesai > 0 && <span className="shrink-0 text-green-700">✅ {pic.selesai}</span>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="mt-8">
                  <div className="flex flex-wrap justify-between items-center gap-2 mb-2" data-html2canvas-ignore="true">
                    <h4 className="text-xs font-bold text-gray-700">Ringkasan di Bawah Jadwal</h4>
                    <div className="flex gap-1">
                      {timeScheduleData.bars.some((k) => ringkasTertutup[k.id]) && (
                        <button className="btn btn-ghost btn-xs text-gray-600 flex items-center gap-1" onClick={() => setTampilRingkasTersembunyi(!tampilRingkasTersembunyi)}>
                          {tampilRingkasTersembunyi
                            ? <><EyeOff size={12}/> Sembunyikan lagi</>
                            : <><Eye size={12}/> Tampilkan yang disembunyikan ({timeScheduleData.bars.filter((k) => ringkasTertutup[k.id]).length})</>}
                        </button>
                      )}
                      <button className="btn btn-ghost btn-xs text-gray-600 flex items-center gap-1" onClick={toggleSemuaRingkas} title="Sembunyikan semua ringkasan biar nggak dobel di PDF">
                        {semuaRingkasTertutup ? <><Eye size={12}/> Tampilkan semua</> : <><EyeOff size={12}/> Sembunyikan semua</>}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {timeScheduleData.bars.map((k) => {
                      const tertutup = !!ringkasTertutup[k.id];
                      const relasiKeg = relasiVendorMap.get(k.id);
                      const saranList = !adalahModeTanpaVendor(relasiKeg?.mode) && !relasiKeg?.vendor
                        ? cariSaranVendorKegiatanSemua({ kegiatan: k, vendorList, kategoriNama: getKategoriData(k.kategori)?.label || "" }).filter((s) => s.kuat)
                        : [];
                      const saran = saranList[0] || null;
                      // Tersembunyi = tidak dirender, jadi tidak ikut ke PDF.
                      if (tertutup && !tampilRingkasTersembunyi) return null;
                      return (
                        <div key={k.id} data-html2canvas-ignore={masukPdf(k.id) ? undefined : "true"} className={`flex items-start gap-3 p-3 rounded border ${tertutup ? "bg-gray-50 border-dashed border-gray-300 opacity-60" : "bg-gray-50 border-gray-200"}`}>
                          <div className="flex-1">
                            <p className={`text-sm font-semibold text-gray-800 ${k.status === "selesai" ? "line-through opacity-60" : ""}`}>
                              {k.judul}
                              {bentrokMap.has(k.id) && (
                                <span className="ml-1 text-amber-600 text-xs" title={pesanBentrok(bentrokMap.get(k.id))}>⚠️ bentrok</span>
                              )}
                            </p>
                            <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1"><Calendar size={12} /> {formatTanggalRange(rentangTampilKegiatan(k).mulai, rentangTampilKegiatan(k).selesai)}</p>
                            {chipVendor(k) && <div className="mt-1">{chipVendor(k)}</div>}
                            {adalahKegiatanPembayaran(k) && <div className="mt-1">{badgePembayaran(k)}</div>}
                            {saran && (
                              <button
                                type="button"
                                className="mt-1 inline-flex items-center gap-1 max-w-full text-[10px] px-1.5 py-0.5 rounded border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                title={`${saran.alasan}${saranList.length > 1 ? ` Vendor lain: ${saranList.slice(1).map((s) => s.vendor.nama).join(", ")}.` : ""} Klik buat cek & hubungkan.`}
                                onClick={() => onClickKegiatan(k.id)}
                              >
                                🔗 Saran: <span className="truncate">{saran.vendor.nama}</span>
                                {saranList.length > 1 && <span className="shrink-0">+{saranList.length - 1}</span>}
                              </button>
                            )}
                          </div>
                          <button className="btn btn-ghost btn-xs text-gray-500 shrink-0" onClick={() => toggleRingkas(k.id)} title={tertutup ? "Tampilkan (ikut ke PDF)" : "Sembunyikan dari PDF"} data-html2canvas-ignore="true">
                            {tertutup ? <Eye size={14}/> : <EyeOff size={14}/>}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>
            </div>
          )}

        </div>
      </div>

      {canEdit && showForm && selectStart && (
        <div className="card bg-white shadow border border-stone-300" data-html2canvas-ignore="true">
          <div className="card-body p-4">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-base font-bold text-gray-800 flex items-center gap-2"><Pencil size={16} /> Tambah Kegiatan</h3>
              <button className="btn btn-ghost btn-xs text-gray-500" onClick={handleBatalSelect}><X size={16} /></button>
            </div>
            <div className="bg-stone-100 rounded p-2 mb-3 border border-stone-200">
              <p className="text-xs text-stone-700 font-semibold flex items-center gap-1"><Calendar size={14} /> {formatTanggalRange(selectStart, selectEnd || selectStart)}</p>
            </div>
            {bentrokForm.length > 0 && (
              <div className="alert alert-warning py-2 text-xs mb-3">
                ⚠️ <strong>Bentrok jadwal</strong> dengan: {pesanBentrok(bentrokForm)}
                <br />
                PIC atau brand sama di tanggal yang tumpang tindih.
              </div>
            )}
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Judul Kegiatan</label>
                <input type="text" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="Misal: Handgrips" value={formData.judul} onChange={(e) => setFormData({ ...formData, judul: e.target.value })} autoFocus />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Kategori</label>
                <select
                  className="select select-bordered select-sm w-full text-gray-800 bg-white"
                  value={formData.kategori}
                  onChange={(e) => {
                    const nilai = e.target.value;
                    setFormData({ ...formData, kategori: nilai });
                    // Pindah ke kategori Pembayaran: isi tanggal rencana dari
                    // rentang kalender yang sudah dipilih (kalau masih kosong).
                    if (normalisasiKategoriKegiatanId(nilai) === "pembayaran" && selectStart) {
                      const akhir = selectEnd || selectStart;
                      setFormBayar((prev) => ({
                        ...prev,
                        tanggalDp: prev.tanggalDp || selectStart,
                        tanggalPelunasan:
                          prev.tanggalPelunasan || (akhir !== selectStart ? akhir : ""),
                      }));
                    }
                  }}
                >
                  {kategoriList.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                </select>
                <p className="text-[10px] text-gray-500 mt-1">Mau tambah kategori baru? Klik <Settings size={10} className="inline"/> Kelola Kategori di atas kalender.</p>
              </div>
              {kategoriBayarDipilih && (
                <div className="rounded border border-stone-200 bg-stone-50 p-3 space-y-2">
                  <p className="text-xs font-bold text-gray-800">💳 Pembayaran Vendor</p>
                  <div>
                    <label className="text-xs font-semibold text-gray-600 mb-1 block">Total Pembayaran (Rp)</label>
                    <input type="number" min="0" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="mis. 10000000" value={formBayar.total} onChange={(e) => setFormBayar({ ...formBayar, total: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-600 mb-1 block">DP sesuai perjanjian (pilih satu)</label>
                    <div className="flex gap-2">
                      {PILIHAN_DP.map((persen) => (
                        <button key={persen} type="button" className={`btn btn-xs ${formBayar.dpPersen === persen ? "btn-primary" : "btn-outline text-stone-700"}`} onClick={() => setFormBayar({ ...formBayar, dpPersen: persen })}>{persen}%</button>
                      ))}
                    </div>
                    {formBayar.dpPersen ? (
                      <p className="text-[11px] text-gray-500 mt-1">DP {formBayar.dpPersen}% = {formatRupiah(dpNominalDraft)} · Pelunasan = {formatRupiah(pelunasanDraft)}</p>
                    ) : (
                      <p className="text-[11px] text-gray-500 mt-1">Pilih satu sesuai perjanjian. Pilihan lain tidak berlaku.</p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-semibold text-gray-600 mb-1 block">Tanggal Rencana DP</label>
                      <input type="date" className="input input-bordered input-sm w-full text-gray-800 bg-white" value={formBayar.tanggalDp} onChange={(e) => setFormBayar({ ...formBayar, tanggalDp: e.target.value })} />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-600 mb-1 block">Tanggal Rencana Pelunasan</label>
                      <input type="date" className="input input-bordered input-sm w-full text-gray-800 bg-white" value={formBayar.tanggalPelunasan} onChange={(e) => setFormBayar({ ...formBayar, tanggalPelunasan: e.target.value })} />
                    </div>
                  </div>
                  <div className="rounded border border-stone-200 bg-white p-2 space-y-2">
                    <p className="text-xs font-semibold text-gray-700">🏦 Rekening Pembayaran Vendor</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="text-[11px] font-semibold text-gray-600 mb-1 block">Jenis Rekening</label>
                        <input type="text" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="mis. BCA / Mandiri" value={formBayar.rekeningJenis} onChange={(e) => setFormBayar({ ...formBayar, rekeningJenis: e.target.value })} />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-gray-600 mb-1 block">Nomor Rekening</label>
                        <input type="text" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="mis. 1234567890" value={formBayar.rekeningNomor} onChange={(e) => setFormBayar({ ...formBayar, rekeningNomor: e.target.value })} />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-gray-600 mb-1 block">Nama Rekening</label>
                        <input type="text" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="mis. PT Elfiqa" value={formBayar.rekeningNama} onChange={(e) => setFormBayar({ ...formBayar, rekeningNama: e.target.value })} />
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-gray-700">
                    <label className="flex items-center gap-1.5"><input type="checkbox" className="checkbox checkbox-xs" checked={formBayar.dpLunas} onChange={(e) => setFormBayar({ ...formBayar, dpLunas: e.target.checked })} /> DP sudah dibayar</label>
                    <label className="flex items-center gap-1.5"><input type="checkbox" className="checkbox checkbox-xs" checked={formBayar.pelunasanLunas} onChange={(e) => setFormBayar({ ...formBayar, pelunasanLunas: e.target.checked })} /> Pelunasan sudah dibayar</label>
                  </div>
                  <p className="text-[10px] text-gray-500">
                    Tanggal mulai–selesai kegiatan mengikuti Tanggal Rencana DP dan Pelunasan (bisa juga klik tanggal di kalender).
                  </p>
                </div>
              )}
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Penanggung Jawab / PIC</label>
                <select
                  className="select select-bordered select-sm w-full text-gray-800 bg-white"
                  value={
                    formData.vendorMode === "manual" && formData.vendorId
                      ? formData.vendorId
                      : formData.vendorMode === "manual"
                        ? "produksi"
                        : PIC_TANPA_VENDOR[formData.vendorMode]
                          ? formData.vendorMode
                          : "otomatis"
                  }
                  onChange={(e) => {
                    const nilai = e.target.value;
                    if (nilai === "otomatis") {
                      setFormData({ ...formData, vendorMode: "otomatis", vendorId: "" });
                    } else if (PIC_TANPA_VENDOR[nilai]) {
                      setFormData({ ...formData, vendorMode: nilai, vendorId: "" });
                    } else {
                      setFormData({ ...formData, vendorMode: "manual", vendorId: nilai });
                    }
                  }}
                >
                  <option value="otomatis">🤖 Otomatis — cocokkan dari nama &amp; log kunjungan</option>
                  {MODE_PIC_TANPA_VENDOR.map((id) => (
                    <option key={id} value={id}>
                      {PIC_TANPA_VENDOR[id].emoji} {PIC_TANPA_VENDOR[id].label}
                    </option>
                  ))}
                  {vendorList.length > 0 && (
                    <optgroup label="Vendor — dikunci manual">
                      {vendorList.map((v) => <option key={v.id} value={v.id}>{v.nama} · {statusVendorEfektif(v).label}</option>)}
                    </optgroup>
                  )}
                </select>
                <p className="text-[10px] text-gray-500 mt-1">Pilih <strong>R&amp;D</strong> untuk riset &amp; pengembangan, <strong>Belum ada yang mengerjakan</strong> kalau PIC menyusul, atau <strong>Produksi sendiri</strong> kalau dikerjakan tanpa vendor. Pilih vendor untuk mengunci manual; otomatis memakai nama &amp; log kunjungan.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">Prioritas</label>
                  <select className="select select-bordered select-sm w-full text-gray-800 bg-white" value={formData.prioritas} onChange={(e) => setFormData({ ...formData, prioritas: e.target.value })}>
                    {prioritasList.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">Sumber</label>
                  <select className="select select-bordered select-sm w-full text-gray-800 bg-white" value={formData.sumber} onChange={(e) => setFormData({ ...formData, sumber: e.target.value })}>
                    {sumberList.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Catatan</label>
                <textarea className="textarea textarea-bordered w-full text-sm text-gray-800 bg-white" rows="2" placeholder="Catatan (opsional)" value={formData.catatan} onChange={(e) => setFormData({ ...formData, catatan: e.target.value })} />
              </div>
              <div className="flex gap-2">
                <button className="btn btn-primary btn-sm flex-1" onClick={handleAdd}><Plus size={16} className="mr-1"/> Tambah</button>
                <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={handleBatalSelect}>Batal</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PERBAIKAN: List Semua Kegiatan dengan Tombol Edit & Hapus */}
      {filteredKegiatan.length > 0 && (
        <div className="card bg-white shadow border border-gray-200" data-html2canvas-ignore="true">
          <div className="card-body p-4">
            <h3 className="text-base font-bold text-gray-800 mb-3 flex items-center gap-2"><FileText size={18} /> Semua Kegiatan ({filteredKegiatan.length})</h3>
            <div className="space-y-2">
              {filteredKegiatan.slice().sort((a, b) => (a.tanggalMulai || a.tanggal || "").localeCompare(b.tanggalMulai || b.tanggal || "")).map((keg) => {
                const kategoriData = getKategoriData(keg.kategori);
                const style = getKategoriStyle(kategoriData);
                const mulai = keg.tanggalMulai || keg.tanggal;
                const selesai = keg.tanggalSelesai || keg.tanggal || keg.tanggalMulai;
                return (
                  <div key={keg.id} className="flex items-start gap-3 p-3 rounded border bg-gray-50 border-gray-200 hover:bg-gray-100 transition group">
                    <div className="flex-1 cursor-pointer" onClick={() => onClickKegiatan(keg.id)}>
                      <div className="flex items-start gap-3">
                        <div className={`w-1 self-stretch rounded ${style.isCustom ? "" : style.bg}`} style={style.isCustom ? style.inlineStyle : {}} />
                        <div>
                          <p className={`text-sm font-semibold text-gray-800 ${keg.status === "selesai" ? "line-through opacity-60" : ""}`}>
                            {keg.judul}
                            {bentrokMap.has(keg.id) && (
                              <span className="ml-1 text-amber-600 text-xs" title={pesanBentrok(bentrokMap.get(keg.id))}>⚠️ bentrok</span>
                            )}
                          </p>
                          <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1"><Calendar size={12} /> {formatTanggalRange(mulai, selesai)}</p>
                          <div className="flex flex-wrap gap-1 mt-1">
                            <span className={`text-xs px-2 py-0.5 rounded border ${getBadgeClass(kategoriData?.warna || "gray")}`}>{kategoriData?.label || keg.kategori}</span>
                            {adalahKegiatanPembayaran(keg) && <span className="text-xs px-2 py-0.5 rounded border bg-amber-50 text-amber-800 border-amber-300">💳 {ringkasPembayaran(keg) || "Pembayaran"}</span>}
                            {getPrioritasData(keg.prioritas) && <span className={`text-xs px-2 py-0.5 rounded border ${getBadgeClass(getPrioritasData(keg.prioritas)?.warna)}`}>{getPrioritasData(keg.prioritas)?.label}</span>}
                            {getSumberData(keg.sumber) && <span className={`text-xs px-2 py-0.5 rounded border ${getBadgeClass(getSumberData(keg.sumber)?.warna)}`}>{getSumberData(keg.sumber)?.label}</span>}
                            {keg.status === "selesai" && <span className="text-xs px-2 py-0.5 rounded border bg-green-100 text-green-700 border-green-300 flex items-center gap-1"><CheckCircle2 size={12}/> Selesai</span>}
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {/* Tombol Aksi di List */}
                    <div className="flex gap-1 shrink-0">
                      {canEdit && (
                        <>
                          <button className="btn btn-ghost btn-sm text-stone-500 hover:text-stone-800" onClick={() => onEditKegiatan(keg)} title="Edit Kegiatan">
                            <Pencil size={16} />
                          </button>
                          <button className="btn btn-ghost btn-sm text-stone-400 hover:text-error" onClick={() => onDeleteKegiatan(keg.id)} title="Hapus Kegiatan">
                            <Trash2 size={16} />
                          </button>
                        </>
                      )}
                      <button className="btn btn-ghost btn-sm text-gray-400 hover:text-primary" onClick={() => onClickKegiatan(keg.id)} title="Buka Detail">
                        <ArrowRight size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {showKelolaKategori && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" data-html2canvas-ignore="true">
          <div className="card bg-white shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="card-body p-4">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-base font-bold text-gray-800 flex items-center gap-2"><Settings size={18} /> Kelola Kategori Kegiatan</h3>
                <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={() => setShowKelolaKategori(false)}><X size={18} /></button>
              </div>
              <div className="space-y-1 mb-4">
                {kategoriList.map((k) => {
                  const style = getKategoriStyle(k);
                  return (
                    <div key={k.id} className="flex justify-between items-center bg-gray-50 rounded px-2 py-1 border border-gray-200">
                      <div className="flex items-center gap-2">
                        <span className={`w-5 h-5 rounded ${style.isCustom ? "" : style.bg}`} style={style.isCustom ? style.inlineStyle : {}} />
                        <span className="text-sm text-gray-700">{k.label}</span>
                        {k.customHex && <span className="text-[10px] text-gray-400">({k.customHex})</span>}
                      </div>
                      <div className="flex gap-1">
                        <button className="btn btn-ghost btn-xs text-gray-600" onClick={() => handleBukaEditKategori(k)} title="Edit"><Pencil size={14} /></button>
                        <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={() => handleHapusKategori(k.id)} title="Hapus"><Trash2 size={14} /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="bg-stone-50 rounded p-3 border border-stone-200 space-y-2">
                <p className="text-xs font-semibold text-stone-700 flex items-center gap-1">{editingKategoriId ? <><Pencil size={14}/> Edit Kategori</> : <><Plus size={14}/> Tambah Kategori Baru</>}</p>
                <div className="flex gap-2">
                  <input type="text" className="input input-bordered input-sm flex-1 text-gray-800 bg-white" placeholder="Nama kategori (misal: Industrial Manufaktur)" value={kategoriForm.label} onChange={(e) => setKategoriForm({ ...kategoriForm, label: e.target.value })} />
                </div>
                <div>
                  <p className="text-xs text-gray-600 mb-1">Warna (pilih dari palet):</p>
                  <div className="flex flex-wrap gap-1">
                    {WARNA_OPTIONS.map((w) => (
                      <button key={w.id} className={`w-7 h-7 rounded ${w.bg} border-2 ${kategoriForm.warna === w.id && !kategoriForm.customHex ? "border-gray-800 ring-2 ring-gray-400" : "border-white"}`} onClick={() => setKategoriForm({ ...kategoriForm, warna: w.id, customHex: "" })} title={w.label} />
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-gray-600 mb-1">Atau custom warna sendiri (hex):</p>
                  <div className="flex gap-2 items-center">
                    <input type="text" className="input input-bordered input-sm w-32 text-gray-800 bg-white" placeholder="#FF5733" value={kategoriForm.customHex} onChange={(e) => setKategoriForm({ ...kategoriForm, customHex: e.target.value })} />
                    {kategoriForm.customHex && <span className="w-8 h-8 rounded border-2 border-gray-300" style={{ backgroundColor: kategoriForm.customHex }} />}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button className="btn btn-primary btn-sm flex-1" onClick={handleSimpanKategori} disabled={!kategoriForm.label.trim()}>{editingKategoriId ? <><Save size={14} className="mr-1"/> Simpan</> : <><Plus size={14} className="mr-1"/> Tambah</>}</button>
                  {editingKategoriId && <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={handleBukaTambahKategori}>Batal Edit</button>}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
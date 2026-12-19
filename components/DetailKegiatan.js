// components/DetailKegiatan.js
// Pusat lihat + edit satu kegiatan.
// Semua field (judul, kategori, prioritas, sumber, tanggal mulai/selesai, catatan)
// bisa diedit langsung di halaman ini — nggak ada modal, nggak ada lempar balik ke brand.
"use client";

import { useState } from "react";
import {
  generateId,
  formatRentang,
  rentangKegiatan,
  hexToRgba,
  normalisasiKategoriKegiatanList,
  normalisasiKategoriKegiatanId,
} from "@/lib/pekerjaanData";
import { Settings, X, Pencil, Trash2, Plus, Check, CheckCircle2, Save, Info, ArrowUp, ArrowDown, ExternalLink } from "lucide-react";
import {
  TIPE_SECTION,
  normalisasiTipeSection,
  labelTipeSection,
  parseTabel,
  parseAlur,
  draftItemKosong,
  draftItemDariCatatan,
  itemCukup,
  itemDariDraft,
} from "@/lib/sectionData";
import { statusVendorEfektif } from "@/lib/vendorStatus";
import {
  vendorEfektifKegiatan,
  PIC_TANPA_VENDOR,
  MODE_PIC_TANPA_VENDOR,
  normalisasiModeTanpaVendor,
  infoPIC,
} from "@/lib/kegiatanVendor";
import { cariBentrok, pesanBentrok } from "@/lib/bentrokJadwal";
import {
  PILIHAN_DP,
  normalisasiPembayaran,
  adalahKegiatanPembayaran,
  rentangJadwalPembayaran,
  formatRupiah,
} from "@/lib/pembayaranVendor";

function bayarDariKegiatan(keg) {
  const p = keg?.pembayaran || {};
  const persen = Number(p.dpPersen);
  return {
    total: p.total ? String(p.total) : "",
    dpPersen: PILIHAN_DP.includes(persen) ? persen : 0,
    tanggalDp: p.tanggalDp || "",
    tanggalPelunasan: p.tanggalPelunasan || "",
    dpLunas: !!p.dpLunas,
    pelunasanLunas: !!p.pelunasanLunas,
    rekeningJenis: p.rekening?.jenis || "",
    rekeningNomor: p.rekening?.nomor || "",
    rekeningNama: p.rekening?.nama || "",
  };
}

function formDariKegiatan(keg) {
  const { mulai, selesai } = rentangKegiatan(keg);
  return {
    judul: keg?.judul || "",
    kategori: keg?.kategori || "",
    prioritas: keg?.prioritas || "",
    sumber: keg?.sumber || "",
    catatan: keg?.catatan || "",
    tanggalMulai: mulai || "",
    tanggalSelesai: selesai || "",
    vendorId: keg?.vendorId || "",
    // Tiga peran tanpa vendor dipisah: riset & pengembangan (rnd), belum ada
    // yang mengerjakan (belum), dan produksi sendiri (produksi). Data lama
    // "internal" → belum; "manual" tanpa vendor → produksi.
    vendorMode: (() => {
      const tanpaVendor = normalisasiModeTanpaVendor(keg?.vendorMode);
      if (tanpaVendor) return tanpaVendor;
      if (keg?.vendorMode === "otomatis") return "otomatis";
      if (keg?.vendorMode === "manual") return keg?.vendorId ? "manual" : "produksi";
      return keg?.vendorId ? "manual" : "otomatis";
    })(),
  };
}

const MAP_WARNA = {
  red: "bg-red-100 text-red-700 border-red-300",
  yellow: "bg-yellow-100 text-yellow-700 border-yellow-300",
  blue: "bg-blue-100 text-blue-700 border-blue-300",
  gray: "bg-gray-100 text-gray-700 border-gray-300",
  orange: "bg-orange-100 text-orange-700 border-orange-300",
  purple: "bg-purple-100 text-purple-700 border-purple-300",
  green: "bg-green-100 text-green-700 border-green-300",
  brown: "bg-amber-100 text-amber-700 border-amber-300",
  pink: "bg-pink-100 text-pink-700 border-pink-300",
  teal: "bg-teal-100 text-teal-700 border-teal-300",
  indigo: "bg-indigo-100 text-indigo-700 border-indigo-300",
};

function FieldItemSection({ tipe, nilai, onChange, autoFocus = false }) {
  const n = nilai || draftItemKosong();
  const ubah = (field, value) => onChange({ ...n, [field]: value });
  const t = normalisasiTipeSection(tipe);
  const cls = "input input-bordered input-sm w-full text-gray-800 bg-white text-sm";
  const area = "textarea textarea-bordered w-full text-sm text-gray-800 bg-white";

  if (t === "daftar") {
    return (
      <input
        type="text"
        className={cls}
        placeholder="Tambah item daftar..."
        value={n.teks || ""}
        onChange={(e) => ubah("teks", e.target.value)}
        autoFocus={autoFocus}
      />
    );
  }
  if (t === "file") {
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        <input type="text" className={cls} placeholder="Nama file" value={n.teks || ""} onChange={(e) => ubah("teks", e.target.value)} autoFocus={autoFocus} />
        <input type="url" className={cls} placeholder="Tautan file (https://...)" value={n.url || ""} onChange={(e) => ubah("url", e.target.value)} />
      </div>
    );
  }
  if (t === "gambar") {
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        <input type="url" className={cls} placeholder="Tautan gambar (https://...)" value={n.url || ""} onChange={(e) => ubah("url", e.target.value)} autoFocus={autoFocus} />
        <input type="text" className={cls} placeholder="Keterangan gambar" value={n.teks || ""} onChange={(e) => ubah("teks", e.target.value)} />
      </div>
    );
  }
  if (t === "kalender") {
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        <input type="date" className={cls} value={n.tanggal || ""} onChange={(e) => ubah("tanggal", e.target.value)} autoFocus={autoFocus} />
        <input type="text" className={cls} placeholder="Judul jadwal" value={n.teks || ""} onChange={(e) => ubah("teks", e.target.value)} />
      </div>
    );
  }
  if (t === "tabel") {
    return (
      <textarea
        className={area}
        rows="3"
        placeholder={"Satu baris per baris. Pisahkan kolom dengan |\nContoh:\nKomponen | Jumlah | Harga"}
        value={n.barisTeks || ""}
        onChange={(e) => ubah("barisTeks", e.target.value)}
        autoFocus={autoFocus}
      />
    );
  }
  if (t === "diagram") {
    return (
      <textarea
        className={area}
        rows="2"
        placeholder={"Tulis alur dengan ->\nContoh: Riset -> Produksi -> Uji"}
        value={n.teks || ""}
        onChange={(e) => ubah("teks", e.target.value)}
        autoFocus={autoFocus}
      />
    );
  }
  return (
    <textarea
      className={area}
      rows="2"
      placeholder="Tulis catatan..."
      value={n.teks || ""}
      onChange={(e) => ubah("teks", e.target.value)}
      autoFocus={autoFocus}
    />
  );
}

function formatTanggalItem(tanggal) {
  const t = String(tanggal || "").trim();
  if (!t) return "";
  const d = new Date(`${t}T00:00:00`);
  if (Number.isNaN(d.getTime())) return t;
  return d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function IsiItemSection({ tipe, catatan, canEdit, onToggle }) {
  const t = normalisasiTipeSection(tipe);
  if (t === "daftar") {
    return (
      <label className={`flex items-start gap-2 ${catatan.selesai ? "text-gray-400" : "text-gray-800"}`}>
        <input
          type="checkbox"
          className="checkbox checkbox-xs mt-0.5"
          checked={Boolean(catatan.selesai)}
          onChange={onToggle}
          disabled={!canEdit}
        />
        <span className={`text-sm whitespace-pre-wrap ${catatan.selesai ? "line-through" : ""}`}>
          {catatan.teks}
        </span>
      </label>
    );
  }
  if (t === "file") {
    if (!catatan.url) return <p className="text-sm text-gray-800 whitespace-pre-wrap">{catatan.teks}</p>;
    return (
      <a href={catatan.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm text-blue-700 hover:underline break-all">
        <ExternalLink size={13} className="shrink-0" /> {catatan.teks || catatan.url}
      </a>
    );
  }
  if (t === "gambar") {
    return (
      <div className="space-y-1">
        {catatan.url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={catatan.url} alt={catatan.teks || "Gambar section"} className="max-h-64 w-auto max-w-full rounded border border-gray-200" />
        )}
        {catatan.teks && <p className="text-xs text-gray-500 whitespace-pre-wrap">{catatan.teks}</p>}
      </div>
    );
  }
  if (t === "kalender") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {catatan.tanggal && (
          <span className="badge badge-outline badge-sm border-gray-300 text-gray-600">
            {formatTanggalItem(catatan.tanggal)}
          </span>
        )}
        <span className="text-sm text-gray-800 whitespace-pre-wrap">{catatan.teks}</span>
      </div>
    );
  }
  if (t === "tabel") {
    const baris = Array.isArray(catatan.baris) ? catatan.baris.filter(Array.isArray) : parseTabel(catatan.teks);
    if (baris.length === 0) return <p className="text-sm text-gray-800 whitespace-pre-wrap">{catatan.teks}</p>;
    return (
      <div className="overflow-x-auto">
        <table className="table table-xs border border-gray-200">
          <tbody>
            {baris.map((b, i) => (
              <tr key={i}>
                {b.map((sel, j) =>
                  i === 0 ? (
                    <th key={j} className="border border-gray-200 bg-gray-100 text-gray-700">{sel}</th>
                  ) : (
                    <td key={j} className="border border-gray-200 text-gray-800">{sel}</td>
                  )
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (t === "diagram") {
    const alur = parseAlur(catatan.teks);
    if (alur.length === 0) return null;
    return (
      <div className="space-y-2">
        {alur.map((baris, i) => (
          <div key={i} className="flex flex-wrap items-center gap-1.5">
            {baris.map((node, j) => (
              <span key={j} className="inline-flex items-center gap-1.5">
                <span className="rounded border border-gray-300 bg-white px-2 py-1 text-xs text-gray-800">{node}</span>
                {j < baris.length - 1 && <span className="text-gray-400">→</span>}
              </span>
            ))}
          </div>
        ))}
      </div>
    );
  }
  return <p className="text-sm text-gray-800 whitespace-pre-wrap">{catatan.teks}</p>;
}

export default function DetailKegiatan({
  kegiatan,
  prioritasList = [],
  sumberList = [],
  sections = [],
  kategoriList = [],
  vendorList = [],
  onUpdate,
  onDelete,
  onToggleStatus,
  onUpdateSections,
  canEdit = true,
  // Kegiatan lain di brand yang sama, buat cek bentrok jadwal.
  daftarKegiatan = [],
  brandId = "",
  brandNama = "",
}) {
  // ?edit=1 dari tombol pensil di list → langsung buka mode edit.
  // Dibaca sekali saat mount (halaman ini cuma render setelah data Firestore siap).
  const [isEditing, setIsEditing] = useState(() => {
    if (!canEdit) return false;
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("edit") === "1";
  });
  const [form, setForm] = useState(() => formDariKegiatan(kegiatan));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  // Bentrok jadwal tetap boleh disimpan, tapi harus dikonfirmasi sekali.
  const [konfirmasiBentrok, setKonfirmasiBentrok] = useState(false);

  const [formTambah, setFormTambah] = useState({});
  const [editCatatan, setEditCatatan] = useState(null);
  const [confirmHapus, setConfirmHapus] = useState(false);

  const [showKelolaSection, setShowKelolaSection] = useState(false);
  const [draftSections, setDraftSections] = useState([]);
  const [errorSection, setErrorSection] = useState("");
  // Saran vendor yang sudah ditolak user (per sesi), biar nggak nagih.
  const [saranDiabaikan, setSaranDiabaikan] = useState([]);

  // Kotak pembayaran vendor. Kegiatan kategori " Pembayaran" yang belum punya
  // rencana bayar langsung dibuka formnya supaya bisa diatur.
  const [editBayar, setEditBayar] = useState(() => {
    return (
      !normalisasiPembayaran(kegiatan) &&
      normalisasiKategoriKegiatanId(kegiatan?.kategori) === "pembayaran"
    );
  });
  const [formBayar, setFormBayar] = useState(() => bayarDariKegiatan(kegiatan));
  const [errorBayar, setErrorBayar] = useState("");
  const [savingBayar, setSavingBayar] = useState(false);

  // Sinkronin form kalau data kegiatan berubah dari Firestore (selama nggak lagi ngedit).
  // Form di-refresh tiap kali mode edit dibuka, jadi nggak perlu effect di sini.

  if (!kegiatan) {
    return (
      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-8 text-center text-gray-400">
          <p className="text-sm">Kegiatan tidak ditemukan.</p>
        </div>
      </div>
    );
  }

  // Kegiatan pembayaran (): tanggal mulai–selesai mengikuti tanggal rencana
  // DP & pelunasan.
  const rentangBayarKegiatan = rentangJadwalPembayaran(kegiatan);
  const { mulai, selesai } = rentangBayarKegiatan || rentangKegiatan(kegiatan);
  const isSelesai = kegiatan.status === "selesai";
  const badgeClass = (warna) => MAP_WARNA[warna] || MAP_WARNA.gray;

  const kategoriListRapi = normalisasiKategoriKegiatanList(kategoriList);
  const kategoriData = kategoriListRapi.find(
    (k) => k.id === normalisasiKategoriKegiatanId(kegiatan.kategori)
  );
  const prioritasData = prioritasList.find((p) => p.id === kegiatan.prioritas);
  const sumberData = sumberList.find((s) => s.id === kegiatan.sumber);
  // Relasi ke vendor brand ini (otomatis / manual) + status efektifnya.
  // Mode otomatis memakai mesin saran yang sama dengan filter kalender.
  const relasiVendor = vendorEfektifKegiatan({
    kegiatan,
    vendorList,
    kategoriNama: kategoriData?.label || "",
  });
  const vendorTerkait = relasiVendor.vendor;
  const statusVendorTerkait = vendorTerkait ? statusVendorEfektif(vendorTerkait) : null;
  const pembayaran = normalisasiPembayaran(kegiatan);
  const kategoriPembayaran =
    normalisasiKategoriKegiatanId(kegiatan.kategori) === "pembayaran" ||
    adalahKegiatanPembayaran(kegiatan);
  // Saat edit, tanggal mulai–selesai diisi lewat Tanggal Rencana DP & Pelunasan
  // (kotak Pembayaran Vendor), bukan lewat input tanggal biasa.
  const pakaiTanggalPembayaran =
    normalisasiKategoriKegiatanId(form.kategori) === "pembayaran" ||
    Boolean(pembayaran);
  const totalDraft = Number(String(formBayar.total).replace(/[^\d]/g, "")) || 0;
  const dpNominalDraft = Math.round((totalDraft * (Number(formBayar.dpPersen) || 0)) / 100);
  const pelunasanDraft = totalDraft - dpNominalDraft;
  // Beberapa kandidat sekaligus, urut dari yang paling kuat. Kalau kegiatan
  // sudah terhubung ke vendor, kandidat lain tetap ditampilkan supaya user bisa
  // ganti kalau saran/penautan sebelumnya ternyata salah.
  const kandidatVendor = relasiVendor.kandidat
    .filter((s) => s.vendor.id !== vendorTerkait?.id)
    // Kalau sudah ada vendor terpilih, tampilkan cuma alternatif yang buktinya
    // kuat, biar nggak berisik dan user nggak asal ganti.
    .filter((s) => !vendorTerkait || s.kuat)
    .filter((s) => !saranDiabaikan.includes(s.vendor.id))
    .slice(0, 3);
  const tampilkanSaran = kandidatVendor.length > 0;
  const abaikanSaran = (id) =>
    setSaranDiabaikan((prev) => (prev.includes(id) ? prev : [...prev, id]));

  // ========== MODE EDIT: MULAI / BATAL / SIMPAN ==========
  const mulaiEdit = () => {
    setForm(formDariKegiatan(kegiatan));
    setError("");
    setKonfirmasiBentrok(false);
    setIsEditing(true);
  };

  const batalEdit = () => {
    setForm(formDariKegiatan(kegiatan));
    setError("");
    setKonfirmasiBentrok(false);
    setIsEditing(false);
  };

  const simpanEdit = async () => {
    if (!form.judul.trim()) {
      setError("Judul kegiatan wajib diisi.");
      return;
    }
    const rentangBayarEdit = pakaiTanggalPembayaran
      ? rentangJadwalPembayaran(kegiatan)
      : null;
    const tanggalMulaiEdit = rentangBayarEdit?.mulai || form.tanggalMulai;
    const tanggalSelesai = rentangBayarEdit?.selesai || form.tanggalSelesai || tanggalMulaiEdit;
    if (!tanggalMulaiEdit) {
      setError(
        pakaiTanggalPembayaran
          ? "Isi Tanggal Rencana DP atau Pelunasan di kotak Pembayaran Vendor."
          : "Tanggal mulai wajib diisi."
      );
      return;
    }
    if (tanggalSelesai < tanggalMulaiEdit) {
      setError("Tanggal selesai nggak boleh sebelum tanggal mulai.");
      return;
    }

    // Cek bentrok: brand sama atau PIC sama di tanggal yang tumpang tindih.
    const bentrok = cariBentrok(
      {
        id: kegiatan.id,
        judul: form.judul,
        tanggalMulai: tanggalMulaiEdit,
        tanggalSelesai,
        brandId,
        brandNama,
        vendorId: form.vendorMode === "manual" ? form.vendorId || "" : "",
        vendorMode:
          form.vendorMode === "manual"
            ? "manual"
            : normalisasiModeTanpaVendor(form.vendorMode) || "otomatis",
      },
      daftarKegiatan
    );
    if (bentrok.length > 0 && !konfirmasiBentrok) {
      setKonfirmasiBentrok(true);
      setError(
        ` Bentrok jadwal dengan: ${pesanBentrok(bentrok)}. Tekan Simpan sekali lagi kalau tetap mau disimpan.`
      );
      return;
    }

    setSaving(true);
    try {
      await onUpdate(kegiatan.id, {
        judul: form.judul.trim(),
        kategori: form.kategori,
        prioritas: form.prioritas,
        sumber: form.sumber,
        catatan: form.catatan,
        vendorId: form.vendorMode === "manual" ? form.vendorId || "" : "",
        vendorMode:
          form.vendorMode === "manual"
            ? "manual"
            : normalisasiModeTanpaVendor(form.vendorMode) || "otomatis",
        tanggalMulai: tanggalMulaiEdit,
        tanggalSelesai,
        // `tanggal` tetap disimpan biar data lama & fitur lain (sync sheets/telegram) aman.
        tanggal: tanggalMulaiEdit,
      });
      setError("");
      setKonfirmasiBentrok(false);
      setIsEditing(false);
    } catch (e) {
      setError("Gagal nyimpen: " + (e?.message || "coba lagi."));
    } finally {
      setSaving(false);
    }
  };

  // ========== PEMBAYARAN VENDOR ==========
  const bukaBayar = () => {
    setFormBayar(bayarDariKegiatan(kegiatan));
    setErrorBayar("");
    setEditBayar(true);
  };

  const batalBayar = () => {
    setFormBayar(bayarDariKegiatan(kegiatan));
    setErrorBayar("");
    setEditBayar(false);
  };

  const simpanBayar = async () => {
    const total = Number(String(formBayar.total).replace(/[^\d]/g, "")) || 0;
    if (total <= 0) {
      setErrorBayar("Total pembayaran wajib diisi.");
      return;
    }
    if (!PILIHAN_DP.includes(Number(formBayar.dpPersen))) {
      setErrorBayar("Pilih satu DP sesuai perjanjian: 30%, 50%, atau 70%.");
      return;
    }
    const hariIni = new Date().toLocaleDateString("sv-SE");
    const lama = kegiatan.pembayaran || {};
    // Tanggal mulai–selesai kegiatan pembayaran = tanggal paling awal dan paling
    // akhir dari rencana DP & pelunasan.
    const tanggalRencana = [formBayar.tanggalDp, formBayar.tanggalPelunasan]
      .filter(Boolean)
      .sort();
    const updateBayar = {
      pembayaran: {
        total,
        dpPersen: Number(formBayar.dpPersen),
        tanggalDp: formBayar.tanggalDp || "",
        tanggalPelunasan: formBayar.tanggalPelunasan || "",
        dpLunas: !!formBayar.dpLunas,
        pelunasanLunas: !!formBayar.pelunasanLunas,
        tanggalBayarDp: formBayar.dpLunas ? lama.tanggalBayarDp || hariIni : "",
        tanggalBayarPelunasan: formBayar.pelunasanLunas
          ? lama.tanggalBayarPelunasan || hariIni
          : "",
        rekening: {
          jenis: (formBayar.rekeningJenis || "").trim(),
          nomor: (formBayar.rekeningNomor || "").trim(),
          nama: (formBayar.rekeningNama || "").trim(),
        },
      },
    };
    if (tanggalRencana.length > 0) {
      updateBayar.tanggalMulai = tanggalRencana[0];
      updateBayar.tanggalSelesai = tanggalRencana[tanggalRencana.length - 1];
      updateBayar.tanggal = tanggalRencana[0];
    }
    setSavingBayar(true);
    try {
      await onUpdate(kegiatan.id, updateBayar);
      setErrorBayar("");
      setEditBayar(false);
    } catch (e) {
      setErrorBayar("Gagal menyimpan pembayaran: " + (e?.message || "coba lagi."));
    } finally {
      setSavingBayar(false);
    }
  };

  const hapusBayar = async () => {
    if (!confirm("Hapus rencana pembayaran kegiatan ini?")) return;
    setSavingBayar(true);
    try {
      await onUpdate(kegiatan.id, { pembayaran: null });
      setErrorBayar("");
      setEditBayar(false);
    } catch (e) {
      setErrorBayar("Gagal menghapus pembayaran: " + (e?.message || "coba lagi."));
    } finally {
      setSavingBayar(false);
    }
  };

  // ========== CATATAN PER SECTION ==========
  const simpanSections = (newSections) =>
    onUpdate(kegiatan.id, { sections: newSections });

  const handleTambahCatatan = (section) => {
    const sectionId = section.id;
    const tipe = normalisasiTipeSection(section.tipe);
    const draft = formTambah[sectionId] || draftItemKosong();
    if (!itemCukup(tipe, draft)) return;
    const sectionSekarang = kegiatan.sections?.[sectionId] || [];
    const catatanBaru = {
      id: generateId("cat"),
      ...itemDariDraft(tipe, draft),
      createdAt: new Date().toISOString(),
    };
    simpanSections({
      ...kegiatan.sections,
      [sectionId]: [...sectionSekarang, catatanBaru],
    });
    setFormTambah({ ...formTambah, [sectionId]: draftItemKosong() });
  };

  const mulaiEditCatatan = (section, cat) => {
    setEditCatatan({
      sectionId: section.id,
      catatanId: cat.id,
      tipe: normalisasiTipeSection(section.tipe),
      ...draftItemDariCatatan(cat),
    });
  };

  const handleSimpanCatatan = (section) => {
    if (!editCatatan) return;
    const tipe = normalisasiTipeSection(section.tipe);
    if (!itemCukup(tipe, editCatatan)) return;
    const sectionSekarang = kegiatan.sections?.[section.id] || [];
    const fields = itemDariDraft(tipe, editCatatan);
    simpanSections({
      ...kegiatan.sections,
      [section.id]: sectionSekarang.map((c) =>
        c.id === editCatatan.catatanId
          ? { ...c, ...fields, updatedAt: new Date().toISOString() }
          : c
      ),
    });
    setEditCatatan(null);
  };

  const handleToggleDaftar = (sectionId, catatanId) => {
    const sectionSekarang = kegiatan.sections?.[sectionId] || [];
    simpanSections({
      ...kegiatan.sections,
      [sectionId]: sectionSekarang.map((c) =>
        c.id === catatanId
          ? { ...c, selesai: !c.selesai, updatedAt: new Date().toISOString() }
          : c
      ),
    });
  };

  const handleHapusCatatan = (sectionId, catatanId) => {
    if (!confirm("Hapus catatan ini?")) return;
    const sectionSekarang = kegiatan.sections?.[sectionId] || [];
    simpanSections({
      ...kegiatan.sections,
      [sectionId]: sectionSekarang.filter((c) => c.id !== catatanId),
    });
  };

  // ========== KELOLA SECTION ==========
  const bukaKelolaSection = () => {
    setDraftSections(sections.map((s) => ({ ...s, tipe: normalisasiTipeSection(s.tipe) })));
    setErrorSection("");
    setShowKelolaSection(true);
  };

  const ubahDraftSection = (id, field, value) => {
    setDraftSections((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [field]: value } : s))
    );
  };

  const tambahDraftSection = () => {
    setDraftSections((prev) => [
      ...prev,
      { id: generateId("sec"), label: "", deskripsi: "", tipe: "teks" },
    ]);
  };

  const hapusDraftSection = (id) => {
    setDraftSections((prev) => prev.filter((s) => s.id !== id));
  };

  const pindahDraftSection = (id, arah) => {
    setDraftSections((prev) => {
      const index = prev.findIndex((s) => s.id === id);
      const tujuan = index + arah;
      if (index < 0 || tujuan < 0 || tujuan >= prev.length) return prev;
      const salinan = [...prev];
      [salinan[index], salinan[tujuan]] = [salinan[tujuan], salinan[index]];
      return salinan;
    });
  };

  const simpanKelolaSection = async () => {
    const rapi = draftSections
      .map((s) => {
        const item = {
          id: s.id,
          label: (s.label || "").trim(),
          deskripsi: (s.deskripsi || "").trim(),
          tipe: normalisasiTipeSection(s.tipe),
        };
        if (Array.isArray(s.contoh) && s.contoh.length > 0) {
          item.contoh = s.contoh.filter((c) => typeof c === "string" && c.trim()).map((c) => c.trim());
        }
        return item;
      })
      .filter((s) => s.label);

    if (rapi.length === 0) {
      setErrorSection("Minimal harus ada 1 section.");
      return;
    }
    try {
      await onUpdateSections(rapi);
      setShowKelolaSection(false);
      setErrorSection("");
    } catch (e) {
      setErrorSection("Gagal nyimpen section: " + (e?.message || "coba lagi."));
    }
  };

  return (
    <div className="space-y-4">
      {/* ========== HEADER KEGIATAN ========== */}
      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          {isEditing ? (
            /* ---------- FORM EDIT ---------- */
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <h2 className="text-base font-bold text-gray-800"> Edit Kegiatan</h2>
                <span className="text-xs text-gray-400">
                  Perubahan langsung tersimpan
                </span>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">
                  Judul Kegiatan
                </label>
                <input
                  type="text"
                  className="input input-bordered input-sm w-full text-gray-800 bg-white"
                  value={form.judul}
                  onChange={(e) => setForm({ ...form, judul: e.target.value })}
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">
                    Kategori
                  </label>
                  <select
                    className="select select-bordered select-sm w-full text-gray-800 bg-white"
                    value={form.kategori}
                    onChange={(e) => {
                      setForm({ ...form, kategori: e.target.value });
                      if (
                        normalisasiKategoriKegiatanId(e.target.value) === "pembayaran"
                      ) {
                        setEditBayar(true);
                      }
                    }}
                  >
                    <option value="">Tanpa kategori</option>
                    {kategoriListRapi.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">
                    Prioritas
                  </label>
                  <select
                    className="select select-bordered select-sm w-full text-gray-800 bg-white"
                    value={form.prioritas}
                    onChange={(e) => setForm({ ...form, prioritas: e.target.value })}
                  >
                    <option value="">Tanpa prioritas</option>
                    {prioritasList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">
                    Sumber
                  </label>
                  <select
                    className="select select-bordered select-sm w-full text-gray-800 bg-white"
                    value={form.sumber}
                    onChange={(e) => setForm({ ...form, sumber: e.target.value })}
                  >
                    <option value="">Tanpa sumber</option>
                    {sumberList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">
                  Penanggung Jawab / PIC
                </label>
                <select
                  className="select select-bordered select-sm w-full text-gray-800 bg-white"
                  value={
                    form.vendorMode === "manual" && form.vendorId
                      ? form.vendorId
                      : form.vendorMode === "manual"
                        ? "produksi"
                        : PIC_TANPA_VENDOR[form.vendorMode]
                          ? form.vendorMode
                          : "otomatis"
                  }
                  onChange={(e) => {
                    const nilai = e.target.value;
                    if (nilai === "otomatis") {
                      setForm({ ...form, vendorMode: "otomatis", vendorId: "" });
                    } else if (PIC_TANPA_VENDOR[nilai]) {
                      setForm({ ...form, vendorMode: nilai, vendorId: "" });
                    } else {
                      setForm({ ...form, vendorMode: "manual", vendorId: nilai });
                    }
                  }}
                >
                  <option value="otomatis"> Otomatis — pilih dari bukti kunjungan/nama</option>
                  {MODE_PIC_TANPA_VENDOR.map((id) => (
                    <option key={id} value={id}>
                      {PIC_TANPA_VENDOR[id].emoji} {PIC_TANPA_VENDOR[id].label}
                    </option>
                  ))}
                  {vendorList.length > 0 && (
                    <optgroup label="Vendor — dikunci manual">
                      {vendorList.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.nama} · {statusVendorEfektif(v).label}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {form.vendorMode === "manual" && form.vendorId && !vendorList.some((v) => v.id === form.vendorId) && (
                    <option value={form.vendorId}>Vendor lama (dihapus dari daftar)</option>
                  )}
                </select>
                <p className="text-[10px] text-gray-500 mt-1">
                  <strong>R&amp;D</strong> untuk riset &amp; pengembangan, <strong>Belum ada yang mengerjakan</strong> kalau PIC menyusul, <strong>Produksi sendiri</strong> kalau dikerjakan tanpa vendor. Pilih vendor untuk mengunci manual; otomatis memakai nama vendor &amp; log kunjungan yang cocok.
                </p>
                {relasiVendor.mode === "otomatis" && relasiVendor.vendor && (
                  <p className="text-[10px] text-amber-700 mt-1">
                    Saran otomatis saat ini: <strong>{relasiVendor.vendor.nama}</strong>
                  </p>
                )}
              </div>

              {pakaiTanggalPembayaran ? (
                <div className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                   Tanggal mulai–selesai mengikuti <strong>Tanggal Rencana DP</strong>{" "}
                  dan <strong>Tanggal Rencana Pelunasan</strong> di kotak Pembayaran
                  Vendor. Ubah tanggalnya di sana.
                </div>
              ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">
                    Tanggal Mulai
                  </label>
                  <input
                    type="date"
                    className="input input-bordered input-sm w-full text-gray-800 bg-white"
                    value={form.tanggalMulai}
                    onChange={(e) =>
                      setForm({ ...form, tanggalMulai: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">
                    Tanggal Selesai
                  </label>
                  <input
                    type="date"
                    className="input input-bordered input-sm w-full text-gray-800 bg-white"
                    value={form.tanggalSelesai}
                    onChange={(e) =>
                      setForm({ ...form, tanggalSelesai: e.target.value })
                    }
                  />
                  <p className="text-[10px] text-gray-500 mt-1">
                    Kosongin kalau kegiatan cuma 1 hari.
                  </p>
                </div>
              </div>
              )}

              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">
                  Catatan
                </label>
                <textarea
                  className="textarea textarea-bordered w-full text-sm text-gray-800 bg-white"
                  rows="3"
                  placeholder="Deskripsi singkat kegiatan (opsional)"
                  value={form.catatan}
                  onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                />
              </div>

              {error && (
                <p className="text-xs text-error bg-red-50 border border-red-200 rounded px-2 py-1">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  className="btn btn-primary btn-sm"
                  onClick={simpanEdit}
                  disabled={saving}
                >
                  <Save size={14} className="mr-1" />
                  {saving ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
                <button
                  className="btn btn-ghost btn-sm text-gray-700"
                  onClick={batalEdit}
                  disabled={saving}
                >
                  Batal
                </button>
                <button
                  className="btn btn-ghost btn-sm text-gray-500 ml-auto"
                  onClick={() => {
                    setConfirmHapus(true);
                    setIsEditing(false);
                  }}
                  title="Hapus kegiatan"
                >
                  <Trash2 size={14} className="mr-1" /> Hapus
                </button>
              </div>
            </div>
          ) : (
            /* ---------- MODE LIHAT ---------- */
            <div className="flex flex-wrap justify-between items-start gap-3">
              <div className="flex-1 min-w-[240px]">
                <h1 className="text-2xl font-bold text-gray-800 mb-2">
                  {kegiatan.judul}
                </h1>
                <div className="flex flex-wrap gap-2 mb-2">
                  {kategoriData && (
                    <span
                      className={`text-xs px-2 py-1 rounded border ${
                        kategoriData.customHex
                          ? ""
                          : badgeClass(kategoriData.warna)
                      }`}
                      style={
                        kategoriData.customHex
                          ? {
                              backgroundColor: hexToRgba(
                                kategoriData.customHex,
                                0.15
                              ),
                              color: kategoriData.customHex,
                              borderColor: kategoriData.customHex,
                            }
                          : undefined
                      }
                    >
                      {kategoriData.label}
                    </span>
                  )}
                  {prioritasData && (
                    <span
                      className={`text-xs px-2 py-1 rounded border ${badgeClass(
                        prioritasData.warna
                      )}`}
                    >
                      {prioritasData.label}
                    </span>
                  )}
                  {sumberData && (
                    <span
                      className={`text-xs px-2 py-1 rounded border ${badgeClass(
                        sumberData.warna
                      )}`}
                    >
                      {sumberData.label}
                    </span>
                  )}
                  <span
                    className={`text-xs px-2 py-1 rounded border ${
                      isSelesai
                        ? "bg-green-100 text-green-700 border-green-300"
                        : "bg-gray-100 text-gray-700 border-gray-300"
                    }`}
                  >
                    {isSelesai ? " Selesai" : "⏳ Belum Selesai"}
                  </span>
                </div>
                {vendorTerkait && (
                  <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
                    <span className="px-2 py-1 rounded border border-stone-300 bg-stone-100 text-stone-700"> {vendorTerkait.nama}</span>
                    <span className={`px-2 py-1 rounded border ${badgeClass(statusVendorTerkait.warna)}`}>{statusVendorTerkait.label}</span>
                    <span className="text-gray-500">{vendorTerkait.logKunjungan?.length || 0} kunjungan</span>
                    <span className={`px-1.5 py-0.5 rounded border text-[10px] ${relasiVendor.mode === "otomatis" ? "border-amber-300 bg-amber-50 text-amber-800" : "border-stone-300 bg-white text-stone-600"}`}>
                      {relasiVendor.mode === "otomatis" ? " otomatis" : " manual"}
                    </span>
                    {relasiVendor.mode === "otomatis" && relasiVendor.sumber === "manual-lama" && (
                      <span className="text-[10px] text-gray-500">belum ada bukti otomatis yang kuat</span>
                    )}
                  </div>
                )}
                {infoPIC(relasiVendor.mode) && (
                  <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
                    <span className="px-2 py-1 rounded border border-stone-300 bg-stone-100 text-stone-700">
                      {infoPIC(relasiVendor.mode).emoji} {infoPIC(relasiVendor.mode).label}
                    </span>
                    <span className="text-gray-500">{infoPIC(relasiVendor.mode).catatan}</span>
                  </div>
                )}
                {tampilkanSaran && (
                  <div className="mt-2 rounded border border-amber-300 bg-amber-50 p-2 text-xs text-stone-700" data-html2canvas-ignore="true">
                    <p className="font-semibold flex items-center gap-1">
                      {vendorTerkait ? " Bukan vendor ini? Vendor lain yang mungkin" : " Mungkin terkait"}
                    </p>
                    <ul className="mt-1 space-y-1.5">
                      {kandidatVendor.map((saran) => (
                        <li
                          key={saran.vendor.id}
                          className="rounded border border-amber-200 bg-white/70 p-1.5"
                        >
                          <p className="font-semibold text-stone-800">
                            {saran.vendor.nama}
                            {saran.kuat && (
                              <span className="ml-1 text-[10px] font-normal text-amber-700">
                                · bukti kuat
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-stone-600 mt-0.5">{saran.alasan}</p>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {canEdit && (
                              <button
                                type="button"
                                className="btn btn-xs btn-primary"
                                onClick={() => onUpdate(kegiatan.id, { vendorId: saran.vendor.id, vendorMode: "manual" })}
                              >
                                {vendorTerkait ? `Ganti ke ${saran.vendor.nama}` : `Hubungkan ke ${saran.vendor.nama}`}
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-xs btn-ghost text-stone-600"
                              onClick={() => abaikanSaran(saran.vendor.id)}
                            >
                              Bukan ini
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <p className="text-[10px] text-stone-500 mt-1">
                      Relasi tidak diubah otomatis — pilih sendiri vendor yang benar.
                    </p>
                  </div>
                )}
                <p className="text-sm text-gray-500 flex items-center gap-1 mt-2">
                   {formatRentang(mulai, selesai, "panjang")}
                </p>
                {kegiatan.catatan && (
                  <p className="text-sm text-gray-600 mt-2 italic whitespace-pre-wrap">
                     {kegiatan.catatan}
                  </p>
                )}
              </div>

              {/* Tombol Aksi */}
              {canEdit && (
                <div className="flex flex-col gap-2">
                  <button
                    className={`btn btn-sm ${
                      isSelesai ? "btn-ghost text-gray-700" : "btn-success"
                    }`}
                    onClick={() => onToggleStatus(kegiatan.id)}
                  >
                    {isSelesai ? "↩ Batalkan Selesai" : "✓ Tandai Selesai"}
                  </button>
                  <div className="flex gap-2">
                    <button
                      className="btn btn-ghost btn-sm text-stone-500 hover:text-stone-800"
                      onClick={mulaiEdit}
                    >
                      <Pencil size={14} className="mr-1" /> Edit
                    </button>
                    <button
                      className="btn btn-ghost btn-sm text-stone-400 hover:text-error"
                      onClick={() => setConfirmHapus(true)}
                    >
                      <Trash2 size={14} className="mr-1" /> Hapus
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Konfirmasi Hapus */}
          {confirmHapus && (
            <div className="mt-3 bg-red-50 border border-red-200 rounded p-3">
              <p className="text-sm text-error mb-2">
                Yakin mau hapus kegiatan ini? Data akan masuk history.
              </p>
              <div className="flex gap-2">
                <button
                  className="btn btn-error btn-sm"
                  onClick={() => {
                    onDelete(kegiatan.id);
                    setConfirmHapus(false);
                  }}
                >
                  Ya, Hapus
                </button>
                <button
                  className="btn btn-ghost btn-sm text-gray-700"
                  onClick={() => setConfirmHapus(false)}
                >
                  Batal
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ========== PEMBAYARAN VENDOR ========== */}
      {(pembayaran || kategoriPembayaran || vendorTerkait) && (
        <div className="card bg-white shadow border border-stone-200">
          <div className="card-body p-4">
            <div className="flex flex-wrap justify-between items-start gap-2">
              <div>
                <h3 className="text-base font-bold text-gray-800 flex items-center gap-2">
                   Pembayaran Vendor
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {pembayaran ? (
                    <>
                      Total <strong>{formatRupiah(pembayaran.total)}</strong> · DP {pembayaran.dpPersen}% ={" "}
                      {formatRupiah(pembayaran.dpNominal)} · Pelunasan {formatRupiah(pembayaran.pelunasanNominal)}
                    </>
                  ) : (
                    "Atur total pembayaran dan pilih satu DP sesuai perjanjian dengan vendor."
                  )}
                </p>
              </div>
              {canEdit && !editBayar && (
                <button
                  type="button"
                  className="btn btn-outline btn-xs text-stone-700"
                  onClick={bukaBayar}
                  data-html2canvas-ignore="true"
                >
                  {pembayaran ? "Edit Pembayaran" : "Atur Pembayaran"}
                </button>
              )}
            </div>

            {!editBayar && pembayaran && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {[
                  {
                    kunci: "dp",
                    judul: `DP ${pembayaran.dpPersen}%`,
                    nominal: pembayaran.dpNominal,
                    lunas: pembayaran.dpLunas,
                    rencana: pembayaran.tanggalDp,
                  },
                  {
                    kunci: "pelunasan",
                    judul: "Pelunasan",
                    nominal: pembayaran.pelunasanNominal,
                    lunas: pembayaran.pelunasanLunas,
                    rencana: pembayaran.tanggalPelunasan,
                  },
                ].map((item) => (
                  <div
                    key={item.kunci}
                    className={`rounded-xl border px-3.5 py-3 transition ${
                      item.lunas
                        ? "border-emerald-200 bg-emerald-50/70"
                        : "border-stone-200 bg-stone-50/70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-stone-500">
                          {item.judul}
                        </p>
                        <p className={`mt-0.5 text-sm font-semibold ${item.lunas ? "text-emerald-900" : "text-stone-900"}`}>
                          {formatRupiah(item.nominal)}
                        </p>
                      </div>
                      {item.lunas ? (
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white" title="Lunas">
                          <CheckCircle2 size={14} />
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full border border-stone-200 bg-white px-2 py-0.5 text-[10px] font-medium text-stone-500">
                          Belum dibayar
                        </span>
                      )}
                    </div>
                    {!item.lunas && item.rencana ? (
                      <p className="mt-2 text-[11px] text-stone-500">
                        Rencana {formatRentang(item.rencana, item.rencana, "pendek")}
                      </p>
                    ) : null}
                  </div>
                ))}
                {(pembayaran.rekening.jenis || pembayaran.rekening.nomor || pembayaran.rekening.nama) && (
                  <div className="sm:col-span-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-600">
                    Rekening: <strong className="text-stone-800">{pembayaran.rekening.jenis || "-"}</strong> · {pembayaran.rekening.nomor || "-"} · {pembayaran.rekening.nama || "-"}
                  </div>
                )}
              </div>
            )}

            {editBayar && (
              <div className="mt-3 space-y-3">
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">
                    Total Pembayaran (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="input input-bordered input-sm w-full text-gray-800 bg-white"
                    placeholder="mis. 10000000"
                    value={formBayar.total}
                    onChange={(e) => setFormBayar({ ...formBayar, total: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">
                    DP sesuai perjanjian (pilih satu)
                  </label>
                  <div className="flex gap-2">
                    {PILIHAN_DP.map((persen) => (
                      <button
                        key={persen}
                        type="button"
                        className={`btn btn-sm ${formBayar.dpPersen === persen ? "btn-primary" : "btn-outline text-stone-700"}`}
                        onClick={() => setFormBayar({ ...formBayar, dpPersen: persen })}
                      >
                        {persen}%
                      </button>
                    ))}
                  </div>
                  {formBayar.dpPersen ? (
                    <p className="text-[11px] text-gray-500 mt-1">
                      DP {formBayar.dpPersen}% = {formatRupiah(dpNominalDraft)} · Pelunasan = {formatRupiah(pelunasanDraft)}
                    </p>
                  ) : (
                    <p className="text-[11px] text-gray-500 mt-1">
                      Pilih satu sesuai perjanjian. Pilihan lain tidak berlaku.
                    </p>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-gray-600 mb-1 block">
                      Tanggal Rencana DP
                    </label>
                    <input
                      type="date"
                      className="input input-bordered input-sm w-full text-gray-800 bg-white"
                      value={formBayar.tanggalDp}
                      onChange={(e) => setFormBayar({ ...formBayar, tanggalDp: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-600 mb-1 block">
                      Tanggal Rencana Pelunasan
                    </label>
                    <input
                      type="date"
                      className="input input-bordered input-sm w-full text-gray-800 bg-white"
                      value={formBayar.tanggalPelunasan}
                      onChange={(e) => setFormBayar({ ...formBayar, tanggalPelunasan: e.target.value })}
                    />
                  </div>
                </div>
                <p className="text-[10px] text-gray-500">
                  Tanggal mulai–selesai kegiatan mengikuti Tanggal Rencana DP dan Pelunasan.
                </p>
                <div className="rounded border border-stone-200 bg-stone-50 p-3 space-y-2">
                  <p className="text-xs font-semibold text-gray-700"> Rekening Pembayaran Vendor</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-gray-600 mb-1 block">
                        Jenis Rekening
                      </label>
                      <input
                        type="text"
                        className="input input-bordered input-sm w-full text-gray-800 bg-white"
                        placeholder="mis. BCA / Mandiri"
                        value={formBayar.rekeningJenis}
                        onChange={(e) => setFormBayar({ ...formBayar, rekeningJenis: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-gray-600 mb-1 block">
                        Nomor Rekening
                      </label>
                      <input
                        type="text"
                        className="input input-bordered input-sm w-full text-gray-800 bg-white"
                        placeholder="mis. 1234567890"
                        value={formBayar.rekeningNomor}
                        onChange={(e) => setFormBayar({ ...formBayar, rekeningNomor: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-gray-600 mb-1 block">
                        Nama Rekening
                      </label>
                      <input
                        type="text"
                        className="input input-bordered input-sm w-full text-gray-800 bg-white"
                        placeholder="mis. PT Contoh"
                        value={formBayar.rekeningNama}
                        onChange={(e) => setFormBayar({ ...formBayar, rekeningNama: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-4 text-xs text-gray-700">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      className="checkbox checkbox-xs"
                      checked={formBayar.dpLunas}
                      onChange={(e) => setFormBayar({ ...formBayar, dpLunas: e.target.checked })}
                    />
                    DP sudah dibayar
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      className="checkbox checkbox-xs"
                      checked={formBayar.pelunasanLunas}
                      onChange={(e) => setFormBayar({ ...formBayar, pelunasanLunas: e.target.checked })}
                    />
                    Pelunasan sudah dibayar
                  </label>
                </div>
                {errorBayar && (
                  <p className="text-xs text-error bg-red-50 border border-red-200 rounded px-2 py-1">
                    {errorBayar}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={simpanBayar}
                    disabled={savingBayar}
                  >
                    <Save size={14} className="mr-1" />
                    {savingBayar ? "Menyimpan..." : "Simpan Pembayaran"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm text-gray-700"
                    onClick={batalBayar}
                    disabled={savingBayar}
                  >
                    Batal
                  </button>
                  {pembayaran && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-stone-400 hover:text-error ml-auto"
                      onClick={hapusBayar}
                      disabled={savingBayar}
                    >
                      <Trash2 size={14} className="mr-1" /> Hapus Rencana
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========== SECTION KEGIATAN ========== */}
      <div className="flex flex-wrap justify-between items-center gap-2">
        <p className="text-xs text-gray-500 flex items-center gap-1">
          <Info size={13} />
          Section = tempat nyatet kerjaan per tahap (analisis → desain → vendor).
        </p>
        {canEdit && (
          <button
            className="btn btn-ghost btn-xs text-gray-600"
            onClick={bukaKelolaSection}
          >
            <Settings size={14} className="mr-1" /> Kelola Section
          </button>
        )}
      </div>

      {sections.length === 0 && (
        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-6 text-center text-gray-400 text-sm">
            Belum ada section. Klik <strong>Kelola Section</strong> buat nambah.
          </div>
        </div>
      )}

      {sections.map((section) => {
        const catatanList = kegiatan.sections?.[section.id] || [];
        const sectionTipe = normalisasiTipeSection(section.tipe);
        const contoh = Array.isArray(section.contoh) ? section.contoh.filter(Boolean) : [];
        return (
          <div key={section.id} className="card bg-white shadow border border-gray-200">
            <div className="card-body p-4">
              <div className="flex justify-between items-start gap-2 mb-1">
                <div>
                  <h3 className="text-base font-bold text-gray-800">
                    {section.label}
                  </h3>
                  {section.deskripsi && (
                    <p className="text-xs text-gray-500 mt-0.5">
                      {section.deskripsi}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="badge badge-ghost badge-sm text-gray-500">
                    {labelTipeSection(sectionTipe)}
                  </span>
                  <span className="text-xs text-gray-400">
                    {catatanList.length} catatan
                  </span>
                </div>
              </div>

              {/* Daftar Catatan */}
              {catatanList.length === 0 ? (
                <div className="my-2">
                  <p className="text-sm text-gray-400 italic">
                    Belum ada catatan di section ini.
                  </p>
                  {contoh.length > 0 && (
                    <div className="mt-2 rounded border border-dashed border-gray-200 bg-gray-50 px-3 py-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                        Contoh isi
                      </p>
                      <ul className="mt-1 space-y-0.5 text-xs text-gray-500">
                        {contoh.map((c, i) => (
                          <li key={i}>• {c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2 my-2">
                  {catatanList.map((cat) => {
                    const sedangEdit =
                      editCatatan?.sectionId === section.id &&
                      editCatatan?.catatanId === cat.id;
                    return (
                      <div
                        key={cat.id}
                        className="p-2 rounded bg-gray-50 border border-gray-200"
                      >
                        {sedangEdit ? (
                          <div className="space-y-2">
                            <FieldItemSection
                              tipe={sectionTipe}
                              nilai={editCatatan}
                              onChange={setEditCatatan}
                              autoFocus
                            />
                            <div className="flex gap-2">
                              <button
                                className="btn btn-primary btn-xs"
                                onClick={() => handleSimpanCatatan(section)}
                                disabled={!itemCukup(sectionTipe, editCatatan)}
                              >
                                <Check size={12} className="mr-1" /> Simpan
                              </button>
                              <button
                                className="btn btn-ghost btn-xs text-gray-700"
                                onClick={() => setEditCatatan(null)}
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start gap-2">
                            <div className="flex-1 min-w-0">
                              <IsiItemSection
                                tipe={sectionTipe}
                                catatan={cat}
                                canEdit={canEdit}
                                onToggle={() => handleToggleDaftar(section.id, cat.id)}
                              />
                              <p className="text-[10px] text-gray-400 mt-1">
                                {new Date(cat.createdAt).toLocaleString("id-ID", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                                {cat.updatedAt ? " · diedit" : ""}
                              </p>
                            </div>
                            {canEdit && (
                              <div className="flex gap-1 shrink-0">
                                <button
                                  className="btn btn-ghost btn-xs text-stone-400 hover:text-stone-800"
                                  title="Edit catatan"
                                  onClick={() => mulaiEditCatatan(section, cat)}
                                >
                                  <Pencil size={12} />
                                </button>
                                <button
                                  className="btn btn-ghost btn-xs text-stone-400 hover:text-error"
                                  title="Hapus catatan"
                                  onClick={() =>
                                    handleHapusCatatan(section.id, cat.id)
                                  }
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Form Tambah Catatan */}
              {canEdit && (
                <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
                  <div className="flex-1 min-w-0">
                    <FieldItemSection
                      tipe={sectionTipe}
                      nilai={formTambah[section.id] || draftItemKosong()}
                      onChange={(nilai) =>
                        setFormTambah({
                          ...formTambah,
                          [section.id]: nilai,
                        })
                      }
                    />
                  </div>
                  <button
                    className="btn btn-primary btn-sm sm:self-end"
                    onClick={() => handleTambahCatatan(section)}
                    disabled={!itemCukup(sectionTipe, formTambah[section.id] || {})}
                    title="Tambah catatan"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* ========== MODAL KELOLA SECTION ========== */}
      {showKelolaSection && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="card bg-white shadow-xl w-full max-w-lg max-h-[85vh] overflow-y-auto">
            <div className="card-body p-4">
              <div className="flex justify-between items-center mb-2">
                <h3 className="text-base font-bold text-gray-800 flex items-center gap-2">
                  <Settings size={18} /> Kelola Section
                </h3>
                <button
                  className="btn btn-ghost btn-sm text-gray-700"
                  onClick={() => setShowKelolaSection(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <p className="text-xs text-gray-500 mb-3">
                Section dipakai di semua kegiatan brand ini. Mau rename? Ganti
                labelnya. Mau nambah tahap baru? Tambah di bawah. Urutan bisa
                diatur dengan panah.
              </p>

              <div className="space-y-2">
                {draftSections.map((s, i) => (
                  <div
                    key={s.id}
                    className="bg-gray-50 border border-gray-200 rounded p-2 space-y-1"
                  >
                    <div className="flex gap-2">
                      <input
                        type="text"
                        className="input input-bordered input-sm flex-1 text-gray-800 bg-white"
                        placeholder="Nama section (misal:  Produksi)"
                        value={s.label}
                        onChange={(e) =>
                          ubahDraftSection(s.id, "label", e.target.value)
                        }
                      />
                      <button
                        className="btn btn-ghost btn-sm px-2 text-stone-400 hover:text-stone-800"
                        onClick={() => pindahDraftSection(s.id, -1)}
                        disabled={i === 0}
                        title="Naikkan urutan"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        className="btn btn-ghost btn-sm px-2 text-stone-400 hover:text-stone-800"
                        onClick={() => pindahDraftSection(s.id, 1)}
                        disabled={i === draftSections.length - 1}
                        title="Turunkan urutan"
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        className="btn btn-ghost btn-sm text-stone-400 hover:text-error"
                        onClick={() => hapusDraftSection(s.id)}
                        title="Hapus section"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        className="input input-bordered input-sm flex-1 text-gray-800 bg-white"
                        placeholder="Deskripsi singkat (biar nggak lupa fungsinya)"
                        value={s.deskripsi || ""}
                        onChange={(e) =>
                          ubahDraftSection(s.id, "deskripsi", e.target.value)
                        }
                      />
                      <select
                        className="select select-bordered select-sm text-gray-800 bg-white sm:w-32"
                        value={normalisasiTipeSection(s.tipe)}
                        onChange={(e) =>
                          ubahDraftSection(s.id, "tipe", e.target.value)
                        }
                        title="Tipe isi section"
                      >
                        {TIPE_SECTION.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>

              <button
                className="btn btn-outline btn-sm w-full mt-3"
                onClick={tambahDraftSection}
              >
                <Plus size={14} className="mr-1" /> Tambah Section
              </button>

              {errorSection && (
                <p className="text-xs text-error bg-red-50 border border-red-200 rounded px-2 py-1 mt-2">
                  {errorSection}
                </p>
              )}

              <p className="text-[10px] text-gray-500 mt-3">
                Catatan di section yang dihapus nggak ikut kehapus — cuma
                disembunyikan. Kalau section-nya dibikin lagi, catatannya balik.
              </p>

              <div className="flex gap-2 mt-3">
                <button
                  className="btn btn-primary btn-sm flex-1"
                  onClick={simpanKelolaSection}
                >
                  <Save size={14} className="mr-1" /> Simpan Section
                </button>
                <button
                  className="btn btn-ghost btn-sm text-gray-700"
                  onClick={() => setShowKelolaSection(false)}
                >
                  Batal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

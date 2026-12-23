// components/SettingKeuangan.js
"use client";

import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import {
  DEFAULT_SETTING,
  DEFAULT_SUMBER_PEMASUKAN,
  DEFAULT_KATEGORI,
  DEFAULT_DOMPET,
  generateId,
  formatRupiah,
  resolveWalletSumberPemasukan,
  periodeSumberPemasukan,
  labelJadwalSumber,
  NAMA_HARI,
  getTanggalHariIni,
  mulaiSumberSetelahEdit,
} from "@/lib/keuanganData";

const HARI_OPTIONS = [1, 2, 3, 4, 5, 6];

// ========== JENIS TRANSAKSI ==========
const JENIS_LIST = [
  { id: "masuk", label: "Masuk" },
  { id: "keluar", label: "Keluar" },
  { id: "tabungan", label: "Tabungan" },
  { id: "sedekah", label: "Sedekah" },
];

export default function SettingKeuangan({
  setting = DEFAULT_SETTING,
  sumberPemasukanList = DEFAULT_SUMBER_PEMASUKAN,
  dompetList = DEFAULT_DOMPET,
  kategoriList = DEFAULT_KATEGORI,
  onUpdateSetting,
  onUpdateSumberPemasukan,
  onUpdateKategori,
}) {
  // ========== STATE WARNING/DANGER ==========
  const [warningInput, setWarningInput] = useState(setting.warningPersen || 80);
  const [dangerInput, setDangerInput] = useState(setting.dangerPersen || 100);
  const [savedNotif, setSavedNotif] = useState("");

  // ========== STATE SUMBER PEMASUKAN ==========
  const [showFormSumber, setShowFormSumber] = useState(false);
  const [editingSumberId, setEditingSumberId] = useState(null);
  const [formSumber, setFormSumber] = useState({
    nama: "",
    nominal: "",
    walletId: "",
    periode: "mingguan",
    hari: "1",
    tanggal: "25",
    mulai: "",
    otomatis: true,
  });

  const dompetPemasukan = (Array.isArray(dompetList) ? dompetList : []).filter(
    (d) => d?.tipe === "pemasukan"
  );

  // ========== STATE KATEGORI ==========
  const [activeJenisKategori, setActiveJenisKategori] = useState("masuk");
  const [newKategoriNama, setNewKategoriNama] = useState("");
  const [editingKategoriId, setEditingKategoriId] = useState(null);
  const [editingKategoriNama, setEditingKategoriNama] = useState("");

  // ========== SIMPAN WARNING/DANGER ==========
  const handleSimpanSetting = () => {
    const w = parseInt(warningInput);
    const d = parseInt(dangerInput);

    if (!w || !d || w < 0 || d < 0 || w > 200 || d > 200) {
      alert("Persentase harus angka antara 0-200.");
      return;
    }

    if (w >= d) {
      alert("Warning harus lebih kecil dari Danger.");
      return;
    }

    onUpdateSetting({
      warningPersen: w,
      dangerPersen: d,
    });

    setSavedNotif("setting");
    setTimeout(() => setSavedNotif(""), 2000);
  };

  // ========== BUKA FORM SUMBER (TAMBAH) ==========
  const handleBukaFormSumber = () => {
    setFormSumber({
      nama: "",
      nominal: "",
      walletId: dompetPemasukan[0]?.id || "",
      periode: "mingguan",
      hari: "1",
      tanggal: "25",
      mulai: getTanggalHariIni(),
      otomatis: true,
    });
    setEditingSumberId(null);
    setShowFormSumber(true);
  };

  // ========== BUKA FORM SUMBER (EDIT) ==========
  const handleBukaEditSumber = (sumber) => {
    const aturan = periodeSumberPemasukan(sumber);
    setFormSumber({
      nama: sumber.nama,
      nominal: sumber.nominal || "",
      walletId: resolveWalletSumberPemasukan(sumber, dompetList),
      periode: aturan?.periode || "mingguan",
      hari: String(aturan?.periode === "mingguan" ? aturan.hari : 1),
      tanggal: String(aturan?.periode === "bulanan" ? aturan.tanggal : 25),
      mulai: sumber.mulai || getTanggalHariIni(),
      otomatis: sumber.otomatis !== false,
    });
    setEditingSumberId(sumber.id);
    setShowFormSumber(true);
  };

  // ========== SIMPAN SUMBER PEMASUKAN ==========
  const handleSimpanSumber = () => {
    if (!formSumber.nama.trim()) return;

    const nominal = parseInt(formSumber.nominal) || 0;

    const lama = editingSumberId
      ? sumberPemasukanList.find((s) => s.id === editingSumberId) || {}
      : {};
    const newSumber = {
      ...lama,
      id: editingSumberId || generateId("sumber"),
      nama: formSumber.nama.trim(),
      nominal,
      walletId: formSumber.walletId || dompetPemasukan[0]?.id || "",
      periode: formSumber.periode === "bulanan" ? "bulanan" : "mingguan",
      mulai: formSumber.mulai || getTanggalHariIni(),
      otomatis: formSumber.otomatis !== false,
    };
    if (newSumber.periode === "bulanan") {
      newSumber.tanggal = Math.min(31, Math.max(1, parseInt(formSumber.tanggal) || 1));
      delete newSumber.hari;
    } else {
      newSumber.hari = Math.min(6, Math.max(1, parseInt(formSumber.hari) || 1));
      delete newSumber.tanggal;
    }

    // Kalau jadwal sumber diedit, transaksi baru mulai hari ini supaya tanggal
    // lama tidak dibuat ulang (dobel). Edit nominal/nama/dompet tetap memakai
    // tanggal mulai yang sama.
    if (editingSumberId) {
      newSumber.mulai = mulaiSumberSetelahEdit(
        lama,
        newSumber,
        formSumber.mulai,
        getTanggalHariIni()
      );
    }

    let updated;
    if (editingSumberId) {
      updated = sumberPemasukanList.map((s) =>
        s.id === editingSumberId ? newSumber : s
      );
    } else {
      updated = [...sumberPemasukanList, newSumber];
    }

    onUpdateSumberPemasukan(updated);
    setShowFormSumber(false);
    setEditingSumberId(null);
    setFormSumber({ nama: "", nominal: "", walletId: "", periode: "mingguan", hari: "1", tanggal: "25", mulai: "", otomatis: true });
  };

  // ========== HAPUS SUMBER PEMASUKAN ==========
  const handleHapusSumber = (id) => {
    if (!confirm("Hapus sumber pemasukan ini?")) return;
    const updated = sumberPemasukanList.filter((s) => s.id !== id);
    onUpdateSumberPemasukan(updated);
  };

  // ========== TAMBAH KATEGORI ==========
  const handleTambahKategori = () => {
    if (!newKategoriNama.trim()) return;

    const newKat = {
      id: generateId("kat"),
      nama: newKategoriNama.trim(),
    };

    const updated = {
      ...kategoriList,
      [activeJenisKategori]: [
        ...(kategoriList[activeJenisKategori] || []),
        newKat,
      ],
    };

    onUpdateKategori(updated);
    setNewKategoriNama("");
  };

  // ========== EDIT KATEGORI ==========
  const handleBukaEditKategori = (kat) => {
    setEditingKategoriId(kat.id);
    setEditingKategoriNama(kat.nama);
  };

  const handleSimpanEditKategori = () => {
    if (!editingKategoriNama.trim()) return;

    const updated = {
      ...kategoriList,
      [activeJenisKategori]: (kategoriList[activeJenisKategori] || []).map(
        (k) =>
          k.id === editingKategoriId
            ? { ...k, nama: editingKategoriNama.trim() }
            : k
      ),
    };

    onUpdateKategori(updated);
    setEditingKategoriId(null);
    setEditingKategoriNama("");
  };

  // ========== HAPUS KATEGORI ==========
  const handleHapusKategori = (id) => {
    if (!confirm("Hapus kategori ini? Transaksi yang udah ada tetap tersimpan."))
      return;

    const updated = {
      ...kategoriList,
      [activeJenisKategori]: (kategoriList[activeJenisKategori] || []).filter(
        (k) => k.id !== id
      ),
    };

    onUpdateKategori(updated);
  };

  return (
    <div className="space-y-4">
      {/* INFO */}
      <div className="alert alert-info py-2 text-xs">
        <span>
           Atur warning/danger budget, sumber pemasukan, dan kategori
          transaksi. Semua <strong>editable</strong>.
        </span>
      </div>

      {/* ========== WARNING & DANGER ========== */}
      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          <h3 className="text-sm font-bold text-gray-800 mb-3">
             Warning & Danger Budget
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-600 mb-1 block">
                Warning (%) — default 80
              </label>
              <input
                type="number"
                min="0"
                max="200"
                className="input input-bordered input-sm w-full text-gray-800 bg-white"
                value={warningInput}
                onChange={(e) => setWarningInput(e.target.value)}
              />
              <p className="text-[10px] text-gray-500 mt-1">
                Wallet dianggap <strong>Warning</strong> kalau pemakaian ≥
                persen ini.
              </p>
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 mb-1 block">
                Danger (%) — default 100
              </label>
              <input
                type="number"
                min="0"
                max="200"
                className="input input-bordered input-sm w-full text-gray-800 bg-white"
                value={dangerInput}
                onChange={(e) => setDangerInput(e.target.value)}
              />
              <p className="text-[10px] text-gray-500 mt-1">
                Wallet dianggap <strong>Over Budget</strong> kalau pemakaian ≥
                persen ini.
              </p>
            </div>
          </div>

          <div className="flex gap-2 mt-3">
            <button
              className="btn btn-primary btn-sm flex-1"
              onClick={handleSimpanSetting}
            >
               Simpan Setting
            </button>
          </div>

          {savedNotif === "setting" && (
            <div className="alert alert-success py-2 mt-2 text-xs">
              <span> Setting berhasil disimpan!</span>
            </div>
          )}
        </div>
      </div>

      {/* ========== SUMBER PEMASUKAN ========== */}
      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-bold text-gray-800">
               Sumber Pemasukan ({sumberPemasukanList.length})
            </h3>
            <button
              className="btn btn-primary btn-xs"
              onClick={handleBukaFormSumber}
            >
              + Tambah
            </button>
          </div>

          {/* FORM SUMBER */}
          {showFormSumber && (
            <div className="bg-stone-100 rounded p-3 mb-3 space-y-2 border border-stone-200">
              <p className="text-xs font-semibold text-stone-700">
                {editingSumberId ? " Edit Sumber" : " Tambah Sumber"}
              </p>

              <input
                type="text"
                className="input input-bordered input-sm w-full text-gray-800 bg-white"
                placeholder="Nama sumber (misal: Gaji Senin)"
                value={formSumber.nama}
                onChange={(e) =>
                  setFormSumber({ ...formSumber, nama: e.target.value })
                }
                autoFocus
              />

              <input
                type="number"
                className="input input-bordered input-sm w-full text-gray-800 bg-white"
                placeholder="Nominal (Rp) — misal: 90000"
                value={formSumber.nominal}
                onChange={(e) =>
                  setFormSumber({ ...formSumber, nominal: e.target.value })
                }
              />

              {formSumber.nominal && (
                <p className="text-xs text-gray-500">
                  = {formatRupiah(formSumber.nominal)}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-semibold text-stone-700 mb-1 block">
                    Jadwal Pemasukan
                  </label>
                  <select
                    className="select select-bordered select-sm w-full text-gray-800 bg-white"
                    value={formSumber.periode}
                    onChange={(e) =>
                      setFormSumber({ ...formSumber, periode: e.target.value })
                    }
                  >
                    <option value="mingguan">Mingguan</option>
                    <option value="bulanan">Bulanan</option>
                  </select>
                </div>
                {formSumber.periode === "bulanan" ? (
                  <div>
                    <label className="text-[10px] font-semibold text-stone-700 mb-1 block">
                      Tanggal
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="31"
                      className="input input-bordered input-sm w-full text-gray-800 bg-white"
                      placeholder="mis. 25"
                      value={formSumber.tanggal}
                      onChange={(e) =>
                        setFormSumber({ ...formSumber, tanggal: e.target.value })
                      }
                    />
                  </div>
                ) : (
                  <div>
                    <label className="text-[10px] font-semibold text-stone-700 mb-1 block">
                      Hari
                    </label>
                    <select
                      className="select select-bordered select-sm w-full text-gray-800 bg-white"
                      value={formSumber.hari}
                      onChange={(e) =>
                        setFormSumber({ ...formSumber, hari: e.target.value })
                      }
                    >
                      {HARI_OPTIONS.map((h) => (
                        <option key={h} value={h}>{NAMA_HARI[h]}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="text-[10px] font-semibold text-stone-700 mb-1 block">
                  Tanggal Mulai Otomatis
                </label>
                <input
                  type="date"
                  className="input input-bordered input-sm w-full text-gray-800 bg-white"
                  value={formSumber.mulai}
                  onChange={(e) =>
                    setFormSumber({ ...formSumber, mulai: e.target.value })
                  }
                />
                <p className="text-[10px] text-gray-500 mt-1">
                  Transaksi otomatis dibuat dari tanggal ini sampai hari ini
                  setiap kali halaman Keuangan dibuka.
                  {editingSumberId
                    ? " Kalau jadwal diubah, tanggal mulai otomatis jadi hari ini supaya transaksi lama tidak dobel."
                    : ""}
                </p>
              </div>

              <label className="flex items-center gap-2 text-xs text-stone-700">
                <input
                  type="checkbox"
                  className="checkbox checkbox-xs"
                  checked={formSumber.otomatis}
                  onChange={(e) =>
                    setFormSumber({ ...formSumber, otomatis: e.target.checked })
                  }
                />
                Isi transaksi pemasukan otomatis sesuai jadwal
              </label>

              <div>
                <label className="text-[10px] font-semibold text-stone-700 mb-1 block">
                  Masuk ke Dompet Pemasukan
                </label>
                <select
                  className="select select-bordered select-sm w-full text-gray-800 bg-white"
                  value={formSumber.walletId}
                  onChange={(e) =>
                    setFormSumber({ ...formSumber, walletId: e.target.value })
                  }
                >
                  {dompetPemasukan.length === 0 && (
                    <option value="">Belum ada dompet pemasukan</option>
                  )}
                  {dompetPemasukan.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nama}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-gray-500 mt-1">
                  Sumber ini ditampilkan di dompet pemasukan yang dipilih.
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  className="btn btn-primary btn-sm flex-1"
                  onClick={handleSimpanSumber}
                  disabled={!formSumber.nama.trim()}
                >
                  {editingSumberId ? " Simpan" : " Tambah"}
                </button>
                <button
                  className="btn btn-ghost btn-sm text-gray-700"
                  onClick={() => {
                    setShowFormSumber(false);
                    setEditingSumberId(null);
                  }}
                >
                  Batal
                </button>
              </div>
            </div>
          )}

          {/* LIST SUMBER */}
          <div className="space-y-2">
            {sumberPemasukanList.length === 0 ? (
              <p className="text-xs text-gray-400 italic text-center py-3">
                Belum ada sumber pemasukan.
              </p>
            ) : (
              sumberPemasukanList.map((s) => (
                <div
                  key={s.id}
                  className="flex justify-between items-center p-2 rounded border border-gray-200 bg-gray-50"
                >
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-800">
                      {s.nama}
                    </p>
                    <p className="text-xs text-gray-500">
                      {formatRupiah(s.nominal || 0)} • {labelJadwalSumber(s)} •{" "}
                      {dompetList.find(
                        (d) => d.id === resolveWalletSumberPemasukan(s, dompetList)
                      )?.nama || "Belum ada dompet"}
                      {s.otomatis === false ? " • ⏸ nonaktif" : ""}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <button
                      className="btn btn-ghost btn-xs text-gray-500"
                      onClick={() => handleBukaEditSumber(s)}
                      title="Edit"
                      aria-label="Edit"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      className="btn btn-ghost btn-xs text-stone-400 hover:text-error"
                      onClick={() => handleHapusSumber(s.id)}
                      title="Hapus"
                      aria-label="Hapus"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <p className="text-[10px] text-gray-500 mt-3">
             Kalau gaji naik atau bisnis jalan, tinggal <strong>tambah</strong>{" "}
            atau <strong>edit</strong> sumber pemasukan di sini. Transaksi masuk
            dibuat otomatis tiap Senin/Sabtu/tanggal 25 (sesuai jadwal) dan
            masuk ke dompet pemasukan yang dipilih.
          </p>
        </div>
      </div>

      {/* ========== KATEGORI TRANSAKSI ========== */}
      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          <h3 className="text-sm font-bold text-gray-800 mb-3">
             Kategori Transaksi
          </h3>

          {/* TAB JENIS KATEGORI */}
          <div className="tabs tabs-boxed bg-gray-50 border border-gray-200 p-1 max-w-full flex-wrap mb-3">
            {JENIS_LIST.map((j) => (
              <button
                key={j.id}
                className={`tab whitespace-nowrap ${
                  activeJenisKategori === j.id
                    ? "tab-active bg-stone-800 text-white"
                    : ""
                }`}
                onClick={() => {
                  setActiveJenisKategori(j.id);
                  setEditingKategoriId(null);
                }}
              >
                {j.label} ({(kategoriList[j.id] || []).length})
              </button>
            ))}
          </div>

          {activeJenisKategori === "keluar" && (
            <p className="text-[11px] text-gray-500 mb-2">
              Kategori di tab Keluar juga dipakai saat mencatat <strong>Pakai Tabungan</strong>.
            </p>
          )}

          {/* FORM TAMBAH KATEGORI */}
          <div className="flex gap-2 mb-3">
            <input
              type="text"
              className="input input-bordered input-sm flex-1 text-gray-800 bg-white"
              placeholder={`Nama kategori baru untuk ${
                JENIS_LIST.find((j) => j.id === activeJenisKategori)?.label
              }`}
              value={newKategoriNama}
              onChange={(e) => setNewKategoriNama(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleTambahKategori()}
            />
            <button
              className="btn btn-primary btn-sm"
              onClick={handleTambahKategori}
              disabled={!newKategoriNama.trim()}
            >
               Tambah
            </button>
          </div>

          {/* LIST KATEGORI */}
          <div className="space-y-1">
            {(kategoriList[activeJenisKategori] || []).length === 0 ? (
              <p className="text-xs text-gray-400 italic text-center py-3">
                Belum ada kategori di jenis ini.
              </p>
            ) : (
              (kategoriList[activeJenisKategori] || []).map((k) => (
                <div
                  key={k.id}
                  className="flex justify-between items-center p-2 rounded border border-gray-200 bg-gray-50"
                >
                  {editingKategoriId === k.id ? (
                    <>
                      <input
                        type="text"
                        className="input input-bordered input-xs flex-1 text-gray-800 bg-white mr-2"
                        value={editingKategoriNama}
                        onChange={(e) =>
                          setEditingKategoriNama(e.target.value)
                        }
                        onKeyDown={(e) =>
                          e.key === "Enter" && handleSimpanEditKategori()
                        }
                        autoFocus
                      />
                      <div className="flex gap-1">
                        <button
                          className="btn btn-primary btn-xs"
                          onClick={handleSimpanEditKategori}
                        >
                          ✓
                        </button>
                        <button
                          className="btn btn-ghost btn-xs"
                          onClick={() => {
                            setEditingKategoriId(null);
                            setEditingKategoriNama("");
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="text-sm text-gray-800">{k.nama}</span>
                      <div className="flex gap-1">
                        <button
                          className="btn btn-ghost btn-xs text-gray-500"
                          onClick={() => handleBukaEditKategori(k)}
                          title="Edit"
                          aria-label="Edit"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          className="btn btn-ghost btn-xs text-stone-400 hover:text-error"
                          onClick={() => handleHapusKategori(k.id)}
                          title="Hapus"
                          aria-label="Hapus"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))
            )}
          </div>

          <p className="text-[10px] text-gray-500 mt-3">
             Kategori yang udah dipakai di transaksi <strong>tidak akan hilang</strong>{" "}
            walau dihapus di sini. Transaksi lama tetap tersimpan.
          </p>
        </div>
      </div>
    </div>
  );
}
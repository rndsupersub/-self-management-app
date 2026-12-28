// components/WalletManager.js
"use client";

import { useState } from "react";
import { DEFAULT_DOMPET, DEFAULT_KATEGORI_BARU, generateId, formatRupiah, formatTanggalPendek, formatTanggalRencana, hitungProgressWallet, hitungPemakaianWallet, hitungTotalByJenis, resolveWalletSumberPemasukan, daftarPemakaianTabungan, hitungTerbayarRencana } from "@/lib/keuanganData";
import { Wallet, ArrowUpRight, Target, AlertTriangle, Plus, Pencil, Save, Trash2, X, Landmark } from "lucide-react";

// Dompet Target tidak ditambah di sini: dompet target dibuat otomatis dari
// Kelola Goals (1 goal = 1 dompet).
const TIPE_OPTIONS = [
  { id: "pemasukan", label: "Pemasukan (Uang Masuk)", icon: <Landmark size={14} className="mr-1"/> },
  { id: "spending", label: "Spending (Pengeluaran)", icon: <ArrowUpRight size={14} className="mr-1"/> },
];

const PERIODE_OPTIONS = [
  { id: "mingguan", label: "Mingguan" },
  { id: "2mingguan", label: "2 Mingguan" },
  { id: "bulanan", label: "Bulanan" },
  { id: "alltime", label: "All-time" },
];

const WARNA_OPTIONS = [
  { id: "red", label: "Merah", bg: "bg-error" },
  { id: "orange", label: "Orange", bg: "bg-orange-500" },
  { id: "yellow", label: "Kuning", bg: "bg-yellow-500" },
  { id: "green", label: "Hijau", bg: "bg-green-500" },
  { id: "teal", label: "Teal", bg: "bg-teal-500" },
  { id: "blue", label: "Biru", bg: "bg-stone-600" },
  { id: "indigo", label: "Indigo", bg: "bg-indigo-500" },
  { id: "purple", label: "Ungu", bg: "bg-purple-500" },
  { id: "pink", label: "Pink", bg: "bg-pink-500" },
  { id: "gray", label: "Abu-abu", bg: "bg-gray-500" },
];

export default function WalletManager({ dompetList = DEFAULT_DOMPET, goalsList = [], sumberPemasukanList = [], keuanganTransaksi = {}, kategoriList = DEFAULT_KATEGORI_BARU, onUpdateDompetList }) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [confirmHapus, setConfirmHapus] = useState(null);
  const [formData, setFormData] = useState({ nama: "", tipe: "spending", periode: "mingguan", budget: "", warna: "blue", targetTotal: "", rencanaMulai: "", rencanaTenggat: "" });
  const [errorMsg, setErrorMsg] = useState("");

  const handleBukaForm = () => {
    setFormData({ nama: "", tipe: "spending", periode: "mingguan", budget: "", warna: "blue", targetTotal: "", rencanaMulai: "", rencanaTenggat: "" });
    setEditingId(null); setErrorMsg(""); setShowForm(true);
  };

  const handleBukaEdit = (dompet) => {
    setFormData({
      nama: dompet.nama,
      tipe: dompet.tipe || "spending",
      periode: dompet.periode || "mingguan",
      budget: dompet.budget || "",
      warna: dompet.warna || "blue",
      targetTotal: dompet.targetTotal || "",
      rencanaMulai: dompet.rencanaMulai || "",
      rencanaTenggat: dompet.rencanaTenggat || "",
    });
    setEditingId(dompet.id); setErrorMsg(""); setShowForm(true);
  };

  const handleSimpan = () => {
    setErrorMsg("");
    if (!formData.nama.trim()) { setErrorMsg("Nama dompet wajib diisi."); return; }
    const budget = formData.tipe === "spending" ? parseInt(formData.budget) || 0 : 0;
    if (budget < 0) { setErrorMsg("Budget nggak boleh negatif."); return; }
    const targetTotal = formData.tipe === "spending" ? parseInt(formData.targetTotal) || 0 : 0;
    if (targetTotal < 0) { setErrorMsg("Total target nggak boleh negatif."); return; }
    if (formData.tipe === "spending" && formData.rencanaMulai && formData.rencanaTenggat && formData.rencanaTenggat < formData.rencanaMulai) {
      setErrorMsg("Tanggal tenggat nggak boleh sebelum tanggal mulai.");
      return;
    }

    const newDompet = {
      id: editingId || generateId("dompet"),
      nama: formData.nama.trim(),
      tipe: formData.tipe,
      periode: formData.tipe === "spending" ? formData.periode : "alltime",
      budget,
      warna: formData.warna,
      targetTotal,
      rencanaMulai: formData.tipe === "spending" ? formData.rencanaMulai || "" : "",
      rencanaTenggat: formData.tipe === "spending" ? formData.rencanaTenggat || "" : "",
    };

    let updated;
    if (editingId) updated = dompetList.map((d) => (d.id === editingId ? newDompet : d));
    else updated = [...dompetList, newDompet];

    onUpdateDompetList(updated); setShowForm(false); setEditingId(null);
  };

  const handleHapus = (id) => { onUpdateDompetList(dompetList.filter((d) => d.id !== id)); setConfirmHapus(null); };

  const getWarnaClass = (warnaId) => WARNA_OPTIONS.find((w) => w.id === warnaId)?.bg || "bg-gray-500";
  const getTipeLabel = (tipe) => TIPE_OPTIONS.find((t) => t.id === tipe)?.label || tipe;
  const getPeriodeLabel = (periode) => PERIODE_OPTIONS.find((p) => p.id === periode)?.label || periode;

  const dompetPemasukan = dompetList.filter((d) => d.tipe === "pemasukan");
  const dompetSpending = dompetList.filter((d) => d.tipe === "spending");
  const dompetTarget = dompetList.filter((d) => d.tipe === "target");

  const goalDompet = (walletId) => (goalsList || []).find((g) => g.walletId === walletId);
  const sumberDompet = (walletId) =>
    (sumberPemasukanList || []).filter(
      (s) => resolveWalletSumberPemasukan(s, dompetList) === walletId
    );

  const infoDompet = (d) => {
    if (d.tipe === "pemasukan") {
      const totalMasuk = hitungTotalByJenis(keuanganTransaksi, "masuk", (trx) => trx.walletId === d.id);
      return { utama: "Total uang masuk", nilai: totalMasuk };
    }
    const progress = hitungProgressWallet(d, keuanganTransaksi);
    if (d.tipe === "target") {
      // Target dompet target selalu diambil dari goal pasangannya.
      const goal = goalDompet(d.id);
      const target = goal?.target || 0;
      return {
        utama: "Terkumpul",
        nilai: progress.realisasi,
        target,
        terpakai: hitungPemakaianWallet(keuanganTransaksi, d.id),
        pemakaian: daftarPemakaianTabungan(keuanganTransaksi, { walletId: d.id, kategoriList, dompetList }),
        sisa: Math.max(target - progress.realisasi, 0),
      };
    }
    return { utama: "Terpakai", nilai: progress.realisasi, budget: d.budget || 0 };
  };

  const renderKartu = (d) => {
    const info = infoDompet(d);
    const targetRencana = d.tipe === "spending" ? Number(d.targetTotal) || 0 : 0;
    const terbayarRencana = targetRencana > 0
      ? hitungTerbayarRencana(keuanganTransaksi, d.id, d.rencanaMulai || "")
      : 0;
    const persenRencana = targetRencana > 0
      ? Math.max(0, Math.min(100, Math.round((terbayarRencana / targetRencana) * 100)))
      : 0;
    return (
      <div key={d.id} className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          <div className="flex justify-between items-start mb-2">
            <div className="flex items-center gap-2"><span className={`w-3 h-3 rounded-full ${getWarnaClass(d.warna)}`} /><h4 className="text-sm font-bold text-gray-800">{d.nama}</h4></div>
            {d.tipe !== "target" && (
              <div className="flex gap-1"><button className="btn btn-ghost btn-xs text-gray-500" onClick={() => handleBukaEdit(d)}><Pencil size={14}/></button><button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={() => setConfirmHapus(d.id)}><Trash2 size={14}/></button></div>
            )}
          </div>
          <p className="text-xs text-gray-500 mb-1">{getTipeLabel(d.tipe)} • {d.tipe === "spending" ? getPeriodeLabel(d.periode) : "All-time"}</p>
          {d.tipe === "pemasukan" ? (
            <>
              <p className="text-sm text-green-700">{info.utama}: <strong>{formatRupiah(info.nilai)}</strong></p>
              {sumberDompet(d.id).map((s) => (
                <p key={s.id} className="text-[10px] text-gray-500">• Sumber: {s.nama} ({formatRupiah(s.nominal || 0)})</p>
              ))}
            </>
          ) : d.tipe === "target" ? (
            <>
              <p className="text-sm text-gray-700">Terkumpul: <strong>{formatRupiah(info.nilai)}</strong></p>
              <p className="text-xs text-gray-500">Target: {formatRupiah(info.target || 0)} • Sisa: {formatRupiah(info.sisa || 0)}</p>
              <p className="text-xs text-amber-700">Terpakai: {formatRupiah(info.terpakai || 0)}</p>
              {(info.pemakaian || []).length > 0 && (
                <div className="mt-1 space-y-0.5">
                  <p className="text-[10px] font-semibold text-gray-500">Rincian pemakaian:</p>
                  {info.pemakaian.map((p) => (
                    <p key={p.id} className="text-[10px] text-gray-600 break-words">
                      • {formatTanggalPendek(p.tanggal)} · {p.namaUntuk || p.namaKategori} · {formatRupiah(p.nominal)}
                      {p.catatan ? ` · ${p.catatan}` : ""}
                    </p>
                  ))}
                </div>
              )}
              <p className="text-[10px] text-gray-400">Target &amp; nama diatur di Kelola Goals. Saldo berkurang lewat &quot;Pakai Tabungan&quot;.</p>
            </>
          ) : (
            <>
              <p className="text-sm text-gray-700">Terpakai: <strong>{formatRupiah(info.nilai)}</strong></p>
              {info.budget > 0 ? (
                <p className="text-xs text-gray-500">Budget: {formatRupiah(info.budget)}</p>
              ) : (
                <p className="text-xs text-gray-500">Tanpa budget per periode</p>
              )}
              {targetRencana > 0 && (
                <div className="mt-2 border-t border-stone-200 pt-2">
                  <p className="text-sm text-gray-700">
                    Rencana: <strong>{formatRupiah(terbayarRencana)}</strong> / {formatRupiah(targetRencana)} ({persenRencana}%)
                  </p>
                  <progress className="progress w-full h-2 mt-1" value={persenRencana} max="100" />
                  <p className="mt-1 text-xs text-gray-500">
                    Sisa: {formatRupiah(Math.max(targetRencana - terbayarRencana, 0))}
                    {d.rencanaMulai ? ` · dihitung sejak ${formatTanggalRencana(d.rencanaMulai)}` : ""}
                    {d.rencanaTenggat ? ` · tenggat ${formatTanggalRencana(d.rencanaTenggat)}` : ""}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="alert alert-info py-2 text-xs flex items-center gap-2">
        <Wallet size={16} /> <span><strong>Pemasukan</strong> untuk sumber uang masuk (gaji harian/mingguan/bulanan). <strong>Spending</strong> untuk pengeluaran harian (punya budget periode). <strong>Target</strong> dibuat otomatis dari Kelola Goals (1 goal = 1 dompet). Saldo dompet target berkurang saat kamu mencatat <strong>Pakai Tabungan</strong>.</span>
      </div>

      <div className="flex justify-between items-center flex-wrap gap-2">
        <h2 className="text-lg font-bold text-gray-800 flex items-center gap-1"><Wallet size={20}/> Kelola Dompet ({dompetList.length})</h2>
        <button className="btn btn-primary btn-sm flex items-center gap-1" onClick={handleBukaForm}><Plus size={16}/> Tambah Dompet</button>
      </div>

      {showForm && (
        <div className="card bg-white shadow border border-stone-300">
          <div className="card-body p-4 space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-gray-800 flex items-center gap-1">{editingId ? <><Pencil size={16}/> Edit Dompet</> : <><Plus size={16}/> Tambah Dompet Baru</>}</h3>
              <button className="btn btn-ghost btn-xs text-gray-500" onClick={() => { setShowForm(false); setEditingId(null); }}><X size={16}/></button>
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 mb-1 block">Nama Dompet *</label>
              <input type="text" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="Misal: Gaji Bulanan / Laptop / Operasional" value={formData.nama} onChange={(e) => setFormData({ ...formData, nama: e.target.value })} autoFocus />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 mb-1 block">Tipe</label>
              <div className="flex flex-wrap gap-1">
                {TIPE_OPTIONS.map((t) => (
                  <button key={t.id} className={`btn btn-xs flex-1 flex items-center justify-center ${formData.tipe === t.id ? "btn-primary" : "btn-outline"}`} onClick={() => setFormData({ ...formData, tipe: t.id, periode: t.id === "spending" ? "mingguan" : "alltime" })}>{t.icon} {t.label}</button>
                ))}
              </div>
              <p className="text-[10px] text-gray-500 mt-1">
                {formData.tipe === "pemasukan"
                  ? "Dompet ini dipakai saat mencatat uang masuk."
                  : "Dompet ini dipakai saat mencatat pengeluaran; punya budget per periode."}
              </p>
            </div>

            {formData.tipe === "spending" && (
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Periode Budget</label>
                <select className="select select-bordered select-sm w-full text-gray-800 bg-white" value={formData.periode} onChange={(e) => setFormData({ ...formData, periode: e.target.value })}>
                  {PERIODE_OPTIONS.filter((p) => p.id !== "alltime").map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </div>
            )}

            {formData.tipe === "spending" && (
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Budget per Periode (Rp)</label>
                <input type="number" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="0" value={formData.budget} onChange={(e) => setFormData({ ...formData, budget: e.target.value })} />
                {formData.budget && <p className="text-xs text-gray-500 mt-1">= {formatRupiah(formData.budget)}</p>}
              </div>
            )}

            {formData.tipe === "spending" && (
              <div className="border-t border-stone-200 pt-3">
                <p className="text-xs font-bold text-gray-700">Rencana (opsional)</p>
                <p className="mt-1 text-[10px] leading-relaxed text-gray-500">
                  Isi kalau pengeluaran ini punya total yang mau diselesaikan. Kosongkan kalau hanya punya budget rutin tanpa total, misalnya Service Motor.
                </p>
                <div className="mt-2">
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">Total target (Rp)</label>
                  <input type="number" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="0 = tanpa total" value={formData.targetTotal} onChange={(e) => setFormData({ ...formData, targetTotal: e.target.value })} />
                </div>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-gray-600 mb-1 block">Mulai dihitung (opsional)</label>
                    <input type="date" className="input input-bordered input-sm w-full text-gray-800 bg-white" value={formData.rencanaMulai} onChange={(e) => setFormData({ ...formData, rencanaMulai: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-600 mb-1 block">Tenggat (opsional)</label>
                    <input type="date" className="input input-bordered input-sm w-full text-gray-800 bg-white" value={formData.rencanaTenggat} onChange={(e) => setFormData({ ...formData, rencanaTenggat: e.target.value })} />
                  </div>
                </div>
                <p className="mt-1 text-[10px] leading-relaxed text-gray-500">
                  Budget di atas menjadi kewajiban per periode. Tanggal mulai kosong berarti semua transaksi dompet ini dihitung.
                </p>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-gray-600 mb-1 block">Warna</label>
              <div className="flex flex-wrap gap-1">
                {WARNA_OPTIONS.map((w) => (
                  <button key={w.id} className={`w-7 h-7 rounded ${w.bg} border-2 ${formData.warna === w.id ? "border-gray-800 ring-2 ring-gray-400" : "border-white"}`} onClick={() => setFormData({ ...formData, warna: w.id })} title={w.label} />
                ))}
              </div>
            </div>

            {errorMsg && <div className="alert alert-error py-2 text-xs flex items-center gap-1"><AlertTriangle size={14}/> {errorMsg}</div>}

            <div className="flex gap-2">
              <button className="btn btn-primary btn-sm flex-1 flex items-center justify-center gap-1" onClick={handleSimpan}>{editingId ? <><Save size={14}/> Simpan</> : <><Plus size={14}/> Tambah</>}</button>
              <button className="btn btn-ghost btn-sm text-gray-700" onClick={() => { setShowForm(false); setEditingId(null); }}>Batal</button>
            </div>
          </div>
        </div>
      )}

      {dompetPemasukan.length > 0 && (
        <div>
          <h3 className="text-sm font-bold text-gray-700 mb-2 flex items-center gap-1"><Landmark size={16}/> Dompet Pemasukan ({dompetPemasukan.length})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {dompetPemasukan.map(renderKartu)}
          </div>
        </div>
      )}

      {dompetSpending.length > 0 && (
        <div>
          <h3 className="text-sm font-bold text-gray-700 mb-2 flex items-center gap-1"><ArrowUpRight size={16}/> Dompet Spending ({dompetSpending.length})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {dompetSpending.map(renderKartu)}
          </div>
        </div>
      )}

      {dompetTarget.length > 0 && (
        <div>
          <h3 className="text-sm font-bold text-gray-700 mb-2 flex items-center gap-1"><Target size={16}/> Dompet Target / Goals ({dompetTarget.length})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {dompetTarget.map(renderKartu)}
          </div>
        </div>
      )}

      {dompetList.length === 0 && (
        <div className="card bg-white shadow border border-dashed border-gray-300">
          <div className="card-body p-8 text-center text-gray-400">
            <Wallet size={40} className="mx-auto mb-2 opacity-50" />
            <p className="text-sm">Belum ada dompet. Klik &quot;+ Tambah Dompet&quot; untuk mulai.</p>
          </div>
        </div>
      )}

      {confirmHapus && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="card bg-white shadow-xl w-full max-w-md">
            <div className="card-body p-4">
              <h3 className="text-base font-bold text-gray-800 mb-2 flex items-center gap-1"><Trash2 size={16}/> Hapus Dompet?</h3>
              <p className="text-sm text-gray-600 mb-3">Yakin mau hapus dompet ini? Transaksi yang udah ada tetap tersimpan, tapi wallet-nya nggak muncul lagi di daftar.</p>
              <div className="flex gap-2">
                <button className="btn btn-error btn-sm flex-1" onClick={() => handleHapus(confirmHapus)}>Ya, Hapus</button>
                <button className="btn btn-ghost btn-sm text-gray-700" onClick={() => setConfirmHapus(null)}>Batal</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// components/GoalsManager.js
"use client";

import { useMemo, useState } from "react";
import { DEFAULT_GOALS, DEFAULT_DOMPET, generateId, formatRupiah, hitungProgressGoal } from "@/lib/keuanganData";
import { Target, Wallet, PieChart, Pencil, Trash2, Plus, Save, X, AlertTriangle, CheckCircle2 } from "lucide-react";

export default function GoalsManager({ goalsList = DEFAULT_GOALS, dompetList = DEFAULT_DOMPET, keuanganTransaksi = {}, onUpdateGoalsList }) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [confirmHapus, setConfirmHapus] = useState(null);
  const [formData, setFormData] = useState({ nama: "", target: "", walletId: "" });
  const [errorMsg, setErrorMsg] = useState("");

  const goalsData = useMemo(() => {
    return (goalsList || []).map((g) => {
      const progress = hitungProgressGoal(g, dompetList, keuanganTransaksi);
      return { ...g, ...progress };
    });
  }, [goalsList, dompetList, keuanganTransaksi]);

  const ringkasan = useMemo(() => {
    const totalTarget = goalsData.reduce((s, g) => s + (g.target || 0), 0);
    // Beberapa goal boleh memakai dompet yang sama. Saldo dompet itu cuma
    // satu, jadi total terkumpul dihitung unik per dompet (bukan dijumlah
    // berkali-kali untuk tiap goal).
    const saldoPerDompet = new Map();
    goalsData.forEach((g) => {
      if (!saldoPerDompet.has(g.walletId)) {
        saldoPerDompet.set(g.walletId, g.saldo || 0);
      }
    });
    const totalTerkumpul = [...saldoPerDompet.values()].reduce((s, n) => s + n, 0);
    const persen = totalTarget > 0 ? Math.round((totalTerkumpul / totalTarget) * 100) : 0;
    const selesai = goalsData.filter((g) => g.persen >= 100).length;
    return { totalTarget, totalTerkumpul, persen, selesai };
  }, [goalsData]);

  // Goal hanya memakai dompet target (tabungan), bukan dompet pengeluaran
  // atau dompet pemasukan.
  const dompetTarget = useMemo(
    () => (Array.isArray(dompetList) ? dompetList.filter((d) => d?.tipe === "target") : []),
    [dompetList]
  );

  const handleBukaForm = () => {
    setFormData({ nama: "", target: "", walletId: dompetTarget[0]?.id || "" });
    setEditingId(null); setErrorMsg(""); setShowForm(true);
  };

  const handleBukaEdit = (goal) => {
    const walletCocok = dompetTarget.some((d) => d.id === goal.walletId)
      ? goal.walletId
      : dompetTarget[0]?.id || "";
    setFormData({ nama: goal.nama, target: goal.target || "", walletId: walletCocok });
    setEditingId(goal.id); setErrorMsg(""); setShowForm(true);
  };

  const handleSimpan = () => {
    setErrorMsg("");
    if (!formData.nama.trim()) { setErrorMsg("Nama goal wajib diisi."); return; }
    const target = parseInt(formData.target);
    if (!target || target <= 0) { setErrorMsg("Target harus lebih dari 0."); return; }
    if (!formData.walletId) { setErrorMsg("Pilih dompet tabungan dulu. Kalau belum ada, buat di tab Kelola Dompet."); return; }
    if (!dompetTarget.some((d) => d.id === formData.walletId)) { setErrorMsg("Dompet yang dipilih bukan dompet tabungan/goals."); return; }

    const newGoal = { id: editingId || generateId("goal"), nama: formData.nama.trim(), target, walletId: formData.walletId };
    let updated = editingId ? goalsList.map((g) => (g.id === editingId ? newGoal : g)) : [...goalsList, newGoal];
    onUpdateGoalsList(updated); setShowForm(false); setEditingId(null);
  };

  const handleHapus = (id) => { onUpdateGoalsList(goalsList.filter((g) => g.id !== id)); setConfirmHapus(null); };
  const getWalletNama = (walletId) => dompetList.find((d) => d.id === walletId)?.nama || walletId;
  const getProgressColor = (persen) => persen >= 100 ? "progress-success" : persen >= 50 ? "progress-primary" : "progress-warning";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-4">
            <p className="text-xs text-gray-500 flex items-center gap-1"><Target size={14}/> Total Target</p>
            <p className="text-lg font-bold text-gray-800">{formatRupiah(ringkasan.totalTarget)}</p>
          </div>
        </div>
        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-4">
            <p className="text-xs text-gray-500 flex items-center gap-1"><Wallet size={14}/> Total Terkumpul</p>
            <p className="text-lg font-bold text-green-700">{formatRupiah(ringkasan.totalTerkumpul)}</p>
          </div>
        </div>
        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-4">
            <p className="text-xs text-gray-500 flex items-center gap-1"><PieChart size={14}/> Progress Total</p>
            <p className="text-lg font-bold text-stone-700">{ringkasan.persen}% ({ringkasan.selesai}/{goalsData.length})</p>
          </div>
        </div>
      </div>

      <div className="flex justify-between items-center flex-wrap gap-2">
        <h2 className="text-lg font-bold text-gray-800 flex items-center gap-1"><Target size={20}/> Kelola Goals ({goalsList.length})</h2>
        <button className="btn btn-primary btn-sm flex items-center gap-1" onClick={handleBukaForm}><Plus size={16}/> Tambah Goal</button>
      </div>

      {showForm && (
        <div className="card bg-white shadow border border-stone-300">
          <div className="card-body p-4 space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-gray-800 flex items-center gap-1">{editingId ? <><Pencil size={16}/> Edit Goal</> : <><Plus size={16}/> Tambah Goal Baru</>}</h3>
              <button className="btn btn-ghost btn-xs text-gray-500" onClick={() => { setShowForm(false); setEditingId(null); }}><X size={16}/></button>
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 mb-1 block">Nama Goal *</label>
              <input type="text" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="Misal: Dana Darurat" value={formData.nama} onChange={(e) => setFormData({ ...formData, nama: e.target.value })} autoFocus />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 mb-1 block">Target (Rp) *</label>
              <input type="number" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="2000000" value={formData.target} onChange={(e) => setFormData({ ...formData, target: e.target.value })} />
              {formData.target && <p className="text-xs text-gray-500 mt-1">= {formatRupiah(formData.target)}</p>}
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 mb-1 block">Dompet Tabungan (Goals) *</label>
              <select className="select select-bordered select-sm w-full text-gray-800 bg-white" value={formData.walletId} onChange={(e) => setFormData({ ...formData, walletId: e.target.value })}>
                <option value="">-- Pilih Dompet Tabungan --</option>
                {dompetTarget.map((d) => <option key={d.id} value={d.id}>{d.nama}</option>)}
              </select>
              <p className="text-[10px] text-gray-500 mt-1">
                {dompetTarget.length === 0
                  ? "Belum ada dompet tabungan. Buat dulu di tab Kelola Dompet (tipe Target/Tabungan)."
                  : "Uang yang ditabung ke dompet ini menambah progress goal."}
              </p>
            </div>

            {errorMsg && <div className="alert alert-error py-2 text-xs flex items-center gap-1"><AlertTriangle size={14}/> {errorMsg}</div>}

            <div className="flex gap-2">
              <button className="btn btn-primary btn-sm flex-1 flex items-center justify-center gap-1" onClick={handleSimpan}>{editingId ? <><Save size={14}/> Simpan</> : <><Plus size={14}/> Tambah</>}</button>
              <button className="btn btn-ghost btn-sm text-gray-700" onClick={() => { setShowForm(false); setEditingId(null); }}>Batal</button>
            </div>
          </div>
        </div>
      )}

      {goalsData.length === 0 ? (
        <div className="card bg-white shadow border border-dashed border-gray-300">
          <div className="card-body p-8 text-center text-gray-400">
            <Target size={40} className="mx-auto mb-2 opacity-50" />
            <p className="text-sm">Belum ada goals. Klik &quot;+ Tambah Goal&quot; untuk mulai.</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {goalsData.map((goal) => (
            <div key={goal.id} className={`card shadow border ${goal.persen >= 100 ? "bg-green-50 border-green-300" : "bg-white border-gray-200"}`}>
              <div className="card-body p-4">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1">
                    <h4 className="text-base font-bold text-gray-800 flex items-center gap-1">
                      {goal.persen >= 100 && <CheckCircle2 size={16} className="text-green-600"/>} {goal.nama}
                    </h4>
                    <p className="text-xs text-gray-500 mt-0.5">Sumber: {getWalletNama(goal.walletId)}</p>
                  </div>
                  <div className="flex gap-1">
                    <button className="btn btn-ghost btn-xs text-gray-500" onClick={() => handleBukaEdit(goal)}><Pencil size={14}/></button>
                    <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={() => setConfirmHapus(goal.id)}><Trash2 size={14}/></button>
                  </div>
                </div>
                <progress className={`progress w-full h-3 ${getProgressColor(goal.persen)}`} value={goal.persen} max="100" />
                <div className="flex justify-between text-xs mt-2">
                  <span className="text-gray-600">{formatRupiah(goal.saldo)}</span>
                  <span className="font-semibold text-gray-700">{goal.persen}% dari {formatRupiah(goal.target)}</span>
                </div>
                {goal.persen < 100 && <p className="text-xs text-gray-500 mt-1">Kurang: {formatRupiah(goal.target - goal.saldo)}</p>}
              </div>
            </div>
          ))}
        </div>
      )}

      {confirmHapus && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="card bg-white shadow-xl w-full max-w-md">
            <div className="card-body p-4">
              <h3 className="text-base font-bold text-gray-800 mb-2 flex items-center gap-1"><Trash2 size={16}/> Hapus Goal?</h3>
              <p className="text-sm text-gray-600 mb-3">Yakin mau hapus goal ini? Progress yang udah terkumpul tetap tersimpan di wallet.</p>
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
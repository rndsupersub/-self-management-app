// components/GoalsManager.js
"use client";

import { useMemo, useState } from "react";
import { DEFAULT_GOALS, DEFAULT_DOMPET, generateId, formatRupiah, formatTanggalRencana, hitungProgressGoal, hitungSisaBulanTenggat, dompetDiizinkanGoal } from "@/lib/keuanganData";
import { Target, Wallet, PieChart, Pencil, Trash2, Plus, Save, X, AlertTriangle, CheckCircle2 } from "lucide-react";

export default function GoalsManager({ goalsList = DEFAULT_GOALS, dompetList = DEFAULT_DOMPET, keuanganTransaksi = {}, onUpdateGoalsList, onUpdateDompetList }) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [confirmHapus, setConfirmHapus] = useState(null);
  const [formData, setFormData] = useState({ nama: "", target: "", tenggat: "", rutinBulanan: false, dompetBoleh: [] });
  const dompetSpending = useMemo(() => (Array.isArray(dompetList) ? dompetList : []).filter((d) => d && d.tipe === "spending"), [dompetList]);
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

  const handleBukaForm = () => {
    setFormData({ nama: "", target: "", tenggat: "", rutinBulanan: false, dompetBoleh: [] });
    setEditingId(null); setErrorMsg(""); setShowForm(true);
  };

  const handleBukaEdit = (goal) => {
    // Goal yang sudah punya pengaturan (termasuk kosong) memakai isi tersimpan.
    // Goal lama tanpa field dompetBoleh menampilkan aturan otomatis yang berlaku.
    const dompetBoleh = Array.isArray(goal.dompetBoleh)
      ? goal.dompetBoleh.filter(Boolean)
      : dompetDiizinkanGoal(goal, dompetList).map((d) => d.id);
    setFormData({ nama: goal.nama, target: goal.target || "", tenggat: goal.tenggat || "", rutinBulanan: !!goal.rutinBulanan, dompetBoleh });
    setEditingId(goal.id); setErrorMsg(""); setShowForm(true);
  };

  // Dompet target dibuat otomatis: 1 goal = 1 dompet.
  const handleSimpan = () => {
    setErrorMsg("");
    const nama = formData.nama.trim();
    if (!nama) { setErrorMsg("Nama goal wajib diisi."); return; }
    const target = parseInt(formData.target);
    if (!target || target <= 0) { setErrorMsg("Target harus lebih dari 0."); return; }
    const dompetBoleh = (Array.isArray(formData.dompetBoleh) ? formData.dompetBoleh : []).filter((id) =>
      dompetSpending.some((d) => d.id === id)
    );

    const dompetAwal = Array.isArray(dompetList) ? dompetList : [];
    const dompetAda = (id) => dompetAwal.some((d) => d.id === id && d.tipe === "target");
    const buatDompet = (id) => ({
      id,
      nama,
      tipe: "target",
      periode: "alltime",
      budget: 0,
      warna: "teal",
    });

    if (editingId) {
      const lama = (goalsList || []).find((g) => g.id === editingId);
      let walletId = lama?.walletId;
      let dompetBaru;
      if (!walletId || !dompetAda(walletId)) {
        walletId = generateId("dompet");
        dompetBaru = [...dompetAwal, buatDompet(walletId)];
      } else {
        dompetBaru = dompetAwal.map((d) =>
          d.id === walletId ? { ...d, nama, tipe: "target" } : d
        );
      }
      // Selalu simpan dompetBoleh, termasuk kosong (= sengaja tidak boleh
      // dipakai dompet pengeluaran mana pun).
      const newGoal = { id: editingId, nama, target, tenggat: formData.tenggat || "", walletId, rutinBulanan: !!formData.rutinBulanan, dompetBoleh };
      const updated = (goalsList || []).map((g) => (g.id === editingId ? newGoal : g));
      if (onUpdateDompetList) onUpdateDompetList(dompetBaru);
      onUpdateGoalsList(updated);
    } else {
      const walletId = generateId("dompet");
      const newGoal = { id: generateId("goal"), nama, target, tenggat: formData.tenggat || "", walletId, rutinBulanan: !!formData.rutinBulanan, dompetBoleh };
      if (onUpdateDompetList) onUpdateDompetList([...dompetAwal, buatDompet(walletId)]);
      onUpdateGoalsList([...(goalsList || []), newGoal]);
    }
    setShowForm(false); setEditingId(null);
  };

  // Hapus goal sekaligus dompet target pasangannya.
  const handleHapus = (id) => {
    const goal = (goalsList || []).find((g) => g.id === id);
    const goalsBaru = (goalsList || []).filter((g) => g.id !== id);
    onUpdateGoalsList(goalsBaru);
    if (goal?.walletId && onUpdateDompetList) {
      const masihDipakai = goalsBaru.some((g) => g.walletId === goal.walletId);
      if (!masihDipakai) {
        onUpdateDompetList((dompetList || []).filter((d) => d.id !== goal.walletId));
      }
    }
    setConfirmHapus(null);
  };
  const getWalletNama = (walletId) => dompetList.find((d) => d.id === walletId)?.nama || walletId;
  const labelBolehDipakai = (goal) => {
    const daftar = dompetDiizinkanGoal(goal, dompetList);
    return daftar.length > 0 ? daftar.map((d) => d.nama).join(", ") : "tidak boleh dipakai";
  };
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
              <label className="text-xs font-semibold text-gray-600 mb-1 block">{formData.rutinBulanan ? "Target per Bulan (Rp) *" : "Target (Rp) *"}</label>
              <input type="number" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="2000000" value={formData.target} onChange={(e) => setFormData({ ...formData, target: e.target.value })} />
              {formData.target && <p className="text-xs text-gray-500 mt-1">= {formatRupiah(formData.target)}</p>}
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 mb-1 block">Tenggat (opsional)</label>
              <input type="date" className="input input-bordered input-sm w-full text-gray-800 bg-white" value={formData.tenggat} onChange={(e) => setFormData({ ...formData, tenggat: e.target.value })} />
              <p className="text-[10px] text-gray-500 mt-1">Kosongkan kalau tanpa batas waktu. Kalau diisi, tampil sisa bulan dan saran tabungan per bulan.</p>
            </div>

            <label className="flex items-start gap-2 cursor-pointer">
              <input type="checkbox" className="checkbox checkbox-sm mt-0.5" checked={!!formData.rutinBulanan} onChange={(e) => setFormData({ ...formData, rutinBulanan: e.target.checked })} />
              <span className="text-xs text-gray-600">
                <strong>Dana rutin bulanan</strong> — target diisi ulang tiap bulan (contoh: Service Motor). Sisa yang belum dipakai ikut dihitung bulan berikutnya.
              </span>
            </label>

            <div>
              <label className="text-xs font-semibold text-gray-600 mb-1 block">Boleh dipakai untuk</label>
              <div className="flex flex-wrap gap-1">
                {dompetSpending.map((d) => (
                  <button
                    type="button"
                    key={d.id}
                    className={`btn btn-xs ${formData.dompetBoleh.includes(d.id) ? "btn-primary" : "btn-outline"}`}
                    onClick={() =>
                      setFormData((f) => ({
                        ...f,
                        dompetBoleh: f.dompetBoleh.includes(d.id)
                          ? f.dompetBoleh.filter((x) => x !== d.id)
                          : [...f.dompetBoleh, d.id],
                      }))
                    }
                  >
                    {d.nama}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-gray-500 mt-1">
                Dompet pengeluaran yang boleh memakai uang tabungan goal ini. Kalau tidak ada yang dipilih, uang goal ini tidak boleh dipakai lewat dompet pengeluaran mana pun. Goal lama yang belum pernah diatur memakai aturan otomatis dari nama goal: Dana Darurat → dompet Darurat/Tak Terduga, Tabungan Umum → semua dompet pengeluaran, lainnya → tidak boleh.
              </p>
            </div>

            <p className="text-[10px] text-gray-500">
              Dompet tabungan dibuat otomatis untuk goal ini (1 goal = 1 dompet). Uang yang ditabung ke dompet tersebut menambah progress goal.
            </p>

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
                    <p className="text-xs text-gray-500 mt-0.5">Sumber: {getWalletNama(goal.walletId)}{goal.rutinBulanan ? " • Rutin bulanan" : " • Sekali jalan"}</p>
                    <p className="text-[10px] text-gray-500">Boleh dipakai untuk: {labelBolehDipakai(goal)}</p>
                  </div>
                  <div className="flex gap-1">
                    <button className="btn btn-ghost btn-xs text-gray-500" onClick={() => handleBukaEdit(goal)}><Pencil size={14}/></button>
                    <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={() => setConfirmHapus(goal.id)}><Trash2 size={14}/></button>
                  </div>
                </div>
                <progress className={`progress w-full h-3 ${getProgressColor(goal.persen)}`} value={goal.persen} max="100" />
                <div className="flex justify-between text-xs mt-2">
                  <span className="text-gray-600">{formatRupiah(goal.saldo)}</span>
                  <span className="font-semibold text-gray-700">{goal.persen}% dari {formatRupiah(goal.target)}{goal.rutinBulanan ? "/bulan" : ""}</span>
                </div>
                {goal.persen < 100 && <p className="text-xs text-gray-500 mt-1">Kurang: {formatRupiah(goal.target - goal.saldo)}</p>}
                {goal.tenggat && (() => {
                  const sisaBulan = hitungSisaBulanTenggat(goal.tenggat);
                  const sisaDana = Math.max((goal.target || 0) - (goal.saldo || 0), 0);
                  return (
                    <p className="text-xs text-gray-500 mt-1">
                      Tenggat {formatTanggalRencana(goal.tenggat)}
                      {sisaBulan > 0
                        ? ` · ${sisaBulan} bulan lagi · perlu ${formatRupiah(Math.ceil(sisaDana / sisaBulan))}/bulan`
                        : " · sudah lewat"}
                    </p>
                  );
                })()}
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
              <p className="text-sm text-gray-600 mb-3">Yakin mau hapus goal ini? Dompet target pasangannya juga ikut dihapus. Transaksi lama tetap tersimpan.</p>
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

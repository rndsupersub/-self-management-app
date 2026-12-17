// components/KalenderMembaca.js
"use client";

import { useMemo, useState } from "react";
import { HOLIDAYS } from "@/lib/holidays";
import {
  cariSegmen,
  formatTanggal,
  getBagianIdsEntri,
  getSegmenSelesai,
  getJuzListDari,
  getSuratListDari,
} from "@/lib/hafalanData";
import {
  BookOpen, Calendar, Target, Pin, Trash2, Pencil, Library, FileText,
  CheckCircle2, Clock, MessageSquare, AlertTriangle, Save, Plus, X,
} from "lucide-react";

const localDate = (date = new Date()) => {
  const tahun = date.getFullYear();
  const bulan = String(date.getMonth() + 1).padStart(2, "0");
  const hari = String(date.getDate()).padStart(2, "0");
  return `${tahun}-${bulan}-${hari}`;
};

export default function KalenderMembaca({
  hafalanMembaca = {},
  hafalanSuratSelesai = {},
  targetMingguan = 7,
  juzAktif = "juz_1",
  activities = null,
  onUpdateMembaca,
}) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    juzId: juzAktif,
    mulaiSuratId: "",
    jumlah: 1,
    bagianIds: [],
    sudah: true,
    catatan: "",
  });
  const [errorMsg, setErrorMsg] = useState("");

  const allJuz = getJuzListDari(activities);
  const suratDari = (idJuz) => getSuratListDari(activities, idJuz);
  const cariDi = (id) =>
    allJuz.flatMap((j) => j.children || []).find((s) => s.id === id) || cariSegmen(id);
  const selesaiSet = useMemo(
    () => getSegmenSelesai(hafalanMembaca, hafalanSuratSelesai),
    [hafalanMembaca, hafalanSuratSelesai]
  );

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
      days.push({
        day: d,
        date: `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      });
    }
    return days;
  };

  const nextMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  const prevMonth = () => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  const nextYear = () => setCurrentMonth(new Date(currentMonth.getFullYear() + 1, currentMonth.getMonth(), 1));
  const prevYear = () => setCurrentMonth(new Date(currentMonth.getFullYear() - 1, currentMonth.getMonth(), 1));
  const goToToday = () => {
    const now = new Date();
    setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(localDate(now));
  };
  const handleMonthChange = (e) => setCurrentMonth(new Date(currentMonth.getFullYear(), parseInt(e.target.value), 1));
  const handleYearChange = (e) => setCurrentMonth(new Date(parseInt(e.target.value), currentMonth.getMonth(), 1));

  const pilihMulaiBerikutnya = (juzId) => {
    const list = suratDari(juzId);
    return (list.find((s) => !selesaiSet.has(s.id)) || list[0])?.id || "";
  };

  const isiFormDari = (entry, juzId = juzAktif) => {
    const ids = getBagianIdsEntri(entry);
    const pertama = ids[0] || "";
    const info = cariDi(pertama);
    const juz = info?.juzId || entry?.juzId || juzId;
    setFormData({
      juzId: juz,
      mulaiSuratId: pertama || pilihMulaiBerikutnya(juz),
      jumlah: Math.max(1, ids.length || 1),
      bagianIds: ids,
      sudah: entry ? entry.sudah !== false : true,
      catatan: entry?.catatan || "",
    });
  };

  const handleDateClick = (date) => {
    if (date === selectedDate) {
      setSelectedDate(null);
      setShowForm(false);
      return;
    }
    setSelectedDate(date);
    setShowForm(true);
    setErrorMsg("");
    isiFormDari(hafalanMembaca[date], juzAktif);
  };

  const suratListForm = suratDari(formData.juzId);
  const mulaiIndex = Math.max(0, suratListForm.findIndex((s) => s.id === formData.mulaiSuratId));
  const maksBagian = Math.max(0, suratListForm.length - mulaiIndex);
  const jumlahDiminta = Math.max(0, parseInt(formData.jumlah, 10) || 0);
  const jumlahAkhir = Math.min(jumlahDiminta, maksBagian);
  // Entry lama bisa punya bagian tidak berurutan setelah satu bagian dihapus.
  // Kalau daftar eksplisit masih ada, pakai itu; jangan rekonstruksi dari
  // mulai + jumlah karena bisa memunculkan lagi bagian yang sudah dihapus.
  const bagianEksplisit = (Array.isArray(formData.bagianIds) ? formData.bagianIds : [])
    .map((id) => suratListForm.find((s) => s.id === id))
    .filter(Boolean);
  const bagianBaru = bagianEksplisit.length > 0
    ? bagianEksplisit
    : suratListForm.slice(mulaiIndex, mulaiIndex + jumlahAkhir);
  const labelAwal = cariDi(bagianBaru[0]?.id)?.label || "-";
  const labelAkhir = cariDi(bagianBaru[bagianBaru.length - 1]?.id)?.label || "-";

  const handleSimpan = () => {
    setErrorMsg("");
    if (!selectedDate) return;
    if (!formData.mulaiSuratId) {
      setErrorMsg("Pilih bagian awal dulu.");
      return;
    }
    if (bagianBaru.length < 1) {
      setErrorMsg("Jumlah bagian minimal 1.");
      return;
    }

    const ids = bagianBaru.map((s) => s.id);
    const info = cariDi(ids[0]);
    const entry = {
      ...(hafalanMembaca[selectedDate] || {}),
      juzId: info?.juzId || formData.juzId,
      bagianIds: ids,
      jumlahBagian: ids.length,
      mulaiSuratId: ids[0],
      selesaiSuratId: ids[ids.length - 1],
      sudah: formData.sudah,
      catatan: (formData.catatan || "").trim(),
      updatedAt: new Date().toISOString(),
    };

    onUpdateMembaca({ ...hafalanMembaca, [selectedDate]: entry });
    setShowForm(false);
  };

  const handleHapusBagian = (suratId) => {
    if (!selectedDate) return;
    const entry = hafalanMembaca[selectedDate];
    if (!entry) return;
    const ids = getBagianIdsEntri(entry).filter((id) => id !== suratId);
    if (ids.length === 0) {
      handleHapus();
      return;
    }
    const updated = { ...hafalanMembaca };
    updated[selectedDate] = {
      ...entry,
      bagianIds: ids,
      jumlahBagian: ids.length,
      mulaiSuratId: ids[0],
      selesaiSuratId: ids[ids.length - 1],
      updatedAt: new Date().toISOString(),
    };
    onUpdateMembaca(updated);
    isiFormDari(updated[selectedDate], formData.juzId);
  };

  const handleHapus = () => {
    if (!selectedDate) return;
    if (!confirm("Hapus hafalan di tanggal ini?")) return;
    const updated = { ...hafalanMembaca };
    delete updated[selectedDate];
    onUpdateMembaca(updated);
    setShowForm(false);
    setSelectedDate(null);
  };

  const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const monthNames = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const currentYear = new Date().getFullYear();
  const years = [];
  for (let y = currentYear - 1; y <= currentYear + 5; y++) years.push(y);
  const todayStr = localDate();

  const selectedEntry = selectedDate ? hafalanMembaca[selectedDate] : null;
  const selectedIds = getBagianIdsEntri(selectedEntry);
  const getSuratLabel = (suratId) => cariDi(suratId)?.label || suratId;

  return (
    <div className="space-y-4">
      <div className="alert alert-info py-2 text-xs flex items-center gap-2">
        <Target size={16} />
        <span>
          Target: <strong>{targetMingguan} bagian/minggu</strong> (1 bagian = satu potongan; umumnya 5 ayat).
          Bisa lebih banyak, lebih sedikit, atau kosong — yang penting tetap tercatat.
        </span>
      </div>

      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          <div className="flex flex-wrap justify-center sm:justify-between items-center gap-1.5 sm:gap-2 mb-4">
            <div className="flex items-center gap-1">
              <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={prevYear} title="Tahun sebelumnya">«</button>
              <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={prevMonth} title="Bulan sebelumnya">‹</button>
            </div>
            <div className="flex items-center gap-2">
              <select className="select select-bordered select-sm select-auto text-gray-800 bg-white" value={currentMonth.getMonth()} onChange={handleMonthChange}>
                {monthNames.map((name, idx) => <option key={idx} value={idx}>{name}</option>)}
              </select>
              <select className="select select-bordered select-sm select-auto text-gray-800 bg-white" value={currentMonth.getFullYear()} onChange={handleYearChange}>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-1">
              <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={nextMonth} title="Bulan berikutnya">›</button>
              <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={nextYear} title="Tahun berikutnya">»</button>
            </div>
          </div>

          <div className="flex justify-center mb-3">
            <button className="btn btn-outline btn-xs text-gray-700" onClick={goToToday}><Calendar size={14} className="mr-1"/> Hari Ini</button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1">
            {dayNames.map((day) => <div key={day} className="text-center text-xs font-bold text-gray-600 bg-gray-100 py-2 rounded">{day}</div>)}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {generateCalendar().map((item, idx) => {
              if (!item) return <div key={idx} className="aspect-square" />;
              const isSelected = item.date === selectedDate;
              const isToday = item.date === todayStr;
              const jumlahHari = getBagianIdsEntri(hafalanMembaca[item.date]).length;
              const holiday = HOLIDAYS[item.date];
              const isHolidayDate = !!holiday;

              let boxClass = "bg-white text-gray-800 border-gray-200 hover:bg-gray-100";
              if (isToday && !isSelected && !isHolidayDate) boxClass = "bg-yellow-50 text-gray-900 border-yellow-300 font-bold";
              if (isHolidayDate && !isSelected) boxClass = "bg-error text-white border-error font-bold";
              if (isSelected) boxClass = "bg-stone-200 text-stone-900 border-2 border-stone-800 font-bold ring-1 ring-stone-300";

              return (
                <button key={item.date} className={`aspect-square rounded border ${boxClass} relative transition text-sm`} onClick={() => handleDateClick(item.date)} title={holiday || ""}>
                  <span className="absolute top-1 left-2">{item.day}</span>
                  {jumlahHari > 0 && (
                    <span className={`absolute bottom-1 right-1 min-w-4 rounded-full px-1 text-center text-[9px] font-bold text-white ${hafalanMembaca[item.date]?.sudah === false ? "bg-orange-500" : "bg-green-500"}`}>
                      {jumlahHari}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-3 mt-4 text-xs text-gray-600">
            <div className="flex items-center gap-1"><span className="w-4 h-4 rounded bg-error border border-error" /><span>Libur Nasional</span></div>
            <div className="flex items-center gap-1"><span className="w-4 h-4 rounded bg-yellow-50 border border-yellow-300" /><span>Hari Ini</span></div>
            <div className="flex items-center gap-1"><span className="w-4 h-4 rounded bg-stone-200 border-2 border-stone-800" /><span>Tanggal Dipilih</span></div>
            <div className="flex items-center gap-1"><span className="w-4 h-4 rounded-full bg-green-500" /><span>Bagian sudah</span></div>
            <div className="flex items-center gap-1"><span className="w-4 h-4 rounded-full bg-orange-500" /><span>Belum selesai</span></div>
          </div>
        </div>
      </div>

      {selectedDate && (
        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-4">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-base font-bold text-gray-800 flex items-center gap-1"><Pin size={16}/> {formatTanggal(selectedDate)}</h3>
              {selectedEntry && <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={handleHapus}><Trash2 size={14} className="mr-1"/> Hapus hari ini</button>}
            </div>

            {selectedEntry && (
              <div className="mb-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-stone-800">
                    {selectedIds.length} bagian tercatat
                  </p>
                  <span className={`badge badge-sm ${selectedEntry.sudah === false ? "badge-warning" : "badge-success"}`}>
                    {selectedEntry.sudah === false ? "Belum selesai" : "Sudah hafal"}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {selectedIds.map((id) => (
                    <span key={id} className="inline-flex items-center gap-1 rounded-full border border-stone-300 bg-white px-2 py-0.5 text-[10px] text-stone-700">
                      {getSuratLabel(id)}
                      <button className="text-stone-400 hover:text-error" onClick={() => handleHapusBagian(id)} title="Hapus bagian ini"><X size={10} /></button>
                    </span>
                  ))}
                </div>
                {selectedEntry.catatan && <p className="mt-2 whitespace-pre-wrap text-xs text-gray-600">{selectedEntry.catatan}</p>}
              </div>
            )}

            {showForm && (
              <div className="bg-stone-100 rounded p-3 space-y-3 border border-stone-200">
                <p className="text-xs font-semibold text-stone-700 flex items-center gap-1">
                  <Pencil size={14}/> {selectedEntry ? "Ubah hafalan hari ini" : "Input hafalan"}
                </p>

                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block flex items-center gap-1"><Library size={14}/> Juz</label>
                  <select
                    className="select select-bordered select-sm w-full text-gray-800 bg-white"
                    value={formData.juzId}
                    onChange={(e) => {
                      const juzId = e.target.value;
                      setFormData({ ...formData, juzId, mulaiSuratId: pilihMulaiBerikutnya(juzId), bagianIds: [] });
                      setErrorMsg("");
                    }}
                  >
                    {allJuz.map((juz) => <option key={juz.id} value={juz.id}>{juz.label}</option>)}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block flex items-center gap-1"><BookOpen size={14}/> Mulai dari bagian</label>
                  <select
                    className="select select-bordered select-sm w-full text-gray-800 bg-white"
                    value={formData.mulaiSuratId}
                    onChange={(e) => { setFormData({ ...formData, mulaiSuratId: e.target.value, bagianIds: [] }); setErrorMsg(""); }}
                  >
                    {suratListForm.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label} {selesaiSet.has(s.id) ? "✓" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block flex items-center gap-1"><FileText size={14}/> Jumlah bagian hari ini</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      className="input input-bordered input-sm w-28 text-gray-800 bg-white"
                      value={formData.jumlah}
                      onChange={(e) => setFormData({ ...formData, jumlah: e.target.value, bagianIds: [] })}
                    />
                    <span className="text-xs text-gray-500">bagian (1 bagian = satu potongan; umumnya 5 ayat)</span>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    {bagianBaru.length > 0
                      ? `${labelAwal}${bagianBaru.length > 1 ? ` → ${labelAkhir}` : ""} · ${bagianBaru.length} bagian`
                      : "Pilih bagian awal dulu."}
                  </p>
                  {jumlahDiminta > maksBagian && (
                    <p className="mt-1 text-[11px] text-amber-700">
                      Juz ini cuma sisa {maksBagian} bagian. Simpan dulu, lalu tambah dari juz berikutnya kalau perlu.
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block flex items-center gap-1"><CheckCircle2 size={14}/> Status</label>
                  <div className="flex gap-2">
                    <button className={`btn btn-xs flex-1 ${formData.sudah ? "btn-success" : "btn-outline"}`} onClick={() => setFormData({ ...formData, sudah: true })}><CheckCircle2 size={14} className="mr-1"/> Sudah hafal</button>
                    <button className={`btn btn-xs flex-1 ${!formData.sudah ? "btn-warning" : "btn-outline"}`} onClick={() => setFormData({ ...formData, sudah: false })}><Clock size={14} className="mr-1"/> Belum selesai</button>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block flex items-center gap-1"><MessageSquare size={14}/> Catatan</label>
                  <textarea className="textarea textarea-bordered w-full text-sm text-gray-800 bg-white" rows="2" placeholder="Catatan (opsional)..." value={formData.catatan} onChange={(e) => setFormData({ ...formData, catatan: e.target.value })} />
                </div>

                {errorMsg && <div className="alert alert-error py-2 text-xs flex items-center gap-1"><AlertTriangle size={14}/> {errorMsg}</div>}

                <div className="flex gap-2">
                  <button className="btn btn-primary btn-sm flex-1" onClick={handleSimpan}><Save size={16} className="mr-1"/> Simpan</button>
                  <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={() => setShowForm(false)}>Batal</button>
                </div>
              </div>
            )}

            {!showForm && !selectedEntry && (
              <div className="text-center py-6 text-gray-400">
                <BookOpen size={32} className="mx-auto mb-2 opacity-50" />
                <p className="text-sm">Belum ada hafalan di tanggal ini.</p>
                <button className="btn btn-outline btn-sm mt-3 text-gray-700" onClick={() => { setShowForm(true); isiFormDari(null, juzAktif); }}>
                  <Plus size={16} className="mr-1"/> Input Hafalan
                </button>
              </div>
            )}

            {!showForm && selectedEntry && (
              <button className="btn btn-outline btn-sm text-gray-700 mt-2" onClick={() => { setShowForm(true); isiFormDari(selectedEntry, formData.juzId); }}>
                <Pencil size={14} className="mr-1"/> Edit jumlah / status
              </button>
            )}
          </div>
        </div>
      )}

      {!selectedDate && (
        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-8 text-center text-gray-400">
            <Calendar size={40} className="mx-auto mb-2 opacity-50" />
            <p className="text-sm">Klik salah satu tanggal di kalender untuk input hafalan.</p>
          </div>
        </div>
      )}
    </div>
  );
}

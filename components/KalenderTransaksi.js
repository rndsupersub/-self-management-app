// components/KalenderTransaksi.js
"use client";

import { useState, useMemo } from "react";
import { DEFAULT_DOMPET, DEFAULT_KATEGORI, formatRupiah, formatTanggal, generateId, getTanggalHariIni, deriveWalletId, normalisasiTrx, ARAH_UANG, daftarKategori, cekPakaiTabungan } from "@/lib/keuanganData";
import { HOLIDAYS } from "@/lib/holidays";
import { Wallet, ArrowUpRight, Landmark, HeartHandshake, Calendar, Info, Pencil, Plus, Trash2, MessageSquare, Banknote, AlertTriangle, Save } from "lucide-react";

export default function KalenderTransaksi({
  keuanganTransaksi = {},
  dompetList = DEFAULT_DOMPET,
  kategoriList = DEFAULT_KATEGORI,
  onSimpanTransaksi,
}) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(getTanggalHariIni());
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingTanggal, setEditingTanggal] = useState(null);

  const [formData, setFormData] = useState({ jenis: "keluar", kategori: "", dompet: "", dompetKeluar: "", nominal: "", metode: "Cash", catatan: "" });
  const [errorMsg, setErrorMsg] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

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
  const goToToday = () => {
    const now = new Date();
    const tanggal = getTanggalHariIni();
    setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    pilihTanggal(tanggal);
  };
  const handleMonthChange = (e) => setCurrentMonth(new Date(currentMonth.getFullYear(), parseInt(e.target.value), 1));
  const handleYearChange = (e) => setCurrentMonth(new Date(parseInt(e.target.value), currentMonth.getMonth(), 1));

  const transaksiHariIni = useMemo(
    () => (keuanganTransaksi[selectedDate] || []).map(normalisasiTrx),
    [keuanganTransaksi, selectedDate]
  );

  const getWalletId = (jenis, kategoriId) =>
    deriveWalletId(kategoriList, jenis, kategoriId, dompetList);

  // Dompet yang cocok untuk tiap jenis transaksi diambil dari ARAH_UANG:
  // - masuk → dompet pemasukan
  // - tabungan & pakai_tabungan → dompet target/goals
  // - keluar/sedekah → dompet spending
  // Tiap jenis hanya menampilkan dompet yang sesuai, supaya tidak salah pilih.
  const dompetUntukJenis = (jenis) => {
    const daftar = Array.isArray(dompetList) ? dompetList.filter(Boolean) : [];
    const tipe = ARAH_UANG[jenis]?.tipeDompet || "spending";
    return daftar.filter((d) => d.tipe === tipe);
  };

  const dompetAwal = (jenis, kategoriId, walletId) => {
    const daftar = dompetUntukJenis(jenis);
    if (walletId && daftar.some((d) => d.id === walletId)) return walletId;
    const turunan = getWalletId(jenis, kategoriId);
    if (turunan && daftar.some((d) => d.id === turunan)) return turunan;
    return daftar[0]?.id || "";
  };

  const dompetSpending = (Array.isArray(dompetList) ? dompetList : []).filter((d) => d && d.tipe === "spending");
  // "Dompet Pengeluaran" untuk Pakai Tabungan dipilih langsung oleh user.
  // Jangan ditebak dari kategori supaya budget dompet lain tidak terpotong diam-diam.
  const dompetKeluarAwal = (walletId) =>
    walletId && dompetSpending.some((d) => d.id === walletId) ? walletId : "";
  const handleBukaForm = () => { setFormData({ jenis: "keluar", kategori: "", dompet: dompetAwal("keluar"), dompetKeluar: "", nominal: "", metode: "Cash", catatan: "" }); setEditingId(null); setEditingTanggal(null); setErrorMsg(""); setShowForm(true); };
  const handleBukaEdit = (trx) => {
    if (!trx?.id) {
      alert("Transaksi lama ini belum punya ID. Hapus lalu input ulang sebagai transaksi baru.");
      return;
    }
    setFormData({ jenis: trx.jenis, kategori: trx.kategoriId || "", dompet: dompetAwal(trx.jenis, trx.kategoriId, trx.walletId), dompetKeluar: dompetKeluarAwal(trx.dompetKeluar), nominal: trx.nominal || "", metode: trx.metode || "Cash", catatan: trx.catatan || "" });
    setEditingId(trx.id); setEditingTanggal(selectedDate); setErrorMsg(""); setShowForm(true);
  };

  // Ganti jenis: kategori dan dompet ikut disesuaikan, supaya tidak ada
  // kombinasi lama yang tidak cocok dengan jenis baru.
  const gantiJenis = (jenis) => {
    setFormData((lama) => ({
      ...lama,
      jenis,
      kategori: "",
      dompet: dompetAwal(jenis),
      dompetKeluar: "",
    }));
  };

  const pilihTanggal = (date) => {
    setSelectedDate(date);
    // Edit terikat ke tanggal asal. Kalau user pindah tanggal, tutup form
    // supaya transaksi tidak tersimpan dobel di tanggal baru.
    if (editingId) {
      setShowForm(false);
      setEditingId(null);
      setEditingTanggal(null);
      setErrorMsg("");
    }
  };

  // Simpan dikirim sebagai AKSI (tambah/edit/hapus), bukan peta penuh.
  // Halaman yang menerapkannya ke data terbaru server, jadi edit/hapus
  // nggak bisa ketimpa tulisan lain yang telat.
  const handleSimpan = async () => {
    setErrorMsg("");
    if (!formData.kategori) { setErrorMsg("Pilih kategori dulu."); return; }
    // Kategori bisa saja sudah dihapus dari setting. Jangan biarkan walletId
    // lama tertimpa kosong hanya karena id kategori lama masih tersimpan.
    const kategoriValid = daftarKategori(kategoriList, formData.jenis).some((k) => k.id === formData.kategori);
    if (!kategoriValid) { setErrorMsg("Kategori ini sudah tidak ada. Pilih kategori lain dulu."); return; }
    const dompetPilihan = dompetUntukJenis(formData.jenis);
    if (dompetPilihan.length === 0) {
      setErrorMsg("Belum ada dompet untuk jenis ini. Buat dulu di tab Kelola Dompet.");
      return;
    }
    const dompetValid = dompetPilihan.some((d) => d.id === formData.dompet);
    if (!dompetValid) { setErrorMsg("Pilih dompet yang sesuai jenis transaksi dulu."); return; }
    // Pakai Tabungan wajib memilih dompet pengeluaran yang budgetnya terpakai.
    if (formData.jenis === "pakai_tabungan") {
      if (dompetSpending.length === 0) { setErrorMsg("Belum ada dompet pengeluaran. Buat dulu di tab Kelola Dompet."); return; }
      if (!dompetKeluarAwal(formData.dompetKeluar)) { setErrorMsg("Pilih dompet pengeluaran dulu."); return; }
    }
    const nominal = parseInt(formData.nominal);
    if (!nominal || nominal <= 0) { setErrorMsg("Nominal harus lebih dari 0."); return; }
    const tanggalTransaksi = editingId ? (editingTanggal || selectedDate) : selectedDate;
    // Uang tabungan yang dipakai tidak boleh melebihi saldo dompetnya.
    if (formData.jenis === "pakai_tabungan") {
      const galatSaldo = cekPakaiTabungan({
        keuanganTransaksi,
        walletId: formData.dompet,
        nominal,
        tanggal: tanggalTransaksi,
        idAbaikan: editingId,
      });
      if (galatSaldo) { setErrorMsg(galatSaldo); return; }
    }
    if (menyimpan) return;

    // Dompet dipilih langsung oleh user. Ini yang dipakai dashboard dan
    // Kelola Dompet, jadi angkanya tidak lagi bergantung pada nama kategori.
    const walletId = formData.dompet;
    const sekarang = new Date().toISOString();
    const trx = { jenis: formData.jenis, kategoriId: formData.kategori, nominal, metode: formData.metode, catatan: formData.catatan, walletId, ...(formData.jenis === "pakai_tabungan" ? { dompetKeluar: formData.dompetKeluar } : {}), updatedAt: sekarang };
    if (editingId) {
      trx.id = editingId;
      // Transaksi otomatis yang nominalnya diubah manual tidak ditimpa lagi
      // saat sumber pemasukannya diedit.
      const trxLama = (keuanganTransaksi?.[editingTanggal || selectedDate] || []).find((t) => t.id === editingId);
      if (trxLama?.otomatis) trx.dieditManual = true;
    }
    else { trx.id = generateId("trx"); trx.createdAt = sekarang; }

    setMenyimpan(true);
    const ok = await onSimpanTransaksi?.({
      aksi: editingId ? "edit" : "tambah",
      // Edit selalu memakai tanggal saat transaksi dibuka. Kalau tidak,
      // pindah tanggal di kalender bisa membuat salinan di tanggal baru.
      tanggal: tanggalTransaksi,
      trx,
      id: editingId,
    });
    setMenyimpan(false);
    if (ok === false) return; // pesan gagal sudah ditampilkan halaman
    setShowForm(false); setEditingId(null); setEditingTanggal(null);
  };

  const handleHapus = async (id) => {
    if (!id) {
      alert("Transaksi lama ini tidak punya ID unik, jadi tidak bisa dihapus otomatis. Input ulang datanya lalu hapus yang lama lewat History/Sheets.");
      return;
    }
    if (!confirm("Hapus transaksi ini?")) return;
    if (menyimpan) return;
    setMenyimpan(true);
    await onSimpanTransaksi?.({ aksi: "hapus", tanggal: selectedDate, id });
    setMenyimpan(false);
  };

  const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const monthNames = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const currentYear = new Date().getFullYear();
  const years = []; for (let y = currentYear - 1; y <= currentYear + 5; y++) years.push(y);
  const todayStr = getTanggalHariIni();

  const getTransaksiByDate = (date) => (keuanganTransaksi[date] || []).map(normalisasiTrx);
  const getDotColor = (trxList) => {
    if (!trxList || trxList.length === 0) return null;
    if (trxList.some((t) => t.jenis === "masuk")) return "bg-green-500";
    if (trxList.some((t) => t.jenis === "keluar")) return "bg-error";
    if (trxList.some((t) => t.jenis === "tabungan")) return "bg-stone-600";
    if (trxList.some((t) => t.jenis === "pakai_tabungan")) return "bg-amber-600";
    if (trxList.some((t) => t.jenis === "sedekah")) return "bg-orange-500";
    return "bg-gray-400";
  };
  const getKategoriObj = (jenis, kategoriId) => daftarKategori(kategoriList, jenis).find((k) => k.id === kategoriId);
  const getDompetObj = (walletId) => (Array.isArray(dompetList) ? dompetList : []).find((d) => d.id === walletId);
  const getDompetNama = (trx) => {
    const langsung = getDompetObj(trx.walletId);
    if (langsung) return langsung.nama;
    const turunan = deriveWalletId(kategoriList, trx.jenis, trx.kategoriId, dompetList);
    return getDompetObj(turunan)?.nama || trx.walletId || "Dompet belum dipilih";
  };

  const jenisList = [
    { id: "masuk", label: "Masuk", icon: <Wallet size={14} className="mr-1"/> },
    { id: "keluar", label: "Keluar", icon: <ArrowUpRight size={14} className="mr-1"/> },
    { id: "tabungan", label: "Tabungan", icon: <Landmark size={14} className="mr-1"/> },
    { id: "pakai_tabungan", label: "Pakai Tabungan", icon: <Banknote size={14} className="mr-1"/> },
    { id: "sedekah", label: "Sedekah", icon: <HeartHandshake size={14} className="mr-1"/> },
  ];
  const getJenisLabel = (id) => jenisList.find((j) => j.id === id)?.label || id;
  const getJenisColor = (id) => {
    if (id === "masuk") return "text-green-700 bg-green-50 border-green-200";
    if (id === "keluar") return "text-error bg-red-50 border-red-200";
    if (id === "tabungan") return "text-stone-700 bg-stone-100 border-stone-200";
    if (id === "pakai_tabungan") return "text-amber-800 bg-amber-50 border-amber-200";
    if (id === "sedekah") return "text-orange-700 bg-orange-50 border-orange-200";
    return "text-gray-700 bg-gray-50 border-gray-200";
  };

  const totalHariIni = useMemo(() => {
    const total = { masuk: 0, keluar: 0, tabungan: 0, pakai_tabungan: 0, sedekah: 0 };
    transaksiHariIni.forEach((t) => { if (total[t.jenis] !== undefined) total[t.jenis] += parseInt(t.nominal) || 0; });
    return total;
  }, [transaksiHariIni]);

  const labelDompet =
    formData.jenis === "masuk"
      ? "Dompet Pemasukan"
      : formData.jenis === "tabungan"
        ? "Dompet Tujuan (Goals)"
        : formData.jenis === "pakai_tabungan"
          ? "Dompet Tabungan"
          : formData.jenis === "sedekah"
            ? "Dompet Sumber"
            : "Dompet Pengeluaran";
  const hintDompet =
    formData.jenis === "masuk"
      ? "Pilih sumber uang masuk: gaji harian, mingguan, bulanan, atau sumber lain."
      : formData.jenis === "tabungan"
        ? "Pilih goal yang mau ditambah: Dana Darurat, Kurban, Laptop, Emas, Rumah, dll."
        : formData.jenis === "pakai_tabungan"
          ? "Pilih dompet tabungan yang dipakai. Saldo dompet berkurang, cash tetap."
          : "Pilih dompet yang dipakai untuk transaksi ini.";

  return (
    <div className="space-y-4">
      <div className="alert alert-info py-2 text-xs flex items-center gap-2" data-html2canvas-ignore="true">
        <Info size={14} className="mr-1" /> Klik tanggal di kalender buat input / liat transaksi. Dot = ada transaksi.
      </div>

      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          <div className="flex flex-wrap justify-center sm:justify-between items-center gap-1.5 sm:gap-2 mb-4" data-html2canvas-ignore="true">
            <div className="flex items-center gap-1">
              <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={prevYear}>«</button>
              <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={prevMonth}>‹</button>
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
              <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={nextMonth}>›</button>
              <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={nextYear}>»</button>
            </div>
          </div>

          <div className="flex justify-center mb-3" data-html2canvas-ignore="true">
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
              const trxList = getTransaksiByDate(item.date);
              const dotColor = getDotColor(trxList);
              const holiday = HOLIDAYS[item.date];
              const isHolidayDate = !!holiday;

              let boxClass = "bg-white text-gray-800 border-gray-200 hover:bg-gray-100";
              if (isToday && !isSelected && !isHolidayDate) boxClass = "bg-yellow-50 text-gray-900 border-yellow-300 font-bold";
              if (isHolidayDate && !isSelected) boxClass = "bg-error text-white border-error font-bold";
              if (isSelected) boxClass = "bg-stone-200 text-stone-900 border-2 border-stone-800 font-bold ring-1 ring-stone-300";

              return (
                <button key={item.date} className={`aspect-square rounded border ${boxClass} relative transition text-sm`} onClick={() => pilihTanggal(item.date)} title={holiday || ""}>
                  <span className="absolute top-1 left-2">{item.day}</span>
                  {dotColor && <span className={`absolute bottom-1 right-1 w-2 h-2 rounded-full ${dotColor}`} />}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-3 mt-4 text-xs text-gray-600">
            <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500" /><span>Masuk</span></div>
            <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-error" /><span>Keluar</span></div>
            <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-stone-600" /><span>Tabungan</span></div>
            <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-600" /><span>Pakai Tabungan</span></div>
            <div className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500" /><span>Sedekah</span></div>
          </div>
        </div>
      </div>

      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          <div className="flex justify-between items-center mb-3 flex-wrap gap-2">
            <div>
              <h3 className="text-base font-bold text-gray-800 flex items-center gap-1"><Calendar size={16}/> {formatTanggal(selectedDate, "hari")}</h3>
              <p className="text-xs text-gray-500 flex flex-wrap items-center gap-1 mt-1">Total: <Wallet size={12}/> {formatRupiah(totalHariIni.masuk)} masuk • <ArrowUpRight size={12}/> {formatRupiah(totalHariIni.keluar)} keluar • <Landmark size={12}/> {formatRupiah(totalHariIni.tabungan)} tabungan • <Banknote size={12}/> {formatRupiah(totalHariIni.pakai_tabungan)} pakai tabungan • <HeartHandshake size={12}/> {formatRupiah(totalHariIni.sedekah)} sedekah</p>
            </div>
            {!showForm && (
              <button className="btn btn-primary btn-sm" onClick={handleBukaForm} data-html2canvas-ignore="true"><Plus size={16} className="mr-1"/> Tambah Transaksi</button>
            )}
          </div>

          {showForm && (
            <div className="bg-stone-100 rounded p-3 space-y-3 border border-stone-200 mb-3" data-html2canvas-ignore="true">
              <p className="text-xs font-semibold text-stone-700 flex items-center gap-1">{editingId ? <><Pencil size={14}/> Edit Transaksi</> : <><Plus size={14}/> Tambah Transaksi</>}</p>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Jenis</label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1">
                  {jenisList.map((j) => (
                    <button key={j.id} className={`btn btn-xs ${formData.jenis === j.id ? "btn-primary" : "btn-outline"}`} onClick={() => gantiJenis(j.id)}>{j.icon} {j.label}</button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">Kategori</label>
                  <select className="select select-bordered select-sm w-full text-gray-800 bg-white" value={formData.kategori} onChange={(e) => {
                    // Pilih dompet yang paling cocok dengan kategori, tapi user
                    // tetap bisa mengganti dompetnya sendiri di sebelah kanan.
                    // Untuk Pakai Tabungan, ganti kategori tidak mengubah dompet
                    // sumber (goal) maupun dompet pengeluaran yang sudah dipilih.
                    const kategoriId = e.target.value;
                    setFormData((lama) => {
                      if (lama.jenis === "pakai_tabungan") return { ...lama, kategori: kategoriId };
                      return { ...lama, kategori: kategoriId, dompet: dompetAwal(lama.jenis, kategoriId) };
                    });
                  }}>
                    <option value="">-- Pilih Kategori --</option>
                    {daftarKategori(kategoriList, formData.jenis).map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">{labelDompet}</label>
                  <select className="select select-bordered select-sm w-full text-gray-800 bg-white" value={formData.dompet} onChange={(e) => setFormData({ ...formData, dompet: e.target.value })}>
                    {dompetUntukJenis(formData.jenis).length === 0 && <option value="">Belum ada dompet — buat di tab Kelola Dompet</option>}
                    {dompetUntukJenis(formData.jenis).map((d) => (
                      <option key={d.id} value={d.id}>{d.nama}{d.tipe === "target" ? " (Goals)" : ""}</option>
                    ))}
                  </select>
                  <p className="text-[10px] text-gray-500 mt-1">{hintDompet}</p>
                </div>
              </div>
              {formData.jenis === "pakai_tabungan" && (
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">Dompet Pengeluaran</label>
                  <select className="select select-bordered select-sm w-full text-gray-800 bg-white" value={formData.dompetKeluar} onChange={(e) => setFormData({ ...formData, dompetKeluar: e.target.value })}>
                    {dompetSpending.length === 0 && <option value="">Belum ada dompet pengeluaran</option>}
                    {dompetSpending.length > 0 && <option value="">-- Pilih Dompet Pengeluaran --</option>}
                    {dompetSpending.map((d) => <option key={d.id} value={d.id}>{d.nama}</option>)}
                  </select>
                  <p className="text-[10px] text-gray-500 mt-1">Wajib dipilih. Budget dompet ini yang terpakai, dan harus termasuk &quot;Boleh dipakai untuk&quot; di goal pemilik tabungan.</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">Nominal (Rp)</label>
                  <input type="number" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="30000" value={formData.nominal} onChange={(e) => setFormData({ ...formData, nominal: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-600 mb-1 block">Metode</label>
                  <select className="select select-bordered select-sm w-full text-gray-800 bg-white" value={formData.metode} onChange={(e) => setFormData({ ...formData, metode: e.target.value })}>
                    <option value="Cash">Cash</option><option value="Transfer">Transfer</option><option value="E-Wallet">E-Wallet</option><option value="QRIS">QRIS</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Catatan</label>
                <input type="text" className="input input-bordered input-sm w-full text-gray-800 bg-white" placeholder="Catatan (opsional)" value={formData.catatan} onChange={(e) => setFormData({ ...formData, catatan: e.target.value })} />
              </div>
              {errorMsg && <div className="alert alert-error py-2 text-xs flex items-center gap-1"><AlertTriangle size={14}/> {errorMsg}</div>}
              <div className="flex gap-2">
                <button className="btn btn-primary btn-sm flex-1" onClick={handleSimpan} disabled={menyimpan}>{menyimpan ? "Menyimpan..." : editingId ? <><Save size={16} className="mr-1"/> Simpan</> : <><Plus size={16} className="mr-1"/> Tambah</>}</button>
                <button className="btn btn-ghost btn-sm px-1.5 text-gray-700" onClick={() => { setShowForm(false); setEditingId(null); }} disabled={menyimpan}>Batal</button>
              </div>
            </div>
          )}

          {transaksiHariIni.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <Banknote size={40} className="mx-auto mb-2 opacity-50" />
              <p className="text-sm">Belum ada transaksi di tanggal ini.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {transaksiHariIni.slice().sort((a, b) => String(b.createdAt || b.updatedAt || "").localeCompare(String(a.createdAt || a.updatedAt || ""))).map((trx, idx) => {
                const kategori = getKategoriObj(trx.jenis, trx.kategoriId);
                const namaDompetTrx = getDompetNama(trx);
                return (
                  <div key={trx.id || `trx-${idx}`} className={`flex items-start gap-3 p-3 rounded border ${getJenisColor(trx.jenis)}`}>
                    <div className="flex-1">
                      <div className="flex justify-between items-start">
                        <p className="text-sm font-semibold">{getJenisLabel(trx.jenis)}</p>
                        <p className="text-sm font-bold">{trx.jenis === "masuk" ? "+" : "-"}{formatRupiah(Number(trx.nominal ?? trx.jumlah ?? 0))}</p>
                      </div>
                      <p className="text-xs mt-0.5">{kategori?.nama || trx.kategori || trx.kategoriId || "Tanpa Kategori"}</p>
                      <p className="text-[11px] mt-0.5 opacity-80 flex items-center gap-1"><Wallet size={11}/> {trx.jenis === "masuk" ? "Sumber: " : trx.jenis === "tabungan" ? "Tujuan: " : trx.jenis === "pakai_tabungan" ? "Dari tabungan: " : "Dompet: "}{namaDompetTrx}</p>
                      {trx.catatan && <p className="text-xs mt-1 italic opacity-80 flex items-center gap-1"><MessageSquare size={12}/> {trx.catatan}</p>}
                    </div>
                    <div className="flex gap-1" data-html2canvas-ignore="true">
                      <button className="btn btn-ghost btn-xs" onClick={() => handleBukaEdit(trx)} disabled={menyimpan}><Pencil size={14} /></button>
                      <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={() => handleHapus(trx.id)} disabled={menyimpan}><Trash2 size={14} /></button>
                    </div>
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
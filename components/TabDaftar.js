// components/TabDaftar.js
// Tab berbentuk Daftar (tabel). Kolom ditentukan oleh pustaka atau pengguna.
"use client";

import { useMemo, useRef, useState } from "react";
import ModalPortal from "@/components/ModalPortal";
import { parseCsvTabel, csvDariTabel, hitungTabDaftar } from "@/lib/tabPekerjaan";
import { getTanggalHariIniLokal } from "@/lib/tanggalLokal";
import { Plus, Pencil, Trash2, Search, X, ArrowUpDown, Upload, Download, Banknote } from "lucide-react";

const idBaris = () =>
  `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

function formatAngka(nilai) {
  const n = Number(nilai);
  if (!Number.isFinite(n)) return String(nilai ?? "");
  return n.toLocaleString("id-ID");
}

function formatTanggal(nilai) {
  if (!nilai) return "";
  const d = new Date(`${nilai}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(nilai);
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

function tampilNilai(kolom, nilai) {
  if (kolom.tipe === "centang") return nilai ? "Ya" : "Tidak";
  if (kolom.tipe === "angka") return nilai === "" || nilai === undefined || nilai === null ? "" : formatAngka(nilai);
  if (kolom.tipe === "tanggal") return formatTanggal(nilai);
  return String(nilai ?? "");
}

function nilaiAwal(kolom) {
  if (kolom.tipe === "centang") return false;
  return "";
}

const NADA_KARTU = {
  hijau: "border-emerald-200 bg-emerald-50 text-emerald-800",
  merah: "border-red-200 bg-red-50 text-red-800",
  biru: "border-sky-200 bg-sky-50 text-sky-800",
  kuning: "border-amber-200 bg-amber-50 text-amber-800",
  abu: "border-stone-200 bg-stone-50 text-stone-700",
};

// Nilai kolom otomatis diambil dari hasil hitung; kolom lain dari data simpanan.
function ambilNilai(row, kolom, hitung) {
  if (kolom?.otomatis) {
    const hasil = hitung?.nilai?.[row?.id]?.[kolom.id];
    if (hasil !== undefined) return hasil;
  }
  return row?.nilai?.[kolom.id];
}

function KolomInput({ kolom, nilai, onChange }) {
  const kelas = "input input-bordered input-sm w-full bg-white text-gray-800";
  if (kolom.tipe === "panjang") {
    return (
      <textarea
        className="textarea textarea-bordered textarea-sm w-full bg-white text-gray-800"
        rows={3}
        value={nilai ?? ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={kolom.nama}
      />
    );
  }
  if (kolom.tipe === "pilihan") {
    const daftarOpsi = kolom.opsi || [];
    const opsiTampil = nilai && !daftarOpsi.includes(nilai) ? [nilai, ...daftarOpsi] : daftarOpsi;
    return (
      <select className={kelas} value={nilai ?? ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">— Pilih —</option>
        {opsiTampil.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
    );
  }
  if (kolom.tipe === "centang") {
    return (
      <label className="flex items-center gap-2 text-sm text-stone-700">
        <input
          type="checkbox"
          className="checkbox checkbox-sm"
          checked={Boolean(nilai)}
          onChange={(e) => onChange(e.target.checked)}
        />
        {kolom.nama}
      </label>
    );
  }
  if (kolom.tipe === "angka") {
    return (
      <input
        type="number"
        className={kelas}
        value={nilai ?? ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={kolom.nama}
      />
    );
  }
  if (kolom.tipe === "tanggal") {
    return (
      <input
        type="date"
        className={kelas}
        value={nilai ?? ""}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  if (kolom.tipe === "tautan") {
    return (
      <input
        type="url"
        className={kelas}
        value={nilai ?? ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder="https://..."
      />
    );
  }
  const idSaran = Array.isArray(kolom.saran) && kolom.saran.length > 0 ? `saran_${kolom.id}` : null;
  return (
    <>
      <input
        type="text"
        className={kelas}
        value={nilai ?? ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={kolom.nama}
        list={idSaran || undefined}
      />
      {idSaran && (
        <datalist id={idSaran}>
          {kolom.saran.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </>
  );
}

export default function TabDaftar({ definisi, data, onUpdate, canEdit = true, semuaData = null, onUpdateBanyak = null }) {
  const kolom = Array.isArray(definisi?.kolom) ? definisi.kolom : [];
  const kolomInput = useMemo(() => kolom.filter((k) => !k.otomatis), [kolom]);
  const baris = Array.isArray(data) ? data : [];
  const hitung = useMemo(() => hitungTabDaftar(definisi, baris, semuaData), [definisi, baris, semuaData]);
  const jenisHitung = definisi?.hitung?.jenis;
  const [cari, setCari] = useState("");
  const [urut, setUrut] = useState(null);
  const [form, setForm] = useState(null); // { mode, id, nilai }
  const [bayar, setBayar] = useState(null);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const inputCsvRef = useRef(null);

  // Opsi pilihan yang diambil dari tab lain (mis. daftar nama akun).
  const opsiKolom = (k) => {
    if (k?.opsiDari !== "akun") return null;
    const nama = (Array.isArray(semuaData?.akun) ? semuaData.akun : [])
      .map((r) => String(r?.nilai?.nama || "").trim())
      .filter(Boolean);
    return nama.length > 0 ? [...new Set(nama)] : null;
  };
  const kolomForm = (k) => {
    if (!k?.opsiDari) return k;
    const opsi = opsiKolom(k);
    return opsi ? { ...k, tipe: "pilihan", opsi } : { ...k, tipe: "teks" };
  };

  const ringkasan = useMemo(() => {
    const rk = definisi?.ringkasan;
    if (!rk?.kolomId) return null;
    const k = kolom.find((x) => x.id === rk.kolomId);
    if (!k) return null;
    const angka = baris
      .map((r) => Number(ambilNilai(r, k, hitung)))
      .filter((n) => Number.isFinite(n));
    if (angka.length === 0) return null;
    const total = angka.reduce((a, b) => a + b, 0);
    const nilai = rk.mode === "rata" ? total / angka.length : total;
    return { label: `${rk.mode === "rata" ? "Rata-rata" : "Total"} ${k.nama}`, nilai };
  }, [baris, definisi, kolom, hitung]);

  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    let hasil = baris;
    if (q) {
      hasil = baris.filter((r) =>
        kolom.some((k) => tampilNilai(k, ambilNilai(r, k, hitung)).toLowerCase().includes(q))
      );
    }
    if (urut?.kolomId) {
      const k = kolom.find((x) => x.id === urut.kolomId);
      if (k) {
        const arah = urut.arah === "turun" ? -1 : 1;
        hasil = [...hasil].sort((a, b) => {
          const va = ambilNilai(a, k, hitung);
          const vb = ambilNilai(b, k, hitung);
          if (k.tipe === "angka") return ((Number(va) || 0) - (Number(vb) || 0)) * arah;
          if (k.tipe === "centang") return ((va ? 1 : 0) - (vb ? 1 : 0)) * arah;
          return String(va ?? "").localeCompare(String(vb ?? ""), "id") * arah;
        });
      }
    }
    return hasil;
  }, [baris, cari, kolom, urut, hitung]);

  const bukaTambah = () => {
    const nilai = {};
    kolomInput.forEach((k) => { nilai[k.id] = nilaiAwal(k); });
    setError("");
    setForm({ mode: "tambah", id: null, nilai });
  };

  const bukaUbah = (row) => {
    const nilai = {};
    kolomInput.forEach((k) => { nilai[k.id] = row?.nilai?.[k.id] ?? nilaiAwal(k); });
    setError("");
    setForm({ mode: "ubah", id: row.id, nilai });
  };

  const simpanBaris = () => {
    if (!form) return;
    for (const k of kolomInput) {
      const v = form.nilai[k.id];
      if (k.wajib && (v === "" || v === undefined || v === null)) {
        setError(`Kolom "${k.nama}" wajib diisi.`);
        return;
      }
    }
    const nilaiRapi = {};
    kolomInput.forEach((k) => {
      const v = form.nilai[k.id];
      nilaiRapi[k.id] = k.tipe === "angka" && v !== "" ? Number(v) : v;
    });
    const lama = form.mode === "ubah" ? baris.find((r) => r.id === form.id)?.nilai : null;
    const gabung = lama ? { ...lama, ...nilaiRapi } : nilaiRapi;
    const baru = form.mode === "ubah"
      ? baris.map((r) => (r.id === form.id ? { ...r, nilai: gabung, diubah: new Date().toISOString() } : r))
      : [...baris, { id: idBaris(), nilai: gabung, dibuat: new Date().toISOString() }];
    onUpdate(baru);
    setForm(null);
    setError("");
  };

  const hapusBaris = (row) => {
    if (!confirm("Hapus baris ini?")) return;
    onUpdate(baris.filter((r) => r.id !== row.id));
  };

  // Catat pembayaran tagihan/hutang: simpan di baris ini, lalu buat baris
  // Kas Masuk/Keluar di tab Arus Kas.
  const bukaBayar = (row) => {
    const sisa = Number(hitung?.nilai?.[row.id]?.sisa ?? row?.nilai?.jumlah) || 0;
    const akunPertama = opsiKolom({ opsiDari: "akun" })?.[0] || "";
    setError("");
    setInfo("");
    setBayar({
      rowId: row.id,
      tanggal: getTanggalHariIniLokal(),
      jumlah: sisa > 0 ? sisa : "",
      akun: akunPertama,
      catatan: "",
    });
  };

  const simpanBayar = () => {
    if (!bayar) return;
    const row = baris.find((r) => r.id === bayar.rowId);
    if (!row) return;
    const jumlah = Number(bayar.jumlah);
    if (!Number.isFinite(jumlah) || jumlah <= 0) {
      setError("Jumlah bayar harus lebih dari 0.");
      return;
    }
    if (!bayar.tanggal) {
      setError("Tanggal bayar wajib diisi.");
      return;
    }
    const sekarang = new Date().toISOString();
    const pembayaran = {
      id: idBaris(),
      tanggal: bayar.tanggal,
      jumlah,
      akun: bayar.akun || "",
      catatan: bayar.catatan || "",
    };
    const barisBaru = baris.map((r) =>
      r.id === row.id
        ? { ...r, bayar: [...(Array.isArray(r.bayar) ? r.bayar : []), pembayaran], diubah: sekarang }
        : r
    );
    const arah = String(row.nilai?.jenis || "").trim().toLowerCase() === "hutang" ? "Keluar" : "Masuk";
    const arusLama = Array.isArray(semuaData?.["arus-kas"]) ? semuaData["arus-kas"] : [];
    const pihak = [row.nilai?.jenis || "Tagihan", row.nilai?.pihak || "", row.nilai?.nomor ? `(${row.nilai.nomor})` : ""]
      .filter(Boolean)
      .join(" ");
    const barisArus = {
      id: idBaris(),
      nilai: {
        tanggal: bayar.tanggal,
        jenis: arah,
        kategori: arah === "Masuk" ? "Pelunasan tagihan" : "Pembayaran hutang",
        keterangan: `Pembayaran ${pihak}${pembayaran.catatan ? ` - ${pembayaran.catatan}` : ""}`,
        jumlah,
        akun: bayar.akun || "",
        metode: "",
        bukti: "",
      },
      dibuat: sekarang,
      sumber: { tab: definisi?.id || "", rowId: row.id, bayarId: pembayaran.id },
    };
    if (onUpdateBanyak) {
      onUpdateBanyak({ [definisi.id]: barisBaru, "arus-kas": [...arusLama, barisArus] });
    } else {
      onUpdate(barisBaru);
    }
    setBayar(null);
    setError("");
    setInfo(
      arah === "Masuk"
        ? "Pembayaran disimpan dan dicatat sebagai Kas Masuk di Arus Kas."
        : "Pembayaran disimpan dan dicatat sebagai Kas Keluar di Arus Kas."
    );
  };

  const toggleUrut = (k) => {
    setUrut((prev) =>
      prev?.kolomId === k.id
        ? { kolomId: k.id, arah: prev.arah === "naik" ? "turun" : "naik" }
        : { kolomId: k.id, arah: "naik" }
    );
  };

  const eksporCsv = () => {
    // Kolom otomatis ikut diekspor dengan hasil hitungnya.
    const barisEkspor = baris.map((r) => ({
      ...r,
      nilai: { ...r.nilai, ...(hitung?.nilai?.[r.id] || {}) },
    }));
    const isi = csvDariTabel(kolom, barisEkspor);
    const blob = new Blob([`\uFEFF${isi}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(definisi?.label || "data").replace(/[^a-zA-Z0-9_-]+/g, "_")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const imporCsv = async (e) => {
    const file = e.target.files?.[0];
    if (inputCsvRef.current) inputCsvRef.current.value = "";
    if (!file) return;
    setError("");
    setInfo("");
    try {
      const teks = await file.text();
      const hasil = parseCsvTabel(kolomInput, teks);
      if (!hasil.ok) {
        setError(hasil.error);
        return;
      }
      onUpdate([...baris, ...hasil.rows]);
      setInfo(`${hasil.rows.length} baris diimpor dari ${file.name}.`);
    } catch (err) {
      setError(`Gagal membaca file: ${err?.message || "tidak diketahui"}`);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2" data-html2canvas-ignore="true">
        <label className="flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-sm">
          <Search size={14} className="text-stone-400" />
          <input
            type="text"
            className="w-36 bg-transparent text-sm text-stone-800 outline-none sm:w-52"
            placeholder="Cari..."
            value={cari}
            onChange={(e) => setCari(e.target.value)}
          />
        </label>
        {canEdit && (
          <button type="button" className="btn btn-primary btn-sm gap-1" onClick={bukaTambah}>
            <Plus size={14} /> Tambah
          </button>
        )}
        <button type="button" className="btn btn-outline btn-sm gap-1 border-stone-300 text-stone-700" onClick={eksporCsv} title="Unduh CSV">
          <Download size={14} /> Ekspor CSV
        </button>
        {canEdit && (
          <>
            <input ref={inputCsvRef} type="file" accept=".csv,text/csv,.txt" className="hidden" onChange={imporCsv} />
            <button type="button" className="btn btn-outline btn-sm gap-1 border-stone-300 text-stone-700" onClick={() => inputCsvRef.current?.click()} title="Impor dari CSV (Excel: Simpan Sebagai CSV)">
              <Upload size={14} /> Impor CSV
            </button>
          </>
        )}
        <span className="text-xs text-stone-500">{tersaring.length} baris</span>
        {ringkasan && !hitung?.kartu?.length && (
          <span className="ml-auto rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-700">
            {ringkasan.label}: {formatAngka(ringkasan.nilai)}
          </span>
        )}
      </div>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>}
      {info && <p className="rounded-lg bg-green-50 px-3 py-2 text-xs font-medium text-green-800">{info}</p>}

      {hitung?.kartu?.length > 0 && (
        <div className="space-y-2">
          {hitung.catatan?.length > 0 && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
              {hitung.catatan.join(" ")}
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {hitung.kartu.map((kartu) => {
              const kosong = kartu.nilai === null || kartu.nilai === undefined || kartu.nilai === "";
              const teks = kosong
                ? "—"
                : `${formatAngka(kartu.nilai)}${kartu.satuan === "%" ? "%" : ""}`;
              return (
                <div
                  key={kartu.label}
                  className={`rounded-xl border px-3.5 py-2.5 ${NADA_KARTU[kartu.nada] || NADA_KARTU.abu}`}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wide opacity-70">{kartu.label}</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums">{teks}</p>
                  {kartu.satuan && kartu.satuan !== "%" && (
                    <p className="text-[11px] opacity-70">{kartu.satuan}</p>
                  )}
                </div>
              );
            })}
          </div>
          {hitung.barisAkun?.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {hitung.barisAkun.map((a) => (
                <div key={a.nama} className="rounded-xl border border-stone-200 bg-white px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-stone-800">{a.nama}</p>
                    {a.jenis && (
                      <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600">{a.jenis}</span>
                    )}
                  </div>
                  <p className={`mt-0.5 text-base font-bold tabular-nums ${a.saldo < 0 ? "text-red-600" : "text-stone-900"}`}>
                    {formatAngka(a.saldo)}
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Saldo awal {formatAngka(a.saldoAwal)}{a.mulai ? ` · mulai ${formatTanggal(a.mulai)}` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}
          {hitung.bulanan?.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
              <table className="table table-xs w-full">
                <thead>
                  <tr className="bg-stone-50 text-xs text-stone-600">
                    <th>Bulan</th>
                    <th className="text-right">Masuk</th>
                    <th className="text-right">Keluar</th>
                    {hitung.adaPenyesuaian && <th className="text-right">Penyesuaian</th>}
                    <th className="text-right">Laba / selisih</th>
                    <th className="text-right">Saldo akhir</th>
                  </tr>
                </thead>
                <tbody>
                  {hitung.bulanan.map((b) => (
                    <tr key={b.bulan}>
                      <td className="font-medium text-stone-700">{b.label}</td>
                      <td className="text-right tabular-nums text-emerald-700">{formatAngka(b.masuk)}</td>
                      <td className="text-right tabular-nums text-red-600">{formatAngka(b.keluar)}</td>
                      {hitung.adaPenyesuaian && (
                        <td className="text-right tabular-nums text-amber-700">{formatAngka(b.penyesuaian)}</td>
                      )}
                      <td className={`text-right tabular-nums font-semibold ${b.selisih < 0 ? "text-red-600" : "text-stone-800"}`}>{formatAngka(b.selisih)}</td>
                      <td className={`text-right tabular-nums font-semibold ${b.saldoAkhir < 0 ? "text-red-600" : "text-stone-900"}`}>{formatAngka(b.saldoAkhir)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tersaring.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-400">
          {baris.length === 0 ? "Belum ada data. Klik Tambah untuk mulai." : "Tidak ada baris yang cocok."}
        </div>
      ) : (
        <>
          {/* Tampilan kartu untuk HP */}
          <div className="grid gap-3 md:hidden">
            {tersaring.map((row) => (
              <div key={row.id} className="rounded-xl border border-stone-200 bg-white p-3">
                <div className="space-y-1.5">
                  {kolom.map((k) => {
                    const mentah = ambilNilai(row, k, hitung);
                    const teks = tampilNilai(k, mentah);
                    if (!teks) return null;
                    const capaian = hitung?.jenis === "capaian" && k.otomatis;
                    const status = hitung?.jenis === "sisa" && k.otomatis && k.id === "status";
                    const nCapaian = Number(mentah);
                    return (
                      <div key={k.id} className="text-sm">
                        <span className="block text-[11px] font-semibold uppercase tracking-wide text-stone-400">
                          {k.nama}{k.otomatis ? " (otomatis)" : ""}
                        </span>
                        {k.tipe === "tautan" ? (
                          <a href={teks} target="_blank" rel="noreferrer" className="break-all text-stone-800 underline">{teks}</a>
                        ) : capaian ? (
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${nCapaian >= 100 ? "bg-emerald-100 text-emerald-800" : nCapaian >= 50 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700"}`}>
                            {formatAngka(nCapaian)}%
                          </span>
                        ) : status && teks ? (
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${teks === "Lunas" ? "bg-emerald-100 text-emerald-800" : teks === "Sebagian" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700"}`}>
                            {teks}
                          </span>
                        ) : (
                          <span className={`whitespace-pre-wrap break-words ${k.otomatis ? `font-semibold ${Number(mentah) < 0 ? "text-red-600" : "text-stone-900"}` : "text-stone-800"}`}>
                            {teks}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
                {canEdit && (
                  <div className="mt-2 flex justify-end gap-1 border-t border-stone-100 pt-2">
                    {jenisHitung === "sisa" && Number(hitung?.nilai?.[row.id]?.sisa ?? row?.nilai?.jumlah) > 0 && (
                      <button type="button" className="btn btn-ghost btn-xs text-emerald-700" onClick={() => bukaBayar(row)} title="Catat pembayaran">
                        <Banknote size={13} /> Bayar
                      </button>
                    )}
                    <button type="button" className="btn btn-ghost btn-xs text-stone-500" onClick={() => bukaUbah(row)} title="Ubah">
                      <Pencil size={13} /> Ubah
                    </button>
                    <button type="button" className="btn btn-ghost btn-xs text-red-600" onClick={() => hapusBaris(row)} title="Hapus">
                      <Trash2 size={13} /> Hapus
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Tampilan tabel untuk layar lebar */}
          <div className="hidden overflow-x-auto rounded-xl border border-stone-200 bg-white md:block">
            <table className="table table-sm w-full">
              <thead>
                <tr className="bg-stone-50">
                  {kolom.map((k) => (
                    <th key={k.id} className={`whitespace-nowrap text-xs font-semibold text-stone-600 ${k.tipe === "angka" ? "text-right" : ""}`}>
                      <button type="button" className="inline-flex items-center gap-1 hover:text-stone-900" onClick={() => toggleUrut(k)}>
                        {k.nama}{k.otomatis ? " (otomatis)" : ""}
                        <ArrowUpDown size={11} className="text-stone-400" />
                      </button>
                    </th>
                  ))}
                  {canEdit && <th className="w-20" />}
                </tr>
              </thead>
              <tbody>
                {tersaring.map((row) => (
                  <tr key={row.id} className="hover:bg-stone-50/60">
                    {kolom.map((k) => {
                      const mentah = ambilNilai(row, k, hitung);
                      const teks = tampilNilai(k, mentah);
                      const capaian = hitung?.jenis === "capaian" && k.otomatis;
                      const status = hitung?.jenis === "sisa" && k.otomatis && k.id === "status";
                      const nCapaian = Number(mentah);
                      return (
                        <td key={k.id} className={`align-top text-sm text-stone-800 ${k.tipe === "angka" ? "text-right tabular-nums" : ""}`}>
                          {k.tipe === "tautan" && teks ? (
                            <a href={teks} target="_blank" rel="noreferrer" className="underline break-all">{teks}</a>
                          ) : capaian && teks ? (
                            <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${nCapaian >= 100 ? "bg-emerald-100 text-emerald-800" : nCapaian >= 50 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700"}`}>
                              {formatAngka(nCapaian)}%
                            </span>
                          ) : status && teks ? (
                            <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${teks === "Lunas" ? "bg-emerald-100 text-emerald-800" : teks === "Sebagian" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700"}`}>
                              {teks}
                            </span>
                          ) : k.otomatis && teks ? (
                            <span className={`font-semibold ${Number(mentah) < 0 ? "text-red-600" : "text-stone-900"}`}>{teks}</span>
                          ) : (
                            <span className="whitespace-pre-wrap break-words">{teks || <span className="text-stone-300">—</span>}</span>
                          )}
                        </td>
                      );
                    })}
                    {canEdit && (
                      <td className="align-top">
                        <div className="flex justify-end gap-0.5">
                          {jenisHitung === "sisa" && Number(hitung?.nilai?.[row.id]?.sisa ?? row?.nilai?.jumlah) > 0 && (
                            <button type="button" className="btn btn-ghost btn-xs text-emerald-700" onClick={() => bukaBayar(row)} title="Catat pembayaran"><Banknote size={13} /></button>
                          )}
                          <button type="button" className="btn btn-ghost btn-xs text-stone-500" onClick={() => bukaUbah(row)} title="Ubah"><Pencil size={13} /></button>
                          <button type="button" className="btn btn-ghost btn-xs text-red-600" onClick={() => hapusBaris(row)} title="Hapus"><Trash2 size={13} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {form && (
        <ModalPortal onClose={() => setForm(null)}>
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-4"
            onClick={(e) => { if (e.target === e.currentTarget) setForm(null); }}
          >
            <div className="card my-auto w-full max-w-lg bg-white" role="dialog" aria-modal="true">
              <div className="card-body gap-3 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-stone-900">
                    {form.mode === "ubah" ? `Ubah ${definisi?.label || "data"}` : `Tambah ${definisi?.label || "data"}`}
                  </h3>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm(null)} aria-label="Tutup"><X size={18} /></button>
                </div>
                <div className="max-h-[65vh] space-y-3 overflow-y-auto pr-1">
                  {kolomInput.map((k) => (
                    <div key={k.id}>
                      {k.tipe !== "centang" && (
                        <label className="mb-1 block text-xs font-semibold text-stone-600">
                          {k.nama}{k.wajib && <span className="text-red-500"> *</span>}
                        </label>
                      )}
                      <KolomInput
                        kolom={kolomForm(k)}
                        nilai={form.nilai[k.id]}
                        onChange={(v) => setForm((f) => ({ ...f, nilai: { ...f.nilai, [k.id]: v } }))}
                      />
                    </div>
                  ))}
                  {kolom.some((k) => k.otomatis) && (
                    <p className="rounded-lg bg-stone-50 px-3 py-2 text-[11px] text-stone-500">
                      Kolom bertanda otomatis dihitung sendiri:{" "}
                      {kolom.filter((k) => k.otomatis).map((k) => k.nama).join(", ")}.
                    </p>
                  )}
                </div>
                {error && <p className="text-xs font-medium text-red-600">{error}</p>}
                <div className="flex justify-end gap-2">
                  <button type="button" className="btn btn-ghost btn-sm text-stone-600" onClick={() => setForm(null)}>Batal</button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={simpanBaris}>Simpan</button>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
      {bayar && (
        <ModalPortal onClose={() => setBayar(null)}>
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-4"
            onClick={(e) => { if (e.target === e.currentTarget) setBayar(null); }}
          >
            <div className="card my-auto w-full max-w-md bg-white" role="dialog" aria-modal="true">
              <div className="card-body gap-3 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-stone-900">Catat Pembayaran</h3>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBayar(null)} aria-label="Tutup"><X size={18} /></button>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-600">Tanggal bayar <span className="text-red-500">*</span></label>
                    <input
                      type="date"
                      className="input input-bordered input-sm w-full bg-white text-gray-800"
                      value={bayar.tanggal}
                      onChange={(e) => setBayar((b) => ({ ...b, tanggal: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-600">Jumlah bayar <span className="text-red-500">*</span></label>
                    <input
                      type="number"
                      className="input input-bordered input-sm w-full bg-white text-gray-800"
                      value={bayar.jumlah}
                      onChange={(e) => setBayar((b) => ({ ...b, jumlah: e.target.value }))}
                    />
                  </div>
                  {opsiKolom({ opsiDari: "akun" })?.length > 0 && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-stone-600">Akun</label>
                      <select
                        className="input input-bordered input-sm w-full bg-white text-gray-800"
                        value={bayar.akun}
                        onChange={(e) => setBayar((b) => ({ ...b, akun: e.target.value }))}
                      >
                        <option value="">— Tanpa akun —</option>
                        {opsiKolom({ opsiDari: "akun" }).map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-600">Catatan</label>
                    <input
                      type="text"
                      className="input input-bordered input-sm w-full bg-white text-gray-800"
                      value={bayar.catatan}
                      onChange={(e) => setBayar((b) => ({ ...b, catatan: e.target.value }))}
                      placeholder="Opsional"
                    />
                  </div>
                  <p className="rounded-lg bg-stone-50 px-3 py-2 text-[11px] text-stone-500">
                    Pembayaran otomatis dicatat sebagai baris{" "}
                    {String(baris.find((r) => r.id === bayar.rowId)?.nilai?.jenis || "").toLowerCase() === "hutang"
                      ? "Kas Keluar"
                      : "Kas Masuk"}{" "}
                    di tab Arus Kas.
                  </p>
                </div>
                {error && <p className="text-xs font-medium text-red-600">{error}</p>}
                <div className="flex justify-end gap-2">
                  <button type="button" className="btn btn-ghost btn-sm text-stone-600" onClick={() => setBayar(null)}>Batal</button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={simpanBayar}>Simpan Pembayaran</button>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}

// components/TabDaftar.js
// Tab berbentuk Daftar (tabel). Kolom ditentukan oleh pustaka atau pengguna.
"use client";

import { useMemo, useRef, useState } from "react";
import ModalPortal from "@/components/ModalPortal";
import { parseCsvTabel, csvDariTabel } from "@/lib/tabPekerjaan";
import { Plus, Pencil, Trash2, Search, X, ArrowUpDown, Upload, Download } from "lucide-react";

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
    return (
      <select className={kelas} value={nilai ?? ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">— Pilih —</option>
        {(kolom.opsi || []).map((o) => (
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
  return (
    <input
      type="text"
      className={kelas}
      value={nilai ?? ""}
      onChange={(e) => onChange(e.target.value)}
      placeholder={kolom.nama}
    />
  );
}

export default function TabDaftar({ definisi, data, onUpdate, canEdit = true }) {
  const kolom = Array.isArray(definisi?.kolom) ? definisi.kolom : [];
  const baris = Array.isArray(data) ? data : [];
  const [cari, setCari] = useState("");
  const [urut, setUrut] = useState(null);
  const [form, setForm] = useState(null); // { mode, id, nilai }
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const inputCsvRef = useRef(null);

  const ringkasan = useMemo(() => {
    const rk = definisi?.ringkasan;
    if (!rk?.kolomId) return null;
    const k = kolom.find((x) => x.id === rk.kolomId);
    if (!k) return null;
    const angka = baris
      .map((r) => Number(r?.nilai?.[rk.kolomId]))
      .filter((n) => Number.isFinite(n));
    if (angka.length === 0) return null;
    const total = angka.reduce((a, b) => a + b, 0);
    const nilai = rk.mode === "rata" ? total / angka.length : total;
    return { label: `${rk.mode === "rata" ? "Rata-rata" : "Total"} ${k.nama}`, nilai };
  }, [baris, definisi, kolom]);

  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    let hasil = baris;
    if (q) {
      hasil = baris.filter((r) =>
        kolom.some((k) => tampilNilai(k, r?.nilai?.[k.id]).toLowerCase().includes(q))
      );
    }
    if (urut?.kolomId) {
      const k = kolom.find((x) => x.id === urut.kolomId);
      if (k) {
        const arah = urut.arah === "turun" ? -1 : 1;
        hasil = [...hasil].sort((a, b) => {
          const va = a?.nilai?.[k.id];
          const vb = b?.nilai?.[k.id];
          if (k.tipe === "angka") return ((Number(va) || 0) - (Number(vb) || 0)) * arah;
          if (k.tipe === "centang") return ((va ? 1 : 0) - (vb ? 1 : 0)) * arah;
          return String(va ?? "").localeCompare(String(vb ?? ""), "id") * arah;
        });
      }
    }
    return hasil;
  }, [baris, cari, kolom, urut]);

  const bukaTambah = () => {
    const nilai = {};
    kolom.forEach((k) => { nilai[k.id] = nilaiAwal(k); });
    setError("");
    setForm({ mode: "tambah", id: null, nilai });
  };

  const bukaUbah = (row) => {
    const nilai = {};
    kolom.forEach((k) => { nilai[k.id] = row?.nilai?.[k.id] ?? nilaiAwal(k); });
    setError("");
    setForm({ mode: "ubah", id: row.id, nilai });
  };

  const simpanBaris = () => {
    if (!form) return;
    for (const k of kolom) {
      const v = form.nilai[k.id];
      if (k.wajib && (v === "" || v === undefined || v === null)) {
        setError(`Kolom "${k.nama}" wajib diisi.`);
        return;
      }
    }
    const nilaiRapi = {};
    kolom.forEach((k) => {
      const v = form.nilai[k.id];
      nilaiRapi[k.id] = k.tipe === "angka" && v !== "" ? Number(v) : v;
    });
    const baru = form.mode === "ubah"
      ? baris.map((r) => (r.id === form.id ? { ...r, nilai: nilaiRapi, diubah: new Date().toISOString() } : r))
      : [...baris, { id: idBaris(), nilai: nilaiRapi, dibuat: new Date().toISOString() }];
    onUpdate(baru);
    setForm(null);
    setError("");
  };

  const hapusBaris = (row) => {
    if (!confirm("Hapus baris ini?")) return;
    onUpdate(baris.filter((r) => r.id !== row.id));
  };

  const toggleUrut = (k) => {
    setUrut((prev) =>
      prev?.kolomId === k.id
        ? { kolomId: k.id, arah: prev.arah === "naik" ? "turun" : "naik" }
        : { kolomId: k.id, arah: "naik" }
    );
  };

  const eksporCsv = () => {
    const isi = csvDariTabel(kolom, baris);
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
      const hasil = parseCsvTabel(kolom, teks);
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
        {ringkasan && (
          <span className="ml-auto rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-700">
            {ringkasan.label}: {formatAngka(ringkasan.nilai)}
          </span>
        )}
      </div>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>}
      {info && <p className="rounded-lg bg-green-50 px-3 py-2 text-xs font-medium text-green-800">{info}</p>}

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
                    const teks = tampilNilai(k, row?.nilai?.[k.id]);
                    if (!teks) return null;
                    return (
                      <div key={k.id} className="text-sm">
                        <span className="block text-[11px] font-semibold uppercase tracking-wide text-stone-400">{k.nama}</span>
                        {k.tipe === "tautan" ? (
                          <a href={teks} target="_blank" rel="noreferrer" className="break-all text-stone-800 underline">{teks}</a>
                        ) : (
                          <span className="whitespace-pre-wrap break-words text-stone-800">{teks}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                {canEdit && (
                  <div className="mt-2 flex justify-end gap-1 border-t border-stone-100 pt-2">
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
                    <th key={k.id} className="whitespace-nowrap text-xs font-semibold text-stone-600">
                      <button type="button" className="inline-flex items-center gap-1 hover:text-stone-900" onClick={() => toggleUrut(k)}>
                        {k.nama}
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
                      const teks = tampilNilai(k, row?.nilai?.[k.id]);
                      return (
                        <td key={k.id} className="align-top text-sm text-stone-800">
                          {k.tipe === "tautan" && teks ? (
                            <a href={teks} target="_blank" rel="noreferrer" className="underline break-all">{teks}</a>
                          ) : (
                            <span className="whitespace-pre-wrap break-words">{teks || <span className="text-stone-300">—</span>}</span>
                          )}
                        </td>
                      );
                    })}
                    {canEdit && (
                      <td className="align-top">
                        <div className="flex justify-end gap-0.5">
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
                  {kolom.map((k) => (
                    <div key={k.id}>
                      {k.tipe !== "centang" && (
                        <label className="mb-1 block text-xs font-semibold text-stone-600">
                          {k.nama}{k.wajib && <span className="text-red-500"> *</span>}
                        </label>
                      )}
                      <KolomInput
                        kolom={k}
                        nilai={form.nilai[k.id]}
                        onChange={(v) => setForm((f) => ({ ...f, nilai: { ...f.nilai, [k.id]: v } }))}
                      />
                    </div>
                  ))}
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
    </div>
  );
}

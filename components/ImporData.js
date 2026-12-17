// components/ImporData.js
// Impor data dari CSV/Excel: unduh contoh, unggah, lihat pratinjau
// (benar/salah), lalu Simpan. Hasilnya data biasa yang bisa diedit.
"use client";

import { useMemo, useRef, useState } from "react";
import { Upload, Download, X, CheckCircle2, AlertTriangle, FileSpreadsheet } from "lucide-react";
import { JENIS_IMPOR, contohCsv, pratinjauImpor, buatItemImpor } from "@/lib/imporData";

export default function ImporData({
  jenisList = ["kegiatan"],
  konteks = {},
  onImpor,
  label = "Impor Data",
  canEdit = true,
}) {
  const [terbuka, setTerbuka] = useState(false);
  const [jenis, setJenis] = useState(jenisList[0]);
  const [teks, setTeks] = useState("");
  const [namaFile, setNamaFile] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState("");
  const inputRef = useRef(null);

  const pratinjau = useMemo(() => {
    if (!teks.trim()) return null;
    try {
      return pratinjauImpor(jenis, teks, konteks);
    } catch (err) {
      return { galat: err?.message || "Gagal membaca berkas." };
    }
  }, [jenis, teks, konteks]);

  const tutup = () => {
    if (sibuk) return;
    setTerbuka(false);
    setTeks("");
    setNamaFile("");
    setPesan("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const unduhContoh = () => {
    const isi = contohCsv(jenis);
    const blob = new Blob([`\uFEFF${isi}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `contoh_impor_${jenis}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const bacaFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setNamaFile(file.name);
    setPesan("");
    try {
      const isi = await file.text();
      setTeks(isi);
    } catch (err) {
      setPesan(`Gagal membaca berkas: ${err?.message || "tidak diketahui"}`);
    }
  };

  const simpan = async () => {
    if (!pratinjau || pratinjau.galat || sibuk) return;
    const item = pratinjau.baris
      .filter((b) => b.galat.length === 0)
      .map((b) => buatItemImpor(jenis, b.sel, konteks))
      .filter(Boolean);
    if (item.length === 0) {
      setPesan("Tidak ada baris benar yang bisa disimpan.");
      return;
    }
    setSibuk(true);
    try {
      await onImpor(jenis, item);
      setPesan(`${item.length} data ${JENIS_IMPOR[jenis]?.label || jenis} berhasil disimpan.`);
      setTeks("");
      setNamaFile("");
      if (inputRef.current) inputRef.current.value = "";
    } catch (err) {
      setPesan(`Gagal menyimpan: ${err?.message || "koneksi bermasalah"}`);
    } finally {
      setSibuk(false);
    }
  };

  if (!canEdit) return null;

  const def = JENIS_IMPOR[jenis];

  return (
    <>
      <button
        type="button"
        className="btn btn-outline btn-sm gap-1 text-stone-700"
        onClick={() => setTerbuka(true)}
        data-html2canvas-ignore="true"
        title="Impor data dari Excel/CSV"
      >
        <Upload size={14} /> {label}
      </button>

      {terbuka && (
        <div
          className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/50 p-3 md:p-6"
          data-html2canvas-ignore="true"
        >
          <div className="w-full max-w-3xl rounded-2xl border border-stone-200 bg-white shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-4 py-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-stone-800">
                <FileSpreadsheet size={18} /> Impor Data dari Excel/CSV
              </h3>
              <button className="btn btn-ghost btn-xs text-stone-500" type="button" onClick={tutup}>
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 p-4">
              {jenisList.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-stone-600">Jenis data:</span>
                  {jenisList.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={`btn btn-xs ${jenis === id ? "btn-neutral" : "btn-ghost text-stone-600"}`}
                      onClick={() => {
                        setJenis(id);
                        setTeks("");
                        setNamaFile("");
                        setPesan("");
                        if (inputRef.current) inputRef.current.value = "";
                      }}
                    >
                      {JENIS_IMPOR[id]?.label || id}
                    </button>
                  ))}
                </div>
              )}

              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-600 space-y-2">
                <p className="font-semibold text-stone-700">Cara pakai</p>
                <ol className="list-decimal space-y-1 pl-4">
                  <li>Unduh contoh format CSV, lalu buka di Excel/Google Sheets.</li>
                  <li>Isi data di bawah baris judul. Simpan sebagai CSV (pemisah koma atau titik koma).</li>
                  <li>Unggah berkas di sini, periksa pratinjau, lalu tekan Simpan.</li>
                </ol>
                <button type="button" className="btn btn-outline btn-xs text-stone-700 gap-1" onClick={unduhContoh}>
                  <Download size={13} /> Unduh contoh ({def?.kolom.map((k) => def.judulKolom[k]).join("; ")})
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={inputRef}
                  type="file"
                  accept=".csv,.txt,text/csv"
                  className="file-input file-input-bordered file-input-sm w-full max-w-md text-xs"
                  onChange={bacaFile}
                />
                {namaFile && <span className="text-xs text-stone-500">{namaFile}</span>}
              </div>

              {pesan && (
                <p
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    pesan.includes("Gagal") || pesan.includes("Tidak ada")
                      ? "border-red-200 bg-red-50 text-red-700"
                      : "border-emerald-200 bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {pesan}
                </p>
              )}

              {pratinjau?.galat && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {pratinjau.galat}
                </p>
              )}

              {pratinjau && !pratinjau.galat && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-semibold text-stone-700">Pratinjau</span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700">
                      <CheckCircle2 size={12} /> {pratinjau.jumlahValid} benar
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-red-700">
                      <AlertTriangle size={12} /> {pratinjau.jumlahSalah} salah
                    </span>
                  </div>

                  {pratinjau.baris.length === 0 ? (
                    <p className="text-xs italic text-stone-500">Berkas tidak berisi data.</p>
                  ) : (
                    <div className="max-h-72 overflow-auto rounded-lg border border-stone-200">
                      <table className="table table-xs w-full">
                        <thead className="sticky top-0 bg-stone-50">
                          <tr>
                            <th>#</th>
                            {pratinjau.headers.map((k) => (
                              <th key={k} className="whitespace-nowrap">{def?.judulKolom[k] || k}</th>
                            ))}
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pratinjau.baris.slice(0, 200).map((b) => {
                            const benar = b.galat.length === 0;
                            return (
                              <tr key={b.no} className={benar ? "" : "bg-red-50/60"}>
                                <td className="text-stone-400">{b.no}</td>
                                {pratinjau.headers.map((k) => (
                                  <td key={k} className="whitespace-nowrap">{b.sel[k] || "-"}</td>
                                ))}
                                <td>
                                  {benar ? (
                                    <span className="text-emerald-700 font-semibold">OK</span>
                                  ) : (
                                    <span className="text-red-700">{b.galat.join(" ")}</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      {pratinjau.baris.length > 200 && (
                        <p className="px-2 py-1 text-[11px] text-stone-500">
                          Menampilkan 200 baris pertama dari {pratinjau.baris.length} baris.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-stone-200 px-4 py-3">
              <button type="button" className="btn btn-ghost btn-sm text-stone-600" onClick={tutup}>
                Tutup
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={sibuk || !pratinjau || pratinjau.galat || pratinjau.jumlahValid === 0}
                onClick={simpan}
              >
                {sibuk ? "Menyimpan..." : `Simpan ${pratinjau?.jumlahValid || 0} baris benar`}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

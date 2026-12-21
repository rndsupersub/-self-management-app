// components/ImporTabelDaftar.js
// Impor berkas untuk tab Daftar (kolomnya ditentukan oleh tab itu sendiri).
// Memakai mesin yang sama dengan ImporData: kenali jenis berkas dari isi,
// cari tabel yang cocok, tunjukkan pratinjau, pemetaan bisa diubah.
"use client";

import { useMemo, useRef, useState } from "react";
import { Upload, X, CheckCircle2, AlertTriangle, FileSpreadsheet } from "lucide-react";
import { bacaBerkasImpor, ATRIBUT_ACCEPT, FORMAT_DIDUKUNG } from "@/lib/imporBerkas";
import {
  analisisTabelBidang,
  bidangDariKolom,
  buatSelDariTabel,
  cariKandidatTabelBidang,
  tebakPemetaan,
} from "@/lib/imporTabel";
import { nilaiDariSelTabel } from "@/lib/tabPekerjaan";

export default function ImporTabelDaftar({ kolom = [], onImpor, label = "Impor Berkas" }) {
  const [terbuka, setTerbuka] = useState(false);
  const [berkas, setBerkas] = useState(null);
  const [tabelIdx, setTabelIdx] = useState(-1);
  const [headerRow, setHeaderRow] = useState(0);
  const [peta, setPeta] = useState([]);
  const [namaFile, setNamaFile] = useState("");
  const [memuat, setMemuat] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState("");
  const [galat, setGalat] = useState("");
  const inputRef = useRef(null);

  const bidang = useMemo(() => bidangDariKolom(kolom), [kolom]);
  const tabel = berkas && tabelIdx >= 0 ? berkas.tabel[tabelIdx] : null;
  const headers = tabel?.baris?.[headerRow] || [];

  const pratinjau = useMemo(() => {
    if (!tabel) return null;
    try {
      const daftarSel = buatSelDariTabel(bidang, tabel.baris, headerRow, peta);
      const baris = daftarSel.map((sel, i) => {
        const { nilai, lengkap, kurang } = nilaiDariSelTabel(kolom, sel);
        return { no: i + 1, nilai, lengkap, kurang };
      });
      return {
        baris,
        jumlahValid: baris.filter((b) => b.lengkap).length,
        jumlahSalah: baris.filter((b) => !b.lengkap).length,
      };
    } catch (err) {
      return { galat: err?.message || "Gagal membaca tabel.", baris: [], jumlahValid: 0, jumlahSalah: 0 };
    }
  }, [tabel, bidang, headerRow, peta, kolom]);

  const reset = () => {
    setBerkas(null);
    setTabelIdx(-1);
    setHeaderRow(0);
    setPeta([]);
    setNamaFile("");
    setPesan("");
    setGalat("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const tutup = () => {
    if (sibuk) return;
    setTerbuka(false);
    reset();
  };

  const terapkanHasil = (hasil) => {
    const kandidat = cariKandidatTabelBidang(hasil.tabel, bidang);
    if (kandidat) {
      setTabelIdx(kandidat.index);
      setHeaderRow(kandidat.headerRow);
      setPeta(kandidat.peta);
      setGalat("");
    } else {
      setTabelIdx(0);
      setHeaderRow(0);
      setPeta(tebakPemetaan(bidang, hasil.tabel[0]?.baris?.[0] || []).peta);
      setGalat("Tidak ada judul kolom yang cocok otomatis dengan kolom tab ini. Pilih tabel lain atau atur pemetaan kolom di bawah.");
    }
  };

  const bacaFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setNamaFile(file.name);
    setPesan("");
    setGalat("");
    setBerkas(null);
    setTabelIdx(-1);
    setPeta([]);
    setHeaderRow(0);
    setMemuat(true);
    try {
      const hasil = await bacaBerkasImpor(file);
      setBerkas(hasil);
      terapkanHasil(hasil);
    } catch (err) {
      setGalat(err?.message || "Gagal membaca berkas.");
    } finally {
      setMemuat(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const pilihTabel = (idx) => {
    if (!berkas) return;
    setTabelIdx(idx);
    setPesan("");
    const a = analisisTabelBidang(berkas.tabel[idx].baris, bidang);
    if (a) {
      setHeaderRow(a.headerRow);
      setPeta(a.peta);
      setGalat("");
    } else {
      setHeaderRow(0);
      setPeta(tebakPemetaan(bidang, berkas.tabel[idx].baris[0] || []).peta);
      setGalat("Tidak ada judul kolom yang cocok otomatis di tabel ini. Atur baris judul dan pemetaan kolom.");
    }
  };

  const gantiBarisJudul = (nomorSatuBasis) => {
    if (!tabel) return;
    const r = Math.max(0, Math.min(tabel.baris.length - 1, Number(nomorSatuBasis || 1) - 1));
    setHeaderRow(r);
    setPeta(tebakPemetaan(bidang, tabel.baris[r] || []).peta);
    setGalat("");
  };

  const gantiPeta = (indexKolom, field) => {
    setPeta((lama) => {
      const baru = Array.isArray(lama) ? [...lama] : [];
      while (baru.length < headers.length) baru.push("");
      baru[indexKolom] = field;
      return baru;
    });
  };

  const simpan = async () => {
    if (sibuk || !pratinjau || pratinjau.galat || pratinjau.jumlahValid === 0) return;
    setSibuk(true);
    try {
      await onImpor(pratinjau.baris.filter((b) => b.lengkap).map((b) => b.nilai));
      setPesan(`${pratinjau.jumlahValid} baris berhasil diimpor dari ${namaFile}.`);
      setBerkas(null);
      setTabelIdx(-1);
      setPeta([]);
      setHeaderRow(0);
      setNamaFile("");
      setGalat("");
    } catch (err) {
      setPesan(`Gagal menyimpan: ${err?.message || "koneksi bermasalah"}`);
    } finally {
      setSibuk(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-outline btn-sm gap-1 border-stone-300 text-stone-700"
        onClick={() => setTerbuka(true)}
        title="Impor dari Excel, CSV, Word, PowerPoint, atau PDF"
      >
        <Upload size={14} /> {label}
      </button>

      {terbuka && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/50 p-3 md:p-6" data-html2canvas-ignore="true">
          <div className="w-full max-w-3xl rounded-2xl border border-stone-200 bg-white shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-4 py-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-stone-800">
                <FileSpreadsheet size={18} /> Impor Data Tab
              </h3>
              <button className="btn btn-ghost btn-xs text-stone-500" type="button" onClick={tutup}>
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 p-4">
              <p className="text-xs text-stone-600">
                Pilih berkas (Excel, CSV, Word, PowerPoint, PDF). Website akan mencari tabel yang kolomnya cocok dengan tab ini.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={inputRef}
                  type="file"
                  accept={ATRIBUT_ACCEPT}
                  className="file-input file-input-bordered file-input-sm w-full max-w-md text-xs"
                  onChange={bacaFile}
                  disabled={memuat || sibuk}
                />
                {namaFile && <span className="text-xs text-stone-500">{namaFile}</span>}
                {memuat && <span className="text-xs text-stone-500">Membaca berkas...</span>}
              </div>
              <p className="text-[11px] text-stone-500">Format: {FORMAT_DIDUKUNG}.</p>

              {pesan && (
                <p className={`rounded-lg border px-3 py-2 text-xs ${pesan.includes("Gagal") ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
                  {pesan}
                </p>
              )}
              {galat && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{galat}</p>}

              {berkas && (
                <div className="space-y-2 rounded-xl border border-stone-200 p-3">
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="flex flex-col gap-1 text-xs font-semibold text-stone-600">
                      Lembar / tabel
                      <select
                        className="select select-bordered select-xs max-w-md text-xs font-normal"
                        value={tabelIdx}
                        onChange={(e) => pilihTabel(Number(e.target.value))}
                      >
                        {berkas.tabel.map((t, i) => (
                          <option key={`${t.nama}-${i}`} value={i}>
                            {t.nama} ({t.baris.length} baris)
                          </option>
                        ))}
                      </select>
                    </label>
                    {tabel && (
                      <label className="flex flex-col gap-1 text-xs font-semibold text-stone-600">
                        Baris judul kolom
                        <input
                          type="number"
                          min={1}
                          max={tabel.baris.length}
                          value={headerRow + 1}
                          onChange={(e) => gantiBarisJudul(e.target.value)}
                          className="input input-bordered input-xs w-24 text-xs font-normal"
                        />
                      </label>
                    )}
                  </div>
                  {tabel && (
                    <details className="rounded-lg border border-stone-200 bg-stone-50/60 px-2 py-1 text-xs">
                      <summary className="cursor-pointer py-1 font-semibold text-stone-700">
                        Pemetaan kolom ({headers.filter((h, i) => String(h || "").trim() || peta[i]).length} kolom)
                      </summary>
                      <div className="grid gap-2 pb-2 pt-1 sm:grid-cols-2">
                        {headers.map((h, i) => {
                          const judulKolom = String(h || "").trim();
                          if (!judulKolom && !peta[i]) return null;
                          return (
                            <label key={i} className="flex items-center gap-2 text-xs">
                              <span className="min-w-0 flex-1 truncate text-stone-600" title={judulKolom || `Kolom ${i + 1}`}>
                                {judulKolom || `(tanpa judul) kolom ${i + 1}`}
                              </span>
                              <span className="text-stone-400">→</span>
                              <select
                                value={peta[i] || ""}
                                onChange={(e) => gantiPeta(i, e.target.value)}
                                className="select select-bordered select-xs w-36 text-xs"
                              >
                                <option value="">Abaikan</option>
                                {kolom.map((k) => (
                                  <option key={k.id} value={k.id}>
                                    {k.nama || k.id}
                                  </option>
                                ))}
                              </select>
                            </label>
                          );
                        })}
                      </div>
                    </details>
                  )}
                </div>
              )}

              {berkas && pratinjau && !pratinjau.galat && (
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
                    <p className="text-xs italic text-stone-500">Tidak ada baris data di bawah baris judul yang dipilih.</p>
                  ) : (
                    <div className="max-h-72 overflow-auto rounded-lg border border-stone-200">
                      <table className="table table-xs w-full">
                        <thead className="sticky top-0 bg-stone-50">
                          <tr>
                            <th>#</th>
                            {kolom.map((k) => (
                              <th key={k.id} className="whitespace-nowrap">{k.nama || k.id}</th>
                            ))}
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pratinjau.baris.slice(0, 200).map((b) => (
                            <tr key={b.no} className={b.lengkap ? "" : "bg-red-50/60"}>
                              <td className="text-stone-400">{b.no}</td>
                              {kolom.map((k) => {
                                const v = b.nilai[k.id];
                                const tampil = typeof v === "boolean" ? (v ? "Ya" : "Tidak") : v === "" || v === undefined ? "-" : String(v);
                                return <td key={k.id} className="whitespace-pre-line align-top">{tampil}</td>;
                              })}
                              <td>
                                {b.lengkap ? (
                                  <span className="font-semibold text-emerald-700">OK</span>
                                ) : (
                                  <span className="text-red-700">Wajib diisi: {b.kurang.join(", ")}</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {pratinjau.baris.length > 200 && (
                        <p className="px-2 py-1 text-[11px] text-stone-500">Menampilkan 200 baris pertama dari {pratinjau.baris.length} baris.</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {pratinjau?.galat && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{pratinjau.galat}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-stone-200 px-4 py-3">
              <button type="button" className="btn btn-ghost btn-sm text-stone-600" onClick={tutup}>
                Tutup
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={sibuk || memuat || !pratinjau || pratinjau.galat || pratinjau.jumlahValid === 0}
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

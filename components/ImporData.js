// components/ImporData.js
// Impor data dari banyak format berkas: Excel, CSV, Word, PowerPoint, PDF.
// Alur: pilih jenis → pilih berkas → sistem mencari tabel yang cocok →
// periksa pratinjau & pemetaan kolom → Simpan. Hasilnya data biasa yang bisa diedit.
"use client";

import { useMemo, useRef, useState } from "react";
import { Upload, Download, X, CheckCircle2, AlertTriangle, FileSpreadsheet } from "lucide-react";
import { JENIS_IMPOR, cocokItem, contohCsv, buatItemImpor } from "@/lib/imporData";
import { bacaBerkasImpor, ATRIBUT_ACCEPT, FORMAT_DIDUKUNG } from "@/lib/imporBerkas";
import {
  analisisTabelImpor,
  bidangDariJenis,
  cariDugaanVendorMirip,
  cariKandidatTabel,
  pratinjauTabelImpor,
  tebakPemetaan,
} from "@/lib/imporTabel";

export default function ImporData({
  jenisList = ["kegiatan"],
  konteks = {},
  onImpor,
  label = "Impor Data",
  canEdit = true,
}) {
  const [terbuka, setTerbuka] = useState(false);
  const [jenis, setJenis] = useState(jenisList[0]);
  const [berkas, setBerkas] = useState(null);
  const [tabelIdx, setTabelIdx] = useState(-1);
  const [headerRow, setHeaderRow] = useState(0);
  const [peta, setPeta] = useState([]);
  const [keputusanMirip, setKeputusanMirip] = useState({});
  const [kategoriBawaan, setKategoriBawaan] = useState("");
  const [kategoriPerBaris, setKategoriPerBaris] = useState({});
  const [namaFile, setNamaFile] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [memuat, setMemuat] = useState(false);
  const [pesan, setPesan] = useState("");
  const [galat, setGalat] = useState("");
  const inputRef = useRef(null);

  const def = JENIS_IMPOR[jenis];
  const bidang = useMemo(() => bidangDariJenis(jenis), [jenis]);
  const tabel = berkas && tabelIdx >= 0 ? berkas.tabel[tabelIdx] : null;

  const pratinjauDasar = useMemo(() => {
    if (!tabel) return null;
    try {
      return pratinjauTabelImpor(jenis, tabel.baris, headerRow, peta, konteks);
    } catch (err) {
      return { galat: err?.message || "Gagal membaca tabel.", baris: [], jumlahValid: 0, jumlahSalah: 0 };
    }
  }, [jenis, tabel, headerRow, peta, konteks]);

  const daftarKategoriVendor = useMemo(
    () => (Array.isArray(konteks?.vendorKategoriList) ? konteks.vendorKategoriList : []),
    [konteks]
  );

  // Untuk vendor, kategori tidak boleh diisi diam-diam dengan "Lainnya".
  // Baris tanpa kategori sah harus dipilihkan kategori bawaan atau per baris.
  const pratinjau = useMemo(() => {
    if (jenis !== "vendor") return pratinjauDasar;
    if (!pratinjauDasar || pratinjauDasar.galat) return pratinjauDasar;
    const baris = pratinjauDasar.baris.map((b) => {
      const dariFile = String(b.sel.kategori || "").trim();
      const pilihan = kategoriPerBaris[b.no] !== undefined
        ? kategoriPerBaris[b.no]
        : (dariFile || kategoriBawaan);
      const sel = pilihan === b.sel.kategori ? b.sel : { ...b.sel, kategori: pilihan };
      const galat = [...b.galat];
      if (!pilihan) galat.push("Kategori vendor belum dipilih.");
      else if (daftarKategoriVendor.length > 0 && !cocokItem(daftarKategoriVendor, pilihan)) {
        galat.push(`Kategori "${pilihan}" tidak dikenali.`);
      }
      return { ...b, sel, galat };
    });
    return {
      ...pratinjauDasar,
      baris,
      jumlahValid: baris.filter((b) => b.galat.length === 0).length,
      jumlahSalah: baris.filter((b) => b.galat.length > 0).length,
    };
  }, [pratinjauDasar, jenis, kategoriPerBaris, kategoriBawaan, daftarKategoriVendor]);

  // Pemeriksaan vendor yang sudah ada / mirip (hanya untuk impor vendor).
  const dugaanVendor = useMemo(() => {
    if (jenis !== "vendor" || !pratinjau || pratinjau.galat) return [];
    const daftarVendor = Array.isArray(konteks?.vendorList) ? konteks.vendorList : [];
    return pratinjau.baris.map((b) => (b.galat.length === 0 ? cariDugaanVendorMirip(b.sel.nama, daftarVendor) : null));
  }, [jenis, pratinjau, konteks]);

  const jumlahSiapSimpan = useMemo(() => {
    if (!pratinjau || pratinjau.galat) return 0;
    if (jenis !== "vendor") return pratinjau.jumlahValid;
    let jumlah = 0;
    pratinjau.baris.forEach((b, i) => {
      if (b.galat.length > 0) return;
      const d = dugaanVendor[i];
      if (d && !d.yakin && (keputusanMirip[b.no] || "baru") === "lewati") return;
      jumlah += 1;
    });
    return jumlah;
  }, [pratinjau, jenis, dugaanVendor, keputusanMirip]);

  const resetBerkas = () => {
    setBerkas(null);
    setTabelIdx(-1);
    setHeaderRow(0);
    setPeta([]);
    setKeputusanMirip({});
    setKategoriBawaan("");
    setKategoriPerBaris({});
    setNamaFile("");
    setPesan("");
    setGalat("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const tutup = () => {
    if (sibuk) return;
    setTerbuka(false);
    resetBerkas();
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

  // Pasang hasil pembacaan berkas ke tampilan untuk jenis impor yang dipilih.
  const terapkanHasil = (hasil, jenisId) => {
    const kandidat = cariKandidatTabel(jenisId, hasil.tabel, konteks);
    if (kandidat) {
      setTabelIdx(kandidat.index);
      setHeaderRow(kandidat.headerRow);
      setPeta(kandidat.peta);
      setGalat("");
      return;
    }
    const defBaru = JENIS_IMPOR[jenisId];
    setTabelIdx(0);
    setHeaderRow(0);
    setPeta(tebakPemetaan(bidangDariJenis(jenisId), hasil.tabel[0]?.baris?.[0] || []).peta);
    setGalat(
      `Berkas terbaca (${hasil.tabel.length} lembar/tabel), tetapi tidak ada tabel yang cocok dengan ${defBaru?.label || jenisId}. ` +
        `Pilih lembar lain di bawah, atau atur baris judul & pemetaan kolom secara manual.`
    );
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
    setKategoriBawaan("");
    setKategoriPerBaris({});
    setMemuat(true);
    try {
      const hasil = await bacaBerkasImpor(file);
      setBerkas(hasil);
      terapkanHasil(hasil, jenis);
    } catch (err) {
      setGalat(err?.message || "Gagal membaca berkas.");
    } finally {
      setMemuat(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const pilihJenis = (id) => {
    if (id === jenis) return;
    setJenis(id);
    setPesan("");
    setGalat("");
    setKeputusanMirip({});
    setKategoriBawaan("");
    setKategoriPerBaris({});
    if (berkas) terapkanHasil(berkas, id);
  };

  const pilihTabel = (idx) => {
    if (!berkas) return;
    setTabelIdx(idx);
    setPesan("");
    setKeputusanMirip({});
    setKategoriBawaan("");
    setKategoriPerBaris({});
    const a = analisisTabelImpor(jenis, berkas.tabel[idx].baris, konteks);
    if (a) {
      setHeaderRow(a.headerRow);
      setPeta(a.peta);
      setGalat("");
    } else {
      setHeaderRow(0);
      setPeta(tebakPemetaan(bidang, berkas.tabel[idx].baris[0] || []).peta);
      setGalat("Tidak ada judul kolom yang cocok otomatis di tabel ini. Atur baris judul dan pemetaan kolom di bawah.");
    }
  };

  const gantiBarisJudul = (nomorSatuBasis) => {
    if (!tabel) return;
    const r = Math.max(0, Math.min(tabel.baris.length - 1, Number(nomorSatuBasis || 1) - 1));
    setHeaderRow(r);
    setPeta(tebakPemetaan(bidang, tabel.baris[r] || []).peta);
    setKeputusanMirip({});
    setKategoriBawaan("");
    setKategoriPerBaris({});
    setGalat("");
  };

  const gantiPeta = (kolom, field) => {
    setKeputusanMirip({});
    setKategoriPerBaris({});
    setPeta((lama) => {
      const baru = Array.isArray(lama) ? [...lama] : [];
      while (baru.length < (tabel?.baris?.[headerRow]?.length || 0)) baru.push("");
      baru[kolom] = field;
      return baru;
    });
  };

  const simpan = async () => {
    if (!pratinjau || pratinjau.galat || sibuk) return;
    const item = [];
    let dilewati = 0;
    pratinjau.baris.forEach((b, i) => {
      if (b.galat.length > 0) return;
      let sel = b.sel;
      if (jenis === "vendor") {
        const d = dugaanVendor[i];
        if (d && !d.yakin) {
          const pilihan = keputusanMirip[b.no] || "baru";
          if (pilihan === "lewati") {
            dilewati += 1;
            return;
          }
          // Pengguna memilih menggabung ke vendor yang sudah ada: pakai nama
          // vendor itu supaya aturan penggabungan yang sudah ada yang bekerja.
          if (pilihan === "gabung") sel = { ...sel, nama: d.vendor.nama };
        }
      }
      const dibuat = buatItemImpor(jenis, sel, konteks);
      if (dibuat) item.push(dibuat);
    });
    if (item.length === 0) {
      setPesan(dilewati > 0 ? "Semua baris yang benar dilewati." : "Tidak ada baris benar yang bisa disimpan.");
      return;
    }
    setSibuk(true);
    try {
      await onImpor(jenis, item);
      setPesan(
        `${item.length} data ${JENIS_IMPOR[jenis]?.label || jenis} berhasil disimpan.` +
          (dilewati > 0 ? ` ${dilewati} baris dilewati.` : "")
      );
      setBerkas(null);
      setTabelIdx(-1);
      setHeaderRow(0);
      setPeta([]);
      setKeputusanMirip({});
      setKategoriBawaan("");
      setKategoriPerBaris({});
      setNamaFile("");
      if (inputRef.current) inputRef.current.value = "";
    } catch (err) {
      setPesan(`Gagal menyimpan: ${err?.message || "koneksi bermasalah"}`);
    } finally {
      setSibuk(false);
    }
  };

  if (!canEdit) return null;

  const headers = tabel?.baris?.[headerRow] || [];
  const warnaPesan = /Gagal|Tidak|berkas terbaca|tidak ada/i.test(pesan)
    ? "border-red-200 bg-red-50 text-red-700"
    : "border-emerald-200 bg-emerald-50 text-emerald-700";

  return (
    <>
      <button
        type="button"
        className="btn btn-outline btn-sm gap-1 text-stone-700"
        onClick={() => setTerbuka(true)}
        data-html2canvas-ignore="true"
        title="Impor data dari Excel, CSV, Word, PowerPoint, atau PDF"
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
                <FileSpreadsheet size={18} /> Impor Data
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
                      onClick={() => pilihJenis(id)}
                    >
                      {JENIS_IMPOR[id]?.label || id}
                    </button>
                  ))}
                </div>
              )}

              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-600 space-y-2">
                <p className="font-semibold text-stone-700">Cara pakai</p>
                <ol className="list-decimal space-y-1 pl-4">
                  <li>Pilih berkas — tidak perlu disimpan ulang ke CSV. Excel, CSV, Word, PowerPoint, dan PDF bisa langsung diunggah.</li>
                  <li>Website mencari sendiri tabel yang cocok dengan jenis data yang dipilih.</li>
                  <li>Periksa pratinjau. Kalau perlu, pilih lembar lain atau sesuaikan pemetaan kolom.</li>
                  <li>Tekan Simpan untuk memasukkan baris yang benar.</li>
                </ol>
                <p className="text-[11px] text-stone-500">Format: {FORMAT_DIDUKUNG}.</p>
                <button type="button" className="btn btn-outline btn-xs text-stone-700 gap-1" onClick={unduhContoh}>
                  <Download size={13} /> Unduh contoh CSV ({def?.kolom.map((k) => def.judulKolom[k]).join("; ")})
                </button>
              </div>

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

              {pesan && <p className={`rounded-lg border px-3 py-2 text-xs ${warnaPesan}`}>{pesan}</p>}

              {galat && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{galat}</p>
              )}

              {berkas && (
                <div className="space-y-2 rounded-xl border border-stone-200 p-3">
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="flex flex-col gap-1 text-xs font-semibold text-stone-600">
                      Lembar / tabel yang dibaca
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
                    <p className="text-[11px] text-stone-500">
                      Sumber: {tabel.asal}. Kolom di bawah ini berasal dari baris judul ke-{headerRow + 1}. Pilih tujuan tiap kolom;
                      pilih &quot;Abaikan&quot; untuk kolom yang tidak dipakai. Beberapa kolom boleh menuju tujuan yang sama.
                    </p>
                  )}
                  {tabel && (
                    <details className="rounded-lg border border-stone-200 bg-stone-50/60 px-2 py-1 text-xs" open={peta.length === 0}>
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
                                className="select select-bordered select-xs w-32 text-xs"
                              >
                                <option value="">Abaikan</option>
                                {def?.kolom.map((k) => (
                                  <option key={k} value={k}>
                                    {def.judulKolom[k] || k}
                                  </option>
                                ))}
                              </select>
                            </label>
                          );
                        })}
                        {headers.length === 0 && <p className="text-xs italic text-stone-500">Tidak ada judul kolom.</p>}
                      </div>
                    </details>
                  )}
                </div>
              )}

              {jenis === "vendor" && berkas && pratinjau && !pratinjau.galat && (
                <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
                  <label className="flex flex-col gap-1 font-semibold text-stone-700 sm:max-w-md">
                    Kategori untuk vendor yang belum punya kategori di file
                    <select
                      className="select select-bordered select-xs w-full text-xs font-normal"
                      value={kategoriBawaan}
                      onChange={(e) => setKategoriBawaan(e.target.value)}
                    >
                      <option value="">— pilih kategori —</option>
                      {daftarKategoriVendor.map((k) => (
                        <option key={k.id} value={k.label}>
                          {k.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="text-[11px] text-stone-600">
                    Tidak ada lagi pengisian otomatis ke &quot;Lainnya&quot;. Pilih kategori di sini untuk semua baris yang belum
                    punya kategori, atau atur per baris lewat kolom Kategori di pratinjau. Baris yang kategorinya belum dipilih
                    tidak bisa disimpan.
                  </p>
                </div>
              )}

              {pratinjau?.galat && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{pratinjau.galat}</p>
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
                            {def?.kolom.map((k) => (
                              <th key={k} className="whitespace-nowrap">{def.judulKolom[k] || k}</th>
                            ))}
                            <th>Status</th>
                            {jenis === "vendor" && <th className="min-w-[220px]">Kecocokan vendor</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {pratinjau.baris.slice(0, 200).map((b, i) => {
                            const benar = b.galat.length === 0;
                            const dugaan = dugaanVendor[i];
                            return (
                              <tr key={b.no} className={benar ? "" : "bg-red-50/60"}>
                                <td className="text-stone-400">{b.no}</td>
                                {def.kolom.map((k) => (
                                  <td key={k} className="whitespace-pre-line align-top">
                                    {jenis === "vendor" && k === "kategori" ? (
                                      <select
                                        className="select select-bordered select-xs min-w-[140px] text-xs"
                                        value={b.sel[k] || ""}
                                        onChange={(e) =>
                                          setKategoriPerBaris((lama) => ({ ...lama, [b.no]: e.target.value }))
                                        }
                                      >
                                        <option value="">— pilih —</option>
                                        {daftarKategoriVendor.map((kat) => (
                                          <option key={kat.id} value={kat.label}>
                                            {kat.label}
                                          </option>
                                        ))}
                                        {b.sel[k] && !cocokItem(daftarKategoriVendor, b.sel[k]) && (
                                          <option value={b.sel[k]}>{b.sel[k]} (tidak dikenali)</option>
                                        )}
                                      </select>
                                    ) : (
                                      b.sel[k] || "-"
                                    )}
                                  </td>
                                ))}
                                <td>
                                  {benar ? (
                                    <span className="text-emerald-700 font-semibold">OK</span>
                                  ) : (
                                    <span className="text-red-700">{b.galat.join(" ")}</span>
                                  )}
                                </td>
                                {jenis === "vendor" && (
                                  <td>
                                    {!benar ? (
                                      <span className="text-stone-400">-</span>
                                    ) : dugaan?.yakin ? (
                                      <span className="text-emerald-700">
                                        Digabung ke <b>{dugaan.vendor.nama}</b>
                                      </span>
                                    ) : dugaan ? (
                                      <div className="space-y-1">
                                        <p className="text-amber-700">
                                          Mungkin sama dengan <b>{dugaan.vendor.nama}</b> ({Math.round(dugaan.skor * 100)}%)
                                        </p>
                                        <select
                                          className="select select-bordered select-xs w-full text-xs"
                                          value={keputusanMirip[b.no] || "baru"}
                                          onChange={(e) => setKeputusanMirip((lama) => ({ ...lama, [b.no]: e.target.value }))}
                                        >
                                          <option value="baru">Buat vendor baru</option>
                                          <option value="gabung">Gabung ke {dugaan.vendor.nama}</option>
                                          <option value="lewati">Lewati baris ini</option>
                                        </select>
                                      </div>
                                    ) : (
                                      <span className="text-stone-400">Vendor baru</span>
                                    )}
                                  </td>
                                )}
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
                disabled={sibuk || memuat || !pratinjau || pratinjau.galat || jumlahSiapSimpan === 0}
                onClick={simpan}
              >
                {sibuk ? "Menyimpan..." : `Simpan ${jumlahSiapSimpan} data`}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

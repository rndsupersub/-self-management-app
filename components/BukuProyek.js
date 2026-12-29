// components/BukuProyek.js
"use client";

import { useMemo, useState } from "react";
import {
  BookOpen, Plus, Pencil, Trash2, Eye, ArrowLeft, Save, X,
  CheckCircle2, Circle, Link as LinkIcon, ListChecks, FileText, RefreshCw,
  FolderOpen, History,
} from "lucide-react";
import ExportPDFButton from "@/components/ExportPDFButton";
import {
  bukuBaru, normalisasiBuku, progresBuku, ringkasBuku, formatTanggalBuku,
  babKosong, berkasKosong, checklistKosong, isiAwalBab, STATUS_BUKU,
} from "@/lib/bukuProyek";

const namaAman = (teks) =>
  String(teks || "Buku")
    .replace(/[^\w\d\- ]+/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .slice(0, 70) || "Buku";

function BilahProgres({ persen }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
      <div className="h-full rounded-full bg-stone-700 transition-all" style={{ width: `${persen}%` }} />
    </div>
  );
}

function LabelStatus({ status }) {
  const selesai = status === "selesai";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
        selesai
          ? "border-green-200 bg-green-50 text-green-700"
          : "border-amber-200 bg-amber-50 text-amber-700"
      }`}
    >
      {selesai ? <CheckCircle2 size={11} /> : <Circle size={11} />}
      {selesai ? "Selesai" : "Draf"}
    </span>
  );
}

// ======================= TAMPILAN BACA =======================
function LihatBuku({ buku, onKembali, onEdit, onHapus, canEdit = true }) {
  const data = useMemo(() => normalisasiBuku(buku), [buku]);
  const progres = progresBuku(data);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2" data-html2canvas-ignore="true">
        <button className="btn btn-ghost btn-sm text-gray-600 flex items-center gap-1" onClick={onKembali}>
          <ArrowLeft size={16} /> Kembali ke daftar buku
        </button>
        <div className="flex flex-wrap items-center justify-end gap-1">
          <ExportPDFButton
            targetId="buku-cetak"
            fileName={`Buku_${namaAman(data.judul)}.pdf`}
            title={data.judul}
          />
          {canEdit && (
            <button className="btn btn-outline btn-sm text-gray-700" onClick={onEdit}>
              <Pencil size={14} /> Edit
            </button>
          )}
          {canEdit && (
            <button className="btn btn-ghost btn-sm text-stone-400 hover:text-error" onClick={onHapus}>
              <Trash2 size={14} /> Hapus
            </button>
          )}
        </div>
      </div>

      <div id="buku-cetak" className="space-y-3" data-cetak-area="true">
        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-5 space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                <BookOpen size={24} className="text-stone-500" /> {data.judul}
              </h2>
              <LabelStatus status={data.status} />
            </div>
            <p className="text-sm text-stone-600">
              {data.produk ? `Produk: ${data.produk} · ` : ""}
              Diperbarui {formatTanggalBuku(data.updatedAt)} · {ringkasBuku(data)}
            </p>
            <BilahProgres persen={progres.persen} />
            {data.ringkasan && <p className="text-sm text-gray-800 whitespace-pre-wrap pt-1">{data.ringkasan}</p>}
          </div>
        </div>

        {data.bab.map((b, i) => (
          <div key={b.id} className="card bg-white shadow border border-gray-200 break-inside-avoid">
            <div className="card-body p-4 space-y-1">
              <h3 className="text-base font-bold text-gray-800">
                {i + 1}. {b.judul}
              </h3>
              {b.isi ? (
                <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">{b.isi}</p>
              ) : (
                <p className="text-sm text-gray-400 italic">Belum diisi.</p>
              )}
            </div>
          </div>
        ))}

        {data.berkas.length > 0 && (
          <div className="card bg-white shadow border border-gray-200 break-inside-avoid">
            <div className="card-body p-4 space-y-2">
              <h3 className="text-base font-bold text-gray-800 flex items-center gap-2">
                <FolderOpen size={16} /> Berkas & Tautan ({data.berkas.length})
              </h3>
              <ul className="space-y-1">
                {data.berkas.map((f) => (
                  <li key={f.id} className="text-sm">
                    {f.url ? (
                      <a
                        href={f.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link link-primary inline-flex items-center gap-1 break-all"
                      >
                        <LinkIcon size={12} /> {f.label || f.url}
                      </a>
                    ) : (
                      <span className="text-gray-700">{f.label || "(tanpa nama)"}</span>
                    )}
                    {f.catatan && <span className="text-xs text-gray-500"> — {f.catatan}</span>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {data.checklist.length > 0 && (
          <div className="card bg-white shadow border border-gray-200 break-inside-avoid">
            <div className="card-body p-4 space-y-2">
              <h3 className="text-base font-bold text-gray-800 flex items-center gap-2">
                <ListChecks size={16} /> Checklist Kualitas ({progres.cekSelesai}/{progres.totalCek})
              </h3>
              <ul className="space-y-1">
                {data.checklist.map((c) => (
                  <li key={c.id} className="flex items-start gap-2 text-sm">
                    {c.selesai ? (
                      <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-green-600" />
                    ) : (
                      <Circle size={15} className="mt-0.5 shrink-0 text-stone-300" />
                    )}
                    <span className={c.selesai ? "text-gray-700" : "text-gray-500"}>{c.teks || "(kosong)"}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ======================= EDITOR =======================
function EditorBuku({ awal, brand = {}, vendorList = [], kegiatanList = [], onSimpan, onBatal }) {
  const [buku, setBuku] = useState(() => normalisasiBuku(awal || bukuBaru(brand, vendorList, kegiatanList)));

  const ubah = (patch) => setBuku((b) => ({ ...b, ...patch }));
  const ubahBab = (id, patch) =>
    setBuku((b) => ({ ...b, bab: b.bab.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  const ubahBerkas = (id, patch) =>
    setBuku((b) => ({ ...b, berkas: b.berkas.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  const ubahCek = (id, patch) =>
    setBuku((b) => ({ ...b, checklist: b.checklist.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));

  const ambilDataBrand = () => {
    const isiAwal = isiAwalBab(brand, vendorList, kegiatanList);
    setBuku((b) => ({
      ...b,
      bab: b.bab.map((x) => {
        const baru = isiAwal[x.judul];
        if (baru === undefined) return x;
        return x.isi.trim() ? x : { ...x, isi: baru };
      }),
    }));
  };

  const simpan = () => {
    if (!buku.judul.trim()) return;
    onSimpan({ ...buku, updatedAt: new Date().toISOString() });
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 p-2 md:p-6" data-html2canvas-ignore="true">
      <div className="card mx-auto w-full max-w-4xl bg-white shadow-xl">
        <div className="card-body space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-gray-800 flex items-center gap-2">
              <BookOpen size={18} className="text-stone-500" /> {awal?.id ? "Edit Buku Proyek" : "Buku Proyek Baru"}
            </h3>
            <button className="btn btn-ghost btn-sm text-gray-700" onClick={onBatal} title="Tutup">
              <X size={18} />
            </button>
          </div>

          <div className="grid gap-2 md:grid-cols-2">
            <label className="text-xs font-semibold text-gray-600">
              Judul buku
              <input
                className="input input-bordered input-sm mt-0.5 w-full bg-white font-semibold text-gray-800"
                value={buku.judul}
                onChange={(e) => ubah({ judul: e.target.value })}
                placeholder="Buku Produksi Jok Set"
                autoFocus
              />
            </label>
            <label className="text-xs font-semibold text-gray-600">
              Nama produk
              <input
                className="input input-bordered input-sm mt-0.5 w-full bg-white text-gray-800"
                value={buku.produk}
                onChange={(e) => ubah({ produk: e.target.value })}
                placeholder="mis. Jok Set Handgrips"
              />
            </label>
            <label className="text-xs font-semibold text-gray-600">
              Status
              <select
                className="select select-bordered select-sm mt-0.5 w-full bg-white text-gray-800"
                value={buku.status}
                onChange={(e) => ubah({ status: e.target.value })}
              >
                {STATUS_BUKU.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </label>
            <div className="flex items-end">
              <button className="btn btn-outline btn-sm w-full text-gray-700" onClick={ambilDataBrand}>
                <RefreshCw size={14} className="mr-1" /> Ambil data brand (vendor & kegiatan)
              </button>
            </div>
          </div>

          <label className="text-xs font-semibold text-gray-600">
            Ringkasan singkat
            <textarea
              className="textarea textarea-bordered mt-0.5 w-full bg-white text-sm text-gray-800"
              rows={2}
              value={buku.ringkasan}
              onChange={(e) => ubah({ ringkasan: e.target.value })}
              placeholder="Untuk siapa produk ini dan kenapa buku ini dibuat."
            />
          </label>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-gray-700 flex items-center gap-1">
                <FileText size={14} /> Bab buku ({buku.bab.length})
              </p>
              <button
                className="btn btn-outline btn-xs text-gray-700"
                onClick={() => setBuku((b) => ({ ...b, bab: [...b.bab, babKosong()] }))}
              >
                <Plus size={12} /> Bab
              </button>
            </div>
            {buku.bab.map((b, i) => (
              <div key={b.id} className="rounded border border-gray-200 bg-gray-50 p-2 space-y-1">
                <div className="flex items-center gap-1">
                  <span className="text-[10px] font-semibold text-stone-400 w-4">{i + 1}</span>
                  <input
                    className="input input-bordered input-xs flex-1 bg-white font-semibold text-gray-800"
                    value={b.judul}
                    onChange={(e) => ubahBab(b.id, { judul: e.target.value })}
                    placeholder="Nama bab"
                  />
                  <button
                    className="btn btn-ghost btn-xs text-stone-400 hover:text-error"
                    onClick={() => {
                      if (!confirm(`Hapus bab "${b.judul}"?`)) return;
                      setBuku((s) => ({ ...s, bab: s.bab.filter((x) => x.id !== b.id) }));
                    }}
                    title="Hapus bab"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <textarea
                  className="textarea textarea-bordered w-full bg-white text-sm text-gray-800"
                  rows={4}
                  value={b.isi}
                  onChange={(e) => ubahBab(b.id, { isi: e.target.value })}
                  placeholder={b.petunjuk || "Tulis isi bab ini..."}
                />
                {b.petunjuk && <p className="text-[10px] text-gray-400">{b.petunjuk}</p>}
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-gray-700 flex items-center gap-1">
                <FolderOpen size={14} /> Berkas & tautan ({buku.berkas.length})
              </p>
              <button
                className="btn btn-outline btn-xs text-gray-700"
                onClick={() => setBuku((b) => ({ ...b, berkas: [...b.berkas, berkasKosong()] }))}
              >
                <Plus size={12} /> Berkas
              </button>
            </div>
            {buku.berkas.map((f) => (
              <div key={f.id} className="flex flex-wrap items-center gap-1">
                <input
                  className="input input-bordered input-xs w-40 bg-white text-gray-800"
                  value={f.label}
                  onChange={(e) => ubahBerkas(f.id, { label: e.target.value })}
                  placeholder="Nama berkas"
                />
                <input
                  type="url"
                  className="input input-bordered input-xs min-w-[180px] flex-1 bg-white text-gray-800"
                  value={f.url}
                  onChange={(e) => ubahBerkas(f.id, { url: e.target.value })}
                  placeholder="https://drive.google.com/..."
                />
                <input
                  className="input input-bordered input-xs w-40 bg-white text-gray-800"
                  value={f.catatan}
                  onChange={(e) => ubahBerkas(f.id, { catatan: e.target.value })}
                  placeholder="Catatan"
                />
                <button
                  className="btn btn-ghost btn-xs text-stone-400 hover:text-error"
                  onClick={() => setBuku((b) => ({ ...b, berkas: b.berkas.filter((x) => x.id !== f.id) }))}
                  title="Hapus berkas"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-gray-700 flex items-center gap-1">
                <ListChecks size={14} /> Checklist kualitas ({buku.checklist.length})
              </p>
              <button
                className="btn btn-outline btn-xs text-gray-700"
                onClick={() => setBuku((b) => ({ ...b, checklist: [...b.checklist, checklistKosong()] }))}
              >
                <Plus size={12} /> Checklist
              </button>
            </div>
            {buku.checklist.map((c) => (
              <div key={c.id} className="flex items-center gap-1">
                <input
                  type="checkbox"
                  className="checkbox checkbox-xs"
                  checked={c.selesai}
                  onChange={(e) => ubahCek(c.id, { selesai: e.target.checked })}
                />
                <input
                  className="input input-bordered input-xs flex-1 bg-white text-gray-800"
                  value={c.teks}
                  onChange={(e) => ubahCek(c.id, { teks: e.target.value })}
                  placeholder="Hal yang harus dicek"
                />
                <button
                  className="btn btn-ghost btn-xs text-stone-400 hover:text-error"
                  onClick={() => setBuku((b) => ({ ...b, checklist: b.checklist.filter((x) => x.id !== c.id) }))}
                  title="Hapus checklist"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>

          <div className="flex gap-2 border-t border-gray-200 pt-2">
            <button className="btn btn-primary btn-sm flex-1" onClick={simpan} disabled={!buku.judul.trim()}>
              <Save size={16} /> Simpan Buku
            </button>
            <button className="btn btn-ghost btn-sm text-gray-600" onClick={onBatal}>
              Batal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ======================= HALAMAN BUKU PROYEK =======================
export default function BukuProyek({
  bukuList = [],
  onUpdate,
  brandNama = "",
  brand = {},
  vendorList = [],
  kegiatanList = [],
  canEdit = true,
}) {
  const [editor, setEditor] = useState(null);
  const [dilihatId, setDilihatId] = useState(null);
  const [cari, setCari] = useState("");

  const data = useMemo(
    () => (Array.isArray(bukuList) ? bukuList.map(normalisasiBuku) : []),
    [bukuList]
  );
  const dilihat = dilihatId ? data.find((b) => b.id === dilihatId) || null : null;

  const terlihat = data.filter((b) => {
    if (!cari.trim()) return true;
    return `${b.judul} ${b.produk} ${b.ringkasan}`.toLowerCase().includes(cari.toLowerCase());
  });

  const simpan = (buku) => {
    const bersih = normalisasiBuku({ ...buku, updatedAt: new Date().toISOString() });
    const ada = data.some((d) => d.id === bersih.id);
    onUpdate(ada ? data.map((d) => (d.id === bersih.id ? bersih : d)) : [...data, bersih]);
    setEditor(null);
    setDilihatId(bersih.id);
  };

  const hapus = (buku) => {
    if (!confirm(`Hapus buku "${buku.judul}"? Isinya akan hilang dari daftar.`)) return;
    onUpdate(data.filter((d) => d.id !== buku.id));
    setDilihatId(null);
  };

  if (dilihat) {
    return (
      <>
        <LihatBuku
          buku={dilihat}
          canEdit={canEdit}
          onKembali={() => setDilihatId(null)}
          onEdit={() => setEditor({ mode: "edit", buku: dilihat })}
          onHapus={() => hapus(dilihat)}
        />
        {canEdit && editor && (
          <EditorBuku
            awal={editor.buku}
            brand={brand}
            vendorList={vendorList}
            kegiatanList={kegiatanList}
            onSimpan={simpan}
            onBatal={() => setEditor(null)}
          />
        )}
      </>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-gray-800 flex items-center gap-2">
                <BookOpen size={18} className="text-stone-500" /> Buku Proyek {brandNama ? `— ${brandNama}` : ""}
              </h3>
              <p className="mt-0.5 text-xs text-gray-500">
                Catatan master sebuah produk: spesifikasi, vendor, proses, trial &amp; error. Diisi bertahap
                selama pengerjaan, dipakai jadi panduan saat produk selesai.
              </p>
            </div>
            {canEdit && (
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setEditor({ mode: "baru", buku: null })}
                data-html2canvas-ignore="true"
              >
                <Plus size={14} /> Buku Baru
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="input input-bordered input-sm flex max-w-xs flex-1 items-center gap-2 bg-white">
              <History size={14} className="text-gray-400" />
              <input
                className="grow text-gray-800"
                placeholder="Cari buku / produk..."
                value={cari}
                onChange={(e) => setCari(e.target.value)}
              />
            </label>
            <span className="ml-auto text-xs text-gray-400">{terlihat.length} buku</span>
          </div>

          {terlihat.length === 0 ? (
            <div className="mt-3 rounded-lg border-2 border-dashed border-gray-200 py-10 text-center">
              <BookOpen size={40} className="mx-auto mb-2 text-gray-300" />
              <p className="text-sm text-gray-500">
                {canEdit
                  ? 'Belum ada buku proyek. Klik "Buku Baru" - kerangka bab sudah disiapkan, tinggal diisi sedikit-sedikit.'
                  : "Belum ada buku proyek untuk brand ini."}
              </p>
            </div>
          ) : (
            <div className="mt-3 grid gap-2 md:grid-cols-2">
              {terlihat.map((b) => {
                const progres = progresBuku(b);
                return (
                  <div key={b.id} className="rounded-lg border border-gray-200 bg-white p-3">
                    <div className="flex items-start justify-between gap-2">
                      <button className="flex flex-1 items-start gap-2 text-left" onClick={() => setDilihatId(b.id)}>
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-stone-600">
                          <BookOpen size={16} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-gray-800">{b.judul}</p>
                          <p className="mt-0.5 text-[11px] text-gray-500">
                            {b.produk ? `${b.produk} · ` : ""}{ringkasBuku(b)}
                          </p>
                          <p className="mt-1 flex items-center gap-1 text-[10px] text-gray-400">
                            Diubah {formatTanggalBuku(b.updatedAt)}
                          </p>
                        </div>
                      </button>
                      <div className="flex shrink-0 gap-0.5" data-html2canvas-ignore="true">
                        <button className="btn btn-outline btn-xs text-gray-700" onClick={() => setDilihatId(b.id)}>
                          <Eye size={12} /> Lihat
                        </button>
                        {canEdit && (
                          <>
                            <button
                              className="btn btn-ghost btn-xs text-stone-400 hover:text-stone-800"
                              onClick={() => setEditor({ mode: "edit", buku: b })}
                              title="Edit"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              className="btn btn-ghost btn-xs text-stone-400 hover:text-error"
                              onClick={() => hapus(b)}
                              title="Hapus"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="mt-2 space-y-1">
                      <div className="flex items-center justify-between">
                        <LabelStatus status={b.status} />
                        <span className="text-[10px] text-gray-500">{progres.persen}% rapi</span>
                      </div>
                      <BilahProgres persen={progres.persen} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {editor && (
        <EditorBuku
          awal={editor.buku}
          brand={brand}
          vendorList={vendorList}
          kegiatanList={kegiatanList}
          onSimpan={simpan}
          onBatal={() => setEditor(null)}
        />
      )}
    </div>
  );
}

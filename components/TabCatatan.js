// components/TabCatatan.js
// Tab berbentuk Catatan bebas (seperti papan ide sederhana).
"use client";

import { useMemo, useState } from "react";
import ModalPortal from "@/components/ModalPortal";
import { Plus, Pencil, Trash2, Search, X, Pin } from "lucide-react";

const idCatatan = () =>
  `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

function formatTanggal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

export default function TabCatatan({ definisi, data, onUpdate, canEdit = true }) {
  const daftar = Array.isArray(data) ? data : [];
  const [cari, setCari] = useState("");
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");

  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    const hasil = q
      ? daftar.filter((c) =>
          [c.judul, c.isi, c.label].some((v) => String(v || "").toLowerCase().includes(q))
        )
      : daftar;
    return [...hasil].sort((a, b) => {
      if (Boolean(a.semat) !== Boolean(b.semat)) return a.semat ? -1 : 1;
      return String(b.tanggal || b.dibuat || "").localeCompare(String(a.tanggal || a.dibuat || ""));
    });
  }, [daftar, cari]);

  const bukaTambah = () => {
    setError("");
    setForm({ mode: "tambah", id: null, judul: "", isi: "", label: "", tanggal: "", semat: false });
  };

  const bukaUbah = (c) => {
    setError("");
    setForm({
      mode: "ubah",
      id: c.id,
      judul: c.judul || "",
      isi: c.isi || "",
      label: c.label || "",
      tanggal: c.tanggal || "",
      semat: Boolean(c.semat),
    });
  };

  const simpan = () => {
    if (!form) return;
    if (!form.judul.trim() && !form.isi.trim()) {
      setError("Judul atau isi catatan wajib diisi.");
      return;
    }
    const isi = {
      judul: form.judul.trim(),
      isi: form.isi.trim(),
      label: form.label.trim(),
      tanggal: form.tanggal || "",
      semat: Boolean(form.semat),
    };
    const baru = form.mode === "ubah"
      ? daftar.map((c) => (c.id === form.id ? { ...c, ...isi, diubah: new Date().toISOString() } : c))
      : [...daftar, { id: idCatatan(), ...isi, dibuat: new Date().toISOString() }];
    onUpdate(baru);
    setForm(null);
    setError("");
  };

  const hapus = (c) => {
    if (!confirm("Hapus catatan ini?")) return;
    onUpdate(daftar.filter((x) => x.id !== c.id));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2" data-html2canvas-ignore="true">
        <label className="flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-sm">
          <Search size={14} className="text-stone-400" />
          <input
            type="text"
            className="w-36 bg-transparent text-sm text-stone-800 outline-none sm:w-52"
            placeholder="Cari catatan..."
            value={cari}
            onChange={(e) => setCari(e.target.value)}
          />
        </label>
        {canEdit && (
          <button type="button" className="btn btn-primary btn-sm gap-1" onClick={bukaTambah}>
            <Plus size={14} /> Tambah Catatan
          </button>
        )}
        <span className="text-xs text-stone-500">{tersaring.length} catatan</span>
      </div>

      {tersaring.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-400">
          Belum ada catatan. Klik Tambah Catatan.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tersaring.map((c) => (
            <article
              key={c.id}
              className={`rounded-xl border p-3 ${c.semat ? "border-amber-300 bg-amber-50/60" : "border-stone-200 bg-white"}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {c.semat && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        <Pin size={10} /> Disematkan
                      </span>
                    )}
                    {c.label && (
                      <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-600">{c.label}</span>
                    )}
                  </div>
                  <h4 className="mt-1 break-words text-sm font-semibold text-stone-900">
                    {c.judul || "(Tanpa judul)"}
                  </h4>
                </div>
                {canEdit && (
                  <div className="flex shrink-0 gap-0.5" data-html2canvas-ignore="true">
                    <button type="button" className="btn btn-ghost btn-xs text-stone-500" onClick={() => bukaUbah(c)} title="Ubah"><Pencil size={13} /></button>
                    <button type="button" className="btn btn-ghost btn-xs text-red-600" onClick={() => hapus(c)} title="Hapus"><Trash2 size={13} /></button>
                  </div>
                )}
              </div>
              {c.isi && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-stone-700">{c.isi}</p>}
              {c.tanggal && <p className="mt-2 text-[11px] text-stone-400">{formatTanggal(c.tanggal)}</p>}
            </article>
          ))}
        </div>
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
                    {form.mode === "ubah" ? "Ubah Catatan" : "Tambah Catatan"}
                  </h3>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm(null)} aria-label="Tutup"><X size={18} /></button>
                </div>
                <input
                  type="text"
                  className="input input-bordered input-sm w-full bg-white text-gray-800"
                  placeholder="Judul"
                  value={form.judul}
                  onChange={(e) => setForm((f) => ({ ...f, judul: e.target.value }))}
                  autoFocus
                />
                <textarea
                  className="textarea textarea-bordered w-full bg-white text-gray-800"
                  rows={5}
                  placeholder="Isi catatan"
                  value={form.isi}
                  onChange={(e) => setForm((f) => ({ ...f, isi: e.target.value }))}
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    className="input input-bordered input-sm w-full bg-white text-gray-800"
                    placeholder="Label (opsional)"
                    value={form.label}
                    onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
                  />
                  <input
                    type="date"
                    className="input input-bordered input-sm w-full bg-white text-gray-800"
                    value={form.tanggal}
                    onChange={(e) => setForm((f) => ({ ...f, tanggal: e.target.value }))}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm text-stone-700">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm"
                    checked={form.semat}
                    onChange={(e) => setForm((f) => ({ ...f, semat: e.target.checked }))}
                  />
                  Sematkan di atas
                </label>
                {error && <p className="text-xs font-medium text-red-600">{error}</p>}
                <div className="flex justify-end gap-2">
                  <button type="button" className="btn btn-ghost btn-sm text-stone-600" onClick={() => setForm(null)}>Batal</button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={simpan}>Simpan</button>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
      <span className="hidden">{definisi?.id}</span>
    </div>
  );
}

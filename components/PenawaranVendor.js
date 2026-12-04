"use client";

import { Plus, Trash2 } from "lucide-react";
import { SATUAN_MOQ, generateId, formatRupiah } from "@/lib/vendorData";

// Editor daftar penawaran vendor: satu baris = satu produk/jasa dengan MOQ,
// satuan, dan harga sendiri. Bisa tambah/hapus sebanyak yang dibutuhkan.
export default function PenawaranVendor({
  value = [],
  onChange,
  satuanList = SATUAN_MOQ,
}) {
  const daftar = Array.isArray(value) ? value : [];

  const ubah = (id, patch) => {
    onChange(daftar.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const tambah = () => {
    onChange([
      ...daftar,
      {
        id: generateId("penawaran"),
        nama: "",
        moqNilai: "",
        moqSatuan: satuanList[0]?.id || "pcs",
        harga: "",
        catatan: "",
      },
    ]);
  };

  const hapus = (id) => {
    onChange(daftar.filter((p) => p.id !== id));
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-gray-700">MOQ &amp; Harga</p>
          <p className="text-[10px] text-gray-500">
            Bisa lebih dari satu produk/jasa. Tiap baris punya MOQ, satuan, dan harga sendiri.
          </p>
        </div>
        <button type="button" className="btn btn-outline btn-xs text-gray-700" onClick={tambah}>
          <Plus size={13} className="mr-1" /> Tambah Penawaran
        </button>
      </div>

      {daftar.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-stone-50 px-3 py-4 text-center">
          <p className="text-xs text-gray-400 italic">Belum ada penawaran.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {daftar.map((p, index) => (
            <div key={p.id} className="rounded-lg border border-stone-200 bg-white p-2.5">
              <div className="grid grid-cols-1 gap-2 md:grid-cols-12">
                <div className="md:col-span-4">
                  <label className="mb-1 block text-[10px] font-semibold text-gray-500">
                    Produk / Jasa {index > 0 ? `#${index + 1}` : ""}
                  </label>
                  <input
                    type="text"
                    className="input input-bordered input-sm w-full text-gray-800 bg-white"
                    placeholder="mis. Handgrips PET"
                    value={p.nama || ""}
                    onChange={(e) => ubah(p.id, { nama: e.target.value })}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-[10px] font-semibold text-gray-500">MOQ</label>
                  <input
                    type="number"
                    min="0"
                    className="input input-bordered input-sm w-full text-gray-800 bg-white"
                    placeholder="500"
                    value={p.moqNilai ?? ""}
                    onChange={(e) => ubah(p.id, { moqNilai: e.target.value })}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-[10px] font-semibold text-gray-500">Satuan</label>
                  <select
                    className="select select-bordered select-sm w-full text-gray-800 bg-white"
                    value={p.moqSatuan || "pcs"}
                    onChange={(e) => ubah(p.id, { moqSatuan: e.target.value })}
                  >
                    {satuanList.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-3">
                  <label className="mb-1 block text-[10px] font-semibold text-gray-500">Harga (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    className="input input-bordered input-sm w-full text-gray-800 bg-white"
                    placeholder="28500"
                    value={p.harga ?? ""}
                    onChange={(e) => ubah(p.id, { harga: e.target.value })}
                  />
                </div>
                <div className="flex items-end justify-end md:col-span-1">
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs text-stone-400 hover:text-error"
                    onClick={() => hapus(p.id)}
                    title="Hapus penawaran ini"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <div className="mt-2">
                <input
                  type="text"
                  className="input input-bordered input-xs w-full text-gray-800 bg-white"
                  placeholder="Catatan penawaran (opsional), mis. minimal order 2 minggu"
                  value={p.catatan || ""}
                  onChange={(e) => ubah(p.id, { catatan: e.target.value })}
                />
              </div>
              {(Number(p.moqNilai) > 0 || Number(p.harga) > 0) && (
                <p className="mt-1 text-[10px] text-stone-500">
                  {Number(p.moqNilai) > 0 ? `MOQ ${p.moqNilai} ${p.moqSatuan || ""}` : "MOQ belum diisi"}
                  {Number(p.harga) > 0 ? ` · ${formatRupiah(Number(p.harga))}` : " · harga belum diisi"}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

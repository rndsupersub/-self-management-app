// components/AturTab.js
// Atur susunan tab di halaman Brand: sembunyikan, urutkan, tambah dari
// pustaka, dan buat tab sendiri. Hanya pemilik brand yang bisa mengatur.
"use client";

import { useState } from "react";
import ModalPortal from "@/components/ModalPortal";
import {
  DAFTAR_PUSTAKA, BENTUK_TAB, TEMPLATE_PAPAN, TIPE_KOLOM,
  normalisasiKolom, statusTabBrand,
  tambahTabPustaka, lepasTabPustaka, sembunyikanTab, tampilkanTab,
  aturUrutanTab, buatTabCustom, hapusTabCustom,
} from "@/lib/tabPekerjaan";
import {
  Settings, X, Eye, EyeOff, ArrowUp, ArrowDown, Plus, Trash2, Undo2, Library,
} from "lucide-react";

const KOSONG_FORM = {
  nama: "",
  bentuk: "daftar",
  template: "kosong",
  kolom: [{ nama: "", tipe: "teks", opsi: "", wajib: false }],
  ringkasanKolom: "",
  ringkasanMode: "total",
};

function pindahTab(status, id, arah) {
  const terlihat = status.aktif.map((t) => t.id);
  const i = terlihat.indexOf(id);
  const j = i + arah;
  if (i < 0 || j < 0 || j >= terlihat.length) return status.config;
  const baru = [...terlihat];
  [baru[i], baru[j]] = [baru[j], baru[i]];
  const sembunyiSet = new Set(status.config.sembunyi);
  let idx = 0;
  const urutan = status.urutan.map((x) => (sembunyiSet.has(x) ? x : baru[idx++]));
  return aturUrutanTab(status.config, urutan);
}

export default function AturTab({ peran, pemilik = false, tabConfig, onSimpan, canEdit = true }) {
  const [buka, setBuka] = useState(false);
  const [config, setConfig] = useState(tabConfig || {});
  const [form, setForm] = useState(KOSONG_FORM);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  if (!canEdit) return null;

  const status = statusTabBrand({ peran, pemilik, tabConfig: config });
  const idDefault = new Set(status.defaultIds);
  const idTambahan = new Set(status.config.tambahan);

  const bukaModal = () => {
    setConfig(tabConfig || {});
    setForm(KOSONG_FORM);
    setError("");
    setInfo("");
    setBuka(true);
  };

  const terapkan = async (baru) => {
    if (menyimpan) return;
    setConfig(baru);
    setMenyimpan(true);
    setError("");
    try {
      await onSimpan?.(baru);
    } catch (err) {
      setError("Gagal menyimpan susunan tab: " + (err?.message || "koneksi bermasalah"));
    } finally {
      setMenyimpan(false);
    }
  };

  const tambahPustaka = (id) => {
    setInfo("");
    terapkan(tambahTabPustaka(status.config, id));
  };

  const buatCustom = () => {
    setError("");
    setInfo("");
    const nama = form.nama.trim();
    if (!nama) { setError("Nama tab wajib diisi."); return; }
    const kolom = form.bentuk === "daftar" ? normalisasiKolom(form.kolom) : [];
    let ringkasan = null;
    if (form.bentuk === "daftar" && form.ringkasanKolom) {
      const k = kolom.find((c) => c.id === form.ringkasanKolom);
      if (k?.tipe === "angka") ringkasan = { kolomId: k.id, mode: form.ringkasanMode };
    }
    const hasil = buatTabCustom(status.config, {
      nama,
      bentuk: form.bentuk,
      template: form.template,
      kolom: form.kolom,
      ringkasan,
    });
    if (!hasil.ok) { setError(hasil.error); return; }
    setForm(KOSONG_FORM);
    setInfo(`Tab "${nama}" dibuat. Bisa diisi sekarang.`);
    terapkan(hasil.config);
  };

  const ubahKolom = (i, patch) => {
    setForm((f) => ({ ...f, kolom: f.kolom.map((k, idx) => (idx === i ? { ...k, ...patch } : k)) }));
  };

  const kolomUntukRingkasan = form.bentuk === "daftar" ? normalisasiKolom(form.kolom).filter((k) => k.tipe === "angka") : [];

  return (
    <>
      <button
        type="button"
        className="btn btn-outline btn-sm gap-1 border-stone-300 text-stone-700"
        onClick={bukaModal}
        data-html2canvas-ignore="true"
        title="Atur tab: sembunyikan, urutkan, tambah dari pustaka, atau buat tab sendiri"
      >
        <Settings size={14} /> Atur Tab
      </button>

      {buka && (
        <ModalPortal onClose={() => setBuka(false)}>
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-4"
            onClick={(e) => { if (e.target === e.currentTarget) setBuka(false); }}
          >
            <div className="card my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden bg-white" role="dialog" aria-modal="true" aria-label="Atur Tab">
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-200 p-4">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-semibold text-stone-900">
                    <Settings size={18} /> Atur Tab
                  </h2>
                  <p className="mt-0.5 text-[11px] text-stone-500">
                    Susunan tab berlaku untuk semua orang yang membuka brand ini. Data tab yang disembunyikan tidak dihapus.
                  </p>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBuka(false)} aria-label="Tutup atur tab"><X size={18} /></button>
              </div>

              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
                {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>}
                {info && <p className="rounded-lg bg-green-50 px-3 py-2 text-xs font-medium text-green-800">{info}</p>}

                {/* TAB AKTIF */}
                <section>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-400">Tab aktif</p>
                  {status.aktif.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-stone-300 p-4 text-center text-xs text-stone-400">Semua tab disembunyikan.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {status.aktif.map((t, i) => (
                        <li key={t.id} className="flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1.5">
                          <span className="min-w-0 flex-1 truncate text-sm text-stone-800">{t.label}</span>
                          <span className="hidden rounded bg-white px-1.5 py-0.5 text-[10px] text-stone-500 sm:inline">
                            {t.buatan ? "buatan" : t.pustaka && !idDefault.has(t.id) ? "pustaka" : t.id === "kalender" ? "wajib" : "bawaan"}
                          </span>
                          <button type="button" className="btn btn-ghost btn-xs px-1" disabled={i === 0 || menyimpan} onClick={() => terapkan(pindahTab(status, t.id, -1))} title="Naikkan"><ArrowUp size={13} /></button>
                          <button type="button" className="btn btn-ghost btn-xs px-1" disabled={i === status.aktif.length - 1 || menyimpan} onClick={() => terapkan(pindahTab(status, t.id, 1))} title="Turunkan"><ArrowDown size={13} /></button>
                          {t.id !== "kalender" && (
                            <button type="button" className="btn btn-ghost btn-xs px-1 text-stone-500" disabled={menyimpan} onClick={() => terapkan(sembunyikanTab(status.config, t.id))} title="Sembunyikan"><EyeOff size={13} /></button>
                          )}
                          {t.buatan && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs px-1 text-red-600"
                              disabled={menyimpan}
                              onClick={() => {
                                if (!confirm(`Hapus tab "${t.label}"? Data di dalamnya tetap tersimpan, tetapi tidak bisa dibuka lagi dari tab ini.`)) return;
                                terapkan(hapusTabCustom(status.config, t.id));
                              }}
                              title="Hapus tab buatan"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                          {!t.buatan && idTambahan.has(t.id) && !idDefault.has(t.id) && (
                            <button type="button" className="btn btn-ghost btn-xs px-1 text-stone-500" disabled={menyimpan} onClick={() => terapkan(lepasTabPustaka(status.config, t.id))} title="Lepas dari brand"><Undo2 size={13} /></button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* TAB DISEMBUNYIKAN */}
                {status.tersembunyi.length > 0 && (
                  <section>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-400">Disembunyikan ({status.tersembunyi.length})</p>
                    <ul className="space-y-1.5">
                      {status.tersembunyi.map((t) => (
                        <li key={t.id} className="flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2 py-1.5">
                          <span className="min-w-0 flex-1 truncate text-sm text-stone-500">{t.label}</span>
                          <button type="button" className="btn btn-ghost btn-xs gap-1 text-stone-600" disabled={menyimpan} onClick={() => terapkan(tampilkanTab(status.config, t.id))}>
                            <Eye size={13} /> Tampilkan
                          </button>
                          {t.buatan && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs px-1 text-red-600"
                              disabled={menyimpan}
                              onClick={() => {
                                if (!confirm(`Hapus tab "${t.label}"? Data di dalamnya tetap tersimpan.`)) return;
                                terapkan(hapusTabCustom(status.config, t.id));
                              }}
                              title="Hapus tab buatan"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                          {!t.buatan && idTambahan.has(t.id) && !idDefault.has(t.id) && (
                            <button type="button" className="btn btn-ghost btn-xs px-1 text-stone-500" disabled={menyimpan} onClick={() => terapkan(lepasTabPustaka(status.config, t.id))} title="Lepas dari brand"><Undo2 size={13} /></button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {/* PUSTAKA */}
                <section>
                  <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-stone-400">
                    <Library size={13} /> Pustaka tab
                  </p>
                  <p className="mb-2 text-[11px] text-stone-500">Tab siap pakai dari peran lain atau alat umum. Centang yang dibutuhkan.</p>
                  <ul className="grid gap-1.5 sm:grid-cols-2">
                    {DAFTAR_PUSTAKA.filter((t) => !status.semua.some((s) => s.id === t.id)).map((t) => (
                      <li key={t.id} className="flex items-start justify-between gap-2 rounded-lg border border-stone-200 bg-white px-2.5 py-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-stone-800">{t.label}</p>
                          {t.deskripsi && <p className="mt-0.5 text-[11px] leading-snug text-stone-500">{t.deskripsi}</p>}
                        </div>
                        <button type="button" className="btn btn-outline btn-xs shrink-0 gap-1 border-stone-300 text-stone-700" disabled={menyimpan} onClick={() => tambahPustaka(t.id)}>
                          <Plus size={12} /> Tambah
                        </button>
                      </li>
                    ))}
                  </ul>
                  {DAFTAR_PUSTAKA.every((t) => status.semua.some((s) => s.id === t.id)) && (
                    <p className="text-xs text-stone-400">Semua tab pustaka sudah ada di brand ini.</p>
                  )}
                </section>

                {/* TAB BARU */}
                <section className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-stone-500">
                    <Plus size={13} /> Buat tab baru
                  </p>
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      className="input input-bordered input-sm w-full bg-white text-gray-800"
                      placeholder="Nama tab (mis. Aset Tetap)"
                      value={form.nama}
                      onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {BENTUK_TAB.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setForm((f) => ({ ...f, bentuk: b.id }))}
                          className={`rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                            form.bentuk === b.id ? "border-stone-800 bg-stone-800 text-white" : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
                          }`}
                        >
                          <span className="block font-semibold">{b.label}</span>
                          <span className={`block text-[10px] ${form.bentuk === b.id ? "text-white/70" : "text-stone-500"}`}>{b.deskripsi}</span>
                        </button>
                      ))}
                    </div>

                    {form.bentuk === "papan" && (
                      <label className="block text-xs text-stone-600">
                        Template awal
                        <select
                          className="select select-bordered select-sm mt-1 w-full bg-white text-gray-800"
                          value={form.template}
                          onChange={(e) => setForm((f) => ({ ...f, template: e.target.value }))}
                        >
                          {TEMPLATE_PAPAN.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                        </select>
                      </label>
                    )}

                    {form.bentuk === "daftar" && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-stone-600">Kolom</p>
                        {form.kolom.map((k, i) => (
                          <div key={i} className="rounded-lg border border-stone-200 bg-white p-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <input
                                type="text"
                                className="input input-bordered input-xs min-w-0 flex-1 bg-white text-gray-800"
                                placeholder={`Nama kolom ${i + 1}`}
                                value={k.nama}
                                onChange={(e) => ubahKolom(i, { nama: e.target.value })}
                              />
                              <select
                                className="select select-bordered select-xs bg-white text-gray-800"
                                value={k.tipe}
                                onChange={(e) => ubahKolom(i, { tipe: e.target.value })}
                              >
                                {TIPE_KOLOM.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                              </select>
                              <button
                                type="button"
                                className="btn btn-ghost btn-xs px-1 text-red-500"
                                onClick={() => setForm((f) => ({ ...f, kolom: f.kolom.filter((_, idx) => idx !== i) }))}
                                title="Hapus kolom"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-3">
                              <label className="flex items-center gap-1 text-[11px] text-stone-600">
                                <input
                                  type="checkbox"
                                  className="checkbox checkbox-xs"
                                  checked={Boolean(k.wajib)}
                                  onChange={(e) => ubahKolom(i, { wajib: e.target.checked })}
                                />
                                Wajib diisi
                              </label>
                              {k.tipe === "pilihan" && (
                                <input
                                  type="text"
                                  className="input input-bordered input-xs min-w-0 flex-1 bg-white text-gray-800"
                                  placeholder="Opsi dipisah koma (mis. Aktif, Selesai)"
                                  value={k.opsi || ""}
                                  onChange={(e) => ubahKolom(i, { opsi: e.target.value })}
                                />
                              )}
                            </div>
                          </div>
                        ))}
                        <button
                          type="button"
                          className="btn btn-outline btn-xs gap-1 border-stone-300 text-stone-700"
                          onClick={() => setForm((f) => ({ ...f, kolom: [...f.kolom, { nama: "", tipe: "teks", opsi: "", wajib: false }] }))}
                        >
                          <Plus size={12} /> Tambah kolom
                        </button>
                        {kolomUntukRingkasan.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-600">
                            <span>Ringkasan:</span>
                            <select
                              className="select select-bordered select-xs bg-white text-gray-800"
                              value={form.ringkasanKolom}
                              onChange={(e) => setForm((f) => ({ ...f, ringkasanKolom: e.target.value }))}
                            >
                              <option value="">Tanpa ringkasan</option>
                              {kolomUntukRingkasan.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
                            </select>
                            {form.ringkasanKolom && (
                              <select
                                className="select select-bordered select-xs bg-white text-gray-800"
                                value={form.ringkasanMode}
                                onChange={(e) => setForm((f) => ({ ...f, ringkasanMode: e.target.value }))}
                              >
                                <option value="total">Total</option>
                                <option value="rata">Rata-rata</option>
                              </select>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {form.bentuk === "catatan" && (
                      <p className="text-[11px] text-stone-500">Tab berisi kumpulan catatan bebas: judul, isi, label, tanggal, dan tanda semat.</p>
                    )}

                    <button type="button" className="btn btn-primary btn-sm w-full gap-1" disabled={menyimpan} onClick={buatCustom}>
                      <Plus size={14} /> Buat tab
                    </button>
                  </div>
                </section>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
}

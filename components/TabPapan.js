// components/TabPapan.js
// Papan bebas: kartu bisa digeser ke posisi mana saja dan dihubungkan.
"use client";

import { useMemo, useRef, useState } from "react";
import ModalPortal from "@/components/ModalPortal";
import {
  normalisasiPapan, UKURAN_KANVAS, UKURAN_KARTU, WARNA_KARTU,
} from "@/lib/tabPekerjaan";
import {
  Plus, Pencil, Trash2, Link2, ZoomIn, ZoomOut, X, Move, RotateCcw, Unlink,
} from "lucide-react";

const BATAS_X = UKURAN_KANVAS.lebar - UKURAN_KARTU.lebar;
const BATAS_Y = UKURAN_KANVAS.tinggi - UKURAN_KARTU.tinggi;

const warnaKartu = (id) => WARNA_KARTU.find((w) => w.id === id) || WARNA_KARTU[1];
const jepit = (n, min, max) => Math.max(min, Math.min(max, n));

function idKartu(nodes) {
  let n = nodes.length + 1;
  while (nodes.some((x) => x.id === `n${n}`)) n += 1;
  return `n${n}`;
}

function idGaris() {
  return `l_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
}

export default function TabPapan({ definisi, data, onUpdate, canEdit = true }) {
  const template = definisi?.template || "kosong";
  const papan = useMemo(() => normalisasiPapan(data, template), [data, template]);
  const { nodes, links } = papan;
  const [zoom, setZoom] = useState(0.9);
  const [seret, setSeret] = useState(null); // { id, x, y }
  const [edit, setEdit] = useState(null); // { id, judul, isi, warna } | { id: null, ... }
  const [linkDari, setLinkDari] = useState(null);
  const [pesan, setPesan] = useState("");
  const wadahRef = useRef(null);

  const posisiKartu = (n) => {
    if (seret?.id === n.id) return { x: seret.x, y: seret.y };
    return { x: n.x, y: n.y };
  };

  const simpan = (papanBaru) => onUpdate(papanBaru);

  const mulaiGeser = (e, n) => {
    if (!canEdit) return;
    if (e.target.closest("button")) return;
    if (linkDari) return;
    e.preventDefault();
    const awal = { px: e.clientX, py: e.clientY, x: n.x, y: n.y };
    const nodeId = n.id;
    const pindah = (ev) => {
      const x = jepit(Math.round(awal.x + (ev.clientX - awal.px) / zoom), 0, BATAS_X);
      const y = jepit(Math.round(awal.y + (ev.clientY - awal.py) / zoom), 0, BATAS_Y);
      setSeret({ id: nodeId, x, y });
    };
    const lepas = (ev) => {
      window.removeEventListener("pointermove", pindah);
      window.removeEventListener("pointerup", lepas);
      window.removeEventListener("pointercancel", lepas);
      const x = jepit(Math.round(awal.x + (ev.clientX - awal.px) / zoom), 0, BATAS_X);
      const y = jepit(Math.round(awal.y + (ev.clientY - awal.py) / zoom), 0, BATAS_Y);
      setSeret(null);
      if (x !== n.x || y !== n.y) {
        simpan({
          ...papan,
          nodes: nodes.map((item) => (item.id === nodeId ? { ...item, x, y } : item)),
        });
      }
    };
    window.addEventListener("pointermove", pindah);
    window.addEventListener("pointerup", lepas);
    window.addEventListener("pointercancel", lepas);
  };

  const bukaTambah = () => {
    setPesan("");
    setEdit({ id: null, judul: "", isi: "", warna: "kuning" });
  };

  const bukaUbah = (n) => {
    setPesan("");
    setEdit({ id: n.id, judul: n.judul, isi: n.isi, warna: n.warna });
  };

  const simpanKartu = () => {
    if (!edit) return;
    if (!edit.judul.trim() && !edit.isi.trim()) {
      setPesan("Judul atau isi kartu wajib diisi.");
      return;
    }
    if (edit.id) {
      simpan({
        ...papan,
        nodes: nodes.map((n) => (n.id === edit.id ? { ...n, judul: edit.judul.trim(), isi: edit.isi.trim(), warna: edit.warna } : n)),
      });
    } else {
      const jumlah = nodes.length;
      const baru = {
        id: idKartu(nodes),
        judul: edit.judul.trim(),
        isi: edit.isi.trim(),
        warna: edit.warna,
        x: jepit(60 + (jumlah % 4) * 240, 0, BATAS_X),
        y: jepit(60 + (Math.floor(jumlah / 4) % 4) * 150, 0, BATAS_Y),
      };
      simpan({ ...papan, nodes: [...nodes, baru] });
    }
    setEdit(null);
    setPesan("");
  };

  const hapusKartu = (n) => {
    if (!confirm(`Hapus kartu "${n.judul || "(tanpa judul)"}"?`)) return;
    simpan({
      ...papan,
      nodes: nodes.filter((x) => x.id !== n.id),
      links: links.filter((l) => l.dari !== n.id && l.ke !== n.id),
    });
  };

  const tambahLink = (tujuan) => {
    if (!linkDari || linkDari === tujuan) return;
    const ada = links.some(
      (l) => (l.dari === linkDari && l.ke === tujuan) || (l.dari === tujuan && l.ke === linkDari)
    );
    if (!ada) {
      simpan({
        ...papan,
        links: [...links, { id: idGaris(), dari: linkDari, ke: tujuan }],
      });
    }
    setLinkDari(null);
  };

  const hapusLink = (id) => {
    simpan({ ...papan, links: links.filter((l) => l.id !== id) });
  };

  const judulPeta = useMemo(() => new Map(nodes.map((n) => [n.id, n.judul || "(tanpa judul)"])), [nodes]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2" data-html2canvas-ignore="true">
        {canEdit && (
          <button type="button" className="btn btn-primary btn-sm gap-1" onClick={bukaTambah}>
            <Plus size={14} /> Tambah Kartu
          </button>
        )}
        {linkDari && (
          <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-800">
            Pilih tujuan kartu untuk dihubungkan dari &quot;{judulPeta.get(linkDari)}&quot;
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => setLinkDari(null)}>Batal</button>
          </span>
        )}
        <div className="ml-auto flex items-center gap-1">
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => setZoom((z) => jepit(Math.round((z - 0.1) * 10) / 10, 0.4, 1.6))} title="Perkecil"><ZoomOut size={14} /></button>
          <span className="w-10 text-center text-xs text-stone-500">{Math.round(zoom * 100)}%</span>
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => setZoom((z) => jepit(Math.round((z + 0.1) * 10) / 10, 0.4, 1.6))} title="Perbesar"><ZoomIn size={14} /></button>
          <button type="button" className="btn btn-ghost btn-xs gap-1 text-stone-500" onClick={() => setZoom(0.9)} title="Ukuran awal"><RotateCcw size={13} /></button>
        </div>
      </div>

      <p className="flex items-center gap-1 text-[11px] text-stone-400">
        <Move size={11} /> Geser kartu dengan tetikus atau jari. Tarik papan ke samping untuk melihat area lain.
      </p>

      <div ref={wadahRef} className="overflow-auto rounded-xl border border-stone-200 bg-stone-50" style={{ maxHeight: "70vh" }}>
        <div style={{ width: UKURAN_KANVAS.lebar * zoom, height: UKURAN_KANVAS.tinggi * zoom }}>
          <div
            className="relative"
            style={{
              width: UKURAN_KANVAS.lebar,
              height: UKURAN_KANVAS.tinggi,
              transform: `scale(${zoom})`,
              transformOrigin: "top left",
              backgroundImage: "radial-gradient(#d6d3d1 1px, transparent 1px)",
              backgroundSize: "22px 22px",
            }}
            data-papan="true"
          >
            <svg className="pointer-events-none absolute inset-0" width={UKURAN_KANVAS.lebar} height={UKURAN_KANVAS.tinggi}>
              {links.map((l) => {
                const a = nodes.find((n) => n.id === l.dari);
                const b = nodes.find((n) => n.id === l.ke);
                if (!a || !b) return null;
                const pa = posisiKartu(a);
                const pb = posisiKartu(b);
                const x1 = pa.x + UKURAN_KARTU.lebar / 2;
                const y1 = pa.y + UKURAN_KARTU.tinggi / 2;
                const x2 = pb.x + UKURAN_KARTU.lebar / 2;
                const y2 = pb.y + UKURAN_KARTU.tinggi / 2;
                return (
                  <line key={l.id} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#78716c" strokeWidth="2" strokeDasharray="4 3" />
                );
              })}
            </svg>

            {nodes.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center text-sm text-stone-400">
                Papan masih kosong. Klik Tambah Kartu.
              </div>
            )}

            {nodes.map((n) => {
              const pos = posisiKartu(n);
              const w = warnaKartu(n.warna);
              const aktifLink = linkDari === n.id;
              return (
                <div
                  key={n.id}
                  className={`absolute rounded-xl border-2 p-2 shadow-sm select-none ${aktifLink ? "ring-2 ring-blue-400" : ""} ${canEdit ? "cursor-move" : ""}`}
                  style={{
                    left: pos.x,
                    top: pos.y,
                    width: UKURAN_KARTU.lebar,
                    height: UKURAN_KARTU.tinggi,
                    backgroundColor: w.bg,
                    borderColor: w.border,
                    touchAction: "none",
                    zIndex: seret?.id === n.id ? 20 : 10,
                  }}
                  onPointerDown={(e) => mulaiGeser(e, n)}
                  onDoubleClick={() => canEdit && bukaUbah(n)}
                >
                  <div className="flex items-start justify-between gap-1">
                    <p className="line-clamp-2 text-xs font-semibold leading-snug text-stone-900">
                      {n.judul || "(Tanpa judul)"}
                    </p>
                    {canEdit && (
                      <div className="flex shrink-0 items-center gap-0.5">
                        {linkDari && linkDari !== n.id ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-xs px-1.5 text-[10px]"
                            onClick={(e) => { e.stopPropagation(); tambahLink(n.id); }}
                            title="Jadikan tujuan garis"
                          >
                            Tujuan
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs px-1 text-stone-500"
                              onClick={(e) => { e.stopPropagation(); setLinkDari(linkDari === n.id ? null : n.id); }}
                              title="Hubungkan ke kartu lain"
                            >
                              <Link2 size={12} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs px-1 text-stone-500"
                              onClick={(e) => { e.stopPropagation(); bukaUbah(n); }}
                              title="Ubah kartu"
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs px-1 text-red-500"
                              onClick={(e) => { e.stopPropagation(); hapusKartu(n); }}
                              title="Hapus kartu"
                            >
                              <Trash2 size={12} />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  {n.isi && (
                    <p className="mt-1 whitespace-pre-wrap break-words text-[11px] leading-snug text-stone-700 line-clamp-4">
                      {n.isi}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {links.length > 0 && (
        <details className="rounded-lg border border-stone-200 bg-white p-2 text-xs">
          <summary className="cursor-pointer font-medium text-stone-600">
            Daftar garis ({links.length})
          </summary>
          <ul className="mt-2 space-y-1">
            {links.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-2 rounded bg-stone-50 px-2 py-1">
                <span className="truncate text-stone-700">
                  {judulPeta.get(l.dari)} → {judulPeta.get(l.ke)}
                </span>
                {canEdit && (
                  <button type="button" className="btn btn-ghost btn-xs text-red-600" onClick={() => hapusLink(l.id)} title="Hapus garis">
                    <Unlink size={12} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}

      {edit && (
        <ModalPortal onClose={() => setEdit(null)}>
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-4"
            onClick={(e) => { if (e.target === e.currentTarget) setEdit(null); }}
          >
            <div className="card my-auto w-full max-w-md bg-white" role="dialog" aria-modal="true">
              <div className="card-body gap-3 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-stone-900">
                    {edit.id ? "Ubah Kartu" : "Tambah Kartu"}
                  </h3>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEdit(null)} aria-label="Tutup"><X size={18} /></button>
                </div>
                <input
                  type="text"
                  className="input input-bordered input-sm w-full bg-white text-gray-800"
                  placeholder="Judul kartu"
                  value={edit.judul}
                  onChange={(e) => setEdit((f) => ({ ...f, judul: e.target.value }))}
                  autoFocus
                />
                <textarea
                  className="textarea textarea-bordered w-full bg-white text-gray-800"
                  rows={4}
                  placeholder="Isi kartu"
                  value={edit.isi}
                  onChange={(e) => setEdit((f) => ({ ...f, isi: e.target.value }))}
                />
                <div>
                  <p className="mb-1 text-xs font-semibold text-stone-600">Warna</p>
                  <div className="flex flex-wrap gap-1.5">
                    {WARNA_KARTU.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        className={`h-6 w-6 rounded-full border-2 ${edit.warna === w.id ? "ring-2 ring-stone-500 ring-offset-1" : ""}`}
                        style={{ backgroundColor: w.bg, borderColor: w.border }}
                        onClick={() => setEdit((f) => ({ ...f, warna: w.id }))}
                        title={w.label}
                      />
                    ))}
                  </div>
                </div>
                {pesan && <p className="text-xs font-medium text-red-600">{pesan}</p>}
                <div className="flex justify-end gap-2">
                  <button type="button" className="btn btn-ghost btn-sm text-stone-600" onClick={() => setEdit(null)}>Batal</button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={simpanKartu}>Simpan</button>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}

// components/DumpIdeas.js
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Lightbulb, Plus, Pencil, Trash2, Eye, EyeOff, X, Save, Network,
  PenLine, Presentation, ChevronLeft, ChevronRight, Eraser, Undo2,
  Search, Calendar, ArrowLeft, Bold, Italic, Underline, List, ListOrdered,
  AlignLeft, AlignCenter, AlignRight, RemoveFormatting, StickyNote, Type,
  Square, Circle, Minus, Move, Shapes, FileDown, Copy, ArrowUp,
  ArrowDown, ChevronUp, ChevronDown, Link2, Unlink, ExternalLink, AlertCircle, Check,
} from "lucide-react";
import {
  TIPE_IDE, normalisasiIde, mindmapKosong, slideKosong, susunMindmap,
  tambahAnak, ubahTeksNode, hapusNode, labelTipe, ringkasIde, idBaru,
  bersihkanHtml, isiSlideKeHtml, catatanBaru, WARNA_CATATAN,
  BENTUK_SLIDE, TEMPLATE_SLIDE, BENTUK_TAMBAHAN,
  PALET_GRADIEN, TEMA_SLIDE, SKALA_JUDUL, SKALA_TEKS,
  posisiJudulSlide, posisiIsiSlide, duplikatSlide,
} from "@/lib/dumpIdeas";

const IKON_TIPE = { mindmap: Network, gambar: PenLine, catatan: StickyNote, slide: Presentation };

// Biar teks hasil editor berformat (bold, judul, list) tampil rapi di layar
// maupun waktu di-print.
const KELAS_TEKS =
  "text-sm text-gray-800 leading-relaxed [&_h2]:text-xl [&_h2]:font-bold [&_h2]:mb-2 [&_h3]:text-base [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2";

const formatTanggal = (iso) => {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
};

// ======================= MINDMAP =======================
function MindmapKanvas({ root, pilih, onPilih }) {
  const tata = useMemo(() => susunMindmap(root), [root]);
  return (
    <div className="overflow-auto border border-gray-200 rounded bg-gray-50/60 p-3" style={{ maxHeight: 520 }}>
      <div className="relative" style={{ width: tata.lebar, height: tata.tinggi, minWidth: "100%" }}>
        <svg className="absolute left-0 top-0 pointer-events-none" width={tata.lebar} height={tata.tinggi}>
          {tata.links.map((l, i) => (
            <path
              key={i}
              d={`M ${l.dari.x + 172} ${l.dari.y + 18} C ${l.dari.x + 200} ${l.dari.y + 18}, ${l.ke.x - 26} ${l.ke.y + 18}, ${l.ke.x} ${l.ke.y + 18}`}
              stroke="#94a3b8"
              strokeWidth="1.5"
              fill="none"
            />
          ))}
        </svg>
        {tata.nodes.map((n) => {
          const isi = (
            <span className="block text-xs leading-snug line-clamp-2">{n.teks || "(tanpa teks)"}</span>
          );
          const kelas = n.depth === 0
            ? "bg-stone-800 text-white border-stone-700 font-semibold"
            : n.depth === 1
            ? "bg-white text-gray-800 border-gray-300 font-medium"
            : "bg-white text-gray-700 border-gray-200";
          const gaya = { left: n.x, top: n.y, width: 172, minHeight: 36 };

          if (!onPilih) {
            return (
              <div key={n.id} className={`absolute px-3 py-2 rounded-lg border shadow-sm ${kelas}`} style={gaya}>
                {isi}
              </div>
            );
          }
          return (
            <button
              key={n.id}
              onClick={() => onPilih(n.id)}
              className={`absolute text-left px-3 py-2 rounded-lg border shadow-sm transition ${kelas} ${pilih === n.id ? "ring-2 ring-stone-400" : ""}`}
              style={gaya}
              title={n.teks}
            >
              {isi}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MindmapEditor({ value, onChange }) {
  const [pilih, setPilih] = useState(value.root.id);
  const [teksCabang, setTeksCabang] = useState("");

  const node = useMemo(() => {
    const cari = (n) => {
      if (n.id === pilih) return n;
      for (const a of n.anak || []) {
        const hasil = cari(a);
        if (hasil) return hasil;
      }
      return null;
    };
    return cari(value.root) || value.root;
  }, [value, pilih]);

  const tambah = () => {
    if (!teksCabang.trim()) return;
    onChange({ root: tambahAnak(JSON.parse(JSON.stringify(value.root)), node.id, teksCabang.trim()) });
    setTeksCabang("");
  };

  return (
    <div className="space-y-3">
      <MindmapKanvas root={value.root} pilih={pilih} onPilih={setPilih} />
      <div className="bg-stone-100 border border-stone-200 rounded p-3 space-y-2">
        <p className="text-xs font-semibold text-stone-800 flex items-center gap-1">
          <Network size={14} /> Cabang terpilih: <span className="font-normal">{node.teks || "(tanpa teks)"}</span>
        </p>
        <input
          className="input input-bordered input-sm w-full text-gray-800 bg-white"
          value={node.teks}
          onChange={(e) => onChange({ root: ubahTeksNode(JSON.parse(JSON.stringify(value.root)), node.id, e.target.value) })}
          placeholder="Tulis ide / catatan cabang ini"
        />
        <div className="flex gap-2">
          <input
            className="input input-bordered input-sm flex-1 text-gray-800 bg-white"
            placeholder="Tambah cabang di bawah cabang terpilih..."
            value={teksCabang}
            onChange={(e) => setTeksCabang(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") tambah(); }}
          />
          <button className="btn btn-primary btn-sm" onClick={tambah} disabled={!teksCabang.trim()}>
            <Plus size={14} /> Cabang
          </button>
        </div>
        {value.root.id !== pilih && (
          <button
            className="btn btn-ghost btn-xs text-stone-400 hover:text-error"
            onClick={() => {
              if (!confirm("Hapus cabang ini beserta anak-anaknya?")) return;
              onChange({ root: hapusNode(JSON.parse(JSON.stringify(value.root)), pilih) });
              setPilih(value.root.id);
            }}
          >
            <Trash2 size={12} /> Hapus cabang ini
          </button>
        )}
      </div>
    </div>
  );
}

// ======================= PAPAN GAMBAR =======================
const LEBAR_PAPAN = 900;
const TINGGI_PAPAN = 520;

// setPointerCapture bisa melempar kalau pointer sudah lepas (mis. event sintetis),
// jadi dibungkus supaya interaksi tetap jalan.
const tangkapPointer = (el, id) => {
  try { el?.setPointerCapture?.(id); } catch { /* abaikan */ }
};

// Satu objek (teks / kotak / bulat / garis) digambar ke canvas. Dipakai waktu
// menggambar ulang supaya teks & bentuk tetap ada setelah undo/redo.
const gambarSatuObjek = (ctx, o) => {
  if (!o) return;
  ctx.save();
  ctx.strokeStyle = o.warna || "#1f2937";
  ctx.fillStyle = o.warna || "#1f2937";
  ctx.lineWidth = o.tebal || 2;
  if (o.tipe === "teks") {
    const ukuran = o.ukuran || 24;
    ctx.font = `600 ${ukuran}px system-ui, -apple-system, Segoe UI, sans-serif`;
    String(o.teks || "").split("\n").forEach((baris, i) => {
      ctx.fillText(baris, o.x, o.y + (i + 1) * ukuran * 1.15);
    });
  } else if (o.tipe === "kotak") {
    ctx.strokeRect(o.x, o.y, o.x2 - o.x, o.y2 - o.y);
  } else if (o.tipe === "bulat") {
    const rx = Math.abs(o.x2 - o.x) / 2;
    const ry = Math.abs(o.y2 - o.y) / 2;
    ctx.beginPath();
    ctx.ellipse(Math.min(o.x, o.x2) + rx, Math.min(o.y, o.y2) + ry, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (o.tipe === "garis") {
    ctx.beginPath();
    ctx.moveTo(o.x, o.y);
    ctx.lineTo(o.x2, o.y2);
    ctx.stroke();
  }
  ctx.restore();
};

function PapanGambar({ value, onChange }) {
  const canvasRef = useRef(null);
  const [alat, setAlat] = useState("pena");
  const [warna, setWarna] = useState("#1f2937");
  const [tebal, setTebal] = useState(4);
  const [ukuranTeks, setUkuranTeks] = useState(24);
  const [inputTeks, setInputTeks] = useState(null);
  const coretanRef = useRef(Array.isArray(value.coretan) ? value.coretan : []);
  const objekRef = useRef(Array.isArray(value.objek) ? value.objek : []);
  const sedangRef = useRef(null);
  const bentukRef = useRef(null);

  const simpan = () => onChange({
    coretan: coretanRef.current,
    objek: objekRef.current,
    dataUrl: canvasRef.current?.toDataURL("image/jpeg", 0.6) || "",
  });

  const gambarUlang = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, LEBAR_PAPAN, TINGGI_PAPAN);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, LEBAR_PAPAN, TINGGI_PAPAN);
    coretanRef.current.forEach((g) => {
      if (!g.titik || g.titik.length === 0) return;
      ctx.beginPath();
      ctx.strokeStyle = g.hapus ? "#ffffff" : g.warna;
      ctx.lineWidth = g.tebal;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      g.titik.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      if (g.titik.length === 1) ctx.lineTo(g.titik[0][0] + 0.1, g.titik[0][1] + 0.1);
      ctx.stroke();
    });
    objekRef.current.forEach((o) => gambarSatuObjek(ctx, o));
    gambarSatuObjek(ctx, bentukRef.current);
  };

  useEffect(() => {
    if (coretanRef.current.length > 0) { gambarUlang(); return; }
    if (!value.dataUrl) { gambarUlang(); return; }
    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return;
      ctx.clearRect(0, 0, LEBAR_PAPAN, TINGGI_PAPAN);
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, LEBAR_PAPAN, TINGGI_PAPAN);
      ctx.drawImage(img, 0, 0, LEBAR_PAPAN, TINGGI_PAPAN);
      objekRef.current.forEach((o) => gambarSatuObjek(ctx, o));
    };
    img.src = value.dataUrl;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const posisi = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * LEBAR_PAPAN;
    const y = ((e.clientY - rect.top) / rect.height) * TINGGI_PAPAN;
    return [Math.round(x), Math.round(y)];
  };

  const mulai = (e) => {
    if (alat === "teks") {
      const [x, y] = posisi(e);
      setInputTeks({ x, y, teks: "" });
      return;
    }
    tangkapPointer(e.currentTarget, e.pointerId);
    if (alat === "pena" || alat === "hapus") {
      sedangRef.current = { warna, tebal, hapus: alat === "hapus", titik: [posisi(e)] };
      gambarUlang();
      return;
    }
    const [x, y] = posisi(e);
    bentukRef.current = { tipe: alat, warna, tebal: Math.max(2, tebal), x, y, x2: x, y2: y };
  };

  const jalan = (e) => {
    if (sedangRef.current) {
      sedangRef.current.titik.push(posisi(e));
      const ctx = canvasRef.current?.getContext("2d");
      if (!ctx) return;
      ctx.beginPath();
      ctx.strokeStyle = sedangRef.current.hapus ? "#ffffff" : sedangRef.current.warna;
      ctx.lineWidth = sedangRef.current.tebal;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      sedangRef.current.titik.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
      return;
    }
    if (bentukRef.current) {
      const [x, y] = posisi(e);
      bentukRef.current = { ...bentukRef.current, x2: x, y2: y };
      gambarUlang();
    }
  };

  const selesai = () => {
    if (sedangRef.current) {
      coretanRef.current = [...coretanRef.current, sedangRef.current];
      sedangRef.current = null;
      simpan();
      return;
    }
    if (bentukRef.current) {
      objekRef.current = [...objekRef.current, bentukRef.current];
      bentukRef.current = null;
      gambarUlang();
      simpan();
    }
  };

  const tambahTeks = () => {
    if (!inputTeks) return;
    const teks = inputTeks.teks.trim();
    if (teks) {
      objekRef.current = [...objekRef.current, { id: idBaru("objek"), tipe: "teks", x: inputTeks.x, y: inputTeks.y, teks, ukuran: ukuranTeks, warna }];
      gambarUlang();
      simpan();
    }
    setInputTeks(null);
  };

  const undo = () => {
    if (objekRef.current.length > 0) objekRef.current = objekRef.current.slice(0, -1);
    else coretanRef.current = coretanRef.current.slice(0, -1);
    gambarUlang();
    simpan();
  };

  const bersihkan = () => {
    if (!confirm("Hapus semua gambar & tulisan di papan ini?")) return;
    coretanRef.current = [];
    objekRef.current = [];
    gambarUlang();
    onChange({ coretan: [], objek: [], dataUrl: "" });
  };

  const alatDaftar = [
    { id: "pena", label: "Pena", ikon: PenLine },
    { id: "teks", label: "Teks", ikon: Type },
    { id: "kotak", label: "Kotak", ikon: Square },
    { id: "bulat", label: "Bulat", ikon: Circle },
    { id: "garis", label: "Garis", ikon: Minus },
    { id: "hapus", label: "Penghapus", ikon: Eraser },
  ];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 bg-gray-50 border border-gray-200 rounded p-2">
        <div className="join" role="group" aria-label="Alat papan tulis">
          {alatDaftar.map((a) => {
            const Ikon = a.ikon;
            return (
              <button
                key={a.id}
                type="button"
                className={`btn btn-xs join-item ${alat === a.id ? "btn-primary" : "btn-ghost text-gray-700"}`}
                onClick={() => { setAlat(a.id); setInputTeks(null); }}
                title={a.label}
              >
                <Ikon size={12} className="md:mr-1" /> <span className="hidden md:inline">{a.label}</span>
              </button>
            );
          })}
        </div>

        <span className="w-px h-5 bg-gray-300" />

        {["#1f2937", "#2563eb", "#dc2626", "#16a34a", "#d97706", "#7c3aed"].map((w) => (
          <button
            key={w}
            type="button"
            className={`w-6 h-6 rounded-full border-2 ${warna === w ? "border-gray-800" : "border-white"}`}
            style={{ backgroundColor: w }}
            onClick={() => setWarna(w)}
            title={`Warna ${w}`}
          />
        ))}

        <label className="text-xs text-gray-600 flex items-center gap-1">
          {alat === "teks" ? "Ukuran" : "Tebal"}
          {alat === "teks" ? (
            <input type="range" min="12" max="72" step="2" value={ukuranTeks} onChange={(e) => setUkuranTeks(Number(e.target.value))} className="w-24" />
          ) : (
            <input type="range" min="1" max="20" value={tebal} onChange={(e) => setTebal(Number(e.target.value))} className="w-24" />
          )}
        </label>

        <button className="btn btn-ghost btn-xs text-gray-700" onClick={undo}><Undo2 size={12} /> Undo</button>
        <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={bersihkan}><Trash2 size={12} /> Kosongkan</button>
      </div>

      <div className="relative">
        <canvas
          ref={canvasRef}
          width={LEBAR_PAPAN}
          height={TINGGI_PAPAN}
          onPointerDown={mulai}
          onPointerMove={jalan}
          onPointerUp={selesai}
          onPointerLeave={selesai}
          className={`w-full border border-gray-200 rounded bg-white touch-none ${alat === "teks" ? "cursor-text" : alat === "hapus" ? "cursor-cell" : "cursor-crosshair"}`}
        />
        {inputTeks && (
          <div
            className="absolute z-10 bg-white border border-stone-300 rounded shadow-lg p-2 w-52"
            style={{
              left: `min(${(inputTeks.x / LEBAR_PAPAN) * 100}%, calc(100% - 13rem))`,
              top: `min(${(inputTeks.y / TINGGI_PAPAN) * 100}%, calc(100% - 7rem))`,
            }}
          >
            <textarea
              className="textarea textarea-bordered textarea-xs w-full text-gray-800 bg-white"
              rows={2}
              placeholder="Tulis teks..."
              value={inputTeks.teks}
              onChange={(e) => setInputTeks({ ...inputTeks, teks: e.target.value })}
              autoFocus
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); tambahTeks(); } }}
            />
            <div className="flex gap-1 mt-1">
              <button className="btn btn-primary btn-xs flex-1" onClick={tambahTeks}>Tambah</button>
              <button className="btn btn-ghost btn-xs text-gray-600" onClick={() => setInputTeks(null)}>Batal</button>
            </div>
          </div>
        )}
      </div>
      <p className="text-[11px] text-gray-500">
        Pilih alat lalu klik/geser di papan. Mode Teks: klik satu titik, tulis, lalu Tambah (Shift+Enter untuk baris baru).
      </p>
    </div>
  );
}

// ======================= STICKY NOTES =======================
const warnaCatatanDari = (id) => WARNA_CATATAN.find((w) => w.id === id) || WARNA_CATATAN[0];

function PapanCatatan({ value, onChange }) {
  const papanRef = useRef(null);
  const geserRef = useRef(null);
  const [warnaBaru, setWarnaBaru] = useState("kuning");
  const catatan = Array.isArray(value?.catatan) ? value.catatan : [];

  const simpan = (list) => onChange({ catatan: list });
  const ubah = (id, patch) => simpan(catatan.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const hapus = (id) => {
    if (!confirm("Hapus catatan ini?")) return;
    simpan(catatan.filter((c) => c.id !== id));
  };
  const tambah = () => simpan([...catatan, catatanBaru(warnaBaru)]);

  const mulaiGeser = (e, c) => {
    if (e.target.closest("textarea") || e.target.closest("button") || e.target.closest("select")) return;
    const rect = papanRef.current?.getBoundingClientRect();
    if (!rect) return;
    tangkapPointer(e.currentTarget, e.pointerId);
    geserRef.current = {
      id: c.id,
      dx: e.clientX - rect.left - (c.x / 100) * rect.width,
      dy: e.clientY - rect.top - (c.y / 100) * rect.height,
    };
  };

  const geser = (e) => {
    const g = geserRef.current;
    if (!g) return;
    const rect = papanRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((e.clientX - rect.left - g.dx) / rect.width) * 100;
    const y = ((e.clientY - rect.top - g.dy) / rect.height) * 100;
    ubah(g.id, { x: Math.max(0, Math.min(84, x)), y: Math.max(0, Math.min(82, y)) });
  };

  const lepas = () => { geserRef.current = null; };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 bg-gray-50 border border-gray-200 rounded p-2">
        <button className="btn btn-primary btn-xs" onClick={tambah}><Plus size={12} /> Tambah Catatan</button>
        <span className="text-xs text-gray-600">Warna catatan baru:</span>
        <div className="flex gap-1">
          {WARNA_CATATAN.map((w) => (
            <button
              key={w.id}
              type="button"
              className={`w-5 h-5 rounded border-2 ${warnaBaru === w.id ? "border-gray-800" : "border-white"}`}
              style={{ backgroundColor: w.bg, borderColor: warnaBaru === w.id ? "#1f2937" : w.border }}
              onClick={() => setWarnaBaru(w.id)}
              title={w.label}
            />
          ))}
        </div>
        <span className="text-[11px] text-gray-500 ml-auto">{catatan.length} catatan · geser kartu untuk memindahkan</span>
      </div>

      <div
        ref={papanRef}
        className="relative w-full rounded-lg border-2 border-dashed border-gray-300 bg-[#f8fafc] overflow-hidden"
        style={{ paddingBottom: "56%" }}
        onPointerMove={geser}
        onPointerUp={lepas}
        onPointerLeave={lepas}
      >
        {catatan.length === 0 && (
          <p className="absolute inset-0 flex items-center justify-center text-xs text-gray-400 italic">
            Papan masih kosong. Klik &quot;Tambah Catatan&quot;.
          </p>
        )}
        {catatan.map((c) => {
          const w = warnaCatatanDari(c.warna);
          return (
            <div
              key={c.id}
              className="absolute rounded shadow-md p-2 flex flex-col"
              style={{
                left: `${c.x}%`,
                top: `${c.y}%`,
                width: 168,
                height: 150,
                backgroundColor: w.bg,
                border: `1px solid ${w.border}`,
                transform: `rotate(${c.rotasi || 0}deg)`,
                touchAction: "none",
              }}
              onPointerDown={(e) => mulaiGeser(e, c)}
            >
              <div className="flex items-center justify-between mb-1 cursor-move">
                <select
                  className="select select-xs select-polos bg-transparent border-0 text-[10px] text-gray-600 p-0 h-5"
                  value={c.warna}
                  onChange={(e) => ubah(c.id, { warna: e.target.value })}
                  title="Warna catatan"
                >
                  {WARNA_CATATAN.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </select>
                <div className="flex items-center gap-0.5">
                  <button className="btn btn-ghost btn-xs px-1" onClick={() => ubah(c.id, { ukuran: Math.max(10, (c.ukuran || 14) - 2) })} title="Perkecil huruf"><Minus size={10} /></button>
                  <button className="btn btn-ghost btn-xs px-1" onClick={() => ubah(c.id, { ukuran: Math.min(28, (c.ukuran || 14) + 2) })} title="Perbesar huruf"><Plus size={10} /></button>
                  <button className="btn btn-ghost btn-xs px-1 text-error" onClick={() => hapus(c.id)} title="Hapus catatan"><Trash2 size={11} /></button>
                </div>
              </div>
              <textarea
                className="flex-1 w-full bg-transparent resize-none focus:outline-none text-gray-800"
                style={{ fontSize: c.ukuran || 14 }}
                placeholder="Tulis catatan..."
                value={c.teks}
                onChange={(e) => ubah(c.id, { teks: e.target.value })}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PapanCatatanBaca({ isi }) {
  const catatan = Array.isArray(isi?.catatan) ? isi.catatan : [];
  return (
    <div className="border border-gray-200 rounded-lg bg-[#f8fafc] p-3">
      <div className="relative w-full" style={{ paddingBottom: "56%" }}>
        {catatan.length === 0 && <p className="absolute inset-0 flex items-center justify-center text-sm text-gray-400 italic">Papan catatan masih kosong.</p>}
        {catatan.map((c) => {
          const w = warnaCatatanDari(c.warna);
          return (
            <div
              key={c.id}
              className="absolute rounded shadow-sm p-2 overflow-hidden"
              style={{
                left: `${c.x}%`,
                top: `${c.y}%`,
                width: 168,
                height: 150,
                backgroundColor: w.bg,
                border: `1px solid ${w.border}`,
                transform: `rotate(${c.rotasi || 0}deg)`,
              }}
            >
              <p className="whitespace-pre-wrap break-words text-gray-800" style={{ fontSize: c.ukuran || 14 }}>
                {c.teks || <span className="text-gray-400 italic">(kosong)</span>}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ======================= SLIDE =======================
function EditorTeks({ html, onChange, onFokus }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Jangan timpa isi saat user sedang mengetik (kursor bakal lompat).
    if (document.activeElement === el) return;
    if (el.innerHTML !== (html || "")) el.innerHTML = html || "";
  }, [html]);

  const perintah = (cmd, nilai = null) => {
    document.execCommand("styleWithCSS", false, false);
    document.execCommand(cmd, false, nilai);
    ref.current?.focus();
    if (ref.current) onChange(ref.current.innerHTML);
  };

  const alat = [
    { ikon: Bold, cmd: "bold", judul: "Tebal (Ctrl+B)" },
    { ikon: Italic, cmd: "italic", judul: "Miring (Ctrl+I)" },
    { ikon: Underline, cmd: "underline", judul: "Garis bawah (Ctrl+U)" },
    { ikon: List, cmd: "insertUnorderedList", judul: "Daftar poin" },
    { ikon: ListOrdered, cmd: "insertOrderedList", judul: "Daftar nomor" },
    { ikon: AlignLeft, cmd: "justifyLeft", judul: "Rata kiri" },
    { ikon: AlignCenter, cmd: "justifyCenter", judul: "Rata tengah" },
    { ikon: AlignRight, cmd: "justifyRight", judul: "Rata kanan" },
    { ikon: RemoveFormatting, cmd: "removeFormat", judul: "Hapus format" },
  ];

  return (
    <div className="border border-gray-200 rounded overflow-hidden">
      <div className="flex flex-wrap items-center gap-1 bg-gray-50 border-b border-gray-200 p-1">
        {alat.map(({ ikon: Ikon, cmd, judul }) => (
          <button
            key={cmd}
            type="button"
            title={judul}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => perintah(cmd)}
            className="btn btn-ghost btn-xs px-2 text-gray-700"
          >
            <Ikon size={14} />
          </button>
        ))}
        <span className="w-px h-4 bg-gray-300 mx-1" />
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => perintah("formatBlock", "h2")} className="btn btn-ghost btn-xs font-bold text-gray-700" title="Judul besar">H1</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => perintah("formatBlock", "h3")} className="btn btn-ghost btn-xs font-bold text-gray-700" title="Sub judul">H2</button>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => perintah("formatBlock", "p")} className="btn btn-ghost btn-xs text-gray-700" title="Teks normal">Normal</button>
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        onFocus={onFokus}
        onInput={(e) => onChange(bersihkanHtml(e.currentTarget.innerHTML))}
        onBlur={(e) => onChange(bersihkanHtml(e.currentTarget.innerHTML))}
        className={`${KELAS_TEKS} min-h-[220px] p-3 bg-white focus:outline-none`}
        data-placeholder="Tulis isi slide..."
      />
    </div>
  );
}

// Satu slide dirender sama persis di editor, pratinjau, dan hasil baca (PDF).
// Ukuran huruf memakai satuan cqw (persen lebar slide), jadi proporsinya sama
// di layar kecil, layar besar, pratinjau, dan kertas A4.
const PERATAAN = { kiri: "text-left", tengah: "text-center", kanan: "text-right" };
const KELAS_ISI_SLIDE =
  "leading-snug [&_h2]:text-[1.55em] [&_h2]:font-bold [&_h2]:mb-[0.35em] [&_h3]:text-[1.22em] [&_h3]:font-semibold [&_h3]:mb-[0.25em] [&_p]:mb-[0.45em] [&_ul]:list-disc [&_ul]:pl-[1.3em] [&_ol]:list-decimal [&_ol]:pl-[1.3em] [&_li]:mb-[0.15em]";

const batasiPersen = (nilai, min, max) => Math.max(min, Math.min(max, nilai));
const bulat1 = (n) => Math.round(n * 10) / 10;

// Isi bentuk dibuat pakai SVG supaya segitiga/bulat tetap benar di layar dan
// ikut tersalin rapi ke hasil PDF (clip-path tidak didukung html2canvas).
function BentukIsi({ bentuk }) {
  const warna = bentuk.warna || "#2563eb";
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="block h-full w-full">
      {bentuk.jenis === "bulat" && <ellipse cx="50" cy="50" rx="50" ry="50" fill={warna} />}
      {bentuk.jenis === "kotak" && <rect x="0" y="0" width="100" height="100" rx="2" fill={warna} />}
      {bentuk.jenis === "segitiga" && <polygon points="50,0 100,100 0,100" fill={warna} />}
      {(bentuk.jenis === "garis" || !["bulat", "kotak", "segitiga"].includes(bentuk.jenis)) && (
        <rect x="0" y="40" width="100" height="20" fill={warna} />
      )}
    </svg>
  );
}

// Pegangan ala PowerPoint: 4 sudut untuk mengubah ukuran, satu pegangan di
// atas untuk memutar. Hanya muncul saat elemen dipilih di editor.
function Pegangan({ terpilih, onUbahUkuran, onPutar }) {
  if (!terpilih) return null;
  const sudut = [
    { id: "kiri-atas", gaya: { left: -5, top: -5, cursor: "nwse-resize" } },
    { id: "kanan-atas", gaya: { right: -5, top: -5, cursor: "nesw-resize" } },
    { id: "kiri-bawah", gaya: { left: -5, bottom: -5, cursor: "nesw-resize" } },
    { id: "kanan-bawah", gaya: { right: -5, bottom: -5, cursor: "nwse-resize" } },
  ];
  return (
    <>
      {sudut.map((s) => (
        <span
          key={s.id}
          onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); onUbahUkuran?.(e, s.id); }}
          className="absolute rounded-full border border-stone-600 bg-white"
          style={{ width: 10, height: 10, zIndex: 60, touchAction: "none", ...s.gaya }}
        />
      ))}
      <span
        onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); onPutar?.(e); }}
        title="Putar"
        className="absolute rounded-full border border-stone-600 bg-white"
        style={{ left: "50%", top: -26, marginLeft: -6, width: 12, height: 12, cursor: "grab", zIndex: 60, touchAction: "none" }}
      />
      <span className="absolute bg-stone-400" style={{ left: "50%", top: -14, width: 1, height: 14, zIndex: 59 }} />
    </>
  );
}

// Bentuk/ornamen bebas: bisa digeser, diperbesar, diputar, dan diatur
// lapisannya (ke depan / ke belakang) seperti judul dan isi.
function BentukBebas({
  bentuk, interaktif = false, terpilih = false, onMulaiSeret, onPilih, onUbahUkuran, onPutar,
}) {
  if (!bentuk) return null;
  const tinggi = bentuk.jenis === "garis" ? Math.max(0.6, Number(bentuk.h) || 1) : Number(bentuk.h) || 10;
  return (
    <div
      aria-hidden={!interaktif}
      onPointerDown={
        interaktif
          ? (e) => {
              onPilih?.({ jenis: "bentuk", id: bentuk.id });
              onMulaiSeret?.(e, bentuk);
            }
          : undefined
      }
      className={`absolute ${
        interaktif
          ? `cursor-move ${terpilih ? "outline outline-2 outline-stone-500" : "hover:outline hover:outline-1 hover:outline-stone-400"}`
          : "pointer-events-none"
      }`}
      style={{
        left: `${bentuk.x ?? 60}%`,
        top: `${bentuk.y ?? 8}%`,
        width: `${bentuk.w ?? 28}%`,
        height: `${tinggi}%`,
        opacity: bentuk.opasitas ?? 0.18,
        transform: `rotate(${bentuk.putar || 0}deg)`,
        zIndex: bentuk.z ?? 10,
        touchAction: interaktif ? "none" : undefined,
      }}
    >
      <BentukIsi bentuk={bentuk} />
      {interaktif && <Pegangan terpilih={terpilih} onUbahUkuran={onUbahUkuran} onPutar={onPutar} />}
    </div>
  );
}

function SlideBlok({
  slide,
  label,
  tampilan = "normal",
  interaktif = false,
  onUbahJudul,
  onUbahIsi,
  onUbahBentuk,
  pilihan,
  onPilih,
}) {
  const baca = tampilan === "baca";
  const bentuk = slide.bentuk || "tidak";
  const warnaBentuk = slide.warnaBentuk || "#2563eb";
  const perataan = PERATAAN[slide.perataan] || PERATAAN.kiri;
  const posJ = posisiJudulSlide(slide);
  const posI = posisiIsiSlide(slide);
  const manual = Boolean(slide.posisiJudul || slide.posisiIsi);
  const daftarBentuk = Array.isArray(slide.bentukList) ? slide.bentukList : [];
  const zJ = slide.zJudul ?? 20;
  const zI = slide.zIsi ?? 19;
  const terpilihJ = pilihan?.jenis === "judul";
  const terpilihI = pilihan?.jenis === "isi";

  // Satu fungsi untuk menggeser, mengubah ukuran, dan memutar. Posisi dihitung
  // dalam persen dari kanvas, jadi hasilnya sama di layar kecil, besar, dan PDF.
  const ubah = (e, jenis, pos, kirim, mode = "geser", sudut = "kanan-bawah", elemen = null, idSeleksi = null) => {
    if (!interaktif) return;
    const kanvas = e.currentTarget.closest("[data-slide-kanvas]");
    if (!kanvas) return;
    e.preventDefault();
    e.stopPropagation();
    onPilih?.({ jenis, ...(idSeleksi ? { id: idSeleksi } : {}) });

    const kotak = kanvas.getBoundingClientRect();
    const awal = { x: e.clientX, y: e.clientY, pos: { ...pos }, rect: elemen?.getBoundingClientRect() || null };

    const gerak = (ev) => {
      const dx = ((ev.clientX - awal.x) / Math.max(1, kotak.width)) * 100;
      const dy = ((ev.clientY - awal.y) / Math.max(1, kotak.height)) * 100;

      if (mode === "geser") {
        kirim({
          x: bulat1(batasiPersen(awal.pos.x + dx, -30, 110)),
          y: bulat1(batasiPersen(awal.pos.y + dy, -30, 110)),
        });
        return;
      }

      if (mode === "ubah") {
        const kiri = sudut.includes("kiri");
        const atas = sudut.includes("atas");
        const lebar = Math.max(6, awal.pos.w + (kiri ? -dx : dx));
        const patch = { w: bulat1(lebar) };
        if (kiri) patch.x = bulat1(awal.pos.x + (awal.pos.w - lebar));
        if (jenis === "bentuk") {
          const tinggi = Math.max(1, (awal.pos.h || 10) + (atas ? -dy : dy));
          patch.h = bulat1(tinggi);
          if (atas) patch.y = bulat1(awal.pos.y + ((awal.pos.h || 10) - tinggi));
        } else {
          const faktor = lebar / Math.max(1, awal.pos.w);
          patch.skala = Math.max(0.4, Math.round((awal.pos.skala || 1) * faktor * 100) / 100);
        }
        kirim(patch);
        return;
      }

      // mode "putar": sudut dihitung dari titik tengah elemen.
      const r = awal.rect;
      if (!r) return;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let sudutBaru = (Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI + 90;
      if (sudutBaru > 180) sudutBaru -= 360;
      const dekat = [0, 90, 180, -90, -180].find((n) => Math.abs(sudutBaru - n) < 4);
      kirim({ putar: Math.round(dekat ?? sudutBaru) });
    };

    const lepas = () => {
      window.removeEventListener("pointermove", gerak);
      window.removeEventListener("pointerup", lepas);
    };
    window.addEventListener("pointermove", gerak);
    window.addEventListener("pointerup", lepas);
  };

  const gayaSeret = interaktif
    ? "cursor-move select-none touch-none outline-offset-2 hover:outline hover:outline-1 hover:outline-stone-300"
    : "";

  return (
    <div
      className={`relative w-full overflow-hidden rounded border border-gray-200 break-inside-avoid aspect-[297/210] ${
        manual ? "" : baca ? "p-6 md:p-10" : "p-5"
      }`}
      data-slide-kanvas="slide"
      data-halaman-slide={baca ? "true" : undefined}
      style={{
        backgroundColor: slide.latar || "#ffffff",
        backgroundImage: slide.gradien || undefined,
        containerType: "inline-size",
      }}
      onPointerDown={interaktif ? () => onPilih?.(null) : undefined}
    >
      {bentuk === "kotak" && <div className="absolute right-0 top-0 w-24 h-24 rounded-bl-3xl opacity-80" style={{ backgroundColor: warnaBentuk }} />}
      {bentuk === "bulat" && <div className="absolute -right-10 -bottom-12 w-40 h-40 rounded-full opacity-30" style={{ backgroundColor: warnaBentuk }} />}
      {bentuk === "garis" && <div className="absolute left-0 right-0 bottom-0 h-2" style={{ backgroundColor: warnaBentuk }} />}
      {bentuk === "miring" && <div className="absolute right-0 top-0 bottom-0 w-20 opacity-20" style={{ backgroundColor: warnaBentuk, transform: "skewX(-14deg)" }} />}
      {daftarBentuk.map((b) => (
        <BentukBebas
          key={b.id}
          bentuk={b}
          interaktif={interaktif}
          terpilih={pilihan?.jenis === "bentuk" && pilihan?.id === b.id}
          onPilih={onPilih}
          onMulaiSeret={(e, item) =>
            ubah(
              e,
              "bentuk",
              { x: item.x, y: item.y, w: item.w, h: item.h },
              (patch) => onUbahBentuk?.(item.id, patch),
              "geser",
              "kanan-bawah",
              null,
              item.id
            )
          }
          onUbahUkuran={(e, sudut) =>
            ubah(
              e,
              "bentuk",
              { x: b.x, y: b.y, w: b.w, h: b.h },
              (patch) => onUbahBentuk?.(b.id, patch),
              "ubah",
              sudut,
              e.currentTarget.parentElement,
              b.id
            )
          }
          onPutar={(e) =>
            ubah(
              e,
              "bentuk",
              { x: b.x, y: b.y, w: b.w, h: b.h },
              (patch) => onUbahBentuk?.(b.id, patch),
              "putar",
              "kanan-bawah",
              e.currentTarget.parentElement,
              b.id
            )
          }
        />
      ))}

      {label && (
        <p className={`absolute left-3 top-2 z-30 text-[10px] font-semibold text-gray-400 ${manual ? "" : "relative mb-1"}`}>
          {label}
        </p>
      )}

      {manual ? (
        <>
          <div
            className={`absolute ${perataan} ${gayaSeret} ${
              interaktif && (terpilihJ ? "outline outline-1 outline-stone-500" : "")
            }`}
            style={{
              left: `${posJ.x}%`,
              top: `${posJ.y}%`,
              width: `${posJ.w}%`,
              transform: `rotate(${posJ.putar || 0}deg)`,
              transformOrigin: "top left",
              zIndex: zJ,
              touchAction: interaktif ? "none" : undefined,
            }}
            onPointerDown={interaktif ? (e) => ubah(e, "judul", posJ, onUbahJudul) : undefined}
          >
            <h4
              className="font-bold leading-tight whitespace-pre-wrap"
              style={{ fontSize: `${posJ.skala}cqw`, color: slide.warnaJudul || "#1f2937" }}
            >
              {slide.judul || "(tanpa judul)"}
            </h4>
            {interaktif && (
              <Pegangan
                terpilih={terpilihJ}
                onUbahUkuran={(e, sudut) => ubah(e, "judul", posJ, onUbahJudul, "ubah", sudut, e.currentTarget.parentElement)}
                onPutar={(e) => ubah(e, "judul", posJ, onUbahJudul, "putar", "kanan-bawah", e.currentTarget.parentElement)}
              />
            )}
          </div>
          <div
            className={`absolute ${perataan} ${gayaSeret} ${
              interaktif && (terpilihI ? "outline outline-1 outline-stone-500" : "")
            }`}
            style={{
              left: `${posI.x}%`,
              top: `${posI.y}%`,
              width: `${posI.w}%`,
              transform: `rotate(${posI.putar || 0}deg)`,
              transformOrigin: "top left",
              zIndex: zI,
              fontSize: `${posI.skala}cqw`,
              touchAction: interaktif ? "none" : undefined,
            }}
            onPointerDown={interaktif ? (e) => ubah(e, "isi", posI, onUbahIsi) : undefined}
          >
            <div className={KELAS_ISI_SLIDE} dangerouslySetInnerHTML={{ __html: isiSlideKeHtml(slide.isi) }} />
            {interaktif && (
              <Pegangan
                terpilih={terpilihI}
                onUbahUkuran={(e, sudut) => ubah(e, "isi", posI, onUbahIsi, "ubah", sudut, e.currentTarget.parentElement)}
                onPutar={(e) => ubah(e, "isi", posI, onUbahIsi, "putar", "kanan-bawah", e.currentTarget.parentElement)}
              />
            )}
          </div>
        </>
      ) : (
        <div className={`relative ${perataan}`} style={{ touchAction: "none" }}>
          <h4
            className="font-bold mb-4 whitespace-pre-wrap"
            style={{ fontSize: `${posJ.skala}cqw`, color: slide.warnaJudul || "#1f2937" }}
          >
            {slide.judul || "(tanpa judul)"}
          </h4>
          <div
            style={{ fontSize: `${posI.skala}cqw` }}
            className={KELAS_ISI_SLIDE}
            dangerouslySetInnerHTML={{ __html: isiSlideKeHtml(slide.isi) }}
          />
        </div>
      )}
    </div>
  );
}

// Thumbnail slide: bentuk visualnya (latar, hiasan, posisi judul) ikut kelihatan,
// jadi semua slide bisa dipantau tanpa harus dibuka satu-satu.
function SlideMini({ slide, nomor, aktif, onClick }) {
  const bentuk = slide.bentuk || "tidak";
  const warnaBentuk = slide.warnaBentuk || "#2563eb";
  const perataan = PERATAAN[slide.perataan] || PERATAAN.kiri;
  const daftarBentuk = Array.isArray(slide.bentukList) ? slide.bentukList : [];
  return (
    <button
      onClick={onClick}
      title={slide.judul || "(tanpa judul)"}
      className={`shrink-0 w-44 rounded-lg border overflow-hidden text-left transition ${aktif ? "border-stone-600 ring-2 ring-stone-200" : "border-gray-200 hover:border-stone-300"}`}
    >
      <div
        className="relative h-24 overflow-hidden p-2"
        style={{
          backgroundColor: slide.latar || "#ffffff",
          backgroundImage: slide.gradien || undefined,
        }}
      >
        {bentuk === "kotak" && <span className="absolute right-0 top-0 w-8 h-8 rounded-bl-lg opacity-80" style={{ backgroundColor: warnaBentuk }} />}
        {bentuk === "bulat" && <span className="absolute -right-3 -bottom-4 w-12 h-12 rounded-full opacity-30" style={{ backgroundColor: warnaBentuk }} />}
        {bentuk === "garis" && <span className="absolute left-0 right-0 bottom-0 h-1.5" style={{ backgroundColor: warnaBentuk }} />}
        {bentuk === "miring" && <span className="absolute right-0 top-0 bottom-0 w-6 opacity-20" style={{ backgroundColor: warnaBentuk, transform: "skewX(-14deg)" }} />}
        {daftarBentuk.map((b, i) => (
          <span
            key={b.id || i}
            className="absolute"
            style={{
              left: `${b.x ?? 60}%`,
              top: `${b.y ?? 8}%`,
              width: `${b.w ?? 28}%`,
              height: `${b.h ?? 24}%`,
              opacity: b.opasitas ?? 0.18,
              transform: `rotate(${b.putar || 0}deg)`,
              zIndex: b.z ?? 10 + i,
            }}
          >
            <BentukIsi bentuk={b} />
          </span>
        ))}
        <div className={`relative ${perataan}`} style={{ zIndex: slide.zJudul ?? 20 }}>
          <p className="text-[10px] font-bold leading-tight line-clamp-2" style={{ color: slide.warnaJudul || "#1f2937" }}>
            {nomor}. {slide.judul || "(tanpa judul)"}
          </p>
          <p className="text-[8px] mt-1 line-clamp-3 opacity-70 text-gray-700">
            {String(slide.isi || "").replace(/<[^>]*>/g, " ").trim().slice(0, 120)}
          </p>
        </div>
      </div>
    </button>
  );
}

// Kontrol posisi dalam persen, supaya tetap proporsional di layar dan PDF.
function KontrolPosisi({ label, nilai, bawaan, onChange }) {
  const pos = { ...bawaan, ...(nilai || {}) };
  const ubah = (patch) => onChange({ ...pos, ...patch });
  return (
    <div className="flex flex-wrap items-center gap-1">
      <span className="text-[11px] text-gray-600 w-10">{label}</span>
      {[["x", "X"], ["y", "Y"], ["w", "Lebar"]].map(([k, l]) => (
        <label key={k} className="text-[10px] text-gray-500 flex items-center gap-0.5">
          {l}
          <input
            type="number"
            min="0"
            max="100"
            className="input input-bordered input-xs w-14 text-gray-800 bg-white"
            value={Math.round(pos[k] ?? 0)}
            onChange={(e) => ubah({ [k]: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
          />
        </label>
      ))}
      <label className="text-[10px] text-gray-500 flex items-center gap-0.5">
        Putar
        <input
          type="number"
          min="-180"
          max="180"
          className="input input-bordered input-xs w-14 text-gray-800 bg-white"
          value={Math.round(pos.putar || 0)}
          onChange={(e) => ubah({ putar: Math.max(-180, Math.min(180, Number(e.target.value) || 0)) })}
        />
      </label>
      <label className="text-[10px] text-gray-500 flex items-center gap-0.5">
        Huruf
        <input
          type="number"
          min="0.5"
          max="12"
          step="0.2"
          className="input input-bordered input-xs w-14 text-gray-800 bg-white"
          value={Math.round((pos.skala || 1) * 10) / 10}
          onChange={(e) => ubah({ skala: Math.max(0.5, Math.min(12, Number(e.target.value) || 1)) })}
        />
      </label>
    </div>
  );
}

function SlideEditor({ value, onChange }) {
  const [aktif, setAktif] = useState(0);
  const [modePratinjau, setModePratinjau] = useState(false);
  const [pilihan, setPilihan] = useState(null);
  const slides = value.slides || [];
  const index = Math.min(aktif, slides.length - 1);
  const slide = slides[index] || { id: idBaru("slide"), judul: "", isi: "" };

  const ubah = (patch) => onChange({ slides: slides.map((s, i) => (i === index ? { ...s, ...patch } : s)) });
  const bentukList = Array.isArray(slide.bentukList) ? slide.bentukList : [];

  // Posisi judul & isi selalu lengkap (x, y, lebar, putaran, skala huruf).
  const ubahJudul = (patch) => ubah({ posisiJudul: { ...posisiJudulSlide(slide), ...patch } });
  const ubahIsi = (patch) => ubah({ posisiIsi: { ...posisiIsiSlide(slide), ...patch } });

  // Slide lama yang masih susunan otomatis bisa dipindah ke tata letak bebas.
  const aktifkanPosisi = () =>
    ubah({
      posisiJudul: { ...posisiJudulSlide(slide) },
      posisiIsi: { ...posisiIsiSlide(slide) },
    });

  const terapkanTemplate = (id) => {
    const template = TEMPLATE_SLIDE.find((t) => t.id === id);
    if (!template) return;
    ubah({ ...template.patch, bentukList });
  };

  const terapkanTema = (tema) =>
    ubah({ latar: tema.latar, warnaJudul: tema.judul, warnaBentuk: tema.aksen, gradien: "" });

  const ubahBentuk = (id, patch) => {
    ubah({ bentukList: bentukList.map((b) => (b.id === id ? { ...b, ...patch } : b)) });
  };

  const tambahBentuk = (jenis = "kotak") => {
    const zTeratas = Math.max(0, ...bentukList.map((b, i) => b.z ?? 10 + i), slide.zJudul ?? 20);
    ubah({
      bentukList: [
        ...bentukList,
        {
          id: idBaru("bentuk"),
          jenis,
          x: 62,
          y: 8,
          w: 28,
          h: 24,
          warna: slide.warnaBentuk || "#2563eb",
          opasitas: 0.18,
          putar: 0,
          z: zTeratas + 1,
        },
      ],
    });
  };

  const hapusBentuk = (id) => {
    ubah({ bentukList: bentukList.filter((b) => b.id !== id) });
    if (pilihan?.id === id) setPilihan(null);
  };

  // Lapisan: urutkan dari paling belakang ke paling depan.
  const lapisan = [
    { jenis: "judul", label: "Judul", z: slide.zJudul ?? 20 },
    { jenis: "isi", label: "Isi", z: slide.zIsi ?? 19 },
    ...bentukList.map((b, i) => ({ jenis: "bentuk", id: b.id, label: `Bentuk ${i + 1}`, z: b.z ?? 10 + i })),
  ].sort((a, b) => a.z - b.z);
  const zAtas = Math.max(0, ...lapisan.map((l) => l.z)) + 1;
  const zBawah = Math.min(0, ...lapisan.map((l) => l.z)) - 1;
  const aturLapisan = (item, arah) => {
    const z = arah === "atas" ? zAtas : zBawah;
    if (item.jenis === "judul") ubah({ zJudul: z });
    else if (item.jenis === "isi") ubah({ zIsi: z });
    else ubahBentuk(item.id, { z });
    setPilihan({ jenis: item.jenis, id: item.id });
  };

  const tambahSlide = () => {
    // Slide baru mengikuti susunan standar (judul di atas, isi di bawah) tapi
    // posisinya sudah bisa digeser seperti slide lain.
    const dasar = slideKosong().slides[0];
    const baru = [
      ...slides,
      { ...dasar, id: idBaru("slide"), judul: `Slide ${slides.length + 1}`, isi: "" },
    ];
    onChange({ slides: baru });
    setAktif(baru.length - 1);
    setPilihan(null);
  };

  const duplikat = () => {
    const salinan = duplikatSlide(slide);
    const baru = [...slides.slice(0, index + 1), salinan, ...slides.slice(index + 1)];
    onChange({ slides: baru });
    setAktif(index + 1);
    setPilihan(null);
  };

  const hapusSlide = () => {
    if (slides.length <= 1) { alert("Minimal satu slide."); return; }
    if (!confirm("Hapus slide ini?")) return;
    onChange({ slides: slides.filter((_, i) => i !== index) });
    setAktif(Math.max(0, index - 1));
    setPilihan(null);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button className="btn btn-ghost btn-xs" onClick={() => setAktif(Math.max(0, index - 1))} disabled={index === 0}><ChevronLeft size={14} /></button>
          <span className="text-xs text-gray-600">Slide {index + 1} / {slides.length}</span>
          <button className="btn btn-ghost btn-xs" onClick={() => setAktif(Math.min(slides.length - 1, index + 1))} disabled={index === slides.length - 1}><ChevronRight size={14} /></button>
        </div>
        <div className="flex gap-1">
          <button className="btn btn-outline btn-xs text-gray-700" onClick={() => setModePratinjau(!modePratinjau)}>
            {modePratinjau ? <><Pencil size={12} /> Tampilkan Editor</> : <><EyeOff size={12} /> Sembunyikan Editor</>}
          </button>
          <button className="btn btn-outline btn-xs text-gray-700" onClick={duplikat} title="Salin slide ini beserta desainnya"><Copy size={12} /> Duplikat</button>
          <button className="btn btn-outline btn-xs text-gray-700" onClick={tambahSlide}><Plus size={12} /> Slide</button>
          <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={hapusSlide}><Trash2 size={12} /></button>
        </div>
      </div>

      {/* Pratinjau langsung: bentuk slide kelihatan sambil diedit. */}
      <div className="rounded-lg border border-gray-200 bg-gray-100 p-2">
        <p className="text-[11px] font-semibold text-gray-500 mb-1 flex items-center gap-1"><Eye size={12} /> Pratinjau slide {index + 1} — tampil persis seperti hasilnya</p>
        <SlideBlok
          slide={slide}
          interaktif
          onUbahJudul={ubahJudul}
          onUbahIsi={ubahIsi}
          onUbahBentuk={ubahBentuk}
          pilihan={pilihan}
          onPilih={setPilihan}
        />
        <div className="mt-1 flex flex-wrap items-center gap-1" data-html2canvas-ignore="true">
          <span className="text-[10px] text-gray-500 flex items-center gap-1 mr-1">
            <Move size={11} /> Klik elemen lalu geser / tarik sudut / putar.
          </span>
          {pilihan && (
            <>
              <span className="text-[10px] font-semibold text-stone-700">
                {pilihan.jenis === "bentuk" ? "Bentuk" : pilihan.jenis === "judul" ? "Judul" : "Isi"}
              </span>
              <button
                className="btn btn-outline btn-xs text-gray-700"
                onClick={() => {
                  const item = lapisan.find((l) => l.jenis === pilihan.jenis && (l.id || null) === (pilihan.id || null));
                  if (item) aturLapisan(item, "atas");
                }}
                title="Bawa ke paling depan"
              >
                <ArrowUp size={11} /> Ke depan
              </button>
              <button
                className="btn btn-outline btn-xs text-gray-700"
                onClick={() => {
                  const item = lapisan.find((l) => l.jenis === pilihan.jenis && (l.id || null) === (pilihan.id || null));
                  if (item) aturLapisan(item, "bawah");
                }}
                title="Kirim ke paling belakang"
              >
                <ArrowDown size={11} /> Ke belakang
              </button>
              {pilihan.jenis === "bentuk" && (
                <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={() => hapusBentuk(pilihan.id)}>
                  <Trash2 size={11} /> Hapus
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <input
        className="input input-bordered input-sm w-full text-gray-800 bg-white font-semibold"
        placeholder="Judul slide"
        value={slide.judul}
        onChange={(e) => ubah({ judul: e.target.value })}
      />

      <div className="bg-gray-50 border border-gray-200 rounded p-2 space-y-2" data-html2canvas-ignore="true">
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[11px] font-semibold text-gray-600 mr-1">Tema</span>
          {TEMA_SLIDE.map((t) => {
            const aktif =
              (slide.latar || "#ffffff") === t.latar && (slide.warnaJudul || "#1f2937") === t.judul;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => terapkanTema(t)}
                title={`Tema ${t.label}`}
                className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] ${
                  aktif
                    ? "border-stone-800 bg-white font-semibold text-stone-800"
                    : "border-stone-300 bg-white text-gray-600 hover:border-stone-400"
                }`}
              >
                <span className="h-3 w-3 rounded-full border border-stone-300" style={{ backgroundColor: t.latar }} />
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: t.aksen }} />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <label className="text-[11px] text-gray-600">
            Warna latar
            <input
              type="color"
              value={slide.latar || "#ffffff"}
              onChange={(e) => ubah({ latar: e.target.value, gradien: "" })}
              className="mt-0.5 h-7 w-full cursor-pointer rounded border border-stone-300 bg-white p-0.5"
            />
          </label>
          <label className="text-[11px] text-gray-600">
            Warna judul
            <input
              type="color"
              value={slide.warnaJudul || "#1f2937"}
              onChange={(e) => ubah({ warnaJudul: e.target.value })}
              className="mt-0.5 h-7 w-full cursor-pointer rounded border border-stone-300 bg-white p-0.5"
            />
          </label>
          <label className="text-[11px] text-gray-600">
            Warna aksen
            <input
              type="color"
              value={slide.warnaBentuk || "#2563eb"}
              onChange={(e) => ubah({ warnaBentuk: e.target.value })}
              className="mt-0.5 h-7 w-full cursor-pointer rounded border border-stone-300 bg-white p-0.5"
            />
          </label>
          <label className="text-[11px] text-gray-600">
            Pola latar
            <select
              className="select select-bordered select-xs w-full mt-0.5 text-gray-800 bg-white"
              value={slide.gradien || ""}
              onChange={(e) => ubah({ gradien: e.target.value })}
            >
              {PALET_GRADIEN.map((g) => <option key={g.id} value={g.nilai}>{g.label}</option>)}
            </select>
          </label>
          <label className="text-[11px] text-gray-600">
            Ukuran judul
            <select
              className="select select-bordered select-xs w-full mt-0.5 text-gray-800 bg-white"
              value={slide.ukuranJudul || "besar"}
              onChange={(e) =>
                ubah({
                  ukuranJudul: e.target.value,
                  ...(slide.posisiJudul
                    ? { posisiJudul: { ...posisiJudulSlide(slide), skala: SKALA_JUDUL[e.target.value] } }
                    : {}),
                })
              }
            >
              <option value="kecil">Kecil</option><option value="sedang">Sedang</option><option value="besar">Besar</option>
            </select>
          </label>
          <label className="text-[11px] text-gray-600">
            Ukuran teks
            <select
              className="select select-bordered select-xs w-full mt-0.5 text-gray-800 bg-white"
              value={slide.ukuranTeks || "sedang"}
              onChange={(e) =>
                ubah({
                  ukuranTeks: e.target.value,
                  ...(slide.posisiIsi
                    ? { posisiIsi: { ...posisiIsiSlide(slide), skala: SKALA_TEKS[e.target.value] } }
                    : {}),
                })
              }
            >
              <option value="kecil">Kecil</option><option value="sedang">Sedang</option><option value="besar">Besar</option>
            </select>
          </label>
          <label className="text-[11px] text-gray-600">
            Hiasan sudut
            <select
              className="select select-bordered select-xs w-full mt-0.5 text-gray-800 bg-white"
              value={slide.bentuk || "tidak"}
              onChange={(e) => ubah({ bentuk: e.target.value })}
            >
              {BENTUK_SLIDE.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
            </select>
          </label>
          <div className="text-[11px] text-gray-600">
            Perataan
            <div className="join mt-0.5">
              {["kiri", "tengah", "kanan"].map((p) => {
                const Ikon = p === "kiri" ? AlignLeft : p === "tengah" ? AlignCenter : AlignRight;
                return (
                  <button key={p} type="button" className={`btn btn-xs join-item ${slide.perataan === p ? "btn-primary" : "btn-ghost text-gray-700"}`} onClick={() => ubah({ perataan: p })} title={`Rata ${p}`}>
                    <Ikon size={12} /> <span className="hidden md:inline">{p}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded border border-gray-200 bg-white p-2 space-y-2" data-html2canvas-ignore="true">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-[11px] font-semibold text-gray-600">Template</label>
          <select
            className="select select-bordered select-xs text-gray-800 bg-white"
            value=""
            onChange={(e) => terapkanTemplate(e.target.value)}
            aria-label="Pilih template slide"
          >
            <option value="">Pilih template siap pakai</option>
            {TEMPLATE_SLIDE.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <span className="text-[10px] text-gray-400">Mengubah latar, warna, dan posisi. Isi slide tetap.</span>
        </div>

        <p className="text-[11px] font-semibold text-gray-600 flex items-center gap-1">
          <Move size={12} /> Posisi judul &amp; isi (persen dari slide)
        </p>
        <KontrolPosisi
          label="Judul"
          nilai={slide.posisiJudul}
          bawaan={posisiJudulSlide(slide)}
          onChange={(v) => ubah({ posisiJudul: v })}
        />
        <KontrolPosisi
          label="Isi"
          nilai={slide.posisiIsi}
          bawaan={posisiIsiSlide(slide)}
          onChange={(v) => ubah({ posisiIsi: v })}
        />
        {(slide.posisiJudul || slide.posisiIsi) ? (
          <button
            className="btn btn-ghost btn-xs text-gray-500"
            onClick={() => ubah({ posisiJudul: null, posisiIsi: null })}
          >
            Kembalikan ke susunan otomatis
          </button>
        ) : (
          <button className="btn btn-outline btn-xs text-gray-700" onClick={aktifkanPosisi}>
            <Move size={12} className="mr-1" /> Aktifkan geser, putar &amp; atur ukuran
          </button>
        )}
      </div>

      <div className="rounded border border-gray-200 bg-white p-2 space-y-1.5" data-html2canvas-ignore="true">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <p className="text-[11px] font-semibold text-gray-600 flex items-center gap-1">
            <Shapes size={12} /> Ornamen bentuk ({bentukList.length})
          </p>
          <div className="flex flex-wrap gap-1">
            {BENTUK_TAMBAHAN.map((x) => (
              <button
                key={x.id}
                className="btn btn-outline btn-xs text-gray-700"
                onClick={() => tambahBentuk(x.id)}
                title={`Tambah ${x.label}`}
              >
                <Plus size={11} /> {x.label}
              </button>
            ))}
          </div>
        </div>
        {bentukList.length === 0 && (
          <p className="text-[11px] text-gray-400">
            Belum ada ornamen. Pilih jenis bentuk di atas, lalu geser / tarik sudut / putar langsung di
            pratinjau — sama seperti judul dan isi.
          </p>
        )}
        {bentukList.map((b, i) => (
          <div
            key={b.id}
            onClick={() => setPilihan({ jenis: "bentuk", id: b.id })}
            className={`flex flex-wrap items-center gap-1 border-b border-gray-100 pb-1 last:border-0 ${
              pilihan?.jenis === "bentuk" && pilihan?.id === b.id ? "bg-stone-50 rounded" : ""
            }`}
          >
            <select
              className="select select-bordered select-xs text-gray-800 bg-white"
              value={b.jenis}
              onChange={(e) => ubahBentuk(b.id, { jenis: e.target.value })}
              aria-label="Jenis bentuk"
            >
              {BENTUK_TAMBAHAN.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </select>
            {[["x", "X"], ["y", "Y"], ["w", "Lbr"], ["h", "Tgi"]].map(([k, l]) => (
              <label key={k} className="text-[10px] text-gray-500 flex items-center gap-0.5">
                {l}
                <input
                  type="number"
                  className="input input-bordered input-xs w-12 text-gray-800 bg-white"
                  value={Math.round(b[k] ?? 0)}
                  onChange={(e) => ubahBentuk(b.id, { [k]: Number(e.target.value) || 0 })}
                />
              </label>
            ))}
            <input
              type="color"
              className="h-6 w-8 cursor-pointer rounded border border-stone-300 bg-white p-0.5"
              value={b.warna || "#2563eb"}
              onChange={(e) => ubahBentuk(b.id, { warna: e.target.value })}
              aria-label="Warna bentuk"
              title="Warna bentuk"
            />
            <label className="text-[10px] text-gray-500 flex items-center gap-0.5">
              Putar
              <input
                type="number"
                className="input input-bordered input-xs w-12 text-gray-800 bg-white"
                value={Math.round(b.putar || 0)}
                onChange={(e) => ubahBentuk(b.id, { putar: Number(e.target.value) || 0 })}
              />
            </label>
            <select
              className="select select-bordered select-xs w-20 text-gray-800 bg-white"
              value={String(b.opasitas ?? 0.18)}
              onChange={(e) => ubahBentuk(b.id, { opasitas: Number(e.target.value) })}
              aria-label="Ketebalan bentuk"
            >
              <option value="0.18">Ringan</option>
              <option value="0.35">Sedang</option>
              <option value="0.7">Kuat</option>
            </select>
            <button
              className="btn btn-ghost btn-xs px-1 text-gray-600"
              onClick={() => aturLapisan({ jenis: "bentuk", id: b.id }, "atas")}
              title="Bawa ke depan"
            >
              <ChevronUp size={13} />
            </button>
            <button
              className="btn btn-ghost btn-xs px-1 text-gray-600"
              onClick={() => aturLapisan({ jenis: "bentuk", id: b.id }, "bawah")}
              title="Kirim ke belakang"
            >
              <ChevronDown size={13} />
            </button>
            <button
              className="btn btn-ghost btn-xs text-stone-400 hover:text-error"
              onClick={() => hapusBentuk(b.id)}
              title="Hapus bentuk"
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>

      {!modePratinjau && (
        <>
          <EditorTeks html={isiSlideKeHtml(slide.isi)} onChange={(html) => ubah({ isi: html })} />
          <p className="text-[11px] text-gray-500">
            Blok dulu teksnya, baru klik tombol format (tebal, miring, judul, list, rata). Bisa juga pakai Ctrl+B / Ctrl+I / Ctrl+U.
          </p>
        </>
      )}

      <div className="pt-1">
        <p className="text-[11px] font-semibold text-gray-500 mb-1">Semua slide ({slides.length}) — klik untuk pindah</p>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {slides.map((s, i) => (
            <SlideMini key={s.id} slide={s} nomor={i + 1} aktif={i === index} onClick={() => setAktif(i)} />
          ))}
        </div>
      </div>
    </div>
  );
}

// ======================= TAMPILAN BACA (BUKAN EDIT) =======================
// Tombol export slide: memakai dialog cetak browser + print CSS, jadi PDF
// berisi teks asli (tajam, bisa dicari) dan satu slide = satu halaman A4
// landscape, sama seperti pratinjau di website.
function TombolExportSlide({ ide }) {
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState("");

  const ekspor = async () => {
    if (sibuk) return;
    setSibuk(true);
    setPesan("");
    try {
      const wadah = document.getElementById("slide-baca");
      if (!wadah) throw new Error("Tampilan slide tidak ditemukan");
      // Tandai wadah pembungkus supaya padding/margin layar ikut hilang saat cetak.
      const leluhur = [];
      let induk = wadah.parentElement;
      while (induk && induk !== document.body) {
        induk.classList.add("cetak-slide-induk");
        leluhur.push(induk);
        induk = induk.parentElement;
      }
      document.body.classList.add("cetak-slide");
      const bersihkan = () => {
        document.body.classList.remove("cetak-slide");
        leluhur.forEach((el) => el.classList.remove("cetak-slide-induk"));
      };
      window.addEventListener("afterprint", bersihkan, { once: true });
      await new Promise((resolve) => requestAnimationFrame(() => resolve()));
      window.print();
      setPesan("Siap. Di dialog cetak pilih Tujuan: Simpan sebagai PDF (A4 landscape, 1 slide = 1 halaman).");
      setTimeout(() => {
        bersihkan();
        setPesan("");
      }, 15000);
    } catch (err) {
      console.error("[export-slide]", err);
      document.body.classList.remove("cetak-slide");
      document.querySelectorAll(".cetak-slide-induk").forEach((el) => el.classList.remove("cetak-slide-induk"));
      setPesan(`Gagal: ${err?.message || "tidak diketahui"}.`);
      setTimeout(() => setPesan(""), 8000);
    } finally {
      setSibuk(false);
    }
  };

  return (
    <div className="relative inline-flex flex-col items-end" data-html2canvas-ignore="true">
      <button
        type="button"
        onClick={ekspor}
        disabled={sibuk}
        className="btn btn-outline btn-sm text-gray-700 gap-1"
        title="Export slide ke PDF A4 landscape — satu slide satu halaman, teks asli"
      >
        {sibuk ? <span className="loading loading-spinner loading-xs" /> : <FileDown size={14} />}
        {sibuk ? "Menyiapkan..." : "Export PDF"}
      </button>
      {pesan && (
        <p
          className={`mt-1 max-w-[240px] rounded border px-2 py-1 text-[10px] leading-tight ${
            pesan.startsWith("Gagal")
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-green-200 bg-green-50 text-green-700"
          }`}
        >
          {pesan}
        </p>
      )}
    </div>
  );
}

// Tampilan baca slide: setiap halaman berukuran A4 landscape, sama seperti
// hasil PDF-nya, jadi user melihat persis apa yang akan diekspor.
function SlideBaca({ isi }) {
  const slides = isi.slides || [];
  return (
    <div id="slide-baca" className="space-y-4">
      {slides.map((slide, i) => (
        <div key={slide.id || i} className="space-y-1">
          <p
            className="text-[11px] font-semibold text-gray-500 flex items-center gap-1"
            data-html2canvas-ignore="true"
          >
            <Presentation size={12} /> Halaman {i + 1} dari {slides.length} · A4 landscape
          </p>
          <SlideBlok slide={slide} tampilan="baca" />
        </div>
      ))}
    </div>
  );
}

// ======================= LINK ANTAR IDE =======================
const JENIS_TAUTAN = [
  { id: "slide", label: "Slide" },
  { id: "catatan", label: "Note" },
  { id: "gambar", label: "Papan Tulis" },
  { id: "mindmap", label: "Mindmap" },
];

function ModalLink({ ide, semua, onPilih, onBuatBaru, onLepas, onTutup }) {
  const [tipe, setTipe] = useState(ide.tautan?.tipe || "slide");
  const [mode, setMode] = useState("ada");
  const [cari, setCari] = useState("");
  const [judulBaru, setJudulBaru] = useState("");

  const daftar = semua
    .filter((x) => x.tipe === tipe && x.id !== ide.id)
    .filter((x) => {
      if (!cari.trim()) return true;
      return `${x.judul} ${ringkasIde(x)}`.toLowerCase().includes(cari.toLowerCase());
    });

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3"
      data-html2canvas-ignore="true"
      onClick={onTutup}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-base font-bold text-gray-800">
              <Link2 size={17} /> Link ide
            </h3>
            <p className="mt-0.5 truncate text-xs text-gray-500">Dari: {ide.judul}</p>
          </div>
          <button className="btn btn-ghost btn-sm px-2 text-gray-600" onClick={onTutup} title="Tutup">
            <X size={18} />
          </button>
        </div>

        <p className="mt-3 text-[11px] font-semibold text-gray-600">Jenis tujuan</p>
        <div className="mt-1 flex flex-wrap gap-1">
          {JENIS_TAUTAN.map((j) => {
            const Ikon = IKON_TIPE[j.id] || Lightbulb;
            return (
              <button
                key={j.id}
                type="button"
                onClick={() => { setTipe(j.id); setCari(""); }}
                className={`btn btn-xs gap-1 ${tipe === j.id ? "btn-primary" : "btn-outline text-gray-700"}`}
              >
                <Ikon size={12} /> {j.label}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex gap-1 rounded-lg bg-gray-100 p-1">
          <button
            type="button"
            className={`btn btn-xs flex-1 ${mode === "ada" ? "btn-primary" : "btn-ghost text-gray-600"}`}
            onClick={() => setMode("ada")}
          >
            Yang sudah ada
          </button>
          <button
            type="button"
            className={`btn btn-xs flex-1 ${mode === "baru" ? "btn-primary" : "btn-ghost text-gray-600"}`}
            onClick={() => setMode("baru")}
          >
            Buat baru
          </button>
        </div>

        {mode === "ada" ? (
          <div className="mt-2 space-y-2">
            <label className="input input-bordered input-sm flex items-center gap-2 bg-white">
              <Search size={14} className="text-gray-400" />
              <input
                className="grow text-gray-800"
                placeholder={`Cari ${labelTipe(tipe)}...`}
                value={cari}
                onChange={(e) => setCari(e.target.value)}
              />
            </label>
            <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
              {daftar.length === 0 ? (
                <p className="rounded-lg border border-dashed border-gray-200 px-3 py-6 text-center text-xs text-gray-400">
                  Belum ada {labelTipe(tipe)}. Pilih &quot;Buat baru&quot; untuk membuat dan langsung menghubungkan.
                </p>
              ) : (
                daftar.map((x) => (
                  <button
                    key={x.id}
                    type="button"
                    onClick={() => onPilih(x)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-gray-200 px-3 py-2 text-left hover:border-stone-400 hover:bg-stone-50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-gray-800">{x.judul}</span>
                      <span className="block text-[11px] text-gray-500">
                        {labelTipe(x.tipe)} · {ringkasIde(x)}
                      </span>
                    </span>
                    <Check size={14} className="shrink-0 text-stone-400" />
                  </button>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="mt-2 space-y-2">
            <label className="text-[11px] text-gray-600">
              Judul {labelTipe(tipe)} baru
              <input
                className="input input-bordered input-sm mt-1 w-full text-gray-800 bg-white"
                placeholder={`${labelTipe(tipe)} Baru`}
                value={judulBaru}
                onChange={(e) => setJudulBaru(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") onBuatBaru(tipe, judulBaru); }}
                autoFocus
              />
            </label>
            <button
              type="button"
              className="btn btn-primary btn-sm w-full gap-1"
              onClick={() => onBuatBaru(tipe, judulBaru)}
            >
              <Plus size={14} /> Buat &amp; Hubungkan
            </button>
            <p className="text-[11px] text-gray-400">
              Item baru langsung disimpan dan tautan dipasang otomatis.
            </p>
          </div>
        )}

        {ide.tautan && (
          <button
            type="button"
            className="btn btn-ghost btn-xs mt-3 text-stone-400 hover:text-error"
            onClick={onLepas}
          >
            <Unlink size={12} /> Lepas link
          </button>
        )}
      </div>
    </div>
  );
}

function InfoLink({ tautan, target, bisaUbah, onGanti, onLepas, onBukaTarget }) {
  if (!tautan) return null;
  if (!target) {
    return (
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-stone-300 bg-stone-50 px-3 py-2 text-xs text-stone-600"
        data-html2canvas-ignore="true"
      >
        <span className="flex items-center gap-1.5">
          <AlertCircle size={14} /> Tujuan sudah dihapus.
        </span>
        {bisaUbah && (
          <span className="flex gap-1">
            <button className="btn btn-outline btn-xs text-gray-700" onClick={onGanti}>Ganti link</button>
            <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={onLepas}>Lepas</button>
          </span>
        )}
      </div>
    );
  }
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 shadow-sm"
      data-html2canvas-ignore="true"
    >
      <button
        type="button"
        onClick={onBukaTarget}
        className="flex min-w-0 items-center gap-2 text-left text-xs text-stone-700 hover:text-stone-900"
        title="Buka ide yang terhubung"
      >
        <Link2 size={14} className="shrink-0" />
        <span className="min-w-0">
          <span className="block text-[10px] uppercase tracking-wide text-stone-400">
            Terhubung ke {labelTipe(target.tipe)}
          </span>
          <span className="block truncate font-semibold">{target.judul}</span>
        </span>
        <ExternalLink size={12} className="shrink-0 text-stone-400" />
      </button>
      {bisaUbah && (
        <button className="btn btn-ghost btn-xs text-stone-500" onClick={onGanti}>Ganti</button>
      )}
    </div>
  );
}

function LihatIde({
  ide,
  onKembali,
  onEdit,
  onSembunyikan,
  onHapus,
  canEdit = true,
  tautanTarget = null,
  onBukaTarget,
  onAturLink,
  onLepasLink,
}) {
  return (
    <div className="space-y-3">
      {/* Header ini hanya untuk layar. Saat export PDF, judul ide tidak ikut
          dicetak; yang masuk PDF hanya isi mindmap/gambar/catatan/slide. */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-3 py-2.5 shadow-sm"
        data-html2canvas-ignore="true"
      >
        <div className="flex min-w-0 items-center gap-2">
          <button
            className="btn btn-ghost btn-sm gap-1 px-2 text-stone-600 hover:bg-stone-100"
            onClick={onKembali}
            title="Kembali ke daftar ide"
          >
            <ArrowLeft size={16} />
            <span className="hidden sm:inline">Kembali</span>
          </button>
          <span className="mx-0.5 h-6 w-px bg-stone-200" />
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600">
            <Lightbulb size={17} />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold tracking-tight text-stone-900 md:text-lg">
              {ide.judul}
            </h3>
            <p className="truncate text-[11px] text-stone-500">
              {labelTipe(ide.tipe)} · diubah {formatTanggal(ide.updatedAt)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {ide.tipe === "slide" && <TombolExportSlide ide={ide} />}
          {canEdit && (
            <>
              <button
                className="btn btn-outline btn-sm gap-1 text-stone-700"
                onClick={onAturLink}
                title="Link ke ide lain"
              >
                <Link2 size={14} /> Link
              </button>
              <button className="btn btn-ghost btn-sm text-stone-600" onClick={onSembunyikan}>
                {ide.disembunyikan ? <><Eye size={14} /> Tampilkan</> : <><EyeOff size={14} /> Sembunyikan</>}
              </button>
              <button className="btn btn-outline btn-sm text-stone-700" onClick={onEdit}><Pencil size={14} /> Edit</button>
              <button className="btn btn-ghost btn-sm text-stone-400 hover:text-error" onClick={onHapus}><Trash2 size={14} /> Hapus</button>
            </>
          )}
        </div>
      </div>

      {ide.tautan && (
        <InfoLink
          tautan={ide.tautan}
          target={tautanTarget}
          bisaUbah={canEdit}
          onGanti={onAturLink}
          onLepas={onLepasLink}
          onBukaTarget={() => tautanTarget && onBukaTarget?.(tautanTarget.id)}
        />
      )}

      {ide.tipe === "mindmap" && <MindmapKanvas root={ide.isi.root} />}

      {ide.tipe === "gambar" && (
        <div className="card bg-white shadow border border-gray-200">
          <div className="card-body p-3">
            {ide.isi.dataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={ide.isi.dataUrl} alt={ide.judul} className="w-full rounded border border-gray-200" />
            ) : (
              <p className="text-sm text-gray-400 italic text-center py-10">Papan tulis masih kosong.</p>
            )}
          </div>
        </div>
      )}

      {ide.tipe === "catatan" && <PapanCatatanBaca isi={ide.isi} />}

      {ide.tipe === "slide" && <SlideBaca isi={ide.isi} />}
    </div>
  );
}

// ======================= EDITOR IDE =======================
function EditorIde({ awal, onSimpan, onBatal }) {
  const [ide, setIde] = useState(() => normalisasiIde(awal));

  const gantiTipe = (tipe) => {
    if (tipe === ide.tipe) return;
    if (!confirm(`Ganti ke tipe ${labelTipe(tipe)}? Isi tipe ${labelTipe(ide.tipe)} nggak ikut terbawa.`)) return;
    const isi = tipe === "mindmap"
      ? (ide.isi.root ? { root: ide.isi.root } : mindmapKosong(ide.judul))
      : tipe === "gambar"
      ? { coretan: ide.isi.coretan || [], objek: ide.isi.objek || [], dataUrl: ide.isi.dataUrl || "" }
      : tipe === "catatan"
      ? (Array.isArray(ide.isi.catatan) ? { catatan: ide.isi.catatan } : { catatan: [catatanBaru()] })
      : (ide.isi.slides ? { slides: ide.isi.slides } : slideKosong());
    setIde({ ...ide, tipe, isi });
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 p-2 md:p-6 overflow-y-auto" data-html2canvas-ignore="true">
      <div className="card bg-white shadow-xl w-full max-w-4xl mx-auto">
        <div className="card-body p-4 space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-base font-bold text-gray-800 flex items-center gap-2">
              <Lightbulb size={18} className="text-amber-500" /> {awal?.id ? "Edit Ide" : "Ide Baru"}
            </h3>
            <button className="btn btn-ghost btn-sm text-gray-700" onClick={onBatal}><X size={18} /></button>
          </div>

          <input
            className="input input-bordered w-full text-gray-800 bg-white font-semibold"
            placeholder="Judul ide (misal: Ide kemasan handgrips warna pastel)"
            value={ide.judul}
            onChange={(e) => setIde({ ...ide, judul: e.target.value })}
            autoFocus
          />

          <div className="flex flex-wrap gap-1">
            {TIPE_IDE.map((t) => {
              const Ikon = IKON_TIPE[t.id];
              return (
                <button
                  key={t.id}
                  className={`btn btn-sm ${ide.tipe === t.id ? "btn-primary" : "btn-ghost text-gray-600"}`}
                  onClick={() => gantiTipe(t.id)}
                  title={t.petunjuk}
                >
                  <Ikon size={14} /> {t.label}
                </button>
              );
            })}
          </div>

          {ide.tipe === "mindmap" && <MindmapEditor value={ide.isi} onChange={(isi) => setIde({ ...ide, isi })} />}
          {ide.tipe === "gambar" && <PapanGambar value={ide.isi} onChange={(isi) => setIde({ ...ide, isi })} />}
          {ide.tipe === "catatan" && <PapanCatatan value={ide.isi} onChange={(isi) => setIde({ ...ide, isi })} />}
          {ide.tipe === "slide" && <SlideEditor value={ide.isi} onChange={(isi) => setIde({ ...ide, isi })} />}

          <div className="flex gap-2 pt-2 border-t border-gray-200">
            <button className="btn btn-primary btn-sm flex-1" onClick={() => onSimpan(ide)} disabled={!ide.judul.trim()}>
              <Save size={16} /> Simpan Ide
            </button>
            <button className="btn btn-ghost btn-sm text-gray-600" onClick={onBatal}>Batal</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ======================= KARTU IDE =======================
function KartuIde({ ide, onBuka, onEdit, onSembunyikan, onHapus, canEdit = true, linkInfo = null }) {
  const Ikon = IKON_TIPE[ide.tipe] || Lightbulb;
  return (
    <div className={`rounded-xl border bg-white p-3.5 transition hover:border-stone-300 hover:shadow-sm ${ide.disembunyikan ? "border-dashed border-gray-300 opacity-70" : "border-gray-200"}`}>
      <div className="flex items-start justify-between gap-2">
        <button className="flex items-start gap-2 text-left flex-1" onClick={onBuka}>
          <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0"><Ikon size={16} /></span>
          <div className="min-w-0">
            <p className={`text-sm font-semibold text-gray-800 truncate ${ide.disembunyikan ? "line-through" : ""}`}>{ide.judul}</p>
            <p className="text-[11px] text-gray-500 mt-0.5">{labelTipe(ide.tipe)} · {ringkasIde(ide)}</p>
            {linkInfo && (
              <p className={`text-[10px] mt-0.5 flex items-center gap-1 ${linkInfo.hilang ? "text-stone-400" : "text-stone-600"}`}>
                <Link2 size={10} /> {linkInfo.hilang ? "Tujuan link sudah dihapus" : `Terhubung: ${linkInfo.judul}`}
              </p>
            )}
            <p className="text-[10px] text-gray-400 flex items-center gap-1 mt-0.5"><Calendar size={10} /> {formatTanggal(ide.updatedAt)}</p>
          </div>
        </button>
        <div className="flex gap-0.5 shrink-0" data-html2canvas-ignore="true">
          <button className="btn btn-outline btn-xs text-gray-700" onClick={onBuka} title="Lihat isi ide"><Eye size={12} /> Lihat</button>
          {canEdit && (
            <>
              <button className="btn btn-ghost btn-xs text-gray-500" onClick={onSembunyikan} title={ide.disembunyikan ? "Tampilkan" : "Sembunyikan"}>
                {ide.disembunyikan ? <Eye size={14} /> : <EyeOff size={14} />}
              </button>
              <button className="btn btn-ghost btn-xs text-stone-400 hover:text-stone-800" onClick={onEdit} title="Edit"><Pencil size={14} /></button>
              <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={onHapus} title="Hapus"><Trash2 size={14} /></button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ======================= HALAMAN DUMP IDEAS =======================
export default function DumpIdeas({ ideList = [], onUpdate, brandNama = "", canEdit = true }) {
  const [editor, setEditor] = useState(null);
  const [dilihatId, setDilihatId] = useState(null);
  const [linkId, setLinkId] = useState(null);
  const [cari, setCari] = useState("");
  const [tampilTersembunyi, setTampilTersembunyi] = useState(false);

  const data = useMemo(() => (Array.isArray(ideList) ? ideList.map(normalisasiIde) : []), [ideList]);
  const dilihat = dilihatId ? data.find((i) => i.id === dilihatId) || null : null;

  const terlihat = data.filter((ide) => {
    if (!tampilTersembunyi && ide.disembunyikan) return false;
    if (!cari.trim()) return true;
    return `${ide.judul} ${ringkasIde(ide)} ${labelTipe(ide.tipe)}`.toLowerCase().includes(cari.toLowerCase());
  });

  const jumlahTersembunyi = data.filter((i) => i.disembunyikan).length;

  const simpan = (ide) => {
    const bersih = { ...normalisasiIde(ide), updatedAt: new Date().toISOString() };
    const ada = data.some((d) => d.id === bersih.id);
    onUpdate(ada ? data.map((d) => (d.id === bersih.id ? bersih : d)) : [...data, bersih]);
    setEditor(null);
    setDilihatId(bersih.id);
  };

  const ideBaru = (tipe) => setEditor({
    mode: "baru",
    ide: normalisasiIde({
      judul: "",
      tipe,
      isi: tipe === "mindmap"
        ? mindmapKosong()
        : tipe === "gambar"
        ? {}
        : tipe === "catatan"
        ? { catatan: [catatanBaru()] }
        : slideKosong(),
    }),
  });

  const hapus = (ide) => {
    if (!confirm(`Hapus ide "${ide.judul}"? Tindakan ini nggak bisa dibatalkan.`)) return;
    onUpdate(data.filter((d) => d.id !== ide.id));
    setDilihatId(null);
  };

  const sembunyikan = (ide) => onUpdate(data.map((d) => (d.id === ide.id ? { ...d, disembunyikan: !d.disembunyikan } : d)));

  // ===== Link antar ide =====
  const aturTautan = (ideId, tautan) => {
    const ide = data.find((d) => d.id === ideId);
    if (!ide) return;
    onUpdate(
      data.map((d) =>
        d.id === ideId ? { ...d, tautan, updatedAt: new Date().toISOString() } : d
      )
    );
  };

  const pilihTautan = (ideId, target) => {
    aturTautan(ideId, { tipe: target.tipe, id: target.id });
    setLinkId(null);
  };

  const buatTautanBaru = (ideId, tipe, judul) => {
    const ide = data.find((d) => d.id === ideId);
    if (!ide) return;
    const nama = (judul || "").trim() || `${labelTipe(tipe)} Baru`;
    const isi = tipe === "mindmap"
      ? mindmapKosong(nama)
      : tipe === "gambar"
      ? {}
      : tipe === "catatan"
      ? { catatan: [catatanBaru()] }
      : slideKosong();
    const baru = normalisasiIde({ judul: nama, tipe, isi });
    const sekarang = new Date().toISOString();
    onUpdate([
      ...data.map((d) =>
        d.id === ideId ? { ...d, tautan: { tipe: baru.tipe, id: baru.id }, updatedAt: sekarang } : d
      ),
      baru,
    ]);
    setLinkId(null);
  };

  const infoLink = (ide) => {
    if (!ide.tautan) return null;
    const target = data.find((d) => d.id === ide.tautan.id);
    return target ? { judul: target.judul, hilang: false } : { hilang: true };
  };

  if (dilihat) {
    const targetTautan = dilihat.tautan
      ? data.find((i) => i.id === dilihat.tautan.id) || null
      : null;
    const ideLink = linkId ? data.find((i) => i.id === linkId) || null : null;
    return (
      <>
        <LihatIde
          ide={dilihat}
          canEdit={canEdit}
          tautanTarget={targetTautan}
          onBukaTarget={(id) => setDilihatId(id)}
          onAturLink={() => setLinkId(dilihat.id)}
          onLepasLink={() => aturTautan(dilihat.id, null)}
          onKembali={() => setDilihatId(null)}
          onEdit={() => setEditor({ mode: "edit", ide: dilihat })}
          onSembunyikan={() => sembunyikan(dilihat)}
          onHapus={() => hapus(dilihat)}
        />
        {canEdit && ideLink && (
          <ModalLink
            ide={ideLink}
            semua={data}
            onPilih={(x) => pilihTautan(ideLink.id, x)}
            onBuatBaru={(tipe, judul) => buatTautanBaru(ideLink.id, tipe, judul)}
            onLepas={() => { aturTautan(ideLink.id, null); setLinkId(null); }}
            onTutup={() => setLinkId(null)}
          />
        )}
        {canEdit && editor && <EditorIde awal={editor.ide} onSimpan={simpan} onBatal={() => setEditor(null)} />}
      </>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card bg-white shadow border border-gray-200">
        <div className="card-body p-4">
          <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
            <div>
              <h3 className="text-base font-bold text-gray-800 flex items-center gap-2">
                <Lightbulb size={18} className="text-amber-500" /> Dump Ideas {brandNama ? `— ${brandNama}` : ""}
              </h3>
            </div>
            <div className="flex flex-wrap gap-1" data-html2canvas-ignore="true">
              {canEdit && (
                <>
                  <button className="btn btn-primary btn-sm" onClick={() => ideBaru("mindmap")}><Plus size={14} /> Mindmap</button>
                  <button className="btn btn-outline btn-sm text-gray-700" onClick={() => ideBaru("gambar")}><PenLine size={14} /> Papan Tulis</button>
                  <button className="btn btn-outline btn-sm text-gray-700" onClick={() => ideBaru("catatan")}><StickyNote size={14} /> Sticky Notes</button>
                  <button className="btn btn-outline btn-sm text-gray-700" onClick={() => ideBaru("slide")}><Presentation size={14} /> Slide</button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="input input-bordered input-sm flex items-center gap-2 bg-white flex-1 max-w-xs">
              <Search size={14} className="text-gray-400" />
              <input className="grow text-gray-800" placeholder="Cari ide..." value={cari} onChange={(e) => setCari(e.target.value)} />
            </label>
            {jumlahTersembunyi > 0 && (
              <button className="btn btn-ghost btn-xs text-gray-600" onClick={() => setTampilTersembunyi(!tampilTersembunyi)}>
                {tampilTersembunyi ? <><EyeOff size={12} /> Sembunyikan lagi</> : <><Eye size={12} /> Tampilkan {jumlahTersembunyi} yang disembunyikan</>}
              </button>
            )}
            <span className="text-xs text-gray-400 ml-auto">{terlihat.length} ide</span>
          </div>

          {terlihat.length === 0 ? (
            <div className="text-center py-10 border-2 border-dashed border-gray-200 rounded-lg mt-3">
              <Lightbulb size={40} className="mx-auto mb-2 text-gray-300" />
              <p className="text-sm text-gray-500">
                {canEdit
                  ? "Belum ada ide. Mulai dari mindmap - tulis ide besarnya, terus cabangkan."
                  : "Belum ada ide untuk brand ini."}
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-2 mt-3">
              {terlihat.map((ide) => (
                <KartuIde
                  key={ide.id}
                  ide={ide}
                  canEdit={canEdit}
                  linkInfo={infoLink(ide)}
                  onBuka={() => setDilihatId(ide.id)}
                  onEdit={() => setEditor({ mode: "edit", ide })}
                  onSembunyikan={() => sembunyikan(ide)}
                  onHapus={() => hapus(ide)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {canEdit && editor && <EditorIde awal={editor.ide} onSimpan={simpan} onBatal={() => setEditor(null)} />}
    </div>
  );
}

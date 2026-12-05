"use client";

import { useEffect, useState } from "react";
import { Copy, Link2, Mail, Trash2, UserPlus, X } from "lucide-react";
import {
  ambilAksesPekerjaan,
  hapusAnggotaPekerjaan,
  linkPekerjaanShared,
  tambahAnggotaPekerjaan,
} from "@/lib/pekerjaanAkses";

export default function SharePekerjaanModal({
  open,
  onClose,
  user,
  ownerUid,
  pt,
}) {
  const [email, setEmail] = useState("");
  const [members, setMembers] = useState([]);
  const [memuat, setMemuat] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [pesan, setPesan] = useState("");
  const [error, setError] = useState("");

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open || !ownerUid || !pt?.id) return;
    let aktif = true;

    const muat = async () => {
      try {
        const akses = await ambilAksesPekerjaan(ownerUid, pt.id);
        if (!aktif) return;
        setMembers(Array.isArray(akses?.members) ? akses.members : []);
        setError("");
      } catch (err) {
        if (aktif) setError("Gagal memuat daftar rekan: " + err.message);
      } finally {
        if (aktif) setMemuat(false);
      }
    };

    setMemuat(true);
    muat();
    const timer = setInterval(muat, 20000);
    return () => {
      aktif = false;
      clearInterval(timer);
    };
  }, [open, ownerUid, pt?.id]);
  /* eslint-enable react-hooks/set-state-in-effect */

  if (!open) return null;

  const tutup = () => {
    setEmail("");
    setPesan("");
    setError("");
    onClose();
  };

  const tambah = async () => {
    const targetEmail = email.trim().toLowerCase();
    if (!targetEmail) {
      setError("Isi email rekan kerja dulu.");
      return;
    }
    if (targetEmail === String(user?.email || "").toLowerCase()) {
      setError("Itu akun kamu sendiri.");
      return;
    }
    if (members.some((m) => String(m.email).toLowerCase() === targetEmail)) {
      setError("Email ini sudah punya akses.");
      return;
    }

    setMenyimpan(true);
    setError("");
    setPesan("");
    try {
      const hasil = await tambahAnggotaPekerjaan({
        ownerUid,
        ptId: pt.id,
        ptNama: pt.nama,
        email: targetEmail,
      });
      setMembers(Array.isArray(hasil.members) ? hasil.members : []);
      setEmail("");
      setPesan("Rekan kerja berhasil ditambahkan. Sekarang dia bisa ikut mengedit.");
    } catch (err) {
      setError(err?.message || "Gagal menambahkan rekan kerja.");
    } finally {
      setMenyimpan(false);
    }
  };

  const hapus = async (uid) => {
    if (!confirm("Cabut akses rekan ini dari pekerjaan?")) return;
    setMenyimpan(true);
    setError("");
    setPesan("");
    try {
      const hasil = await hapusAnggotaPekerjaan({ ownerUid, ptId: pt.id, uid });
      setMembers(Array.isArray(hasil.members) ? hasil.members : []);
      setPesan("Akses rekan kerja dicabut.");
    } catch (err) {
      setError(err?.message || "Gagal mencabut akses.");
    } finally {
      setMenyimpan(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(linkPekerjaanShared(ownerUid, pt.id));
      setPesan("Link disalin. Rekan harus login dan sudah ditambahkan sebagai kolaborator.");
    } catch {
      setError("Gagal menyalin link. Salin manual dari address bar.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/50 p-2 sm:p-4"
      onClick={(e) => { if (e.target === e.currentTarget) tutup(); }}
      data-html2canvas-ignore="true"
    >
      <div className="card my-auto w-full max-w-2xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-label="Bagikan Pekerjaan">
        <div className="card-body p-3 sm:p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-stone-900">Bagikan pekerjaan</h2>
              <p className="text-xs text-stone-500">
                {pt?.nama} · hanya fitur Pekerjaan yang dibagikan.
              </p>
            </div>
            <button className="btn btn-ghost btn-sm shrink-0 text-stone-500" onClick={tutup} aria-label="Tutup">
              <X size={18} />
            </button>
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 sm:p-4">
            <h3 className="text-sm font-bold text-stone-800">Tambah rekan kerja</h3>
            <p className="mt-1 text-xs leading-relaxed text-stone-500">
              Rekan yang ditambahkan bisa ikut mengedit pekerjaan ini. Untuk yang cuma perlu melihat, gunakan mode Viewer.
            </p>

            <label className="mt-3 block text-xs font-semibold text-stone-600" htmlFor="email-rekan">
              Email rekan
            </label>
            <div className="mt-1 flex flex-col gap-2 sm:flex-row">
              <label className="input input-bordered flex flex-1 items-center gap-2 bg-white">
                <Mail size={15} className="shrink-0 text-stone-400" />
                <input
                  id="email-rekan"
                  type="email"
                  className="grow text-sm text-gray-800"
                  placeholder="email user yang sudah terdaftar"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !menyimpan && tambah()}
                />
              </label>
              <button
                className="btn btn-primary w-full sm:w-auto"
                onClick={tambah}
                disabled={menyimpan || !email.trim()}
              >
                {menyimpan ? <span className="loading loading-spinner loading-xs" /> : <UserPlus size={16} />}
                Tambah rekan
              </button>
            </div>
            <p className="mt-2 text-[10px] text-stone-500">
              Rekan harus punya akun di website ini. Semua kolaborator mendapat akses edit; pemilik bisa mencabut akses kapan saja.
            </p>
          </div>

          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-stone-700">Rekan dengan akses ({members.length})</p>
              {memuat && <span className="loading loading-spinner loading-xs" />}
            </div>
            {members.length === 0 ? (
              <p className="rounded-lg border border-dashed border-stone-300 px-3 py-5 text-center text-xs italic text-stone-400">
                Belum ada rekan kerja yang diberi akses.
              </p>
            ) : (
              <div className="space-y-2">
                {members.map((m) => (
                  <div key={m.uid} className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 bg-white p-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-stone-100 text-xs font-bold text-stone-700">
                      {(m.nama || m.email || "?").charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-stone-800">{m.nama || "Tanpa nama"}</p>
                      <p className="truncate text-[10px] text-stone-500">{m.email}</p>
                    </div>
                    <span className={`badge badge-sm ${m.role === "edit" ? "badge-success" : "badge-ghost"} shrink-0`}>
                      {m.role === "edit" ? "Bisa edit" : "Lihat (lama)"}
                    </span>
                    <button
                      className="btn btn-ghost btn-sm shrink-0 text-stone-400 hover:text-error"
                      onClick={() => hapus(m.uid)}
                      disabled={menyimpan}
                      title="Cabut akses"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-stone-200 pt-3">
            <button className="btn btn-outline btn-sm text-stone-700" onClick={copyLink}>
              <Link2 size={14} /> Salin link
            </button>
            <span className="text-[10px] text-stone-500">
              <Copy size={11} className="mr-1 inline" /> Link tetap butuh login dan izin akses.
            </span>
          </div>

          {pesan && <p className="mt-3 text-xs text-green-700">{pesan}</p>}
          {error && <p className="mt-3 text-xs text-error">{error}</p>}
        </div>
      </div>
    </div>
  );
}

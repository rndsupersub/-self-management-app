"use client";

import { useEffect, useState } from "react";
import { Copy, Link2, Search, Trash2, UserPlus, X } from "lucide-react";
import {
  cariUserByEmail,
  langgananAksesPekerjaan,
  linkPekerjaanShared,
  ROLE_AKSES,
  simpanAksesPekerjaan,
} from "@/lib/pekerjaanAkses";

export default function SharePekerjaanModal({
  open,
  onClose,
  user,
  ownerUid,
  ownerEmail,
  ownerNama,
  pt,
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("view");
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [cariLoading, setCariLoading] = useState(false);
  const [pesan, setPesan] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !ownerUid || !pt?.id) return;
    const unsub = langgananAksesPekerjaan(ownerUid, pt.id, (akses) => {
      setMembers(akses?.members || []);
    });
    return unsub;
  }, [open, ownerUid, pt?.id]);

  if (!open) return null;

  const tutup = () => {
    setEmail("");
    setRole("view");
    setPesan("");
    setError("");
    onClose();
  };

  const simpan = async (nextMembers, notif = "Akses diperbarui.") => {
    setLoading(true);
    setError("");
    setPesan("");
    try {
      await simpanAksesPekerjaan({
        ownerUid,
        ownerEmail,
        ownerNama,
        ptId: pt.id,
        ptNama: pt.nama,
        members: nextMembers,
      });
      setMembers(nextMembers);
      setPesan(notif);
    } catch (err) {
      setError("Gagal menyimpan akses: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const tambah = async () => {
    const targetEmail = email.trim().toLowerCase();
    if (!targetEmail) return;
    if (targetEmail === String(user?.email || ownerEmail || "").toLowerCase()) {
      setError("Itu akun kamu sendiri.");
      return;
    }
    if (members.some((m) => String(m.email).toLowerCase() === targetEmail)) {
      setError("Email ini sudah punya akses.");
      return;
    }

    setCariLoading(true);
    setError("");
    try {
      const target = await cariUserByEmail(targetEmail);
      if (!target) {
        setError("User dengan email itu belum terdaftar di website ini.");
        return;
      }
      const next = [
        ...members,
        {
          uid: target.uid,
          email: target.email || targetEmail,
          nama: target.nama || target.displayName || target.email || targetEmail,
          photoURL: target.photoURL || "",
          role,
          ditambahkan: new Date().toISOString(),
        },
      ];
      await simpan(next, "Akses berhasil ditambahkan.");
      setEmail("");
    } catch (err) {
      setError("Gagal mencari user: " + err.message);
    } finally {
      setCariLoading(false);
    }
  };

  const ubahRole = async (uid, roleBaru) => {
    const next = members.map((m) => (m.uid === uid ? { ...m, role: roleBaru } : m));
    await simpan(next, "Role akses diperbarui.");
  };

  const hapus = async (uid) => {
    if (!confirm("Hapus akses user ini dari pekerjaan?")) return;
    await simpan(members.filter((m) => m.uid !== uid), "Akses dihapus.");
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(linkPekerjaanShared(ownerUid, pt.id));
      setPesan("Link disalin. Hanya user yang sudah diberi akses bisa membuka.");
    } catch {
      setError("Gagal menyalin link. Salin manual dari address bar.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-4"
      onClick={(e) => { if (e.target === e.currentTarget) tutup(); }}
      data-html2canvas-ignore="true"
    >
      <div className="card my-auto w-full max-w-xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-label="Bagikan Pekerjaan">
        <div className="card-body p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-stone-900">Bagikan pekerjaan</h2>
              <p className="text-xs text-stone-500">
                {pt?.nama} · hanya fitur Pekerjaan yang dibagikan.
              </p>
            </div>
            <button className="btn btn-ghost btn-sm text-stone-500" onClick={tutup} aria-label="Tutup">
              <X size={18} />
            </button>
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
            <p className="mb-2 text-xs font-semibold text-stone-700">Tambah orang</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="input input-bordered input-sm flex flex-1 items-center gap-2 bg-white">
                <Search size={14} className="text-stone-400" />
                <input
                  type="email"
                  className="grow text-gray-800"
                  placeholder="email user yang sudah terdaftar"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && tambah()}
                />
              </label>
              <select className="select select-bordered select-sm bg-white text-gray-800" value={role} onChange={(e) => setRole(e.target.value)}>
                {Object.values(ROLE_AKSES).map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
              <button className="btn btn-primary btn-sm" onClick={tambah} disabled={loading || cariLoading || !email.trim()}>
                {cariLoading ? <span className="loading loading-spinner loading-xs" /> : <UserPlus size={15} />}
                Tambah
              </button>
            </div>
            <p className="mt-2 text-[10px] text-stone-500">
              Yang diundang harus punya akun. Pemilik bisa mengubah role atau mencabut akses kapan saja.
            </p>
          </div>

          <div className="mt-4">
            <p className="mb-2 text-xs font-semibold text-stone-700">Orang dengan akses ({members.length})</p>
            {members.length === 0 ? (
              <p className="rounded-lg border border-dashed border-stone-300 px-3 py-4 text-center text-xs italic text-stone-400">
                Belum ada yang diberi akses.
              </p>
            ) : (
              <div className="space-y-2">
                {members.map((m) => (
                  <div key={m.uid} className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 bg-white p-2">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-stone-100 text-xs font-bold text-stone-700">
                      {(m.nama || m.email || "?").charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-stone-800">{m.nama || "Tanpa nama"}</p>
                      <p className="truncate text-[10px] text-stone-500">{m.email}</p>
                    </div>
                    <select
                      className="select select-bordered select-xs bg-white text-gray-800"
                      value={m.role}
                      onChange={(e) => ubahRole(m.uid, e.target.value)}
                      disabled={loading}
                    >
                      {Object.values(ROLE_AKSES).map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                    </select>
                    <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={() => hapus(m.uid)} title="Cabut akses">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button className="btn btn-outline btn-sm text-stone-700" onClick={copyLink}>
              <Link2 size={14} /> Salin link
            </button>
            <span className="text-[10px] text-stone-500">
              <Copy size={11} className="mr-1 inline" /> Link tetap butuh izin akses.
            </span>
          </div>

          {pesan && <p className="mt-3 text-xs text-green-700">{pesan}</p>}
          {error && <p className="mt-3 text-xs text-error">{error}</p>}
        </div>
      </div>
    </div>
  );
}

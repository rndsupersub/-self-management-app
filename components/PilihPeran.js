// components/PilihPeran.js
// Langkah singkat untuk pengguna yang belum punya peran. Setelah dipilih,
// menu bawaan disesuaikan. Pilihan ini tidak menghapus data apa pun.

"use client";

import { useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { PERAN_PENGGUNA, terapkanPeranKeMenus, templatePekerjaanPeran, templateKategoriPeran } from "@/lib/peranPengguna";
import { Check } from "lucide-react";

export default function PilihPeran({ uid, menus, menusManual = [], onSelesai }) {
  const [pilihan, setPilihan] = useState("");
  const [peranTambahan, setPeranTambahan] = useState([]);
  const [menyimpan, setMenyimpan] = useState(false);
  const [error, setError] = useState("");

  const simpan = async () => {
    if (!pilihan || !uid || menyimpan) return;
    setMenyimpan(true);
    setError("");

    const tambahan = pilihan === "lainnya" ? peranTambahan : [];
    const menusBaru = terapkanPeranKeMenus(menus, pilihan, menusManual, tambahan);
    const { sections, sumberList } = templatePekerjaanPeran(pilihan, tambahan);
    const kategoriPekerjaanList = templateKategoriPeran(pilihan, tambahan);
    try {
      await setDoc(
        doc(db, "users", uid),
        {
          peran: pilihan,
          peranDipilih: true,
          peranTambahan: tambahan,
          menus: menusBaru,
          menusManual,
          sections,
          sumberList,
          kategoriPekerjaanList,
        },
        { merge: true }
      );
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("menusDiperbarui", {
            detail: { menus: menusBaru, peran: pilihan, peranTambahan: tambahan },
          })
        );
      }
      onSelesai?.(pilihan, menusBaru);
    } catch (err) {
      console.error("[peran] Gagal menyimpan pilihan:", err);
      setError("Gagal menyimpan pilihan. Coba lagi.");
      setMenyimpan(false);
    }
  };

  return (
    <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-400">
        Langkah awal
      </p>
      <h2 className="mt-1 text-lg font-bold tracking-[-0.02em] text-stone-900">
        Pilih peran Anda
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-stone-500">
        Menu awal akan disesuaikan dengan pekerjaan Anda. Semua menu tetap
        bisa diubah kapan saja lewat Kelola Menu.
      </p>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {PERAN_PENGGUNA.map((peran) => {
          const aktif = pilihan === peran.id;
          return (
            <button
              key={peran.id}
              type="button"
              aria-pressed={aktif}
              onClick={() => {
                setPilihan(peran.id);
                if (peran.id !== "lainnya") setPeranTambahan([]);
              }}
              className={`relative rounded-lg border px-3.5 py-3 text-left transition ${
                aktif
                  ? "border-stone-900 bg-stone-900 text-white"
                  : "border-stone-200 bg-white text-stone-900 hover:border-stone-400"
              }`}
            >
              <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                {peran.label}
                {aktif && <Check size={15} />}
              </span>
              <span
                className={`mt-0.5 block text-xs ${
                  aktif ? "text-white/70" : "text-stone-500"
                }`}
              >
                {peran.deskripsi}
              </span>
            </button>
          );
        })}
      </div>

      {pilihan === "lainnya" && (
        <div className="mt-4 rounded-lg border border-stone-200 bg-stone-50 p-3">
          <p className="text-xs font-semibold text-stone-700">
            Pilih peran dasar yang ingin digabungkan (opsional)
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {PERAN_PENGGUNA.filter((p) => p.id !== "lainnya").map((peran) => {
              const aktif = peranTambahan.includes(peran.id);
              return (
                <label
                  key={peran.id}
                  className="flex items-center gap-2 text-sm text-stone-700"
                >
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm"
                    checked={aktif}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setPeranTambahan((prev) => [...prev, peran.id]);
                      } else {
                        setPeranTambahan((prev) => prev.filter((id) => id !== peran.id));
                      }
                    }}
                  />
                  {peran.label}
                </label>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <p className="mt-3 text-xs font-medium text-red-700">{error}</p>
      )}

      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={simpan}
          disabled={!pilihan || menyimpan}
        >
          {menyimpan ? "Menyimpan..." : "Lanjut"}
        </button>
        <span className="text-xs text-stone-500">
          Bisa diganti nanti lewat tombol Kelola Menu (ikon roda gigi, kanan
          atas).
        </span>
      </div>
    </section>
  );
}

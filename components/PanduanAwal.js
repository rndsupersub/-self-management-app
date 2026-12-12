// components/PanduanAwal.js
// Panduan 3 langkah untuk pengguna baru:
// 1. hubungkan Telegram, 2. isi Time Schedule pertama, 3. atur reminder.
//
// Status tiap langkah dibaca dari data yang memang dipakai fiturnya, bukan
// centang manual. Jadi panduan hilang sendiri setelah semuanya beres.

"use client";

import { useState } from "react";
import Link from "next/link";
import { doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { BellRing, CalendarPlus, Check, Send, X } from "lucide-react";

// Username bot bisa diganti lewat env NEXT_PUBLIC_*. Kalau kosong, pakai
// username yang sudah dipakai di halaman Telegram Setting.
const BOT_UTAMA =
  process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || "self_manage_alfathan_bot";
const BOT_REMINDER =
  process.env.NEXT_PUBLIC_TELEGRAM_DAILY_BOT_USERNAME || "dialyreminderbot";

function jumlahKegiatan(userData) {
  const dariPt = (userData?.pekerjaan || []).flatMap((pt) => pt.brands || []);
  const dariBisnis = userData?.bisnisBrands || [];
  return [...dariPt, ...dariBisnis].reduce(
    (total, brand) => total + (brand?.kegiatan?.length || 0),
    0
  );
}

function Langkah({ nomor, selesai, judul, isi, aktif, children }) {
  return (
    <li
      className={`relative rounded-xl border p-3 sm:p-4 ${
        selesai
          ? "border-green-200 bg-green-50/60"
          : aktif
            ? "border-stone-900/15 bg-stone-50"
            : "border-stone-200 bg-white"
      }`}
    >
      <div className="flex gap-3">
        <span
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
            selesai ? "bg-green-600 text-white" : "bg-stone-900 text-white"
          }`}
        >
          {selesai ? <Check size={15} strokeWidth={3} /> : nomor}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-stone-900">{judul}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-stone-600">{isi}</p>
          {children}
        </div>
        {selesai && (
          <span className="shrink-0 self-start text-[11px] font-medium text-green-700">
            Selesai
          </span>
        )}
      </div>
    </li>
  );
}

export default function PanduanAwal({ userData }) {
  const [disembunyikan, setDisembunyikan] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);

  const terhubung = !!userData?.telegramChatId;
  const adaJadwal = jumlahKegiatan(userData) > 0;
  const reminderDiatur =
    Object.keys(userData?.reminderSettings || {}).length > 0 ||
    !!userData?.reminderProyekSettings;

  const jumlahSelesai = [terhubung, adaJadwal, reminderDiatur].filter(Boolean).length;

  // Sudah ditutup, semua beres, atau data belum siap: jangan tampilkan.
  if (disembunyikan || !userData || userData.panduanAwalSelesai || jumlahSelesai === 3) {
    return null;
  }

  const sembunyikan = async () => {
    setDisembunyikan(true);
    if (!userData._uid) return;
    setMenyimpan(true);
    try {
      await setDoc(
        doc(db, "users", userData._uid),
        { panduanAwalSelesai: true },
        { merge: true }
      );
    } catch (e) {
      console.error("Gagal menyimpan panduan:", e);
    } finally {
      setMenyimpan(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 px-5 py-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">
            Panduan awal · {jumlahSelesai}/3
          </p>
          <h2 className="mt-1 text-lg font-bold text-stone-900">Mulai dari sini</h2>
          <p className="mt-1 text-xs text-stone-600">
            Tiga langkah supaya jadwal dan reminder jalan otomatis.
          </p>
        </div>
        <button
          type="button"
          onClick={sembunyikan}
          disabled={menyimpan}
          className="btn btn-ghost btn-xs gap-1 text-stone-500"
        >
          <X size={13} /> Sembunyikan
        </button>
      </div>

      <ol className="space-y-2 p-3 sm:p-4">
        <Langkah
          nomor={1}
          selesai={terhubung}
          aktif={!terhubung}
          judul="Hubungkan Telegram"
          isi={
            terhubung
              ? "Akun ini sudah terhubung ke bot."
              : "Buat kode di menu Telegram (kanan atas), lalu kirim /link KODE ke bot utama."
          }
        >
          {!terhubung && (
            <a
              href={`https://t.me/${BOT_UTAMA}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm mt-2 gap-1.5 border-stone-300 bg-white text-stone-800 hover:bg-stone-100"
            >
              <Send size={14} /> Buka bot utama
            </a>
          )}
        </Langkah>

        <Langkah
          nomor={2}
          selesai={adaJadwal}
          aktif={terhubung && !adaJadwal}
          judul="Isi Time Schedule pertama"
          isi={
            adaJadwal
              ? "Time Schedule sudah berisi kegiatan."
              : "Buka Pekerjaan, pilih brand, lalu tambah satu kegiatan beserta tanggalnya."
          }
        >
          {!adaJadwal && (
            <Link
              href="/dashboard/pekerjaan"
              className="btn btn-sm mt-2 gap-1.5 border-stone-300 bg-white text-stone-800 hover:bg-stone-100"
            >
              <CalendarPlus size={14} /> Isi Time Schedule
            </Link>
          )}
        </Langkah>

        <Langkah
          nomor={3}
          selesai={reminderDiatur}
          aktif={terhubung && adaJadwal && !reminderDiatur}
          judul="Atur reminder"
          isi={
            reminderDiatur
              ? "Reminder sudah diatur."
              : "Buka bot reminder, kirim /reminder, lalu nyalakan pengingat yang kamu mau."
          }
        >
          {!reminderDiatur && (
            <a
              href={`https://t.me/${BOT_REMINDER}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm mt-2 gap-1.5 border-stone-300 bg-white text-stone-800 hover:bg-stone-100"
            >
              <BellRing size={14} /> Buka bot reminder
            </a>
          )}
        </Langkah>
      </ol>

      <p className="border-t border-stone-100 px-5 py-3 text-[11px] text-stone-500">
        Panduan ini hilang sendiri setelah ketiga langkah selesai.
      </p>
    </section>
  );
}

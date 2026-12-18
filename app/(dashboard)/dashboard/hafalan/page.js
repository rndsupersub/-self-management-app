// app/(dashboard)/dashboard/hafalan/page.js
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import KalenderMembaca from "@/components/KalenderMembaca";
import MurajaahMingguan from "@/components/MurajaahMingguan";
import { DEFAULT_ACTIVITIES } from "@/lib/defaultData";
import { DEFAULT_TARGET_MINGGUAN, DEFAULT_JENIS_KESALAHAN, getBagianMingguIni, getStreakMingguan, getTargetMingguan, progresJuz, getJuzListDari } from "@/lib/hafalanData";
import PageHeader from "@/components/PageHeader";
import { BookOpen, Home, Target, Calendar, RefreshCw, Library, Pencil, Check, X } from "lucide-react";

export default function HafalanPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("membaca");
  const [targetMingguan, setTargetMingguan] = useState(DEFAULT_TARGET_MINGGUAN);
  const [juzAktif, setJuzAktif] = useState("juz_1");
  const [hafalanMembaca, setHafalanMembaca] = useState({});
  const [hafalanMurajaah, setHafalanMurajaah] = useState({});
  const [hafalanTalaqy, setHafalanTalaqy] = useState({});
  const [hafalanSuratSelesai, setHafalanSuratSelesai] = useState({});
  const [jenisKesalahanList, setJenisKesalahanList] = useState(DEFAULT_JENIS_KESALAHAN);
  const [editTarget, setEditTarget] = useState(false);
  const [targetInput, setTargetInput] = useState(DEFAULT_TARGET_MINGGUAN);
  const [activities, setActivities] = useState(DEFAULT_ACTIVITIES);

  const router = useRouter();
  // Daftar Juz ikut data user, sama seperti bot Telegram. Kalau user belum
  // mengubah apa pun, helper ini jatuh ke DEFAULT_ACTIVITIES.
  const allJuz = getJuzListDari(activities);
  const mingguIni = getBagianMingguIni(hafalanMembaca);
  const streakMinggu = getStreakMingguan(hafalanMembaca);
  const persenMinggu =
    targetMingguan > 0
      ? Math.min(100, Math.round((mingguIni.jumlah / targetMingguan) * 100))
      : 0;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) { router.push("/login"); return; }
      setUser(user);
      const docRef = doc(db, "users", user.uid);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = docSnap.data();
        const target = getTargetMingguan(data);
        setTargetMingguan(target);
        setTargetInput(target);
        if (data.hafalanJuzAktif) setJuzAktif(data.hafalanJuzAktif);
        if (data.hafalanMembaca) setHafalanMembaca(data.hafalanMembaca);
        if (data.hafalanMurajaah) setHafalanMurajaah(data.hafalanMurajaah);
        if (data.hafalanTalaqy) setHafalanTalaqy(data.hafalanTalaqy);
        if (data.hafalanSuratSelesai) setHafalanSuratSelesai(data.hafalanSuratSelesai);
        if (data.hafalanJenisKesalahan) setJenisKesalahanList(data.hafalanJenisKesalahan);
        if (Array.isArray(data.activities) && data.activities.length > 0) setActivities(data.activities);
      } else {
        await signOut(auth);
        router.replace("/login");
        return;
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [router]);

  const simpanSettings = async (updates) => {
    if (!user) return;
    await setDoc(doc(db, "users", user.uid), updates, { merge: true });
  };

  const handleSimpanTarget = async () => {
    const t = parseInt(targetInput);
    if (!t || t <= 0) return;
    setTargetMingguan(t);
    await simpanSettings({ hafalanTargetMingguan: t });
    setEditTarget(false);
  };

  if (loading) return <div className="p-6">Loading...</div>;

  return (
    <div className="max-w-6xl mx-auto">
      <div className="text-sm breadcrumbs mb-4 text-gray-500" data-html2canvas-ignore="true">
        <ul>
          <li><a onClick={() => router.push("/dashboard")} className="cursor-pointer flex items-center gap-1 hover:text-primary"><Home size={14} /> Dashboard</a></li>
          <li className="flex items-center gap-1"><BookOpen size={14} /> Hafalan Qur&apos;an</li>
        </ul>
      </div>

      <PageHeader
        icon={BookOpen}
        title="Hafalan Qur'an"
        actions={
          <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 shadow-sm">
            <span className="flex items-center gap-1 text-xs font-semibold text-stone-600">
              <Target size={14} /> Target Mingguan
            </span>
            {!editTarget ? (
              <>
                <span className="text-sm font-bold text-stone-800">{targetMingguan} bagian</span>
                <button className="btn btn-ghost btn-xs text-stone-500" onClick={() => { setTargetInput(targetMingguan); setEditTarget(true); }} title="Edit target" aria-label="Edit target"><Pencil size={14} /></button>
              </>
            ) : (
              <>
                <input type="number" min="1" className="input input-bordered input-xs w-16 text-gray-800 bg-white" value={targetInput} onChange={(e) => setTargetInput(e.target.value)} autoFocus />
                <button className="btn btn-primary btn-xs" onClick={handleSimpanTarget} title="Simpan target" aria-label="Simpan target"><Check size={14} /></button>
                <button className="btn btn-ghost btn-xs" onClick={() => setEditTarget(false)} title="Batal" aria-label="Batal"><X size={14} /></button>
              </>
            )}
          </div>
        }
      />

      <div className="card bg-white shadow border border-gray-200 mb-4">
        <div className="card-body p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
            <span>
               Minggu ini: <strong>{mingguIni.jumlah}</strong> / {targetMingguan} bagian
            </span>
            <span className="badge badge-ghost badge-sm">
              {mingguIni.tanggalMulai} – {mingguIni.tanggalSelesai}
            </span>
            <span className="flex items-center gap-1 font-semibold text-orange-600">
               Streak: {streakMinggu} minggu
            </span>
          </div>
          <progress className="progress progress-primary w-full h-2 mt-2" value={persenMinggu} max="100" />
        </div>
      </div>

      <div className="tabs tabs-boxed bg-white shadow border border-gray-200 mb-4 p-1 w-fit" data-html2canvas-ignore="true">
        <button className={`tab ${activeTab === "membaca" ? "tab-active bg-stone-800 text-white font-semibold" : "text-gray-600"}`} onClick={() => setActiveTab("membaca")}><Calendar size={16} className="mr-2" /> Kalender Membaca</button>
        <button className={`tab ${activeTab === "murajaah" ? "tab-active bg-stone-800 text-white font-semibold" : "text-gray-600"}`} onClick={() => setActiveTab("murajaah")}><RefreshCw size={16} className="mr-2" /> Murajaah Mingguan</button>
      </div>

      {activeTab === "membaca" && <KalenderMembaca hafalanMembaca={hafalanMembaca} hafalanSuratSelesai={hafalanSuratSelesai} targetMingguan={targetMingguan} juzAktif={juzAktif} activities={activities} onUpdateMembaca={(u) => { setHafalanMembaca(u); simpanSettings({ hafalanMembaca: u }); }} />}
      {activeTab === "murajaah" && <MurajaahMingguan hafalanMurajaah={hafalanMurajaah} jenisKesalahanList={jenisKesalahanList} onUpdateMurajaah={(u) => { setHafalanMurajaah(u); simpanSettings({ hafalanMurajaah: u }); }} />}

      <div className="mt-8">
        <h2 className="text-lg font-bold text-gray-800 mb-3 flex items-center gap-2"><Library size={18} /> Daftar Juz</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {allJuz.map((juz) => {
            const progress = progresJuz(hafalanMembaca, juz.id, hafalanSuratSelesai);
            const pct = progress.persen;
            const isAktif = juz.id === juzAktif;

            return (
              <div key={juz.id} className={`card bg-white shadow border hover:shadow-lg transition cursor-pointer ${isAktif ? "border-2 border-stone-800" : "border-gray-200"}`} onClick={() => { setJuzAktif(juz.id); simpanSettings({ hafalanJuzAktif: juz.id }); router.push(`/dashboard/hafalan/${juz.id}`); }}>
                <div className="card-body p-4">
                  <div className="flex justify-between items-start mb-1">
                    <h3 className="card-title text-base text-gray-800">{juz.label}</h3>
                    {isAktif && <span className="badge badge-primary badge-sm">Aktif</span>}
                  </div>
                  <progress className="progress progress-primary w-full h-2" value={pct} max="100" />
                  <p className="text-xs text-gray-500 mt-1">{progress.selesai} / {progress.total} bagian ({pct}%)</p>
                  <p className="text-xs text-gray-500">Sampai {progress.terakhir || "-"}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
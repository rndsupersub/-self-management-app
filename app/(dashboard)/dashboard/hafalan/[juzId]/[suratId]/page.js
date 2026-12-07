// app/(dashboard)/dashboard/hafalan/[juzId]/[suratId]/page.js
"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, setDoc, onSnapshot } from "firebase/firestore";
import { DEFAULT_ACTIVITIES } from "@/lib/defaultData";
import {
  formatTanggalPendek,
  getBagianIdsEntri,
  getSegmenSelesai,
  cariSegmen,
  getJuzListDari,
  getSuratListDari,
  formatDurasiVoiceNote,
} from "@/lib/hafalanData";
import PageHeader from "@/components/PageHeader";
import { BookOpen, Home, Library, FileText, Play, Square, Mic, Trash2, CheckCircle2, Clock, Pencil, ChevronLeft, ChevronRight } from "lucide-react";

export default function HafalanSuratPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hafalanMembaca, setHafalanMembaca] = useState({});
  const [hafalanSuratSelesai, setHafalanSuratSelesai] = useState({});
  const [hafalanVoiceNotes, setHafalanVoiceNotes] = useState({});
  const [activities, setActivities] = useState(DEFAULT_ACTIVITIES);
  const [catatanSurat, setCatatanSurat] = useState("");
  const [editCatatan, setEditCatatan] = useState(false);
  const [catatanInput, setCatatanInput] = useState("");
  const [playingId, setPlayingId] = useState(null);
  const [loadingFileId, setLoadingFileId] = useState(null);
  // Rekaman yang masuk setelah halaman dibuka (mis. baru dikirim lewat bot).
  const [vnBaru, setVnBaru] = useState([]);
  const [toastVN, setToastVN] = useState(null);
  const vnDilihatRef = useRef(null);
  const audioRef = useRef(null);

  const router = useRouter();
  const params = useParams();
  const juzId = params.juzId;
  const suratId = params.suratId;

  const allJuz = useMemo(
    () => getJuzListDari(activities),
    [activities]
  );
  const juzData = allJuz.find((j) => j.id === juzId);
  const suratList = useMemo(
    () => getSuratListDari(activities, juzId),
    [activities, juzId]
  );
  const suratIndex = suratList.findIndex((s) => s.id === suratId);
  const suratData = suratList[suratIndex];
  const suratPrev = suratIndex > 0 ? suratList[suratIndex - 1] : null;
  const suratNext = suratIndex < suratList.length - 1 ? suratList[suratIndex + 1] : null;

  useEffect(() => {
    let unsubDoc = null;
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) { router.push("/login"); return; }
      setUser(currentUser);
      if (unsubDoc) unsubDoc();

      const kunci = `hafalan_vn_seen:${currentUser.uid}`;
      if (vnDilihatRef.current === null) {
        try {
          const simpan = JSON.parse(localStorage.getItem(kunci) || "null");
          vnDilihatRef.current = new Set(Array.isArray(simpan) ? simpan : []);
        } catch {
          vnDilihatRef.current = new Set();
        }
      }

      // onSnapshot, bukan getDoc sekali: voice note dari bot langsung muncul
      // tanpa user harus reload.
      unsubDoc = onSnapshot(
        doc(db, "users", currentUser.uid),
        (snap) => {
          if (!snap.exists()) { setLoading(false); return; }
          const data = snap.data();
          setHafalanMembaca(data.hafalanMembaca || {});
          setHafalanSuratSelesai(data.hafalanSuratSelesai || {});
          if (Array.isArray(data.activities) && data.activities.length > 0) {
            setActivities(data.activities);
          }
          const catatanMap = data.hafalanCatatanSurat || {};
          setCatatanSurat(catatanMap[suratId] || "");
          setCatatanInput(catatanMap[suratId] || "");

          const vn = data.hafalanVoiceNotes || {};
          const semuaId = Object.values(vn).flat().map((v) => v?.id).filter(Boolean);
          if (vnDilihatRef.current.size === 0) {
            // Kunjungan pertama: rekaman lama dianggap sudah dilihat.
            semuaId.forEach((id) => vnDilihatRef.current.add(id));
          }
          const baru = semuaId.filter((id) => !vnDilihatRef.current.has(id));
          setVnBaru(baru);
          if (baru.length > 0) {
            const daftarBagian = getJuzListDari(
              Array.isArray(data.activities) && data.activities.length ? data.activities : undefined
            ).flatMap((j) => j.children || []);
            const terakhir = Object.values(vn).flat().find((v) => v?.id === baru[baru.length - 1]);
            const labelBagian =
              daftarBagian.find((s) => s.id === terakhir?.suratId)?.label || "Hafalan";
            setToastVN({ jumlah: baru.length, label: labelBagian, suratId: terakhir?.suratId || "" });
          }
          setHafalanVoiceNotes(vn);
          setLoading(false);
        },
        (err) => {
          console.error("[hafalan] gagal memantau data:", err);
          setLoading(false);
        }
      );
    });
    return () => {
      unsubAuth();
      if (unsubDoc) unsubDoc();
    };
  }, [router, suratId]);

  const tandaiVnDilihat = () => {
    if (!user) return;
    const semuaId = Object.values(hafalanVoiceNotes || {})
      .flat()
      .map((v) => v?.id)
      .filter(Boolean);
    vnDilihatRef.current = new Set(semuaId);
    try {
      localStorage.setItem(`hafalan_vn_seen:${user.uid}`, JSON.stringify(semuaId));
    } catch {}
    setVnBaru([]);
    setToastVN(null);
  };

  const simpanSettings = async (updates) => {
    if (!user) return;
    await setDoc(doc(db, "users", user.uid), updates, { merge: true });
  };

  const handleSimpanCatatan = async () => {
    const docRef = doc(db, "users", user.uid);
    const docSnap = await getDoc(docRef);
    const catatanMap = docSnap.data().hafalanCatatanSurat || {};
    catatanMap[suratId] = catatanInput;
    await setDoc(docRef, { hafalanCatatanSurat: catatanMap }, { merge: true });
    setCatatanSurat(catatanInput);
    setEditCatatan(false);
  };

  const handleToggleHafal = async () => {
    const updated = {
      ...hafalanSuratSelesai,
      [suratId]: !sudahHafal,
    };
    setHafalanSuratSelesai(updated);
    await simpanSettings({ hafalanSuratSelesai: updated });
  };

  const handleHapusVN = async (vnId) => {
    if (!confirm("Hapus rekaman VN ini?")) return;
    const current = hafalanVoiceNotes?.[suratId] || [];
    const updated = current.filter((v) => v.id !== vnId);
    const newVoiceNotes = { ...hafalanVoiceNotes, [suratId]: updated };
    await simpanSettings({ hafalanVoiceNotes: newVoiceNotes });
    setHafalanVoiceNotes(newVoiceNotes);
  };

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlayingId(null);
  };

  const handlePlayVoiceNote = async (vn) => {
    // Tombol kotak = benar-benar berhenti (dulu cuma ganti ikon, suara jalan terus).
    if (playingId === vn.id) { stopAudio(); return; }
    stopAudio();
    setLoadingFileId(vn.id);
    try {
      // Endpoint ini sekarang wajib login; token bot tidak lagi dikirim ke browser.
      const idToken = (await auth.currentUser?.getIdToken()) || "";
      const res = await fetch(`/api/telegram/get-file-url?fileId=${encodeURIComponent(vn.fileId)}`, {
        headers: idToken ? { Authorization: `Bearer ${idToken}` } : {},
      });
      const data = await res.json();
      if (data.ok && data.fileUrl) {
        const audio = new Audio(data.fileUrl);
        audioRef.current = audio;
        setPlayingId(vn.id);
        audio.onended = () => {
          if (audioRef.current === audio) {
            audioRef.current = null;
            setPlayingId(null);
          }
        };
        await audio.play();
      } else {
        alert("Gagal ambil link file: " + (data.error || "Unknown"));
      }
    } catch (err) {
      alert("Error: " + err.message);
    }
    setLoadingFileId(null);
  };

  useEffect(() => () => stopAudio(), []);

  const sudahHafal = getSegmenSelesai(hafalanMembaca, hafalanSuratSelesai).has(suratId);
  const riwayatMembaca = useMemo(
    () =>
      Object.entries(hafalanMembaca || {})
        .map(([tgl, e]) => ({ tanggal: tgl, ...e }))
        .filter((e) => getBagianIdsEntri(e).includes(suratId))
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal)),
    [hafalanMembaca, suratId]
  );
  const voiceNotesSuratIni = hafalanVoiceNotes?.[suratId] || [];

  if (loading) return <div className="p-6">Loading...</div>;
  if (!juzData || !suratData) return <div className="p-6 text-center">Surat tidak ditemukan.</div>;

  return (
    <div className="max-w-6xl mx-auto">
      {toastVN && (
        <div className="alert alert-info mb-4 flex flex-wrap items-center gap-2 text-sm" data-html2canvas-ignore="true">
          <Mic size={16} />
          <span className="flex-1">
            {toastVN.jumlah} voice note baru dari Telegram
            {toastVN.label ? ` (${toastVN.label})` : ""}. Buka kartu Rekaman Hafalan di bawah.
          </span>
          <button className="btn btn-xs" onClick={tandaiVnDilihat}>Tandai dibaca</button>
        </div>
      )}
      <div className="text-sm breadcrumbs mb-4 text-gray-500" data-html2canvas-ignore="true">
        <ul>
          <li><a onClick={() => router.push("/dashboard")} className="cursor-pointer flex items-center gap-1 hover:text-primary"><Home size={14} /> Dashboard</a></li>
          <li><a onClick={() => router.push("/dashboard/hafalan")} className="cursor-pointer flex items-center gap-1 hover:text-primary"><BookOpen size={14} /> Hafalan</a></li>
          <li><a onClick={() => router.push(`/dashboard/hafalan/${juzId}`)} className="cursor-pointer flex items-center gap-1 hover:text-primary"><Library size={14} /> {juzData.label}</a></li>
          <li className="flex items-center gap-1"><FileText size={14} /> {suratData.label}</li>
        </ul>
      </div>

      <PageHeader
        icon={FileText}
        title={suratData.label}
        actions={
          <>
            <button className="btn btn-ghost btn-sm text-gray-700" onClick={() => suratPrev && router.push(`/dashboard/hafalan/${juzId}/${suratPrev.id}`)} disabled={!suratPrev}><ChevronLeft size={18} /></button>
            <button className="btn btn-ghost btn-sm text-gray-700" onClick={() => suratNext && router.push(`/dashboard/hafalan/${juzId}/${suratNext.id}`)} disabled={!suratNext}><ChevronRight size={18} /></button>
          </>
        }
      />

      <div className="card bg-white shadow border border-gray-200 mb-4">
        <div className="card-body p-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2"><BookOpen size={16} /> Status Hafalan</h3>
            <span className={`badge badge-sm ${sudahHafal ? "badge-success" : "badge-ghost"}`}>{sudahHafal ? "Sudah Hafal" : "Belum"}</span>
          </div>
          <button className={`btn btn-sm mt-3 ${sudahHafal ? "btn-ghost text-gray-700" : "btn-primary"}`} onClick={handleToggleHafal}>
            {sudahHafal ? <><Clock size={16} className="mr-2"/> Batalkan Status Hafal</> : <><CheckCircle2 size={16} className="mr-2"/> Tandai Sudah Hafal</>}
          </button>
        </div>
      </div>

      <div className="card bg-white shadow border border-gray-200 mb-4">
        <div className="card-body p-4">
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2"><FileText size={16} /> Catatan</h3>
            {!editCatatan && <button className="btn btn-ghost btn-xs text-gray-500" onClick={() => { setCatatanInput(catatanSurat); setEditCatatan(true); }}>{catatanSurat ? <Pencil size={14} /> : "Tambah"}</button>}
          </div>
          {!editCatatan ? (
            catatanSurat ? <p className="text-sm text-gray-800 whitespace-pre-wrap bg-gray-50 p-3 rounded border border-gray-200">{catatanSurat}</p> : <p className="text-xs text-gray-400 italic">Belum ada catatan untuk surat ini.</p>
          ) : (
            <div className="space-y-2">
              <textarea className="textarea textarea-bordered w-full text-sm text-gray-800 bg-white" rows="4" placeholder="Misal: ayat 3 masih lupa..." value={catatanInput} onChange={(e) => setCatatanInput(e.target.value)} autoFocus />
              <div className="flex gap-2">
                <button className="btn btn-primary btn-sm flex-1" onClick={handleSimpanCatatan}>Simpan</button>
                <button className="btn btn-ghost btn-sm text-gray-700" onClick={() => setEditCatatan(false)}>Batal</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Riwayat Membaca */}
      <div className="card bg-white shadow border border-gray-200 mb-4">
        <div className="card-body p-4">
          <h3 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-2"><CheckCircle2 size={16} /> Riwayat Membaca ({riwayatMembaca.length})</h3>
          {riwayatMembaca.length === 0 ? <p className="text-xs text-gray-400 italic text-center py-4">Belum ada riwayat membaca.</p> : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {riwayatMembaca.map((entry) => {
                const ids = getBagianIdsEntri(entry);
                const label = ids.map((id) => cariSegmen(id)?.label || id).join(", ");
                return (
                  <div key={entry.tanggal} className="p-2 rounded border border-gray-200 bg-gray-50 flex items-start gap-2">
                    <div className="flex-1">
                      <div className="flex justify-between items-center">
                        <p className="text-sm font-semibold text-gray-800 flex items-center gap-1"><Clock size={14} /> {formatTanggalPendek(entry.tanggal)}</p>
                        <span className={`badge badge-xs ${entry.sudah === false ? "badge-warning" : "badge-success"}`}>{entry.sudah === false ? "Belum" : "Sudah"}</span>
                      </div>
                      <p className="text-xs text-gray-600 mt-1">{ids.length} bagian · {label || "-"}</p>
                      {entry.catatan && <p className="text-xs text-gray-600 mt-1 whitespace-pre-wrap">{entry.catatan}</p>}
                    </div>
                    <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={() => { if(confirm("Hapus?")) { const up = {...hafalanMembaca}; delete up[entry.tanggal]; setHafalanMembaca(up); simpanSettings({hafalanMembaca: up}); } }}><Trash2 size={14} /></button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* VN Telegram */}
      <div className="card bg-white shadow border border-dashed border-2 border-gray-300 mb-4">
        <div className="card-body p-4">
          <h3 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-2"><Mic size={16} /> Rekaman Hafalan (Telegram) ({voiceNotesSuratIni.length})</h3>
          {voiceNotesSuratIni.length === 0 ? (
            <div className="text-center py-6 text-gray-400">
              <Mic size={32} className="mx-auto mb-2 opacity-50" />
              <p className="text-xs italic">Belum ada rekaman. Kirim voice note lewat Bot Telegram.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {voiceNotesSuratIni.map((vn) => (
                <div key={vn.id} className={`flex items-center gap-3 p-2 rounded border bg-gray-50 ${vnBaru.includes(vn.id) ? "border-primary border-2" : "border-gray-200"}`}>
                  <button className={`btn btn-circle btn-sm ${playingId === vn.id ? "btn-error" : "btn-primary"}`} onClick={() => handlePlayVoiceNote(vn)} disabled={loadingFileId === vn.id}>
                    {loadingFileId === vn.id ? "..." : playingId === vn.id ? <Square size={14} /> : <Play size={14} />}
                  </button>
                  <div className="flex-1">
                    <p className="text-sm text-gray-800 flex items-center gap-1"><Clock size={14} /> {formatTanggalPendek(vn.tanggal)} · {formatDurasiVoiceNote(vn.duration)}</p>
                    {vnBaru.includes(vn.id) && <span className="badge badge-primary badge-xs mt-1">Baru</span>}
                  </div>
                  <button className="btn btn-ghost btn-xs text-stone-400 hover:text-error" onClick={() => handleHapusVN(vn.id)}><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

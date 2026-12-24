// app/(dashboard)/dashboard/keuangan/page.js
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, setDoc, runTransaction, deleteField } from "firebase/firestore";
import DashboardKeuangan from "@/components/DashboardKeuangan";
import RiwayatKeuangan from "@/components/RiwayatKeuangan";
import KalenderTransaksi from "@/components/KalenderTransaksi";
import WalletManager from "@/components/WalletManager";
import GoalsManager from "@/components/GoalsManager";
import SettingKeuangan from "@/components/SettingKeuangan";
import ExportPDFButton from "@/components/ExportPDFButton";
import ImporData from "@/components/ImporData";
import PageHeader from "@/components/PageHeader";
import { DEFAULT_DOMPET, DEFAULT_DOMPET_BARU, DEFAULT_GOALS, DEFAULT_GOALS_BARU, DEFAULT_SETTING, DEFAULT_SUMBER_PEMASUKAN, DEFAULT_SUMBER_PEMASUKAN_BARU, DEFAULT_KATEGORI, DEFAULT_KATEGORI_BARU, KEUANGAN_VERSI, getKategoriList, lengkapiDompetGoals, sinkronDompetGoals, lengkapiSumberPemasukan, terapkanAksiTransaksi, buatTransaksiRutin } from "@/lib/keuanganData";
import { isAkunBaru, TEMPLATE_VERSION } from "@/lib/akunBaru";
import { pakaiTemplate, perluTulisTemplate } from "@/lib/templateAkun";
import { Home, Wallet, BarChart3, Pencil, Target, Settings, History } from "lucide-react";

export default function KeuanganPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Tanggal lokal (bukan toISOString) — di WIB malam, UTC sudah ganti hari.
  const [today] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
  });
  const [activeTab, setActiveTab] = useState("dashboard");

  const [dompetList, setDompetList] = useState(DEFAULT_DOMPET_BARU);
  const [goalsList, setGoalsList] = useState(DEFAULT_GOALS_BARU);
  const [keuanganTransaksi, setKeuanganTransaksi] = useState({});
  const [setting, setSetting] = useState(DEFAULT_SETTING);
  const [sumberPemasukanList, setSumberPemasukanList] = useState(DEFAULT_SUMBER_PEMASUKAN_BARU);
  const [kategoriList, setKategoriList] = useState(DEFAULT_KATEGORI_BARU);
  const [simpanError, setSimpanError] = useState("");

  const router = useRouter();

  // Simpan referensi data terakhir supaya rutin pemasukan memakai daftar yang
  // sudah dirapikan di render yang sama.
  const sumberFinalRef = useRef(DEFAULT_SUMBER_PEMASUKAN_BARU);
  const dompetFinalRef = useRef(DEFAULT_DOMPET_BARU);
  const kategoriFinalRef = useRef(DEFAULT_KATEGORI_BARU);

  // Buat transaksi pemasukan otomatis dari sumber (mingguan/bulanan) sampai
  // hari ini. Dibaca dari Firestore terbaru supaya tidak dobel dengan input
  // manual atau tab lain.
  const jalankanRutin = useCallback(
    async (uid, sumberList, dompetListRutin, kategoriListRutin) => {
      if (!uid) return;
      const docRef = doc(db, "users", uid);
      try {
        let hasilFinal = null;
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(docRef);
          const data = snap.data() || {};
          const hasil = buatTransaksiRutin({
            sumberList,
            dompetList: dompetListRutin,
            kategoriList: kategoriListRutin,
            keuanganTransaksi: data.keuanganTransaksi || {},
            sampaiTanggal: today,
            kunciDibuat: data.keuanganRutinDibuat || [],
          });
          hasilFinal = hasil;
          if (hasil.berubah) {
            // Key tanggal yang jadi kosong (mis. setelah duplikat dirapikan)
            // harus dihapus eksplisit karena merge tidak menghapus field.
            const payload = { ...hasil.keuanganTransaksi };
            Object.keys(data.keuanganTransaksi || {}).forEach((tanggal) => {
              if (!(tanggal in payload)) payload[tanggal] = deleteField();
            });
            tx.set(
              docRef,
              {
                keuanganTransaksi: payload,
                keuanganRutinDibuat: hasil.kunciDibuat,
              },
              { merge: true }
            );
          }
        });
        if (hasilFinal?.berubah) setKeuanganTransaksi(hasilFinal.keuanganTransaksi);
      } catch (err) {
        console.error("[keuangan] gagal membuat transaksi rutin:", err);
      }
    },
    [today]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) { router.push("/login"); return; }
      setUser(user);
      const docRef = doc(db, "users", user.uid);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = { ...docSnap.data(), _uid: user.uid };
        const akunBaru = isAkunBaru(data);
        const dompetSekarang = Array.isArray(data.keuanganDompet)
          ? pakaiTemplate(data, data.keuanganDompet, DEFAULT_DOMPET, DEFAULT_DOMPET_BARU)
          : (akunBaru ? DEFAULT_DOMPET_BARU : DEFAULT_DOMPET);
        const goalsSekarang = Array.isArray(data.keuanganGoals)
          ? pakaiTemplate(data, data.keuanganGoals, DEFAULT_GOALS, DEFAULT_GOALS_BARU)
          : (akunBaru ? DEFAULT_GOALS_BARU : DEFAULT_GOALS);
        const sumberSekarang = Array.isArray(data.keuanganSumberPemasukan)
          ? pakaiTemplate(data, data.keuanganSumberPemasukan, DEFAULT_SUMBER_PEMASUKAN, DEFAULT_SUMBER_PEMASUKAN_BARU)
          : (akunBaru ? DEFAULT_SUMBER_PEMASUKAN_BARU : DEFAULT_SUMBER_PEMASUKAN);
        const kategoriMentah = data.keuanganKategori;
        const kategoriKosong = !kategoriMentah || typeof kategoriMentah !== "object" || ["masuk", "keluar", "tabungan", "sedekah"].every((k) => !Array.isArray(kategoriMentah[k]) || kategoriMentah[k].length === 0);
        const kategoriSekarang = kategoriKosong
          ? (akunBaru ? DEFAULT_KATEGORI_BARU : DEFAULT_KATEGORI)
          : pakaiTemplate(data, kategoriMentah, DEFAULT_KATEGORI, DEFAULT_KATEGORI_BARU);

        // Data lama: lengkapi dompet pemasukan dan dompet target goals tanpa
        // menghapus dompet/goal yang sudah ada.
        let dompetFinal = dompetSekarang;
        let goalsFinal = goalsSekarang;
        const perluMigrasiKeuangan = Number(data.keuanganVersi || 0) < KEUANGAN_VERSI;
        if (perluMigrasiKeuangan) {
          const lengkap = lengkapiDompetGoals(dompetSekarang, goalsSekarang);
          dompetFinal = lengkap.dompetList;
          goalsFinal = lengkap.goalsList;
        }
        // 1 goal = 1 dompet target, dan sumber pemasukan tersambung ke dompet
        // pemasukan. Keduanya dirapikan otomatis tanpa menghapus data lama.
        const sinkron = sinkronDompetGoals(dompetFinal, goalsFinal);
        dompetFinal = sinkron.dompetList;
        goalsFinal = sinkron.goalsList;
        const sumberFinal = lengkapiSumberPemasukan(sumberSekarang, dompetFinal, today).sumberList;

        setDompetList(dompetFinal);
        setGoalsList(goalsFinal);
        if (data.keuanganTransaksi) setKeuanganTransaksi(data.keuanganTransaksi);
        if (data.keuanganSetting) setSetting({ ...DEFAULT_SETTING, ...data.keuanganSetting });
        setSumberPemasukanList(sumberFinal);
        const kategoriFinal = getKategoriList(kategoriSekarang);
        setKategoriList(kategoriFinal);
        sumberFinalRef.current = sumberFinal;
        dompetFinalRef.current = dompetFinal;
        kategoriFinalRef.current = kategoriFinal;

        const perluTemplate =
          perluTulisTemplate(data, data.keuanganDompet, DEFAULT_DOMPET) ||
          perluTulisTemplate(data, data.keuanganGoals, DEFAULT_GOALS) ||
          perluTulisTemplate(data, data.keuanganSumberPemasukan, DEFAULT_SUMBER_PEMASUKAN) ||
          (kategoriKosong && akunBaru) ||
          perluTulisTemplate(data, data.keuanganKategori, DEFAULT_KATEGORI);
        const sumberBerubah = sumberFinal !== sumberSekarang;
        const perluTulisKeuangan =
          perluMigrasiKeuangan || dompetFinal !== dompetSekarang || goalsFinal !== goalsSekarang;
        if (perluTemplate || perluTulisKeuangan || sumberBerubah) {
          await setDoc(docRef, {
            ...(perluTemplate
              ? {
                  keuanganSumberPemasukan: sumberSekarang,
                  keuanganKategori: kategoriSekarang,
                  templateVersion: TEMPLATE_VERSION,
                }
              : {}),
            ...(perluTemplate || perluTulisKeuangan
              ? {
                  keuanganDompet: dompetFinal,
                  keuanganGoals: goalsFinal,
                }
              : {}),
            ...(sumberBerubah ? { keuanganSumberPemasukan: sumberFinal } : {}),
            ...(perluTulisKeuangan ? { keuanganVersi: KEUANGAN_VERSI } : {}),
          }, { merge: true });
        }
      }
      // Isi otomatis transaksi pemasukan dari Sumber Pemasukan sampai hari ini.
      await jalankanRutin(
        user.uid,
        sumberFinalRef.current,
        dompetFinalRef.current,
        kategoriFinalRef.current
      );
      setLoading(false);
    });
    return () => unsubscribe();
  }, [router, jalankanRutin, today]);

  const simpanKeuangan = async (updates) => {
    if (!user) return;
    try {
      await setDoc(doc(db, "users", user.uid), updates, { merge: true });
      setSimpanError("");
    } catch (err) {
      console.error("[keuangan] gagal simpan setting:", err);
      setSimpanError(`Gagal menyimpan: ${err?.message || "koneksi bermasalah"}. Data di layar disamakan lagi dengan server.`);
      try {
        const snap = await getDoc(doc(db, "users", user.uid));
        const data = snap.data() || {};
        if (data.keuanganDompet) setDompetList(data.keuanganDompet);
        if (data.keuanganGoals) setGoalsList(data.keuanganGoals);
        if (data.keuanganSetting) setSetting({ ...DEFAULT_SETTING, ...data.keuanganSetting });
        if (data.keuanganSumberPemasukan) setSumberPemasukanList(data.keuanganSumberPemasukan);
        if (data.keuanganKategori) setKategoriList(getKategoriList(data.keuanganKategori));
      } catch (e) {
        console.error("[keuangan] gagal ambil ulang setting:", e);
      }
    }
  };

  // Transaksi disimpan sebagai aksi di dalam transaksi Firestore, dibaca dari
  // data TERBARU server. Ini yang bikin edit/hapus nggak balik ke angka lama:
  // `merge: true` biasa mempertahankan key tanggal yang kita hapus, dan
  // menulis peta penuh dari prop bisa menimpa perubahan yang lebih baru.
  const simpanAksiTransaksi = async (aksi) => {
    if (!user) return false;
    const docRef = doc(db, "users", user.uid);
    try {
      let hasil = null;
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(docRef);
        const lama = snap.data()?.keuanganTransaksi || {};
        hasil = terapkanAksiTransaksi(lama, aksi);

        // Key tanggal yang jadi kosong harus dihapus eksplisit, karena merge
        // cuma memperbarui field yang dikirim.
        const payload = { ...hasil };
        Object.keys(lama).forEach((tanggal) => {
          if (!(tanggal in hasil)) payload[tanggal] = deleteField();
        });

        tx.set(docRef, { keuanganTransaksi: payload }, { merge: true });
      });

      if (hasil) setKeuanganTransaksi(hasil);
      return true;
    } catch (err) {
      console.error("[keuangan] gagal simpan transaksi:", err);
      // Jangan biarkan layar beda dengan server: tarik ulang data aslinya.
      try {
        const snap = await getDoc(docRef);
        setKeuanganTransaksi(snap.data()?.keuanganTransaksi || {});
      } catch (e) {
        console.error("[keuangan] gagal ambil ulang data:", e);
      }
      alert(
        `Transaksi gagal disimpan: ${err?.message || "koneksi bermasalah"}.\nData di layar sudah disamakan lagi dengan server.`
      );
      return false;
    }
  };

  // Impor transaksi dari CSV: semua baris benar dimasukkan sekaligus dalam satu
  // transaksi Firestore, memakai aksi "tambah" yang sama dengan input manual.
  const handleImporTransaksi = async (jenis, items) => {
    if (!user || !items || items.length === 0) return;
    const docRef = doc(db, "users", user.uid);
    let hasil = null;
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(docRef);
      let data = snap.data()?.keuanganTransaksi || {};
      items.forEach(({ tanggal, trx }) => {
        data = terapkanAksiTransaksi(data, { aksi: "tambah", tanggal, trx });
      });
      hasil = data;
      tx.set(docRef, { keuanganTransaksi: hasil }, { merge: true });
    });
    if (hasil) setKeuanganTransaksi(hasil);
  };

  if (loading) return <div className="p-6">Loading...</div>;

  return (
    <div className="max-w-7xl mx-auto">
      <div className="text-sm breadcrumbs mb-4 text-gray-500" data-html2canvas-ignore="true">
        <ul>
          <li><a onClick={() => router.push("/dashboard")} className="cursor-pointer flex items-center gap-1 hover:text-primary"><Home size={14} /> Dashboard</a></li>
          <li className="flex items-center gap-1"><Wallet size={14} /> Keuangan</li>
        </ul>
      </div>

      <PageHeader
        icon={Wallet}
        title="Keuangan"
        actions={
          <>
            {activeTab === "transaksi" && (
              <ImporData
                jenisList={["transaksi"]}
                label="Impor Transaksi"
                konteks={{ kategoriList, dompetList }}
                onImpor={handleImporTransaksi}
              />
            )}
            <ExportPDFButton
              targetId="export-area-konten"
              fileName={`Keuangan_${activeTab}_${today}.pdf`}
              title={`Keuangan - ${activeTab}`}
            />
          </>
        }
      />

      <div className="tabs tabs-boxed bg-white border border-stone-200 mb-4 p-1 w-full sm:w-fit flex-wrap" data-html2canvas-ignore="true">
        <button className={`tab whitespace-nowrap ${activeTab === "dashboard" ? "tab-active bg-stone-800 text-white font-semibold" : "text-gray-600"}`} onClick={() => setActiveTab("dashboard")}><BarChart3 size={14} className="mr-1"/> Dashboard</button>
        <button className={`tab whitespace-nowrap ${activeTab === "transaksi" ? "tab-active bg-stone-800 text-white font-semibold" : "text-gray-600"}`} onClick={() => setActiveTab("transaksi")}><Pencil size={14} className="mr-1"/> Input Transaksi</button>
        <button className={`tab whitespace-nowrap ${activeTab === "dompet" ? "tab-active bg-stone-800 text-white font-semibold" : "text-gray-600"}`} onClick={() => setActiveTab("dompet")}><Wallet size={14} className="mr-1"/> Kelola Dompet</button>
        <button className={`tab whitespace-nowrap ${activeTab === "goals" ? "tab-active bg-stone-800 text-white font-semibold" : "text-gray-600"}`} onClick={() => setActiveTab("goals")}><Target size={14} className="mr-1"/> Kelola Goals</button>
        <button className={`tab whitespace-nowrap ${activeTab === "riwayat" ? "tab-active bg-stone-800 text-white font-semibold" : "text-gray-600"}`} onClick={() => setActiveTab("riwayat")}><History size={14} className="mr-1"/> Riwayat</button>
        <button className={`tab whitespace-nowrap ${activeTab === "setting" ? "tab-active bg-stone-800 text-white font-semibold" : "text-gray-600"}`} onClick={() => setActiveTab("setting")}><Settings size={14} className="mr-1"/> Setting</button>
      </div>

      {simpanError && (
        <div className="alert alert-error py-2 mb-4 text-xs" role="alert">{simpanError}</div>
      )}

      <div id="export-area-konten">
        {activeTab === "dashboard" && <DashboardKeuangan dompetList={dompetList} goalsList={goalsList} keuanganTransaksi={keuanganTransaksi} setting={setting} kategoriList={kategoriList} />}
        {activeTab === "transaksi" && <KalenderTransaksi keuanganTransaksi={keuanganTransaksi} dompetList={dompetList} kategoriList={kategoriList} onSimpanTransaksi={simpanAksiTransaksi} />}
        {activeTab === "riwayat" && <RiwayatKeuangan keuanganTransaksi={keuanganTransaksi} kategoriList={kategoriList} dompetList={dompetList} goalsList={goalsList} />}
        {activeTab === "dompet" && <WalletManager dompetList={dompetList} goalsList={goalsList} sumberPemasukanList={sumberPemasukanList} keuanganTransaksi={keuanganTransaksi} kategoriList={kategoriList} onUpdateDompetList={(u) => { setDompetList(u); simpanKeuangan({ keuanganDompet: u }); }} />}
        {activeTab === "goals" && <GoalsManager goalsList={goalsList} dompetList={dompetList} keuanganTransaksi={keuanganTransaksi} kategoriList={kategoriList} onUpdateGoalsList={(u) => { setGoalsList(u); simpanKeuangan({ keuanganGoals: u }); }} onUpdateDompetList={(u) => { setDompetList(u); simpanKeuangan({ keuanganDompet: u }); }} />}
        {activeTab === "setting" && <SettingKeuangan setting={setting} sumberPemasukanList={sumberPemasukanList} dompetList={dompetList} kategoriList={kategoriList} onUpdateSetting={(u) => { setSetting(u); simpanKeuangan({ keuanganSetting: u }); }} onUpdateSumberPemasukan={(u) => { setSumberPemasukanList(u); simpanKeuangan({ keuanganSumberPemasukan: u }); jalankanRutin(user?.uid, u, dompetList, kategoriList); }} onUpdateKategori={(u) => { setKategoriList(u); simpanKeuangan({ keuanganKategori: u }); }} />}
      </div>
    </div>
  );
}
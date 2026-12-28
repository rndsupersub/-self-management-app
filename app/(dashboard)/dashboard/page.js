// app/(dashboard)/dashboard/page.js
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { deleteField, doc, getDoc, setDoc } from "firebase/firestore";
import Schedule from "@/components/Schedule";
import RingkasanKeuangan from "@/components/RingkasanKeuangan";
import FokusProyek from "@/components/FokusProyek";
import PanduanAwal from "@/components/PanduanAwal";
import PilihPeran from "@/components/PilihPeran";
import ExportPDFButton from "@/components/ExportPDFButton";
import { DEFAULT_ACTIVITIES, DEFAULT_ACTIVITIES_BARU, DEFAULT_MENUS } from "@/lib/defaultData";
import { DEFAULT_JADWAL, DEFAULT_JADWAL_BARU, JADWAL_VERSI, normalisasiJadwal } from "@/lib/jadwalData";
import { getJadwalHarian, namaHari } from "@/lib/jadwalHarian";
import { DEFAULT_DOMPET, DEFAULT_DOMPET_BARU, DEFAULT_GOALS, DEFAULT_GOALS_BARU, DEFAULT_KATEGORI, DEFAULT_KATEGORI_BARU, DEFAULT_SETTING, DEFAULT_SUMBER_PEMASUKAN, DEFAULT_SUMBER_PEMASUKAN_BARU, KEUANGAN_VERSI, lengkapiDompetGoals } from "@/lib/keuanganData";
import { adalahPemilik, isAkunBaru, TEMPLATE_VERSION } from "@/lib/akunBaru";
import { bagianTemplatePeranKurang, gantiKategoriRndLama, gantiTemplateRndLama, inferMenusManual, lengkapiSectionDariTemplate, templateKategoriPeran, templatePekerjaanPeran } from "@/lib/peranPengguna";
import { pakaiTemplate, perluTulisTemplate } from "@/lib/templateAkun";
import { migrasiStatusVendorPekerjaan, migrasiStatusVendorBisnis } from "@/lib/vendorData";
import { DEFAULT_PT, DEFAULT_PT_BARU, bersihkanTemplatePemilikPekerjaan, normalisasiKategoriKegiatanList } from "@/lib/pekerjaanData";
import { DEFAULT_BISNIS_BRANDS, DEFAULT_BISNIS_BRANDS_BARU, bersihkanTemplatePemilikBisnis } from "@/lib/bisnisData";

// FUNGSI SAKTI UNTUK DAPET TANGGAL LOKAL (BUKAN UTC)
const getLocalDateStr = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [today] = useState(getLocalDateStr());
  const [progress, setProgress] = useState({});
  const [activities, setActivities] = useState(DEFAULT_ACTIVITIES_BARU);
  const [menus, setMenus] = useState(DEFAULT_MENUS);
  const [peranBelumDipilih, setPeranBelumDipilih] = useState(false);
  const [menusManual, setMenusManual] = useState([]);
  const [menusCustom, setMenusCustom] = useState({});
  const [menusCustomLogHarian, setMenusCustomLogHarian] = useState({});
  const [menusCustomTargetHarian, setMenusCustomTargetHarian] = useState({});
  const [jadwalUser, setJadwalUser] = useState(DEFAULT_JADWAL_BARU);
  // Perubahan jadwal harian (mis. dipindah dari Telegram) — jadwal asli aman.
  const [jadwalOverride, setJadwalOverride] = useState({});
  
  // PERBAIKAN: Pakai getLocalDateStr() bukan toISOString()
  const [selectedDate, setSelectedDate] = useState(getLocalDateStr());
  const [userData, setUserData] = useState(null);
  const [dompetList, setDompetList] = useState(DEFAULT_DOMPET_BARU);
  const [goalsList, setGoalsList] = useState(DEFAULT_GOALS_BARU);
  const [keuanganTransaksi, setKeuanganTransaksi] = useState({});
  const [keuanganSetting, setKeuanganSetting] = useState(DEFAULT_SETTING);

  const router = useRouter();

  const buildMenusFromOldData = (activitiesLama) => {
    const menusBaru = DEFAULT_MENUS.map((m) => ({ ...m }));
    (activitiesLama || []).forEach((act) => {
      if (!menusBaru.find((m) => m.id === act.id)) {
        menusBaru.push({ id: act.id, label: act.label, type: "standard", required: false, visible: true, order: menusBaru.length });
      }
    });
    return menusBaru;
  };

  const runMigrasi = (data, jadwalFallback = DEFAULT_JADWAL) => {
    let perluSimpan = false;
    const updates = {};

    let activitiesBaru = data.activities;
    if (Array.isArray(activitiesBaru)) {
      const adaNpd = activitiesBaru.some((a) => a.id === "npd");
      const adaMandarin = activitiesBaru.some((a) => a.id === "mandarin");
      if (adaNpd || adaMandarin) {
        activitiesBaru = activitiesBaru.filter((a) => a.id !== "npd" && a.id !== "mandarin");
        updates.activities = activitiesBaru;
        perluSimpan = true;
      }
    }

    let jadwalBaru = normalisasiJadwal(data.jadwalUser, data.jadwalVersi, jadwalFallback);
    if (jadwalBaru !== data.jadwalUser) {
      updates.jadwalUser = jadwalBaru;
      perluSimpan = true;
    }
    if (Number(data.jadwalVersi || 0) < JADWAL_VERSI) {
      updates.jadwalVersi = JADWAL_VERSI;
      perluSimpan = true;
    }
    if (Array.isArray(jadwalBaru.kerja)) {
      const adaNpdJadwal = jadwalBaru.kerja.some((item) => item.id === "npd");
      if (adaNpdJadwal) {
        jadwalBaru = {
          ...jadwalBaru,
          kerja: jadwalBaru.kerja.map((item) =>
            item.id === "npd"
              ? {
                  ...item,
                  id: "bedah-buku",
                  label: "Bedah Buku",
                  unit: "10 halaman/sesi",
                }
              : item
          ),
        };
        updates.jadwalUser = jadwalBaru;
        perluSimpan = true;
      }
    }
    // Tandai jadwal custom sebagai versi terbaru supaya tidak dicek migrasi
    // berulang kali dan nggak berubah lagi saat dibaca modul lain.
    if (jadwalBaru && typeof jadwalBaru === "object" && Number(jadwalBaru.versi || 0) < JADWAL_VERSI) {
      jadwalBaru = { ...jadwalBaru, versi: JADWAL_VERSI };
      updates.jadwalUser = jadwalBaru;
      perluSimpan = true;
    }

    let progressBaru = data.dailyProgress;
    if (progressBaru && typeof progressBaru === "object") {
      let adaNpdProgress = false;
      const progressUpdated = { ...progressBaru };
      Object.keys(progressUpdated).forEach((tanggal) => {
        const dayData = progressUpdated[tanggal];
        if (dayData && dayData.npd) {
          adaNpdProgress = true;
          const newDayData = { ...dayData };
          if (!newDayData["bedah-buku"]) newDayData["bedah-buku"] = newDayData.npd;
          delete newDayData.npd;
          progressUpdated[tanggal] = newDayData;
        }
      });
      if (adaNpdProgress) { updates.dailyProgress = progressUpdated; progressBaru = progressUpdated; perluSimpan = true; }
    }

    let menusBaru = data.menus;
    if (!Array.isArray(menusBaru) || menusBaru.length === 0) { menusBaru = buildMenusFromOldData(activitiesBaru); updates.menus = menusBaru; perluSimpan = true; }

    let menusArsip = data.menusArsip;
    if (!Array.isArray(menusArsip)) { menusArsip = []; updates.menusArsip = menusArsip; perluSimpan = true; }

    let menusCustomBaru = data.menusCustom;
    if (!menusCustomBaru || typeof menusCustomBaru !== "object" || Array.isArray(menusCustomBaru)) { menusCustomBaru = {}; updates.menusCustom = menusCustomBaru; perluSimpan = true; }

    let logCustomBaru = data.menusCustomLogHarian;
    if (!logCustomBaru || typeof logCustomBaru !== "object" || Array.isArray(logCustomBaru)) { logCustomBaru = {}; updates.menusCustomLogHarian = logCustomBaru; perluSimpan = true; }

    let targetCustomBaru = data.menusCustomTargetHarian;
    if (!targetCustomBaru || typeof targetCustomBaru !== "object" || Array.isArray(targetCustomBaru)) { targetCustomBaru = {}; updates.menusCustomTargetHarian = targetCustomBaru; perluSimpan = true; }

    let pekerjaanBaru = data.pekerjaan;
    if (Array.isArray(pekerjaanBaru)) {
      const migrated = migrasiStatusVendorPekerjaan(pekerjaanBaru);
      if (migrated !== pekerjaanBaru) { pekerjaanBaru = migrated; updates.pekerjaan = pekerjaanBaru; perluSimpan = true; }
    }

    let bisnisBrandsBaru = data.bisnisBrands;
    if (Array.isArray(bisnisBrandsBaru)) {
      const migrated = migrasiStatusVendorBisnis(bisnisBrandsBaru);
      if (migrated !== bisnisBrandsBaru) { bisnisBrandsBaru = migrated; updates.bisnisBrands = bisnisBrandsBaru; perluSimpan = true; }
    }

    return { perluSimpan, updates, activitiesBaru, jadwalBaru, progressBaru, menusBaru, menusCustomBaru, logCustomBaru, targetCustomBaru };
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) { router.push("/login"); return; }
      setUser(user);

      // Sumber kebenaran role cuma dokumen users/{uid}. Dokumen viewers/{uid}
      // adalah sisa fitur viewer-login lama; jangan sampai mengalahkan akun
      // User yang sah dan melempar pemiliknya ke halaman /viewer.
      const docRef = doc(db, "users", user.uid);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        // Akun Google yang belum mendaftar tidak boleh dibuatkan workspace
        // otomatis. Hanya akun yang sudah Sign Up yang punya dokumen users.
        await signOut(auth);
        router.replace("/login");
        return;
      }

      const data = { ...docSnap.data(), _uid: user.uid };
      const akunBaru = isAkunBaru(data);

      // Pengguna selain pemilik memilih peran sekali di awal.
      setPeranBelumDipilih(
        !adalahPemilik(user.uid) && !data.peran && !data.peranDipilih
      );

      // Pilih template per field. Data yang sudah diubah user tidak disentuh.
      const activitiesSekarang = Array.isArray(data.activities)
        ? pakaiTemplate(data, data.activities, DEFAULT_ACTIVITIES, DEFAULT_ACTIVITIES_BARU)
        : (akunBaru ? DEFAULT_ACTIVITIES_BARU : DEFAULT_ACTIVITIES);
      const jadwalSekarang = data.jadwalUser
        ? pakaiTemplate(data, data.jadwalUser, DEFAULT_JADWAL, DEFAULT_JADWAL_BARU)
        : (akunBaru ? DEFAULT_JADWAL_BARU : DEFAULT_JADWAL);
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
      const pekerjaanSekarangMentah = Array.isArray(data.pekerjaan)
        ? pakaiTemplate(data, data.pekerjaan, DEFAULT_PT, DEFAULT_PT_BARU)
        : (akunBaru ? DEFAULT_PT_BARU : DEFAULT_PT);
      const pekerjaanSekarang = akunBaru
        ? bersihkanTemplatePemilikPekerjaan(pekerjaanSekarangMentah)
        : pekerjaanSekarangMentah;
      const bisnisSekarangMentah = Array.isArray(data.bisnisBrands)
        ? pakaiTemplate(data, data.bisnisBrands, DEFAULT_BISNIS_BRANDS, DEFAULT_BISNIS_BRANDS_BARU)
        : (akunBaru ? DEFAULT_BISNIS_BRANDS_BARU : DEFAULT_BISNIS_BRANDS);
      const bisnisSekarang = akunBaru
        ? bersihkanTemplatePemilikBisnis(bisnisSekarangMentah)
        : bisnisSekarangMentah;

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
      const perluTulisKeuangan =
        perluMigrasiKeuangan || dompetFinal !== dompetSekarang || goalsFinal !== goalsSekarang;

      const perluTemplate =
        perluTulisTemplate(data, data.activities, DEFAULT_ACTIVITIES) ||
        perluTulisTemplate(data, data.jadwalUser, DEFAULT_JADWAL) ||
        perluTulisTemplate(data, data.keuanganDompet, DEFAULT_DOMPET) ||
        perluTulisTemplate(data, data.keuanganGoals, DEFAULT_GOALS) ||
        perluTulisTemplate(data, data.keuanganSumberPemasukan, DEFAULT_SUMBER_PEMASUKAN) ||
        (kategoriKosong && akunBaru) ||
        perluTulisTemplate(data, data.keuanganKategori, DEFAULT_KATEGORI) ||
        perluTulisTemplate(data, data.pekerjaan, DEFAULT_PT) ||
        perluTulisTemplate(data, data.bisnisBrands, DEFAULT_BISNIS_BRANDS);

      const kategoriLama = Array.isArray(data.kategoriPekerjaanList)
        ? data.kategoriPekerjaanList
        : Array.isArray(data.kategoriKegiatanList)
          ? data.kategoriKegiatanList
          : [];
      const kategoriPekerjaanKosong = kategoriLama.length === 0;
      const pakaiTemplateKategori =
        Boolean(data.peran) &&
        (kategoriPekerjaanKosong || gantiKategoriRndLama({ ...data, kategoriPekerjaanList: kategoriLama }));
      let kategoriFinal = kategoriLama;
      if (pakaiTemplateKategori) {
        kategoriFinal = templateKategoriPeran(data.peran, data.peranTambahan);
      } else if (kategoriLama.length > 0) {
        const rapi = normalisasiKategoriKegiatanList(kategoriLama);
        if (JSON.stringify(rapi) !== JSON.stringify(kategoriLama)) kategoriFinal = rapi;
      }
      const perluKategori = pakaiTemplateKategori || kategoriFinal !== kategoriLama;

      const dataMigrasi = {
        ...data,
        activities: activitiesSekarang,
        jadwalUser: jadwalSekarang,
        keuanganDompet: dompetFinal,
        keuanganGoals: goalsFinal,
        keuanganSumberPemasukan: sumberSekarang,
        keuanganKategori: kategoriSekarang,
        pekerjaan: pekerjaanSekarang,
        bisnisBrands: bisnisSekarang,
        ...(perluKategori ? { kategoriPekerjaanList: kategoriFinal } : {}),
      };
      const kurangTemplate = bagianTemplatePeranKurang(data);
      const gantiTemplate = gantiTemplateRndLama(data);
      const pakaiTemplateSections = kurangTemplate.sections || gantiTemplate.sections;
      const pakaiTemplateSumber = kurangTemplate.sumberList || gantiTemplate.sumberList;
      const sectionsLengkap = !pakaiTemplateSections
        ? lengkapiSectionDariTemplate(data.sections, data.peran, data.peranTambahan)
        : null;
      const perluTemplatePeran =
        Boolean(data.peran) &&
        (pakaiTemplateSections || pakaiTemplateSumber || Boolean(sectionsLengkap));
      if (perluTemplatePeran) {
        const template = templatePekerjaanPeran(data.peran, data.peranTambahan);
        if (pakaiTemplateSections) dataMigrasi.sections = template.sections;
        else if (sectionsLengkap) dataMigrasi.sections = sectionsLengkap;
        if (pakaiTemplateSumber) dataMigrasi.sumberList = template.sumberList;
      }
      setUserData({ ...dataMigrasi, _uid: user.uid });

      const { perluSimpan, updates, activitiesBaru, progressBaru, menusBaru, menusCustomBaru, logCustomBaru, targetCustomBaru } = runMigrasi(dataMigrasi, jadwalSekarang);
      if (perluSimpan) await setDoc(docRef, updates, { merge: true });

      const activitiesFinal = Array.isArray(activitiesBaru) ? activitiesBaru : activitiesSekarang;
      setActivities(activitiesFinal);
      if (!Array.isArray(activitiesBaru)) {
        await setDoc(docRef, { activities: activitiesSekarang }, { merge: true });
      }

      if (Array.isArray(menusBaru)) setMenus(menusBaru);
      else {
        await setDoc(docRef, { menus: DEFAULT_MENUS }, { merge: true });
        setMenus(DEFAULT_MENUS);
      }

      const manualSekarang = inferMenusManual(
        Array.isArray(menusBaru) ? menusBaru : DEFAULT_MENUS,
        data.menusManual,
        data.peran
      );
      setMenusManual(manualSekarang);
      if (!Array.isArray(data.menusManual)) {
        await setDoc(docRef, { menusManual: manualSekarang }, { merge: true });
      }
      if (perluTemplatePeran) {
        const updates = {};
        if (pakaiTemplateSections || sectionsLengkap) updates.sections = dataMigrasi.sections;
        if (pakaiTemplateSumber) updates.sumberList = dataMigrasi.sumberList;
        await setDoc(docRef, updates, { merge: true });
      }
      if (perluKategori) {
        await setDoc(docRef, { kategoriPekerjaanList: kategoriFinal }, { merge: true });
      }

      setMenusCustom(menusCustomBaru || {});
      setMenusCustomLogHarian(logCustomBaru || {});
      setMenusCustomTargetHarian(targetCustomBaru || {});

      setJadwalUser(jadwalSekarang);
      setJadwalOverride(
        data.jadwalOverride &&
          typeof data.jadwalOverride === "object" &&
          !Array.isArray(data.jadwalOverride)
          ? data.jadwalOverride
          : {}
      );
      if (progressBaru && typeof progressBaru === "object" && !Array.isArray(progressBaru)) setProgress(progressBaru || {});
      else {
        await setDoc(docRef, { dailyProgress: {} }, { merge: true });
        setProgress({});
      }

      setDompetList(dompetFinal);
      setGoalsList(goalsFinal);
      // Jangan timpa data: kalau field-nya cuma belum ada, baru diinisialisasi.
      // (Versi lama menimpa jadi {} setiap tipe datanya aneh → transaksi bisa hilang.)
      if (data.keuanganTransaksi && typeof data.keuanganTransaksi === "object" && !Array.isArray(data.keuanganTransaksi)) setKeuanganTransaksi(data.keuanganTransaksi);
      else if (data.keuanganTransaksi === undefined || data.keuanganTransaksi === null) {
        await setDoc(docRef, { keuanganTransaksi: {} }, { merge: true });
        setKeuanganTransaksi({});
      } else setKeuanganTransaksi({});
      if (data.keuanganSetting && typeof data.keuanganSetting === "object") setKeuanganSetting({ ...DEFAULT_SETTING, ...data.keuanganSetting });
      else {
        await setDoc(docRef, { keuanganSetting: DEFAULT_SETTING }, { merge: true });
        setKeuanganSetting(DEFAULT_SETTING);
      }

      if (perluTemplate) {
        await setDoc(docRef, {
          templateVersion: TEMPLATE_VERSION,
          activities: activitiesFinal,
          jadwalUser: jadwalSekarang,
          jadwalVersi: JADWAL_VERSI,
          keuanganDompet: dompetFinal,
          keuanganGoals: goalsFinal,
          keuanganSumberPemasukan: sumberSekarang,
          keuanganKategori: kategoriSekarang,
          keuanganVersi: KEUANGAN_VERSI,
          pekerjaan: pekerjaanSekarang,
          bisnisBrands: bisnisSekarang,
        }, { merge: true });
      } else if (akunBaru && Number(data.templateVersion) !== TEMPLATE_VERSION) {
        await setDoc(docRef, { templateVersion: TEMPLATE_VERSION }, { merge: true });
      }
      if (perluTulisKeuangan && !perluTemplate) {
        await setDoc(docRef, {
          keuanganDompet: dompetFinal,
          keuanganGoals: goalsFinal,
          keuanganVersi: KEUANGAN_VERSI,
        }, { merge: true });
      }
      setLoading(false);
    });
    return () => unsubscribe();
    // runMigrasi sengaja tidak masuk daftar: fungsi itu dibuat ulang tiap render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateProgress = async (date, field, value) => {
    if (!user) return;
    const docRef = doc(db, "users", user.uid);
    // Tanpa mutasi objek dari state (dulu `dayData[field] = ...`).
    const dayData = progress[date] || {};
    const newProgress = {
      ...progress,
      [date]: { ...dayData, [field]: { ...dayData[field], ...value } },
    };
    await setDoc(docRef, { dailyProgress: newProgress }, { merge: true });
    setProgress(newProgress); setUserData((prev) => ({ ...prev, dailyProgress: newProgress }));
  };

  const updateJadwal = async (newJadwal) => {
    if (!user) return;
    const mergedJadwal = { ...jadwalUser, ...newJadwal };
    setJadwalUser(mergedJadwal);
    
    const docRef = doc(db, "users", user.uid);
    await setDoc(docRef, { jadwalUser: mergedJadwal }, { merge: true });
  };

  // Pindahkan satu item jadwal untuk SATU tanggal saja.
  // `slot = null` artinya kembalikan ke jam semula (hapus perubahan harian).
  // `tambahan` = perubahan lain yang ditulis bersamaan (mis. pindah subuh:
  // tanggal asal + tanggal tujuan), biar tidak saling menimpa.
  const updateJadwalOverride = async (tanggal, kunci, slot, tambahan = []) => {
    if (!user || !tanggal || !kunci) return;

    const baru = { ...jadwalOverride };
    const dikosongkan = [];
    const terapkan = (tgl, kunciItem, nilai) => {
      const hari = { ...(baru[tgl] || {}) };
      if (nilai) {
        hari[kunciItem] = { ...nilai, at: new Date().toISOString() };
      } else {
        delete hari[kunciItem];
      }
      if (Object.keys(hari).length === 0) {
        delete baru[tgl];
        dikosongkan.push(tgl);
      } else {
        baru[tgl] = hari;
        const sisa = dikosongkan.indexOf(tgl);
        if (sisa >= 0) dikosongkan.splice(sisa, 1);
      }
    };

    terapkan(tanggal, kunci, slot);
    (Array.isArray(tambahan) ? tambahan : []).forEach((ubah) => {
      if (!ubah?.tanggal || !ubah?.kunci) return;
      terapkan(ubah.tanggal, ubah.kunci, ubah.slot || null);
    });

    setJadwalOverride(baru);
    setUserData((prev) => (prev ? { ...prev, jadwalOverride: baru } : prev));

    // `merge: true` TIDAK menghapus key lama. Dulu tanggal yang sudah kosong
    // cuma dihapus dari state, jadi setelah reload perubahan "Kembalikan"
    // muncul lagi. Hapus field tanggalnya secara eksplisit.
    const isiSimpan = { ...baru };
    [...new Set(dikosongkan)].forEach((tgl) => {
      if (!baru[tgl]) isiSimpan[tgl] = deleteField();
    });
    await setDoc(
      doc(db, "users", user.uid),
      { jadwalOverride: isiSimpan },
      { merge: true }
    );
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center text-sm text-stone-400">
        Menyiapkan ringkasan hari ini...
      </div>
    );
  }

  const infoHari = getJadwalHarian(
    jadwalUser,
    jadwalOverride[selectedDate],
    selectedDate
  );
  const jamSekarang = new Date().getHours();
  const sapaan =
    jamSekarang < 11
      ? "Selamat pagi"
      : jamSekarang < 15
        ? "Selamat siang"
        : jamSekarang < 18
          ? "Selamat sore"
          : "Selamat malam";

  const tanggalPanjang = new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
    "id-ID",
    { day: "numeric", month: "long", year: "numeric" }
  );
  const semuaKegiatan = [
    ...(userData?.pekerjaan || []).flatMap((pt) =>
      (pt.brands || []).flatMap((brand) => brand.kegiatan || [])
    ),
    ...(userData?.bisnisBrands || []).flatMap((brand) => brand.kegiatan || []),
  ];
  const jumlahKegiatanAktif = semuaKegiatan.filter((k) => k.status !== "selesai").length;

  return (
    <div className="halaman space-y-8 pb-16 sm:space-y-10">
      {/* HERO / RINGKASAN HARI INI */}
      <section
        className="hero-beranda relative overflow-hidden border border-[#121826] bg-[#121826] bg-cover bg-center px-5 pb-6 pt-6 text-white sm:px-7 sm:pb-7 md:px-8 md:pb-8"
        style={{
          backgroundImage:
            "linear-gradient(90deg, rgba(18,24,38,.97) 0%, rgba(18,24,38,.94) 44%, rgba(18,24,38,.45) 100%), url('/meja-kerja.jpg')",
        }}
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a9baff]">
              {namaHari(selectedDate)}, {tanggalPanjang} · {infoHari.labelHari}
            </p>
            <p className="mt-4 text-sm font-medium text-white/85">{sapaan}.</p>
            <h1 className="mt-2 font-display text-[78px] font-black leading-[0.82] tracking-[-0.01em] text-white sm:text-[96px] md:text-[112px]">
              Hari
              <span className="block">ini</span>
            </h1>
            <p className="mt-3 text-[11px] font-medium text-white/70">
              <b className="font-bold text-white">{jumlahKegiatanAktif}</b> kegiatan aktif
            </p>

            {Object.keys(jadwalOverride[selectedDate] || {}).length > 0 && (
              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Ada jadwal yang dipindah
              </span>
            )}
          </div>

          <div className="w-full shrink-0 sm:w-auto" data-html2canvas-ignore="true">
            <ExportPDFButton
              targetId="export-area"
              fileName={`Dashboard_${today}.pdf`}
              title="Dashboard Self Management"
              variant="light"
            />
          </div>
        </div>
      </section>

      {peranBelumDipilih && (
        <PilihPeran
          uid={user?.uid}
          menus={menus}
          menusManual={menusManual}
          onSelesai={(peran, menusBaru) => {
            setPeranBelumDipilih(false);
            setMenus(menusBaru);
            setUserData((prev) =>
              prev ? { ...prev, peran, peranDipilih: true } : prev
            );
          }}
        />
      )}

      <PanduanAwal userData={userData} />

      <FokusProyek
        pekerjaan={userData?.pekerjaan || []}
        bisnisBrands={userData?.bisnisBrands || []}
      />

      <Schedule
        jadwalUser={jadwalUser}
        onUpdateJadwal={updateJadwal}
        jadwalOverride={jadwalOverride}
        onUpdateJadwalOverride={updateJadwalOverride}
        templateReset={adalahPemilik(user?.uid) ? DEFAULT_JADWAL : DEFAULT_JADWAL_BARU}
        progress={progress}
        onUpdateProgress={updateProgress}
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        userData={userData}
      />

      <RingkasanKeuangan
        dompetList={dompetList}
        goalsList={goalsList}
        keuanganTransaksi={keuanganTransaksi}
        setting={keuanganSetting}
        onClickDetail={() => router.push("/dashboard/keuangan")}
      />
    </div>
  );
}

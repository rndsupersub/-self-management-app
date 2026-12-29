// app/(dashboard)/layout.js
"use client";

import { useEffect, useState } from "react";
import useTanggalHariIni from "@/lib/useTanggalHariIni";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import Sidebar from "@/components/Sidebar";
import MenuManager from "@/components/MenuManager";
import SyncSheetsButton from "@/components/SyncSheetsButton";
import TelegramSetting from "@/components/TelegramSetting";
import ViewerManager from "@/components/ViewerManager";
import { DEFAULT_ACTIVITIES, DEFAULT_ACTIVITIES_BARU, DEFAULT_MENUS, lengkapiMenus } from "@/lib/defaultData";
import { isAkunBaru, TEMPLATE_VERSION } from "@/lib/akunBaru";
import { pakaiTemplate, perluTulisTemplate } from "@/lib/templateAkun";
import { inferMenusManual } from "@/lib/peranPengguna";
import { Menu, LogOut } from "lucide-react";

export default function DashboardLayout({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const today = useTanggalHariIni();
  const [activities, setActivities] = useState(DEFAULT_ACTIVITIES_BARU);
  const [menus, setMenus] = useState(DEFAULT_MENUS);
  const [menusManual, setMenusManual] = useState([]);
  const [peran, setPeran] = useState("");
  const [peranTambahan, setPeranTambahan] = useState([]);
  const [menusCustom, setMenusCustom] = useState({});
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const router = useRouter();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        router.push("/login");
        return;
      }
      setUser(currentUser);

      const docRef = doc(db, "users", currentUser.uid);
      const docSnap = await getDoc(docRef);
      if (!docSnap.exists()) {
        // Jangan biarkan akun Google yang belum mendaftar masuk ke dashboard.
        // Sebelumnya halaman dashboard membuat dokumen user otomatis, jadi
        // akun asing bisa melihat template dan ruang kerja.
        await signOut(auth);
        router.replace("/login");
        return;
      }

      const data = { ...docSnap.data(), _uid: currentUser.uid };
      const akunBaru = isAkunBaru(data);
      const activitiesSekarang = Array.isArray(data.activities)
        ? pakaiTemplate(data, data.activities, DEFAULT_ACTIVITIES, DEFAULT_ACTIVITIES_BARU)
        : (akunBaru ? DEFAULT_ACTIVITIES_BARU : DEFAULT_ACTIVITIES);
      setActivities(activitiesSekarang);
      if (!Array.isArray(data.activities) || perluTulisTemplate(data, data.activities, DEFAULT_ACTIVITIES)) {
        await setDoc(docRef, { activities: activitiesSekarang, templateVersion: TEMPLATE_VERSION }, { merge: true });
      }
      if (Array.isArray(data.menus)) {
        const menusFinal = lengkapiMenus(data.menus, data.menusArsip);
        setMenus(menusFinal);
        if (menusFinal !== data.menus) {
          setDoc(docRef, { menus: menusFinal }, { merge: true });
        }
      }
      setMenusManual(inferMenusManual(data.menus, data.menusManual, data.peran));
      setPeran(data.peran || "");
      setPeranTambahan(Array.isArray(data.peranTambahan) ? data.peranTambahan : []);
      setMenusCustom(data.menusCustom || {});
      setLoading(false);
    });
    return () => unsubscribe();
  }, [router]);

  // PilihPeran mengirim menu baru supaya sidebar langsung ikut berubah.
  useEffect(() => {
    const onMenusDiperbarui = (e) => {
      if (Array.isArray(e?.detail?.menus)) setMenus(e.detail.menus);
      if (e?.detail?.peran) setPeran(e.detail.peran);
      if (Array.isArray(e?.detail?.peranTambahan)) setPeranTambahan(e.detail.peranTambahan);
      if (Array.isArray(e?.detail?.menusManual)) setMenusManual(e.detail.menusManual);
    };
    window.addEventListener("menusDiperbarui", onMenusDiperbarui);
    return () => window.removeEventListener("menusDiperbarui", onMenusDiperbarui);
  }, []);

  const handleUpdateMenus = async (newMenus, newArsip, opsi = {}) => {
    // Catat menu yang diubah manual supaya tidak tertimpa saat peran diganti.
    let manualBaru;
    if (opsi.resetManual) {
      manualBaru = [];
    } else {
      const setManual = new Set(menusManual);
      const lamaMap = new Map((menus || []).map((m) => [m.id, m]));
      const baruMap = new Map((newMenus || []).map((m) => [m.id, m]));
      new Set([...lamaMap.keys(), ...baruMap.keys()]).forEach((id) => {
        const a = lamaMap.get(id);
        const b = baruMap.get(id);
        if (!a || !b || a.label !== b.label || a.visible !== b.visible) {
          setManual.add(id);
        }
      });
      manualBaru = [...setManual];
    }
    setMenus(newMenus);
    setMenusManual(manualBaru);
    if (!user) return;
    const docRef = doc(db, "users", user.uid);
    const updates = { menus: newMenus, menusManual: manualBaru };
    if (newArsip) updates.menusArsip = newArsip;
    await setDoc(docRef, updates, { merge: true });
  };

  const handleUpdateCustom = async (newCustom) => {
    setMenusCustom(newCustom);
    if (!user) return;
    await setDoc(doc(db, "users", user.uid), { menusCustom: newCustom }, { merge: true });
  };

  const handleLogout = async () => {
    await signOut(auth);
    router.push("/login");
  };

  if (loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-[#f4f3ef]">
        <span className="text-sm font-semibold tracking-tight text-stone-900">Self Management</span>
        <span className="h-px w-24 overflow-hidden bg-stone-300">
          <span className="block h-px w-1/2 animate-pulse bg-stone-800" />
        </span>
        <p className="text-xs text-stone-400">Menyiapkan ruang kerja</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-[#f4f3ef]">
      {/* TOP BAR */}
      <header
        className="sticky top-0 z-30 border-b border-[#121826] bg-[#f4f3ef]"
        data-html2canvas-ignore="true"
      >
        <div className="flex h-[54px] items-center gap-1 px-2 sm:gap-2 sm:px-3 md:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-stone-600 transition hover:bg-stone-200/50 sm:h-9 sm:w-9 md:hidden"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Buka menu"
            >
              <Menu size={19} />
            </button>

            <button
              onClick={() => router.push("/dashboard")}
              className="flex min-w-0 items-center gap-2 text-left"
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center bg-[#121826] font-display text-[15px] font-black leading-none text-white">
                SM
              </span>
              <span className="truncate font-display text-[20px] font-extrabold leading-none tracking-[0.01em] text-stone-900">
                SELF MANAGEMENT
              </span>
            </button>
          </div>

          <div className="flex min-w-0 shrink-0 items-center justify-end gap-0 sm:gap-1">
            <MenuManager
              menus={menus}
              activities={activities}
              menusCustom={menusCustom}
              menusManual={menusManual}
              peran={peran}
              peranTambahan={peranTambahan}
              user={user}
              onUpdate={handleUpdateMenus}
              onUpdateCustom={handleUpdateCustom}
            />
            <SyncSheetsButton user={user} />
            <ViewerManager user={user} />
            <TelegramSetting user={user} />

            <span className="hidden px-2 text-xs text-stone-400 xl:inline">{today}</span>

            <button
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-stone-500 transition hover:bg-stone-200/50 hover:text-stone-900 sm:h-9 sm:w-9"
              onClick={handleLogout}
              title="Logout"
              aria-label="Logout"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* MOBILE SIDEBAR */}
        <div
          className={`fixed inset-0 z-40 bg-stone-900/30 backdrop-blur-sm transition-opacity md:hidden ${
            mobileSidebarOpen ? "visible opacity-100" : "invisible opacity-0"
          }`}
          onClick={() => setMobileSidebarOpen(false)}
        />
        <div
          className={`fixed inset-y-0 left-0 z-50 w-[84vw] max-w-72 transform bg-[#e9e9e4] shadow-2xl transition-transform duration-300 ease-out md:hidden ${
            mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <Sidebar
            menus={menus}
            collapsed={false}
            setCollapsed={() => {}}
            onCloseMobile={() => setMobileSidebarOpen(false)}
          />
        </div>

        {/* DESKTOP SIDEBAR */}
        <div
          className={`hidden shrink-0 border-r border-[#121826] bg-[#e9e9e4] transition-all duration-300 md:block ${
            sidebarCollapsed ? "w-[68px]" : "w-[216px]"
          }`}
          data-html2canvas-ignore="true"
        >
          <Sidebar
            menus={menus}
            collapsed={sidebarCollapsed}
            setCollapsed={setSidebarCollapsed}
          />
        </div>

        <main id="export-area" data-cetak-area="true" className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-5 sm:px-6 sm:py-6 md:px-10 md:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}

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
import { Menu, LogOut, CalendarDays } from "lucide-react";

export default function DashboardLayout({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const today = useTanggalHariIni();
  const [activities, setActivities] = useState(DEFAULT_ACTIVITIES_BARU);
  const [menus, setMenus] = useState(DEFAULT_MENUS);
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
      setMenusCustom(data.menusCustom || {});
      setLoading(false);
    });
    return () => unsubscribe();
  }, [router]);

  const handleUpdateMenus = async (newMenus, newArsip) => {
    setMenus(newMenus);
    if (!user) return;
    const docRef = doc(db, "users", user.uid);
    const updates = { menus: newMenus };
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
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-base-200">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-stone-200 border-t-stone-800" />
        <p className="text-xs font-medium text-stone-500">Memuat workspace...</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col">
      {/* TOP BAR */}
      <header
        className="sticky top-0 z-30 border-b border-stone-200/70 bg-white/90 backdrop-blur-md"
        data-html2canvas-ignore="true"
      >
        <div className="flex items-center gap-2 px-3 py-2 md:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <button
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-stone-600 transition hover:bg-stone-100 md:hidden"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Buka menu"
            >
              <Menu size={19} />
            </button>

            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-stone-900 text-[11px] font-semibold tracking-tight text-white">
                SM
              </span>
              <h1 className="hidden truncate text-sm font-semibold tracking-tight text-stone-900 sm:block md:text-[15px]">
                Self Management
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-0.5 sm:gap-1">
            <MenuManager
              menus={menus}
              activities={activities}
              menusCustom={menusCustom}
              user={user}
              onUpdate={handleUpdateMenus}
              onUpdateCustom={handleUpdateCustom}
            />
            <SyncSheetsButton user={user} />
            <ViewerManager user={user} />
            <TelegramSetting user={user} />

            <div className="hidden items-center gap-1.5 rounded-lg bg-stone-100 px-2.5 py-1.5 text-[11px] font-medium text-stone-500 lg:flex">
              <CalendarDays size={13} /> {today}
            </div>

            <button
              className="grid h-9 w-9 place-items-center rounded-lg text-stone-500 transition hover:bg-rose-50 hover:text-rose-600"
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
          className={`fixed inset-0 z-40 bg-stone-900/40 backdrop-blur-sm transition-opacity md:hidden ${
            mobileSidebarOpen ? "visible opacity-100" : "invisible opacity-0"
          }`}
          onClick={() => setMobileSidebarOpen(false)}
        />
        <div
          className={`fixed inset-y-0 left-0 z-50 w-72 transform bg-white shadow-2xl transition-transform duration-300 ease-out md:hidden ${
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
          className={`hidden shrink-0 border-r border-stone-200/70 bg-white/60 transition-all duration-300 md:block ${
            sidebarCollapsed ? "w-[74px]" : "w-64"
          }`}
          data-html2canvas-ignore="true"
        >
          <Sidebar
            menus={menus}
            collapsed={sidebarCollapsed}
            setCollapsed={setSidebarCollapsed}
          />
        </div>

        <main id="export-area" className="min-w-0 flex-1 overflow-y-auto p-3 sm:p-4 md:p-6 lg:p-7">
          {children}
        </main>
      </div>
    </div>
  );
}

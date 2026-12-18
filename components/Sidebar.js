// components/Sidebar.js
"use client";

import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import { DEFAULT_MENUS } from "@/lib/defaultData";
import {
  Home,
  Briefcase,
  BookOpen,
  Book,
  Wallet,
  Video,
  Activity,
  BookMarked,
  Building,
  X,
  ChevronsLeft,
} from "lucide-react";

export default function Sidebar({ menus: menusProp, collapsed, setCollapsed, onCloseMobile }) {
  const router = useRouter();
  const pathname = usePathname();

  const [menusLokal, setMenusLokal] = useState(DEFAULT_MENUS);
  const [loadingMenus, setLoadingMenus] = useState(!Array.isArray(menusProp));
  // Kalau layout sudah mengirim menus, pakai prop langsung supaya rename /
  // hide / tambah menu langsung kelihatan tanpa reload.
  const menus = Array.isArray(menusProp) ? menusProp : menusLokal;

  useEffect(() => {
    if (Array.isArray(menusProp)) return;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setMenusLokal(DEFAULT_MENUS);
        setLoadingMenus(false);
        return;
      }
      try {
        const docRef = doc(db, "users", user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setMenusLokal(Array.isArray(data.menus) && data.menus.length > 0 ? data.menus : DEFAULT_MENUS);
        } else {
          setMenusLokal(DEFAULT_MENUS);
        }
      } catch (err) {
        console.error("[Sidebar] Gagal fetch menus:", err);
        setMenusLokal(DEFAULT_MENUS);
      }
      setLoadingMenus(false);
    });
    return () => unsubscribe();
  }, [menusProp]);

  const visibleMenus = (Array.isArray(menus) ? menus : DEFAULT_MENUS)
    .filter((m) => m.visible !== false)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const currentPath = (pathname || "").replace("/dashboard", "").split("/").filter(Boolean);
  const isDashboardHome = currentPath.length === 0;
  const currentTopId = currentPath[0] || null;

  const handleNavigate = (menu) => {
    if (menu.id === "dashboard") router.push("/dashboard");
    else router.push(`/dashboard/${menu.id}`);
    if (onCloseMobile) onCloseMobile();
  };

  const getIcon = (id) => {
    const iconProps = { size: 17, strokeWidth: 1.7, className: "shrink-0" };
    switch (id) {
      case "dashboard":
        return <Home {...iconProps} />;
      case "pekerjaan":
        return <Briefcase {...iconProps} />;
      case "belajar":
        return <BookOpen {...iconProps} />;
      case "bedah-buku":
        return <Book {...iconProps} />;
      case "keuangan":
        return <Wallet {...iconProps} />;
      case "youtube":
        return <Video {...iconProps} />;
      case "olahraga":
        return <Activity {...iconProps} />;
      case "hafalan":
        return <BookMarked {...iconProps} />;
      case "bisnis":
        return <Building {...iconProps} />;
      case "portofolio":
        return <Briefcase {...iconProps} />;
      default:
        return <BookOpen {...iconProps} />;
    }
  };

  const isActive = (menu) =>
    menu.id === "dashboard" ? isDashboardHome : currentTopId === menu.id;

  const labelBersih = (label) =>
    String(label || "").replace(/^[^\w\s]+\s/, "");

  // ===== MODE RINGKAS (desktop) =====
  if (collapsed) {
    return (
      <div className="flex h-full flex-col items-center gap-1 py-4">
        <button
          className="mb-2 grid h-9 w-9 place-items-center rounded-lg text-stone-400 transition hover:bg-stone-200/50 hover:text-stone-800"
          onClick={() => setCollapsed(false)}
          title="Lebarkan sidebar"
          aria-label="Lebarkan sidebar"
        >
          <ChevronsLeft size={17} className="rotate-180" />
        </button>

        <div className="flex w-full flex-1 flex-col items-center gap-1 overflow-y-auto px-2">
          {visibleMenus.map((menu) => (
            <button
              key={menu.id}
              className={`grid h-10 w-10 place-items-center rounded-lg transition ${
                isActive(menu)
                  ? "bg-stone-900 text-white"
                  : "text-stone-500 hover:bg-stone-200/50 hover:text-stone-900"
              }`}
              onClick={() => handleNavigate(menu)}
              title={labelBersih(menu.label)}
              aria-label={labelBersih(menu.label)}
            >
              {getIcon(menu.id)}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 pt-4 pb-2 md:px-5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-400">
          Ruang kerja
        </span>
        {onCloseMobile ? (
          <button
            className="grid h-8 w-8 place-items-center rounded-lg text-stone-500 transition hover:bg-stone-200/50 md:hidden"
            onClick={onCloseMobile}
            aria-label="Tutup menu"
          >
            <X size={17} />
          </button>
        ) : (
          <button
            className="grid h-8 w-8 place-items-center rounded-lg text-stone-400 transition hover:bg-stone-200/50 hover:text-stone-800"
            onClick={() => setCollapsed(true)}
            title="Kecilkan sidebar"
            aria-label="Kecilkan sidebar"
          >
            <ChevronsLeft size={17} />
          </button>
        )}
      </div>

      <div className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3 md:px-4">
        {loadingMenus ? (
          <div className="space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-9 animate-pulse rounded-lg bg-stone-200/70" />
            ))}
          </div>
        ) : visibleMenus.length === 0 ? (
          <p className="px-2 py-4 text-center text-xs italic text-stone-400">
            Belum ada menu. Klik &quot;Kelola Menu&quot; di navbar.
          </p>
        ) : (
          visibleMenus.map((menu) => {
            const active = isActive(menu);
            return (
              <button
                key={menu.id}
                className={`group relative flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition ${
                  active
                    ? "font-semibold text-stone-900"
                    : "font-medium text-stone-500 hover:text-stone-900"
                }`}
                onClick={() => handleNavigate(menu)}
              >
                <span
                  className={`absolute -left-3 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full transition ${
                    active ? "bg-stone-900" : "bg-transparent"
                  }`}
                />
                <span className={active ? "text-stone-900" : "text-stone-400 group-hover:text-stone-700"}>
                  {getIcon(menu.id)}
                </span>
                <span className="truncate">{labelBersih(menu.label)}</span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

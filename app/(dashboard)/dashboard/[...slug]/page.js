// app/(dashboard)/dashboard/[...slug]/page.js
"use client";

import { useEffect, useState } from "react";
import useTanggalHariIni from "@/lib/useTanggalHariIni";
import { useRouter, useParams } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { DEFAULT_ACTIVITIES, DEFAULT_ACTIVITIES_BARU, DEFAULT_MENUS, lengkapiMenus } from "@/lib/defaultData";
import { Menu, LogOut } from "lucide-react";
import { isAkunBaru, TEMPLATE_VERSION } from "@/lib/akunBaru";
import { pakaiTemplate, perluTulisTemplate } from "@/lib/templateAkun";
import Sidebar from "@/components/Sidebar";
import SuratDetail from "@/components/SuratDetail";
import MurajaahTracker from "@/components/MurajaahTracker";
import WeeklyTest from "@/components/WeeklyTest";
import HeatmapCalendar from "@/components/HeatmapCalendar";
import BisnisCalendar from "@/components/BisnisCalendar";
import MenuCustomDetail from "@/components/MenuCustomDetail";

export default function ActivityPage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const today = useTanggalHariIni();
  const [progress, setProgress] = useState({});
  const [activities, setActivities] = useState(DEFAULT_ACTIVITIES);
  const [menus, setMenus] = useState(DEFAULT_MENUS);
  const [menusCustom, setMenusCustom] = useState({});
  const [menusCustomLogHarian, setMenusCustomLogHarian] = useState({});
  const [menusCustomTargetHarian, setMenusCustomTargetHarian] = useState({});
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const router = useRouter();
  const params = useParams();
  const slug = params.slug || [];

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.push("/login");
        return;
      }
      setUser(user);
      const docRef = doc(db, "users", user.uid);
      const docSnap = await getDoc(docRef);
      if (!docSnap.exists()) {
        await signOut(auth);
        router.replace("/login");
        return;
      }

      const data = { ...docSnap.data(), _uid: user.uid };
      const akunBaru = isAkunBaru(data);
      const activitiesSekarang = Array.isArray(data.activities)
        ? pakaiTemplate(data, data.activities, DEFAULT_ACTIVITIES, DEFAULT_ACTIVITIES_BARU)
        : (akunBaru ? DEFAULT_ACTIVITIES_BARU : DEFAULT_ACTIVITIES);

      setActivities(activitiesSekarang);
      if (perluTulisTemplate(data, data.activities, DEFAULT_ACTIVITIES)) {
        await setDoc(docRef, {
          activities: activitiesSekarang,
          templateVersion: TEMPLATE_VERSION,
        }, { merge: true });
      } else if (akunBaru && Number(data.templateVersion) !== TEMPLATE_VERSION) {
        await setDoc(docRef, { templateVersion: TEMPLATE_VERSION }, { merge: true });
      }

      if (Array.isArray(data.menus)) {
        const menusFinal = lengkapiMenus(data.menus, data.menusArsip);
        setMenus(menusFinal);
        if (menusFinal !== data.menus) {
          await setDoc(docRef, { menus: menusFinal }, { merge: true });
        }
      } else {
        await setDoc(docRef, { menus: DEFAULT_MENUS }, { merge: true });
        setMenus(DEFAULT_MENUS);
      }

      setMenusCustom(data.menusCustom || {});
      setMenusCustomLogHarian(data.menusCustomLogHarian || {});
      setMenusCustomTargetHarian(data.menusCustomTargetHarian || {});

      if (typeof data.dailyProgress === "object" && !Array.isArray(data.dailyProgress)) {
        setProgress(data.dailyProgress || {});
      } else {
        await setDoc(docRef, { dailyProgress: {} }, { merge: true });
        setProgress({});
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [router]);

  const findItem = (items, path) => {
    if (!path || path.length === 0) return null;
    const [head, ...rest] = path;
    for (const item of items) {
      if (item.id === head) {
        if (rest.length === 0) return item;
        if (item.children) {
          const found = findItem(item.children, rest);
          if (found) return found;
        }
      }
    }
    return null;
  };

  const findParentPath = (items, path, currentPath = []) => {
    if (!path || path.length === 0) return currentPath;
    const [head, ...rest] = path;
    for (const item of items) {
      if (item.id === head) {
        if (rest.length === 0) return [...currentPath, item.id];
        if (item.children) {
          const result = findParentPath(item.children, rest, [...currentPath, item.id]);
          if (result.length > currentPath.length) return result;
        }
      }
    }
    return currentPath;
  };

  const selectedActivity = findItem(activities, slug);
  const parentPath = findParentPath(activities, slug).slice(0, -1);

  const slugId = slug[0];
  const isCustomMenu = slugId && menusCustom[slugId];
  const customMenu = isCustomMenu ? menusCustom[slugId] : null;
  const allCustomMenusArr = Object.values(menusCustom || {});

  const updateProgress = async (field, value) => {
    if (!user) return;
    const docRef = doc(db, "users", user.uid);
    // Tanpa mutasi objek dari state (dulu `todayData[field] = ...`).
    const todayData = progress[today] || {};
    const newProgress = {
      ...progress,
      [today]: { ...todayData, [field]: { ...todayData[field], ...value } },
    };
    await setDoc(docRef, { dailyProgress: newProgress }, { merge: true });
    setProgress(newProgress);
  };

  const updateCustomMenu = async (menuId, updatedMenu) => {
    if (!user) return;
    const newMenusCustom = { ...menusCustom, [menuId]: updatedMenu };
    setMenusCustom(newMenusCustom);
    const docRef = doc(db, "users", user.uid);
    await setDoc(docRef, { menusCustom: newMenusCustom }, { merge: true });
  };

  const updateCustomLog = async (menuId, newLogHarian, meta = {}) => {
    if (!user) return;
    setMenusCustomLogHarian(newLogHarian);
    const docRef = doc(db, "users", user.uid);
    await setDoc(docRef, { menusCustomLogHarian: newLogHarian }, { merge: true });
  };

  const updateCustomTarget = async (menuId, newTarget) => {
    if (!user) return;
    const newTargets = { ...menusCustomTargetHarian, [menuId]: newTarget };
    setMenusCustomTargetHarian(newTargets);
    const docRef = doc(db, "users", user.uid);
    await setDoc(docRef, { menusCustomTargetHarian: newTargets }, { merge: true });
  };

  const updateBisnisKegiatan = async (field, value) => {
    if (!user) return;
    const docRef = doc(db, "users", user.uid);
    await setDoc(docRef, { [field]: value }, { merge: true });
  };

  const deleteBisnisKegiatan = async (date, deleted) => {
    if (!user || !deleted) return;
    const docRef = doc(db, "users", user.uid);
    const docSnap = await getDoc(docRef);
    const data = docSnap.data();
    const history = data.bisnisHistory || {};
    if (!history[date]) history[date] = [];
    history[date].push({ ...deleted, deletedAt: new Date().toISOString() });
    await setDoc(docRef, { bisnisHistory: history }, { merge: true });
  };

  const handleLogout = async () => {
    await signOut(auth);
    router.push("/login");
  };

  if (loading) {
    return <div className="flex justify-center items-center h-screen">Loading...</div>;
  }

  const todayProgress = progress[today] || {};
  const progressData = selectedActivity ? todayProgress[selectedActivity.id] || {} : {};
  const isLeaf = selectedActivity?.type === "leaf";
  const hasChildren = selectedActivity?.children && selectedActivity.children.length > 0;

  const isHafalanMain = slug.length === 1 && slug[0] === "hafalan";
  const isHafalanJuz = slug.length === 2 && slug[0] === "hafalan";
  const isHafalanSurat = slug.length === 3 && slug[0] === "hafalan";
  const isBisnisMain = slug.length === 1 && slug[0] === "bisnis";

  return (
    <div className="h-screen flex flex-col">
      <header
        className="sticky top-0 z-30 border-b border-stone-200/70 bg-white/90 backdrop-blur-md"
        data-html2canvas-ignore="true"
      >
        <div className="flex items-center gap-2 px-3 py-2 md:px-5">
          <button
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-stone-600 transition hover:bg-stone-100 md:hidden"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Buka menu"
          >
            <Menu size={19} />
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-stone-900 text-[11px] font-semibold tracking-tight text-white">
              SM
            </span>
            <h1 className="hidden truncate text-sm font-semibold tracking-tight text-stone-900 sm:block">
              Self Management
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <span className="hidden rounded-lg bg-stone-100 px-2.5 py-1.5 text-[11px] font-medium text-stone-500 md:block">
              {today}
            </span>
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

      <div className="flex-1 flex overflow-hidden">
        {/* Mobile Sidebar Drawer */}
        {mobileSidebarOpen && (
          <>
            <div
              className="fixed inset-0 bg-stone-900/40 backdrop-blur-sm z-40 md:hidden"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <div className="fixed inset-y-0 left-0 z-50 w-72 bg-white shadow-xl md:hidden overflow-y-auto">
              <Sidebar
                menus={menus}
                collapsed={false}
                setCollapsed={() => {}}
                onCloseMobile={() => setMobileSidebarOpen(false)}
              />
            </div>
          </>
        )}

        {/* Desktop Sidebar */}
        <div className={`hidden md:block ${sidebarCollapsed ? "w-[74px]" : "w-64"} transition-all duration-300 border-r border-stone-200/70 bg-white/60`}>
          <Sidebar
            menus={menus}
            collapsed={sidebarCollapsed}
            setCollapsed={setSidebarCollapsed}
          />
        </div>

        <div className="flex-1 min-w-0 overflow-y-auto p-3 sm:p-4 md:p-6">
          {isCustomMenu && (
            <MenuCustomDetail
              customMenu={customMenu}
              allCustomMenus={allCustomMenusArr}
              onUpdateCustomMenu={updateCustomMenu}
              logHarian={menusCustomLogHarian}
              onUpdateLog={updateCustomLog}
              targetHarian={menusCustomTargetHarian}
              onUpdateTarget={updateCustomTarget}
              user={user}
            />
          )}

          {!isCustomMenu && (
            <>
              <div className="text-sm breadcrumbs mb-4 md:mb-6">
                <ul>
                  <li>
                    <a onClick={() => router.push("/dashboard")} className="cursor-pointer">
                       Dashboard
                    </a>
                  </li>
                  {parentPath.map((id, idx) => {
                    const pathSoFar = parentPath.slice(0, idx + 1);
                    return (
                      <li key={id}>
                        <a
                          onClick={() => router.push(`/dashboard/${pathSoFar.join("/")}`)}
                          className="cursor-pointer"
                        >
                          {id}
                        </a>
                      </li>
                    );
                  })}
                  {selectedActivity && <li>{selectedActivity.label}</li>}
                </ul>
              </div>

              {isBisnisMain && user && (
                <div>
                  <h1 className="text-xl md:text-2xl font-bold mb-4 md:mb-6"> Kalender Bisnis</h1>
                  <BisnisCalendar
                    user={user}
                    db={db}
                    onUpdate={updateBisnisKegiatan}
                    onDelete={deleteBisnisKegiatan}
                  />
                </div>
              )}

              {isHafalanMain && (
                <div className="space-y-4">
                  <h1 className="text-xl md:text-2xl font-bold mb-4"> Hafalan Qur&apos;an</h1>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <MurajaahTracker progressData={progressData} onUpdate={updateProgress} />
                    <WeeklyTest progressData={progressData} onUpdate={updateProgress} />
                  </div>
                  <HeatmapCalendar progress={progress} activityId="hafalan" />
                  <div className="mt-6">
                    <h2 className="text-lg font-semibold mb-3"> Daftar Juz</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {selectedActivity?.children?.map((juz) => {
                        const totalSurat = juz.children?.length || 0;
                        const suratSelesai = juz.children?.filter(
                          (s) => todayProgress[s.id]?.hafalan?.selesai
                        ).length || 0;
                        const pct = totalSurat > 0 ? Math.round((suratSelesai / totalSurat) * 100) : 0;
                        return (
                          <div
                            key={juz.id}
                            className="card bg-base-100 shadow cursor-pointer hover:shadow-lg transition"
                            onClick={() => router.push(`/dashboard/hafalan/${juz.id}`)}
                          >
                            <div className="card-body p-4">
                              <h3 className="card-title text-base">{juz.label}</h3>
                              <progress className="progress progress-primary w-full h-2" value={pct} max="100" />
                              <p className="text-xs text-base-content/50">
                                {suratSelesai} / {totalSurat} surat ({pct}%)
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {isHafalanJuz && selectedActivity && (
                <div>
                  <div className="flex items-center gap-2 mb-4 md:mb-6">
                    <h1 className="text-xl md:text-2xl font-bold">{selectedActivity.label}</h1>
                    <span className="badge badge-ghost">
                      {selectedActivity.children?.length || 0} surat
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {selectedActivity.children?.map((surat) => {
                      const suratProgress = todayProgress[surat.id] || {};
                      const selesai = suratProgress?.hafalan?.selesai;
                      return (
                        <div
                          key={surat.id}
                          className="card bg-base-100 shadow cursor-pointer hover:shadow-lg transition"
                          onClick={() => router.push(`/dashboard/hafalan/${selectedActivity.id}/${surat.id}`)}
                        >
                          <div className="card-body p-4">
                            <div className="flex justify-between items-center">
                              <h3 className="card-title text-sm">{surat.label}</h3>
                              <span className={`badge ${selesai ? "badge-success" : "badge-ghost"} badge-sm`}>
                                {selesai ? "" : "⏳"}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {isHafalanSurat && selectedActivity && (
                <div>
                  <h1 className="text-xl md:text-2xl font-bold mb-4 md:mb-6">{selectedActivity.label}</h1>
                  <SuratDetail
                    surat={selectedActivity}
                    progressData={progressData}
                    onUpdate={updateProgress}
                  />
                </div>
              )}

              {!isHafalanMain && !isHafalanJuz && !isHafalanSurat && !isBisnisMain && selectedActivity && (
                <div>
                  <div className="flex items-center gap-2 mb-4 md:mb-6">
                    <h1 className="text-xl md:text-2xl font-bold">{selectedActivity.label}</h1>
                    {isLeaf && (
                      <span className={`badge ${(progressData?.page || 0) >= (selectedActivity.target || 1) ? "badge-success" : "badge-ghost"}`}>
                        {Math.min(100, Math.round(((progressData?.page || 0) / (selectedActivity.target || 1)) * 100))}%
                      </span>
                    )}
                  </div>

                  {isLeaf && (
                    <div className="space-y-4 max-w-2xl">
                      <div className="card bg-base-100 shadow">
                        <div className="card-body p-4">
                          <h3 className="card-title text-sm"> Progress</h3>
                          <progress
                            className="progress progress-primary w-full h-3"
                            value={Math.min(100, Math.round(((progressData?.page || 0) / (selectedActivity.target || 1)) * 100))}
                            max="100"
                          />
                          <div className="flex flex-wrap justify-between text-sm gap-1">
                            <span>{progressData?.page || 0} / {selectedActivity.target || 1} {selectedActivity.unit}</span>
                            <span>{Math.min(100, Math.round(((progressData?.page || 0) / (selectedActivity.target || 1)) * 100))}%</span>
                          </div>
                        </div>
                      </div>
                      <div className="card bg-base-100 shadow">
                        <div className="card-body p-4">
                          <h3 className="card-title text-sm"> Update Progress</h3>
                          <div className="flex gap-2 mt-2">
                            <input
                              type="number"
                              className="input input-bordered input-sm w-full"
                              placeholder={`Target ${selectedActivity.target || 1}...`}
                              value={progressData?.page || ""}
                              onChange={(e) => updateProgress(selectedActivity.id, { page: parseInt(e.target.value) || 0 })}
                            />
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                const newVal = Math.min(selectedActivity.target || 1, (progressData?.page || 0) + 1);
                                updateProgress(selectedActivity.id, { page: newVal });
                              }}
                            >
                              +1
                            </button>
                          </div>
                          <input
                            type="text"
                            className="input input-bordered input-sm w-full mt-2"
                            placeholder="Catatan tambahan"
                            value={progressData?.note || ""}
                            onChange={(e) => updateProgress(selectedActivity.id, { note: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {hasChildren && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {selectedActivity.children.map((child) => (
                        <div
                          key={child.id}
                          className="card bg-base-100 shadow cursor-pointer hover:shadow-lg transition"
                          onClick={() => router.push(`/dashboard/${[...slug, child.id].join("/")}`)}
                        >
                          <div className="card-body p-4">
                            <h2 className="card-title text-base">{child.label}</h2>
                            {child.children && child.children.length > 0 ? (
                              <p className="text-sm text-base-content/50">{child.children.length} sub-aktivitas</p>
                            ) : (
                              <p className="text-sm text-base-content/50">Klik untuk detail</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {!selectedActivity && (
                <div className="text-center text-base-content/50 mt-20">
                  <p>Aktivitas tidak ditemukan</p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
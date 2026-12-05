// app/(viewer)/layout.js
// Layout publik khusus viewer. Sengaja terpisah dari (dashboard) supaya
// halaman viewer tidak memicu cek login Firebase sama sekali.
import { Brain } from "lucide-react";

export const metadata = {
  robots: { index: false, follow: false },
};

export default function ViewerLayout({ children }) {
  return (
    <div className="flex h-screen flex-col bg-base-200">
      <header className="border-b border-stone-200/70 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-stone-900 text-white shadow-sm">
              <Brain size={18} />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-stone-800">Self Management</h1>
              <p className="text-[11px] text-stone-400">Mode Viewer · Hanya lihat</p>
            </div>
          </div>
          <span className="badge badge-ghost badge-sm shrink-0 text-stone-500">Read-only</span>
        </div>
      </header>
      <main className="min-w-0 flex-1 overflow-y-auto p-3 sm:p-4 md:p-6">
        {children}
      </main>
    </div>
  );
}

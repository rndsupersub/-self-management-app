// app/(viewer)/layout.js
// Layout publik khusus viewer. Sengaja terpisah dari (dashboard) supaya
// halaman viewer tidak memicu cek login Firebase sama sekali.
export const metadata = {
  robots: { index: false, follow: false },
};

export default function ViewerLayout({ children }) {
  return (
    <div className="flex h-screen flex-col bg-[#f5f4f0]">
      <header className="border-b border-stone-200/70 bg-[#f5f4f0]/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3.5 sm:px-6 md:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <h1 className="truncate text-[15px] font-semibold tracking-[-0.02em] text-stone-900">
              Self Management
            </h1>
            <span className="hidden text-xs text-stone-400 sm:inline">Mode Viewer · Hanya lihat</span>
          </div>
          <span className="text-xs font-medium text-stone-400">Read-only</span>
        </div>
      </header>
      <main className="min-w-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 md:px-10 md:py-9">
        {children}
      </main>
    </div>
  );
}

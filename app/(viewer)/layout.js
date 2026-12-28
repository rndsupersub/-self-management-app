// app/(viewer)/layout.js
// Layout publik khusus viewer. Sengaja terpisah dari (dashboard) supaya
// halaman viewer tidak memicu cek login Firebase sama sekali.
export const metadata = {
  robots: { index: false, follow: false },
};

export default function ViewerLayout({ children }) {
  return (
    <div className="flex h-screen flex-col bg-[#f4f3ef]">
      <header className="border-b border-[#121826] bg-[#f4f3ef]">
        <div className="mx-auto flex h-[60px] max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 md:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-7 w-7 shrink-0 place-items-center bg-[#121826] font-display text-[15px] font-black leading-none text-white">
              SM
            </span>
            <h1 className="truncate font-display text-[20px] font-extrabold leading-none tracking-[0.01em] text-stone-900">
              SELF MANAGEMENT
            </h1>
            <span className="hidden text-[10px] font-bold uppercase tracking-[0.08em] text-stone-400 sm:inline">
              Viewer
            </span>
          </div>
          <a href="/login" className="text-[10px] font-bold text-stone-500 hover:text-stone-900">
            Ke halaman login →
          </a>
        </div>
      </header>
      <main className="mx-auto min-w-0 w-full max-w-6xl flex-1 overflow-y-auto px-4 py-6 sm:px-6 md:px-10 md:py-9">
        {children}
      </main>
    </div>
  );
}

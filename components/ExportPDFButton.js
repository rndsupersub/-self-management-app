// components/ExportPDFButton.js
"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, FileDown } from "lucide-react";
import {
  PILIHAN_ORIENTASI_CETAK,
  normalisasiPilihanOrientasi,
  tentukanOrientasiCetak,
} from "@/lib/orientasiCetak";

function areaButuhLebar(area) {
  if (!area) return false;
  const tandaLanskap = area.querySelector('[data-butuh-lanskap="true"]');
  if (tandaLanskap) return true;
  const tabelLebar = Array.from(area.querySelectorAll("table")).some((t) => {
    const rect = t.getBoundingClientRect();
    return rect.width >= 640 || t.scrollWidth > t.clientWidth + 24;
  });
  if (tabelLebar) return true;
  return Array.from(area.querySelectorAll('[class*="min-w-"], [style*="min-width"]')).some((el) => {
    const minW = parseFloat(getComputedStyle(el).minWidth);
    return Number.isFinite(minW) && minW >= 700;
  });
}

// Tombol ekspor PDF memakai cetak browser + print CSS: teks asli, A4,
// orientasi mengikuti pilihan pengguna atau lebar konten. Tidak ada header
// tambahan di PDF; yang tampil tetap isi halaman seperti sekarang.
export default function ExportPDFButton({
  targetId = "export-area",
  title = "Laporan",
  orientation = "auto",
  variant = "default",
}) {
  const pilihanAwal = normalisasiPilihanOrientasi(
    orientation === "portrait" ? "potret" : orientation === "landscape" ? "lanskap" : orientation
  );
  const [isExporting, setIsExporting] = useState(false);
  const [pesan, setPesan] = useState("");
  const [menuTerbuka, setMenuTerbuka] = useState(false);
  const [pilihan, setPilihan] = useState(pilihanAwal);
  const [butuhLebar, setButuhLebar] = useState(false);
  const [posisiMenu, setPosisiMenu] = useState(null);
  const wadahRef = useRef(null);
  const menuRef = useRef(null);

  const hitungPosisiMenu = () => {
    const tombol = wadahRef.current;
    if (!tombol) return;
    const rect = tombol.getBoundingClientRect();
    const lebar = Math.min(256, Math.max(190, window.innerWidth - 16));
    const kiri = Math.max(8, Math.min(rect.right - lebar, window.innerWidth - lebar - 8));
    const perkiraanTinggi = 244;
    const ruangBawah = window.innerHeight - rect.bottom;
    const bukaKeAtas = ruangBawah < perkiraanTinggi && rect.top > ruangBawah;
    const atas = bukaKeAtas
      ? Math.max(8, rect.top - perkiraanTinggi - 6)
      : rect.bottom + 6;
    setPosisiMenu({ left: kiri, top: atas, width: lebar });
  };

  useEffect(() => {
    if (!menuTerbuka) return;
    const tutupDiLuar = (e) => {
      const diTombol = wadahRef.current && wadahRef.current.contains(e.target);
      const diMenu = menuRef.current && menuRef.current.contains(e.target);
      if (!diTombol && !diMenu) setMenuTerbuka(false);
    };
    const tombolEscape = (e) => {
      if (e.key === "Escape") setMenuTerbuka(false);
    };
    const perbaruiPosisi = () => hitungPosisiMenu();
    document.addEventListener("mousedown", tutupDiLuar);
    document.addEventListener("keydown", tombolEscape);
    window.addEventListener("resize", perbaruiPosisi);
    window.addEventListener("scroll", perbaruiPosisi, true);
    return () => {
      document.removeEventListener("mousedown", tutupDiLuar);
      document.removeEventListener("keydown", tombolEscape);
      window.removeEventListener("resize", perbaruiPosisi);
      window.removeEventListener("scroll", perbaruiPosisi, true);
    };
  }, [menuTerbuka]);

  const bukaMenu = () => {
    if (isExporting) return;
    const berikut = !menuTerbuka;
    if (berikut) {
      const area = document.getElementById(targetId);
      setButuhLebar(area ? areaButuhLebar(area) : false);
      setPesan("");
      hitungPosisiMenu();
    }
    setMenuTerbuka(berikut);
  };

  const ekspor = async (pilihanOrientasi) => {
    setMenuTerbuka(false);
    if (isExporting) return;
    setIsExporting(true);
    setPesan("");

    const kelas = "cetak-landscape";
    let kelasDipasang = false;
    try {
      const area = document.getElementById(targetId);
      if (!area) {
        window.print();
        return;
      }

      const lebarKonten = areaButuhLebar(area);
      setButuhLebar(lebarKonten);
      const hasil = tentukanOrientasiCetak({
        pilihan: pilihanOrientasi,
        butuhLebar: lebarKonten,
      });
      if (!hasil.ok) {
        setPesan(hasil.pesan);
        return;
      }

      if (hasil.orientasi === "lanskap") {
        document.body.classList.add(kelas);
        kelasDipasang = true;
      } else {
        document.body.classList.remove(kelas);
      }

      const bersihkan = () => {
        document.body.classList.remove(kelas);
        setPesan("");
      };
      window.addEventListener("afterprint", bersihkan, { once: true });

      // Tunggu dua frame supaya @page dan kelas orientasi sudah dibaca browser.
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      );
      window.print();

      setPesan(
        `${title} siap. Di dialog cetak pilih Tujuan: Simpan sebagai PDF (${
          hasil.orientasi === "lanskap" ? "lanskap" : "potret"
        } A4).`
      );
      setTimeout(() => {
        document.body.classList.remove(kelas);
        setPesan("");
      }, 15000);
    } catch (err) {
      console.error("[export-pdf]", err);
      setPesan(`Gagal membuka dialog cetak: ${err?.message || "tidak diketahui"}.`);
      setTimeout(() => setPesan(""), 6000);
    } finally {
      if (!kelasDipasang) document.body.classList.remove(kelas);
      setIsExporting(false);
    }
  };

  return (
    <div ref={wadahRef} className="relative inline-flex flex-col items-end" data-html2canvas-ignore="true">
      <button
        type="button"
        onClick={bukaMenu}
        disabled={isExporting}
        aria-label="Export PDF"
        aria-haspopup="menu"
        aria-expanded={menuTerbuka}
        className={`btn btn-sm gap-1 ${
          variant === "light"
            ? "border-white/20 bg-white/10 text-stone-100 hover:bg-white/20"
            : "btn-outline text-gray-700 hover:bg-gray-100"
        }`}
        title="Export halaman ini ke PDF: teks asli, A4. Pilih orientasi, lalu pilih 'Simpan sebagai PDF' di dialog cetak."
      >
        {isExporting ? <span className="loading loading-spinner loading-xs" /> : <FileDown size={16} />}
        <span className="hidden md:inline">{isExporting ? "Menyiapkan..." : "Export PDF"}</span>
        <ChevronDown size={13} strokeWidth={2.2} aria-hidden="true" />
      </button>

      {menuTerbuka && posisiMenu && createPortal(
        <div
          ref={menuRef}
          role="menu"
          aria-label="Orientasi PDF"
          data-html2canvas-ignore="true"
          style={{ left: posisiMenu.left, top: posisiMenu.top, width: posisiMenu.width }}
          className="fixed z-[100] rounded-lg border border-stone-300 bg-white p-1.5 text-left text-gray-800 shadow-lg"
        >
          <p className="px-2 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-stone-400">
            Orientasi kertas
          </p>
          {PILIHAN_ORIENTASI_CETAK.map((opsi) => {
            const tidakCocok = opsi.id === "potret" && butuhLebar;
            const aktif = pilihan === opsi.id;
            return (
              <button
                key={opsi.id}
                type="button"
                role="menuitemradio"
                aria-checked={aktif}
                disabled={tidakCocok || isExporting}
                onClick={() => {
                  setPilihan(opsi.id);
                  ekspor(opsi.id);
                }}
                className={`flex w-full flex-col rounded-md px-2 py-1.5 text-left transition ${
                  aktif ? "bg-stone-100" : "hover:bg-stone-50"
                } disabled:cursor-not-allowed disabled:opacity-55`}
              >
                <span className={`text-xs font-semibold ${aktif ? "text-stone-900" : "text-stone-700"}`}>
                  {opsi.label}
                </span>
                <span className="mt-0.5 text-[10px] leading-snug text-stone-500">
                  {tidakCocok
                    ? "Tidak tersedia untuk konten ini — akan terpotong."
                    : opsi.keterangan}
                </span>
              </button>
            );
          })}
          {butuhLebar && (
            <p className="mt-1 border-t border-stone-200 px-2 pb-1 pt-1.5 text-[10px] leading-snug text-amber-700">
              Konten ini lebih lebar dari A4 potret. Pilih Otomatis atau Lanskap supaya tidak terpotong.
            </p>
          )}
        </div>,
        document.body
      )}

      {pesan && (
        <p
          className={`mt-1 max-w-[280px] rounded-lg border px-2 py-1 text-[10px] leading-tight ${
            pesan.startsWith("Gagal") || pesan.startsWith("Konten ini")
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-green-200 bg-green-50 text-green-700"
          }`}
        >
          {pesan}
        </p>
      )}
    </div>
  );
}

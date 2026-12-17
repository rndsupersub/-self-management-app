// components/ExportPDFButton.js
"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";

// Tombol ekspor PDF. Sekarang memakai fitur cetak browser + print CSS:
// hasil PDF berisi teks asli (tajam, bisa dicari/dipilih), bukan gambar.
// Di dialog cetak, user memilih "Simpan sebagai PDF".
//
// Orientasi otomatis: konten lebar (Time Schedule, tabel/grid lebar) dicetak
// A4 landscape; sisanya portrait. Slide tetap 1 slide = 1 halaman landscape
// lewat aturan print CSS.
export default function ExportPDFButton({
  targetId = "export-area",
  fileName = "laporan.pdf",
  title = "Laporan",
  orientation = "auto",
  variant = "default",
}) {
  const [isExporting, setIsExporting] = useState(false);
  const [pesan, setPesan] = useState("");

  const handleExport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setPesan("");

    try {
      const area = document.getElementById(targetId);
      if (!area) {
        window.print();
        return;
      }

      // Cari tandanya: elemen yang minta kertas lebar, tabel lebar, atau
      // konten dengan lebar minimum besar (mis. Gantt Time Schedule).
      const butuhLebar =
        orientation === "landscape" ||
        (orientation === "auto" &&
          Boolean(
            area.querySelector('[data-butuh-lanskap="true"]') ||
              Array.from(area.querySelectorAll("table")).some((t) => {
                const r = t.getBoundingClientRect();
                return r.width >= 640 || t.scrollWidth > t.clientWidth + 24;
              }) ||
              Array.from(area.querySelectorAll('[class*="min-w-"], [style*="min-width"]')).some((el) => {
                const minW = parseFloat(getComputedStyle(el).minWidth);
                return Number.isFinite(minW) && minW >= 700;
              })
          ));

      const kelas = "cetak-landscape";
      if (butuhLebar) document.body.classList.add(kelas);
      else document.body.classList.remove(kelas);

      // Bersihkan kelas orientasi setelah dialog cetak ditutup.
      const bersihkan = () => {
        document.body.classList.remove(kelas);
        setPesan("");
      };
      window.addEventListener("afterprint", bersihkan, { once: true });

      // Tunggu satu frame supaya aturan @page sudah terbaca browser.
      await new Promise((resolve) => requestAnimationFrame(() => resolve()));
      window.print();

      setPesan(
        `${fileName ? title : title} siap. Di dialog cetak pilih Tujuan: Simpan sebagai PDF.`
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
      setIsExporting(false);
    }
  };

  return (
    <div className="relative inline-flex flex-col items-end" data-html2canvas-ignore="true">
      <button
        type="button"
        onClick={handleExport}
        disabled={isExporting}
        className={`btn btn-sm gap-1 ${
          variant === "light"
            ? "border-white/20 bg-white/10 text-stone-100 hover:bg-white/20"
            : "btn-outline text-gray-700 hover:bg-gray-100"
        }`}
        title="Export halaman ini ke PDF: teks asli, A4, orientasi menyesuaikan isi. Pilih 'Simpan sebagai PDF' di dialog cetak."
      >
        {isExporting ? <span className="loading loading-spinner loading-xs" /> : <FileDown size={16} />}
        <span className="hidden md:inline">{isExporting ? "Menyiapkan..." : "Export PDF"}</span>
      </button>
      {pesan && (
        <p
          className={`mt-1 max-w-[260px] rounded-lg border px-2 py-1 text-[10px] leading-tight ${
            pesan.startsWith("Gagal")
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

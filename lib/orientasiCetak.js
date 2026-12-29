// lib/orientasiCetak.js
// Aturan orientasi PDF. Dipisah dari komponen supaya bisa diuji tanpa browser.

export const PILIHAN_ORIENTASI_CETAK = [
  { id: "otomatis", label: "Otomatis", keterangan: "Mengikuti lebar konten" },
  { id: "potret", label: "Potret A4", keterangan: "A4 tegak" },
  { id: "lanskap", label: "Lanskap A4", keterangan: "A4 melebar" },
];

export function normalisasiPilihanOrientasi(nilai) {
  return ["otomatis", "potret", "lanskap"].includes(nilai) ? nilai : "otomatis";
}

// "butuhLebar" berasal dari ukuran konten/penanda Time Schedule. Pilihan
// potret ditolak untuk konten lebar supaya isi tidak terpotong.
export function tentukanOrientasiCetak({ pilihan = "otomatis", butuhLebar = false } = {}) {
  const pilih = normalisasiPilihanOrientasi(pilihan);
  if (pilih === "potret") {
    if (butuhLebar) {
      return {
        ok: false,
        orientasi: "potret",
        pesan: "Konten ini lebih lebar dari A4 potret. Pilih Otomatis atau Lanskap supaya tidak terpotong.",
      };
    }
    return { ok: true, orientasi: "potret" };
  }
  if (pilih === "lanskap") return { ok: true, orientasi: "lanskap" };
  return { ok: true, orientasi: butuhLebar ? "lanskap" : "potret" };
}

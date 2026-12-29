# Orientasi Export PDF

Export PDF tetap memakai cetak browser: teks asli, bukan tangkapan layar.
Tidak ada kepala atau footer tambahan di PDF; yang dicetak tetap isi halaman.

## Pilihan orientasi

Tombol Export PDF membuka pilihan kecil di layar:

- **Otomatis** — lanskap bila konten butuh lebar (Time Schedule, tabel lebar,
  elemen dengan lebar minimum besar), selain itu potret.
- **Potret A4** — hanya tersedia bila konten muat di A4 potret.
- **Lanskap A4** — selalu memakai A4 lanskap.

Pilihan berlaku untuk ekspor itu. Pilihan sebelumnya tidak mengubah tampilan
layar.

## Pengaman konten lebar

- Time Schedule diberi penanda `data-butuh-lanskap="true"` dan
  `data-cetak-timeschedule="true"` tanpa mengubah tampilannya.
- Bila konten butuh lebar, pilihan **Potret** dinonaktifkan dan dijelaskan.
  Tujuannya agar kolom tanggal Time Schedule atau tabel lebar tidak terpotong.
- Semua area ekspor memakai penanda `data-cetak-area="true"`.
- Aturan `body.cetak-landscape [data-cetak-area="true"] { page: lanskap; }`
  berlaku untuk semua area, bukan hanya dua ID lama.

Logika pilihan ada di `lib/orientasiCetak.js` dan diuji tanpa browser.

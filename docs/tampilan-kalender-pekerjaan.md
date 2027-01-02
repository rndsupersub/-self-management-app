# Tampilan Kalender Pekerjaan

## Filter status

Baris filter Kalender Pekerjaan punya pilihan status:

- **Semua**
- **Belum selesai** — semua kegiatan yang belum bertanda `selesai`, termasuk
  yang sedang berjalan atau sudah lewat tanggal.
- **Selesai**

Jumlah di setiap pilihan mengikuti filter lain yang sedang aktif. Status ikut
disimpan bila pengguna menyimpan kombinasi filter. Filter berlaku untuk
kalender, Time Schedule, Semua Kegiatan, dan Ringkasan di Bawah Jadwal.
Tombol mata tetap terpisah: fungsinya menentukan isi yang ikut ke PDF.

## Semua Kegiatan

- Panel `Semua Kegiatan (jumlah)` bisa dibuka dan ditutup.
- Keadaan buka/tutup disimpan di browser per brand.
- Saat terbuka, tiap kegiatan hanya menampilkan judul, tanggal, status, dan
  penanda bentrok. Klik baris untuk membuka rincian: kategori, pembayaran,
  prioritas, sumber, serta tombol edit, hapus, dan buka detail.
- Di layar lebar daftar memakai dua kolom; di layar kecil satu kolom.
- Panel ini tetap tidak ikut dicetak ke PDF.

## Ringkasan di Bawah Jadwal

- Tiap kegiatan ringkas menampilkan judul, tanggal, dan status.
- Klik baris untuk melihat vendor, badge pembayaran, dan saran vendor.
- Di layar lebar dan saat dicetak, daftar memakai dua kolom.
- Saat dicetak, tampilan mengikuti keadaan di layar: rincian yang sedang
  dilipat tidak ikut, sedangkan rincian yang sedang dibuka ikut tercetak.
- Judul `Ringkasan di Bawah Jadwal` ikut tercetak, tetapi tombol
  sembunyikan/tampilkan tetap tidak ikut dicetak.

## Urutan tanggal

`lib/urutKegiatan.js` menjadi satu-satunya aturan urutan daftar:

1. tanggal mulai paling awal;
2. bila sama, tanggal selesai paling awal;
3. bila sama, judul;
4. kegiatan tanpa tanggal di akhir.

Urutan ini dipakai sebelum kalender, grafik Time Schedule, Ringkasan di Bawah
Jadwal, dan Semua Kegiatan dirender. Kegiatan yang baru dimasukkan dengan
tanggal kemarin langsung masuk ke posisi tanggalnya.

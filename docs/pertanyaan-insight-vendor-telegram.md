# Pertanyaan Insight Vendor di Telegram

Insight kunjungan vendor berbeda dari daftar kegiatan Time Schedule.

- **Kegiatan** berasal dari kegiatan proyek: judul, tanggal mulai–selesai,
  vendor/PIC, status selesai.
- **Insight kunjungan** berasal dari riwayat kunjungan vendor di halaman
  Evaluasi Vendor. Satu kegiatan bisa dikunjungi berkali-kali.

## Sumber dan cara hitung

Bot membaca `vendorList[].logKunjungan` sesuai brand/peran, menyaring tanggal
kunjungan dengan pembaca waktu bersama (`lib/telegramWaktu.js`), lalu
menganalisisnya dengan `analisisKunjunganVendor` dari `lib/evaluasiData.js` —
fungsi yang sama dengan halaman Evaluasi Vendor. Data tidak diubah.

Jawaban memuat:

- total kunjungan;
- jumlah On Track, Delay, Selesai, dan Belum diisi;
- penilaian Layak, Tidak layak, dan Belum dinilai;
- kesimpulan dan saran dari analisis website;
- bila ditanya `delay`, daftar kunjungan delay beserta catatannya.

## Pertanyaan yang dikenali

- `insight vendor pawsteel desember 2026`
- `pawsteel delay berapa kali bulan ini`
- `performa pawsteel bulan ini`
- `kunjungan pawsteel desember`

Pertanyaan yang tegas memilih salah satu sumber:

- `insight vendor ...` → hanya insight kunjungan;
- `kegiatan ...` → hanya Time Schedule;
- `vendor X bulan ini ngapain aja` → dua bagian terpisah: insight kunjungan
  lebih dulu, lalu kegiatan Time Schedule, karena kalimatnya bisa berarti
  keduanya.

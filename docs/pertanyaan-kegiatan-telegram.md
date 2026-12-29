# Pertanyaan Kegiatan di Telegram

Bot proyek Supersub dan Velqo menjawab pertanyaan kegiatan memakai pembaca
waktu yang sama dengan pertanyaan pembayaran (`lib/telegramWaktu.js`).

## Yang dibaca

- **Waktu:** dari `lib/telegramWaktu.js`, mengikuti tanggal pertanyaan (WIB),
  bukan tanggal contoh. `bulan ini`, `bulan depan`, `bulan lalu`, nama bulan,
  `tahun 2026`, `tahun depan`, `tahun lalu`, dan seterusnya.
- **Vendor/PIC:** nama vendor/PIC dari data kegiatan di website, boleh sebagian
  dan tanpa peduli huruf besar/kecil. `pawsteel` cocok ke `Pawsteel RYO`.
  Label mode internal seperti "Belum ada yang mengerjakan" atau "Produksi
  sendiri" bukan nama vendor.
- **Status:** `belum selesai`, `sudah selesai`, `lewat tanggal`, `sedang
  berjalan`, atau `belum mulai`.
- **Bentuk:** daftar kegiatan. Batas daftar 10 kegiatan per balasan.

Kalau tidak ada waktu yang disebut, pertanyaan berpenyaring vendor/status
mencakup semua waktu. Kalau waktu disebut, kegiatan yang beririsan dengan
rentang itu yang ditampilkan.

## Contoh yang harus benar

- `vendor pawsteel bulan ini ngapain aja`
- `pawsteel desember yang belum selesai apa aja`
- `kegiatan pawsteel tahun depan`
- `kegiatan bulan desember yang belum selesai`
- `yang sudah selesai di tahun 2026`

Pertanyaan yang menyebut vendor atau status tidak boleh jatuh ke ringkasan
semua kegiatan hanya karena ada kata `bulan ini`. Pertanyaan detail seperti
`berapa hari lagi ...` tetap memakai jalur detail.

Pertanyaan follow up vendor (`vendor yang belum dikunjungi`) tetap memakai
jalur reminder kunjungan vendor; nama vendor yang disebut ikut menyaring
reminder tersebut.

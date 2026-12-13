# Daftar Ide Lanjutan

Status: **ide saja, belum dikerjakan.** Jangan di-push atau dikerjakan tanpa
perintah dari bos.

## Ide baru (13 Des 2026)

### 1. Laporan Telegram 17:30 dengan penjelasan tiap poin

Rekap kerja 17:30 WIB (Supersub, Velqo) saat ini hanya berisi daftar kegiatan.
Ide: setiap laporan harian diawali ringkasan singkat, lalu tiap poin dijelaskan
dengan bahasa manusia, bukan hanya daftar.

Contoh bentuk yang diinginkan:

```
RINGKASAN HARI INI
3 kegiatan jalan, 1 selesai, 2 belum.

1. Controlling produksi
   Poin 1 ini gini, bos: ...
```

Catatan:
- Harus adaptif untuk brand/PT baru, bukan teks tetap untuk Supersub/Velqo saja.
- Penjelasan diambil dari data kegiatan yang ada (status, tanggal, PIC, vendor).
- Belum dikerjakan.

## Ide sebelumnya (belum dikerjakan)

Urut dari yang paling penting.

### Keandalan
1. Migrasi transaksi lama yang `walletId`-nya masih kosong.
2. Papan status bot: tampilkan bot mana yang webhook-nya hidup.
3. Alarm kalau cron reminder mati (tidak ada panggilan masuk).
4. Kirim ulang otomatis kalau Telegram menolak pesan.
5. Tombol "Tes Kirim" di web untuk tiap bot.

### Bot Telegram
6. Mode `/libur`: matikan reminder untuk tanggal tertentu.
7. Rekap malam untuk bot Daily (selain rekap kerja 17:30).
8. Peringatan budget dari bot.
9. Cek bentrok jadwal pribadi dari bot.
10. `/undo` untuk aksi terakhir.
11. Ringkasan keuangan lewat bot.
12. Input beberapa transaksi sekaligus.
13. Cari lintas data (jadwal, transaksi, kegiatan) dalam satu perintah.

### Web
14. Tambah bot brand baru langsung dari web.
15. PWA (bisa dibuka seperti aplikasi HP).
16. Kalender gabungan semua kegiatan.
17. Pencarian global.
18. Ekspor CSV / ICS.
19. Backup JSON yang bisa diunduh.

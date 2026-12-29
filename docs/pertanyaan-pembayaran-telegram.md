# Pertanyaan Pembayaran di Telegram

Dokumen ini melengkapi aturan bertanya pembayaran vendor di bot Telegram.

## Tiga lapis yang dibaca

1. **Niat** — pesan berisi `pembayaran`, `pelunasan`, `down payment`, `DP`,
   `cicilan`, `tagihan`, atau `bayar`, dan punya penanda waktu/daftar/filter.
2. **Waktu** — satu bulan atau beberapa bulan.
3. **Status** — semua (tanpa filter), belum dibayar, atau sudah dibayar.

Pertanyaan spesifik seperti "pembayaran handgrips berapa hari lagi?" tetap
masuk penanganan detail, bukan rekap.

## Waktu yang dikenali

- `hari ini`, `besok`, `minggu ini`, `seminggu`
- `bulan ini`, `bulan depan`, `bulan lalu`
- `tahun ini`, `tahun depan`, `tahun lalu`, `triwulan`, `semester`
- nama bulan, singkatan, dan salah ketik ringan: `Desember`, `desmber`,
  `Januari`, `january`, `Des`, `Jan`
- bulan + tahun: `Januari 2027`, `Desember 2026`
- beberapa bulan: `Desember dan Januari`, `Desember–Januari`
- rentang: `Januari sampai Maret`, `Januari–Maret`
- bulan bernomor: `bulan 12`, `bulan 1`
- rentang maju: `3 bulan ke depan`

Aturan tahun bila tidak disebut:

- nama bulan = kemunculan berikutnya. `Januari` yang ditanya pada Desember 2026
  berarti Januari 2027.
- urutan bulan yang melewati Desember (mis. `Desember dan Januari`) otomatis
  menaikkan tahun untuk bulan berikutnya.
- `tahun lalu` / `tahun depan` menggeser tahun; tahun empat digit selalu menang.

Ejaan yang dirapikan sebelum dibaca: `dibulan` → `di bulan`, `bln` → `bulan`.

## Filter status

- `belum dibayar`, `belum lunas`, `masih harus dibayar`, `kurang bayar`,
  `sisa bayar`, `tunggakan`, `outstanding` → hanya jadwal yang belum lunas.
- `sudah dibayar`, `sudah lunas`, `lunas` → hanya jadwal yang sudah lunas.
- Selain itu → semua jadwal di periode tersebut.

Yang dihitung adalah **tanggal rencana pembayaran** (DP/pelunasan), bukan
tanggal mulai–selesai kegiatan. Kegiatan lama tanpa rencana pembayaran hanya
ikut di tampilan "semua" karena status lunasnya tidak bisa dipastikan.

## Bentuk jawaban

- Bila beberapa bulan diminta, jawaban dibagi per bulan, misalnya
  `Desember 2026` lalu `Januari 2027`, masing-masing dengan daftar dan total
  sisa yang belum dibayar.
- Bila tidak ada jadwal di bulan yang diminta, jawab dengan
  "Belum ada jadwal pembayaran [bulan] bos." Jangan jatuh ke daftar kegiatan
  biasa.
- Batas daftar tetap 10 pembayaran per balasan; sisanya disebut sebagai
  "…dan N pembayaran lain".

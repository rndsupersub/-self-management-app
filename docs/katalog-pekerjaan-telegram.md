# Katalog Data Pekerjaan untuk Bot Telegram

Semua sumber data Pekerjaan non-Time-Schedule dibaca ke bentuk item yang sama
di `lib/telegramPekerjaan.js`. Setelah itu pertanyaan disaring dengan pembaca
waktu bersama, nama sumber, status, dan kata pencarian.

## Sumber yang dibaca

- **Laporan** — laporan harian, mingguan, dan bulanan dari `laporanData`.
- **Evaluasi** — evaluasi pekerjaan dari `evaluasiData` dan evaluasi vendor
  tersimpan di `vendorList[].evaluasi`.
- **Dump Ideas** — judul, isi catatan, mindmap, slide, dan papan.
- **Buku Proyek** — judul, ringkasan, bab, dan checklist.
- **Vendor** — profil, kontak, alamat, catatan, dan penawaran.
- **Insight Vendor** — insight kunjungan yang dihitung dari `logKunjungan`
  (jalur khusus) dan insight yang pernah disimpan di `insightData`.
- **Tab peran dan tab buatan pengguna** — tab aktif berbentuk daftar (baris
  dan kolom), catatan, dan papan (kartu) dari `tabData`.
- **Time Schedule dan pembayaran** — jalur khusus yang sudah ada sebelumnya.

Data tidak diubah. Peran brand juga mengikuti aturan bot: Supersub/Velqo hanya
membaca brand masing-masing.

## Cara menyaring

- **Waktu** memakai `lib/telegramWaktu.js`: `bulan ini`, nama bulan,
  `tahun 2026`, `tahun depan`, rentang, dan seterusnya.
- Untuk sumber berpenanda waktu, item ditampilkan bila tanggal/periodenya
  beririsan dengan rentang pertanyaan. Item tanpa tanggal tidak ditampilkan
  bila waktu disebut.
- **Status** dipakai bila sumbernya punya kolom status, misalnya tab atau buku:
  `belum selesai`, `selesai`, `lewat tanggal`. Bila sumber tidak punya status,
  saringan status diabaikan.
- **Kata pencarian** diambil dari pertanyaan setelah membuang kata waktu,
  nama sumber, dan kata tanya umum. Semua kata pencarian harus ditemukan di
  judul atau isi item.
- Bulan/tahun tanpa tahun mengikuti aturan pembaca waktu bersama.

## Contoh

- `laporan desember 2026`
- `evaluasi desember 2026`
- `ide tentang kemasan`
- `buku proyek yang selesai`
- `work order yang belum selesai bulan ini`
- `catatan gudang desember`
- `kontak pawsteel`
- `riwayat insight desember`
- `kemasan` → mencari di semua sumber katalog bila tidak menyebut sumber.

Untuk pertanyaan sumber yang tidak punya data pada periode itu, bot menjawab
"Tidak ada data [sumber] · [waktu] bos." Tidak kembali ke ringkasan kegiatan.

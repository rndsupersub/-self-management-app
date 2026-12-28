# Aturan Tampilan Website

Aturan ini berlaku untuk semua user (baru maupun lama) dan dipakai sebagai
template tampilan website. Sumber utama aturan: `app/globals.css`.

## 1. Warna — Cobalt

Arah visual: editorial yang tenang. Latar kertas, tinta pekat, satu aksen biru
Cobalt, kartu datar. Hierarki dibuat lewat tipografi dan ruang kosong, bukan
kotak dan border.

| Peran | Nilai |
| --- | --- |
| Latar halaman | `#f4f3ef` |
| Latar kartu | `#ffffff` |
| Latar lembut | `#fbfaf7` |
| Garis tepi | `#d2d5db` |
| Garis tegas | `#b9c0cc` |
| Teks utama (tinta) | `#121826` |
| Teks kedua | `#3d4658` |
| Teks bantu | `#6f7580` |
| Aksen Cobalt | `#2f5bff` |
| Aksen Cobalt gelap (hover) | `#2347d4` |
| Aksen Cobalt lembut | `#a9baff` |

Aksen Cobalt dipakai hemat: hanya untuk menu aktif, tombol utama, tab aktif,
dan angka kunci. Warna latar kertas dan tinta mendominasi tampilan.

### Warna status

Warna status tetap seperti sebelumnya — hanya untuk arti, bukan hiasan:

| Status | Token | Nilai utama | Teks | Latar | Garis |
| --- | --- | --- | --- | --- | --- |
| Berhasil | `--status-berhasil` | `#3f8f5f` | `#2f6f49` | `rgba(63, 143, 95, 0.09)` | `rgba(63, 143, 95, 0.24)` |
| Peringatan | `--status-peringatan` | `#b7791f` | `#8a5a12` | `rgba(183, 121, 31, 0.09)` | `rgba(183, 121, 31, 0.24)` |
| Bahaya | `--status-bahaya` | `#b3423a` | `#99352e` | `rgba(179, 66, 58, 0.08)` | `rgba(179, 66, 58, 0.24)` |
| Info | `--status-info` | `#4f6b8a` | `#3f5873` | `rgba(79, 107, 138, 0.09)` | `rgba(79, 107, 138, 0.24)` |

Kelas siap pakai: `.status-berhasil`, `.status-peringatan`, `.status-bahaya`,
`.status-info`, `.status-netral`. Warna pastel Tailwind lama (green, emerald,
red, rose, amber, yellow, orange, blue, indigo) diarahkan otomatis ke token
yang sama di `globals.css`.

Grafik **Tren Keuangan** tetap memakai grafik garis seperti yang sudah ada:
hijau untuk pemasukan, merah untuk pengeluaran/sedekah. Itu warna data, bukan
aksen kedua.

## 2. Tipografi

- **Barlow Condensed** untuk judul halaman (h1, h2 bagian), menu utama, dan
  angka kunci.
- **Plus Jakarta Sans** untuk semua isi, label, tabel, dan tombol.

| Peran | Ukuran | Berat |
| --- | --- | --- |
| Judul halaman | 44–56 px | 800–900 |
| Judul bagian | 28–31 px | 800 |
| Judul kartu | 15–16 px | 600 |
| Isi | 15 px | 400–500 |
| Teks bantu | 13 px | 400–500 |
| Label kecil | 12 px | 600–800 |

Jarak baris 1.5–1.6 untuk isi. Judul multi-baris minimal 0.86–0.9. Teks penting
tidak dipotong "...". Tombol memakai huruf kapital kecil dengan jarak huruf.

## 3. Skala bayangan

| Tingkat | Pemakaian | Nilai |
| --- | --- | --- |
| 1 | isi kartu, tabel, input | `none` |
| 2 | kartu hover/aktif | `none` |
| 3 | modal, menu dropdown, toast | `0 16px 48px rgba(18, 24, 38, 0.16)` |

Kartu datar. Bayangan hanya untuk lapisan yang mengambang di atas halaman.

## 4. Skala sudut bulat

Hampir siku: 0 px untuk tombol dan input, 2 px untuk kartu, badge, dan panel.
Garis pemisah memakai 1 px; tidak ada kartu di dalam kartu tanpa alasan.
Token: `--radius-1` sampai `--radius-6`, `--radius-kartu`, `--radius-tombol`,
`--radius-input`, `--radius-modal`.

## 5. Gradasi

Tidak dipakai. `--gradasi-lembut` dan `--gradasi-utama` bernilai `none`.

## 6. Jarak

Skala: 4, 8, 12, 16, 24, 32, 48, 64. Jarak antargrup 16, antarkartu 12–16,
antarseksi 24–32, tepi halaman 16 (HP) dan 24–32 (layar besar). Jarak judul ke
deskripsi minimal 24, deskripsi ke aksi berikutnya 24–32.

## 7. Efek dan foto

Setiap efek harus punya alasan. Satu aksi utama per tampilan. Ikon satu gaya
(lucide), ukuran 14–18, warna mengikuti teks. Animasi 120–160 ms.

Foto hitam-putih cukup satu untuk Beranda dan Login (`public/meja-kerja.jpg`).
Tidak ada foto dekoratif di halaman kerja lain.

Emoji tidak dipakai di tombol dan judul. Label data lama yang masih memuat
emoji dirapikan otomatis saat tampil (`lib/teks.js`).

## 8. Peran pengguna baru

Saat pertama masuk, pengguna selain pemilik memilih peran (profesional,
teknisi, akuntansi, pelajar, organisasi, lainnya, dan peran lain di
`lib/peranPengguna.js`). Peran hanya mengatur menu bawaan yang tampil di awal.
Semua menu tetap bisa diubah lewat Kelola Menu. Wirausaha tidak ada di peran
Pekerjaan karena usaha sendiri memakai fitur Bisnis.

Peran bisa diganti kapan saja lewat Kelola Menu, tab **Peran**. Menu yang sudah
diubah manual (ganti nama, sembunyikan, atau menu custom) tidak tertimpa.
Perubahan manual dicatat di field `menusManual` pada dokumen pengguna.

# Aturan Tampilan Website

Aturan ini berlaku untuk semua user (baru maupun lama) dan dipakai sebagai
template tampilan website. Sumber utama aturan: `app/globals.css`.

## 1. Warna

Arah visual: editorial calm. Latar kertas hangat, tinta pekat, kartu datar.
Hierarki dibuat lewat tipografi dan ruang kosong, bukan kotak dan border.

| Peran | Nilai |
| --- | --- |
| Latar halaman | `#f5f4f0` |
| Latar kartu | `#ffffff` |
| Latar lembut | `#faf9f6` |
| Garis tepi | `rgba(28, 25, 23, 0.09)` |
| Garis tegas | `rgba(28, 25, 23, 0.18)` |
| Teks utama | `#1c1917` |
| Teks kedua | `#57534e` |
| Teks bantu | `#857f77` (jangan lebih muda untuk teks penting) |

### Warna status

Satu set token untuk semua halaman. Warna hanya untuk arti, dengan latar
tipis dan teks gelap yang tenang:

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

## 2. Skala bayangan

| Tingkat | Pemakaian | Nilai |
| --- | --- | --- |
| 1 | isi kartu, tabel, input | `none` |
| 2 | kartu hover/aktif | `none` |
| 3 | modal, menu dropdown, toast | `0 16px 48px rgba(28, 25, 23, 0.14)` |

Kartu datar. Bayangan hanya untuk lapisan yang mengambang di atas halaman.

## 3. Skala sudut bulat

4px (penanda kecil) · 8px (input) · 10px (kartu) · 12px (modal) · 16px (panel
besar) · 999px (badge bulat, avatar). Token: `--radius-1` sampai `--radius-6`,
`--radius-kartu`, `--radius-tombol`, `--radius-input`, `--radius-modal`.

## 4. Gradasi

Tidak dipakai. `--gradasi-lembut` dan `--gradasi-utama` bernilai `none`.

## 5. Jarak

Kelipatan 4: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
Jarak antargrup 16, antarkartu 12–16, antarseksi 24–32, tepi halaman 16 (HP)
dan 24–32 (layar besar).

## 6. Tipografi

Font: Plus Jakarta Sans.

| Peran | Ukuran | Berat |
| --- | --- | --- |
| Judul halaman | 24–30px | 600–700 |
| Judul bagian | 18–20px | 700 |
| Judul kartu | 15–16px | 600 |
| Isi | 15px | 400–500 |
| Teks bantu | 13px | 400–500 |
| Label kecil | 12px | 600 |

Jarak baris 1.6 untuk isi, 1.05–1.2 untuk judul. Teks penting tidak dipotong "...".

## 7. Efek

Setiap efek harus punya alasan. Satu aksi utama per tampilan. Ikon satu gaya
(lucide), ukuran 14–18, warna mengikuti teks. Animasi 120–160 ms.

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

# Aturan Tampilan Website

Aturan ini berlaku untuk semua user (baru maupun lama) dan dipakai sebagai
template tampilan website. Sumber utama aturan: `app/globals.css`.

## 1. Warna

| Peran | Nilai |
| --- | --- |
| Latar halaman | `#f6f5f2` |
| Latar kartu | `#ffffff` |
| Latar lembut | `#fafaf9` |
| Garis tepi | `#e7e5e4` |
| Garis tegas | `#d6d3d1` |
| Teks utama | `#292524` |
| Teks kedua | `#57534e` |
| Teks bantu | `#78716c` (jangan lebih muda untuk teks penting) |

Status: berhasil hijau tenang `#3f8f5f`, peringatan `#b7791f`, bahaya `#b3423a`,
info `#4f6b8a`. Maksimal satu warna aksen per halaman. Warna hanya untuk arti.

## 2. Skala bayangan

| Tingkat | Pemakaian | Nilai |
| --- | --- | --- |
| 0 | isi kartu, tabel, input | `none` |
| 1 | kartu biasa | `0 1px 2px rgba(28,25,23,0.04)` |
| 2 | kartu hover/aktif | `0 4px 12px rgba(28,25,23,0.08)` |
| 3 | modal, menu dropdown, toast | `0 12px 32px rgba(28,25,23,0.16)` |

Satu kartu cukup satu tingkat bayangan. Tombol utama memakai warna, bukan bayangan.

## 3. Skala sudut bulat

4px (penanda kecil) · 8px (tombol kecil, input kecil, tab) · 10px (tombol, input,
select) · 14px (kartu) · 16px (panel besar, modal) · 999px (badge bulat, avatar).

## 4. Gradasi

Hanya dua warna berdekatan, arah 135 derajat. Dipakai untuk latar lembut, kartu
utama, dan tombol utama. Tidak untuk teks, tabel, atau isi panjang.

Token: `--gradasi-lembut` dan `--gradasi-utama` (kelas `.gradasi-lembut` dan
`.gradasi-utama`).

## 5. Jarak

Kelipatan 4: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
Jarak antargrup 16, antarkartu 12–16, antarseksi 24–32, tepi halaman 16 (HP)
dan 24–32 (layar besar).

## 6. Tipografi

Font: Plus Jakarta Sans.

| Peran | Ukuran | Berat |
| --- | --- | --- |
| Judul halaman | 24px | 700 |
| Judul bagian | 18–20px | 700 |
| Judul kartu | 15–16px | 600 |
| Isi | 14px | 400–500 |
| Teks bantu | 12–13px | 400–500 |
| Label kecil | 11–12px | 600 |

Jarak baris 1.5 untuk isi, 1.2 untuk judul. Teks penting tidak dipotong "..." .

## 7. Efek

Setiap efek harus punya alasan. Satu aksi utama per tampilan. Ikon satu gaya
(lucide), ukuran 14–18, warna mengikuti teks. Animasi 120–160 ms.

Emoji tidak dipakai di tombol dan judul. Label data lama yang masih memuat
emoji dirapikan otomatis saat tampil (`lib/teks.js`).

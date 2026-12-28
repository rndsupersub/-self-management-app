# Rencana Keuangan

Rencana adalah bacaan opsional di atas data Keuangan yang sudah ada. Ini bukan
jenis dompet baru, bukan jenis transaksi baru, dan bukan fitur khusus utang.

## Bentuk data

Field berikut boleh tidak ada pada data lama. Kalau tidak ada, semua perilaku
lama tetap berjalan.

| Tempat | Field | Arti |
| --- | --- | --- |
| `keuanganDompet` tipe `spending` | `targetTotal` | Total yang mau dicapai atau dibayar. Kosong atau 0 berarti tanpa total, misalnya Service Motor. |
| `keuanganDompet` tipe `spending` | `rencanaMulai` | Tanggal mulai menghitung pembayaran. Kosong berarti semua transaksi dompet itu dihitung. |
| `keuanganDompet` tipe `spending` | `rencanaTenggat` | Tanggal tenggat opsional. |
| `keuanganGoals` | `tenggat` | Tanggal tenggat opsional untuk target tabungan. |

Kewajiban per periode tidak mendapat field baru: tetap memakai `budget` dan
`periode` dompet. Total target tabungan tidak mendapat field baru: tetap memakai
`target` goal.

## Perhitungan

- Total dibayar dompet Rencana = semua transaksi `keluar` dengan `walletId`
  dompet itu + semua `pakai_tabungan` dengan `dompetKeluar` dompet itu, mulai
  dari `rencanaMulai` sampai hari ini. Tidak ada transaksi yang dibuat atau
  dipindahkan oleh Rencana.
- Persentase total = total dibayar / `targetTotal`, dibatasi 0–100 untuk bar.
- Sisa total = max(`targetTotal` − total dibayar, 0).
- Pemakaian periode berjalan tetap mengikuti `hitungProgressWallet` yang sudah
  ada. Kalau melebihi budget, tampil "lewat Rp…" untuk periode itu; kewajiban
  periode berikutnya tidak diubah.
- Untuk goal bertenggat: sisa bulan dihitung dengan bulan kalender; saran
  tabungan per bulan = ceil(sisa dana / sisa bulan).
- Rencana tidak mengubah Health Score, status dompet, saldo, atau laporan lama.

## Aturan tampilan

- Ringkasan Rencana tampil di Dashboard Keuangan dan Ringkasan Keuangan Beranda.
- Kalau belum ada dompet dengan `targetTotal > 0` atau goal dengan `tenggat`,
  bagian Rencana tidak ditampilkan.
- Tanggal Rencana ditampilkan lengkap dengan tahun.

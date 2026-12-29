# Gaya Pesan Telegram

Aturan ini berlaku untuk semua bot: **Self Management, Daily Reminder,
Supersub, dan Velqo**. Yang disamakan adalah gaya penulisan; isi, tugas, dan
data tiap bot tetap berbeda.

## Aturan

- Bahasa manusiawi dan kalimat biasa.
- Label menyebut fungsi nyata.
- Tidak ada emoji hiasan di pesan, tombol, jawaban callback, atau deskripsi
  menu perintah. Termasuk emoji kategori seperti 🏃 atau 📚.
- Status ditulis dengan kata: `Sudah dibayar`, `Belum dibayar`, `Lunas`,
  `Selesai`, `Besok`, `Lewat jatuh tempo`, dan sebagainya.
- Huruf tebal hanya untuk judul dan angka penting.
- Susunan pesan mudah dibaca: judul, isi, status, tindakan.
- Nama bot dan avatar tetap menjadi identitas bot.

## Tempat aturan dipasang

Pembersihan dilakukan di lapisan kirim `lib/telegramData.js`, yaitu pada:

- kirim pesan;
- kirim pesan dengan tombol;
- edit pesan;
- jawaban callback;
- deskripsi menu perintah.

Dengan begitu semua bot dan semua jalur pengiriman ikut, tanpa harus menyalin
aturan ke tiap file. Data yang tersimpan tidak diubah; hanya teks yang tampil
di Telegram yang dibersihkan dari emoji.

Tanda baca biasa seperti `•`, `·`, `–`, dan `Rp` tetap dipakai. Data pengguna
tidak diubah.

# Santun Basa

Penerjemah bahasa Jawa untuk ragam ngoko, krama, dan krama inggil, dengan backend Google Apps Script yang membaca kamus dari Google Spreadsheet.

## Isi repo

- `Kode.gs` — backend Google Apps Script: endpoint terjemahan (mendukung frasa majemuk, mempertahankan tanda baca dan huruf kapital awal), leaderboard mini game tebak aksara, dan cache kamus.
- `Kamus.xlsx` dan tema tampilan menyusul, ditambahkan sendiri oleh pemilik.

## Cara memakai backend

1. Siapkan Google Spreadsheet dengan sheet bernama `Kamus`. Baris pertama adalah header bahasa: `id`, `ngoko`, `krama`, `inggil`. Setiap baris berikutnya berisi padanan kata/frasa antarragam.
2. Buka [script.google.com](https://script.google.com), buat proyek baru, lalu salin isi `Kode.gs` ke editor.
3. Ganti nilai `SPREADSHEET_ID` di baris atas `Kode.gs` dengan ID Spreadsheet Anda sendiri. (Jika script dibuat terikat/bound dari dalam Spreadsheet, ID ini tidak terpakai.)
4. Deploy sebagai Web App (Deploy → New deployment → Web app), lalu panggil URL-nya dengan parameter:
   - Terjemahan: `?text=saya mau pergi&source=id&target=krama`
   - Leaderboard: `?action=getLeaderboard`
   - Kirim skor: `?action=submitScore&nama=...&skor=...` (atau POST JSON `{"nama": "...", "skor": 0}`)
5. Setelah mengubah isi kamus di Spreadsheet, jalankan fungsi `clearTranslationCache()` dari editor Apps Script agar cache terjemahan diperbarui.

## Catatan

Repo ini diterbitkan tanpa lisensi; hak cipta tetap pada pemilik.

# Dashboard Admin Desa Kunjorowesi

## Menjalankan secara lokal

Gunakan Node.js LTS (versi 22 atau lebih baru). Jika baru memasang Node.js saat VS Code terbuka, buka ulang VS Code agar terminal mengenali perintah `node` dan `npm`.

Di PowerShell, dari folder proyek:

```powershell
npm install
npm run admin:create
npm start
```

Perintah `admin:create` meminta nama pengguna dan kata sandi secara tersembunyi di terminal. Kata sandi minimal 12 karakter dan disimpan sebagai hash, bukan sebagai teks biasa. Untuk mengganti kata sandi akun yang sudah ada, gunakan `npm run admin:reset`.

Setelah server berjalan, buka:

- Situs publik: <http://localhost:3000/>
- Login admin: <http://localhost:3000/admin>

Berita yang diterbitkan melalui dashboard langsung muncul pada halaman Berita & Galeri. Database SQLite dan sesi disimpan di folder `data/` dan tidak ikut disimpan ke Git.

## Produksi

Atur `NODE_ENV=production`, `SESSION_SECRET` acak dengan panjang minimal 32 karakter, dan gunakan HTTPS. Jika aplikasi berada di belakang reverse proxy tepercaya, atur `TRUST_PROXY=1`. Jangan publikasikan file database, kredensial, atau secret; cadangkan database `data/kunjorowesi.sqlite` secara berkala.

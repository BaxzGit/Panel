1) Siapkan folder, masukkan file sesuai struktur di atas.
2) Jalankan: npm install
3) Jalankan: ADMIN_PASSWORD=kata_sandi_baru npm start
   - Jika tidak men-set ADMIN_PASSWORD, server membuat admin dengan password default 'changeme'.
4) Buka http://localhost:3000 untuk pengguna, http://localhost:3000/admin.html untuk admin.

CATATAN: Jangan gunakan default password di produksi. Gunakan HTTPS. Batasi akses/admin lebih aman (JWT/session) bila perlu.

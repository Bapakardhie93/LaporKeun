# LaporKeun — Implementasi Milestone 2

Milestone 2 sekarang memiliki implementasi offline-first di aplikasi. Metadata laporan disimpan melalui repository lokal yang transaksional, foto disalin ke direktori dokumen aplikasi, dan sesi Supabase menggunakan SecureStore pada Android/iOS. Ketika koneksi tersedia dan sesi aktif, laporan warga masuk antrean dan dikirim satu per satu.

## Alur sinkronisasi

`pending → uploading → synced`

Kegagalan upload menghasilkan `failed` dengan `retryCount` dan pesan error. Retry berjalan saat koneksi kembali atau ketika pengguna menekan tombol kirim ulang. `client_id` menggunakan ID lokal yang stabil dan menjadi unique key di server, sehingga retry tidak membuat record ganda.

Foto lokal dipertahankan sebagai cache setelah upload foto dan konfirmasi upsert metadata berhasil, sehingga Laporan Saya tetap dapat menampilkan gambar saat offline. Jika cache lokal sudah tidak tersedia, aplikasi mengambil signed URL dari bucket privat. Berkas lokal dibersihkan ketika laporan atau referensi foto benar-benar dihapus.

## Backend Supabase

Jalankan [migrasi SQL](../supabase/migrations/20261214_milestone2.sql) pada project Supabase. Migrasi membuat tabel `reports`, unique key `client_id`, RLS berbasis `auth.uid()`, bucket foto privat, dan policy bucket berdasarkan folder user.

Aplikasi mengharapkan bucket `report-photos` dan kolom `client_id`, `user_id`, `photo_path`, serta kolom laporan lain yang dibuat oleh migrasi tersebut.

## Batasan verifikasi

Verifikasi lokal mencakup lint, TypeScript, pengujian repository, dan export web. Upload nyata memerlukan migrasi dijalankan pada project Supabase yang dipakai oleh `.env.local`, lalu pengujian akun pada perangkat Android/iOS. Kode tetap menampilkan laporan sebagai `failed` dengan retry jika tabel atau bucket belum tersedia.

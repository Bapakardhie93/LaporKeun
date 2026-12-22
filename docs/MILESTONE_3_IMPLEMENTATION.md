# LaporKeun — Milestone 3

Milestone 3 membawa aplikasi menuju kesiapan produksi dan memperbarui dashboard utama.

## Akun dan deep link

- Pengguna dapat meminta tautan lupa password dari halaman masuk.
- Tautan reset membuka route `reset-password` melalui scheme `laporkeun://` pada native dan URL web pada browser.
- Kode atau token callback Supabase diproses saat aplikasi dibuka.
- Pengguna dapat membuat password baru setelah sesi recovery tersedia.
- Konfirmasi email pendaftaran diarahkan kembali ke route login.

Di Supabase, tambahkan URL berikut pada **Authentication → URL Configuration → Redirect URLs**:

```text
laporkeun://login
laporkeun://reset-password
https://DOMAIN-WEB-ANDA/login
https://DOMAIN-WEB-ANDA/reset-password
```

Untuk web produksi, isi `EXPO_PUBLIC_AUTH_REDIRECT_BASE_URL` dengan origin web tanpa slash di akhir. Native menggunakan scheme aplikasi secara otomatis.

## Dashboard

Dashboard Jelajahi sekarang menampilkan sapaan pengguna, avatar menuju akun, status koneksi, jumlah laporan pribadi, jumlah bahaya tinggi, dan jumlah laporan yang masih menunggu sinkronisasi. Kartu hero tetap menyediakan aksi cepat membuat laporan dan tampilan peta maupun daftar tetap dipertahankan.

Milestone 3 juga menyediakan dashboard petugas pada route `/staff`. Petugas dapat mencari laporan, memfilter status, membuka foto dan detail laporan, lalu mengubah status menjadi **Baru**, **Dalam penanganan**, atau **Selesai**. Warga menerima status terbaru saat aplikasi kembali online.

Setelah migration dijalankan, berikan akses petugas secara eksplisit dari SQL Editor:

```sql
insert into public.staff_users (user_id)
select id from auth.users where email = 'petugas@example.com'
on conflict (user_id) do nothing;
```

Migration membuat `is_staff()`, RPC `staff_update_report_status`, RLS untuk pembacaan laporan petugas, dan tabel `report_status_history`.

## Build produksi

- `app.json` memiliki bundle identifier dan Android package `com.laporkeun.app`.
- `eas.json` menyediakan profile `development`, `preview`, dan `production`.
- Profile preview memakai distribusi internal untuk tester.
- Profile production memakai auto-increment versi.

Identifier aplikasi dipilih sebagai default karena belum ada domain atau reverse-DNS resmi yang diberikan. Ganti sebelum rilis store jika organisasi memiliki identifier sendiri.

## Verifikasi

Jalankan `npm run check`, `npx expo-doctor`, dan `npx expo export --platform all` sebelum membuat build EAS. Reset password native memerlukan development atau production build agar scheme stabil.

# LaporKeun — Milestone 4

## Production readiness & operational platform

Milestone 4 menambahkan fondasi operasional setelah offline-first dan dashboard petugas tersedia.

### Implementasi aplikasi

- Sinkronisasi memiliki exponential backoff sampai lima percobaan, batas retry, dan tombol retry manual yang dapat memaksa pengiriman ulang.
- Warga menerima pembaruan status melalui Supabase Realtime ketika aplikasi sedang online.
- Dashboard petugas memuat ulang saat ada perubahan laporan dan menampilkan riwayat status audit.
- Push token Expo didaftarkan pada perangkat native dan disimpan per akun.
- Root layout menangani tap notifikasi dan membuka konteks laporan di peta.
- Akun memiliki preferensi notifikasi perubahan status.
- `app.config.js` membaca Google Maps key dari environment build tanpa menanam key ke `app.json`.

### Implementasi backend

- `supabase/migrations/20261221_milestone4.sql` membuat tabel `push_tokens`, `notification_preferences`, policy RLS, dan mengaktifkan publication realtime untuk `reports`.
- `supabase/functions/send-report-status-notification/index.ts` mengirim notifikasi status melalui Expo Push Service. Pasang sebagai Database Webhook untuk event `UPDATE` tabel `reports`.
- Edge Function menggunakan `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, dan wajib `REPORT_STATUS_WEBHOOK_SECRET`.

### Aktivasi deployment

1. Jalankan migrasi Milestone 2 lalu Milestone 4 pada project Supabase.
2. Deploy Edge Function dan simpan service-role key hanya di environment Supabase.
3. Buat Database Webhook dari `public.reports` ke Edge Function, dengan header `x-webhook-secret` jika secret diaktifkan.
4. Jalankan `eas init` untuk mengisi EAS project ID, lalu buat development/preview build. Push remote tidak berjalan di Expo Go Android SDK 58.
5. Uji pada perangkat fisik iOS/Android; simulator atau browser tidak membuktikan delivery push production.

### Batasan yang sengaja tidak diklaim

- Background sync bersifat best-effort dan belum dijadwalkan sebagai task OS; sync dijalankan saat aplikasi aktif/online.
- Pengiriman push, RLS, Realtime, dan webhook belum dapat diverifikasi tanpa project Supabase aktif.
- Google Maps clustering belum ditambahkan; konfigurasi key sudah siap, sedangkan clustering membutuhkan keputusan UX/performa dan dataset produksi.

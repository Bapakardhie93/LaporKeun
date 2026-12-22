# Catatan Progress Milestone 4–5

## Ringkasan

Milestone 4 membawa LaporKeun dari MVP offline-first menuju platform operasional yang terhubung. Milestone 5 kemudian merapikan fondasi arsitektur, lifecycle, dan performa render agar fitur-fitur tersebut lebih aman untuk dikembangkan.

## Milestone 4 — Production readiness & operational platform

### Progress utama

- Sinkronisasi memiliki exponential backoff hingga lima percobaan, batas retry, dan retry manual.
- Perubahan status laporan diterima melalui Supabase Realtime ketika aplikasi online.
- Dashboard petugas memuat ulang saat ada perubahan laporan dan menyimpan riwayat status untuk audit.
- Push token Expo didaftarkan pada perangkat native dan disimpan per akun.
- Tap notifikasi membuka konteks laporan yang relevan.
- Pengguna dapat mengatur preferensi notifikasi perubahan status.
- Konfigurasi Google Maps dipindahkan ke environment build melalui `app.config.js`.
- Migrasi Supabase dan Edge Function notifikasi disiapkan di folder `supabase/`.

### Status dan batasan

Fondasi operasional sudah tersedia di sisi aplikasi dan backend. Aktivasi production tetap membutuhkan migrasi Supabase, deployment Edge Function, Database Webhook, EAS project/build, serta pengaturan secret dan API key pada environment deployment.

Background sync masih bersifat best-effort saat aplikasi aktif/online. Delivery push, RLS, Realtime, dan webhook perlu diverifikasi pada project Supabase aktif serta perangkat fisik.

## Milestone 5 — Refactoring, profiling & memory-leak audit

### Progress utama

- `AppErrorBoundary` menangkap error render dan menyediakan recovery tanpa menghapus data lokal.
- Jalur error eksplisit ditambahkan untuk auth session, realtime, remote merge, push registration, dan reset timer.
- Permission location, kamera, push notification, dan GPS memiliki fallback manual/settings.
- `ScreenSkeleton` dipakai pada loading/hydration daftar laporan warga dan dashboard petugas.
- Error backend ditampilkan sebagai `Notice` dengan retry, bukan daftar kosong diam-diam.
- Auth/AppState listener, Realtime channel, GPS watcher, dan timer dibersihkan sesuai lifecycle.
- Guard `active`/`mounted` mencegah callback async lama mengubah state yang sudah tidak aktif.
- Komponen utama dimemoisasi dengan `React.memo`; perhitungan list memakai `useMemo`; aksi penting memakai `useCallback`.
- `FlatList` dikonfigurasi untuk batch render, windowing, initial render, dan native clipping.
- React `Profiler` mencatat render di atas 16 ms pada development build.

### Status dan batasan

Refactoring arsitektur, cleanup lifecycle, graceful fallback, skeleton UI, dan instrumentation profiling sudah diterapkan. Bukti performa 60 FPS pada dataset besar tetap membutuhkan profiling perangkat fisik dengan tool native yang sesuai; export web atau static inspection tidak digunakan sebagai pengganti bukti tersebut.

## Arah berikutnya

1. Menjalankan aktivasi Milestone 4 pada project Supabase/EAS yang dituju.
2. Melakukan profiling native pada perangkat fisik dengan dataset besar.
3. Menambahkan integrasi Supabase, E2E device, monitoring, dan checklist release/store.

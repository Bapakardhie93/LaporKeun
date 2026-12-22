# LaporKeun

Aplikasi mobile untuk mencatat kondisi infrastruktur dan bencana di sekitar warga. Dibangun dengan Expo SDK 58, React Native, TypeScript, dan Expo Router.

**Status: MVP offline-first dengan sinkronisasi Supabase.** Login, pendaftaran, sesi persisten, profil, dan logout sudah terhubung ke Supabase. Laporan dan foto disimpan aman di perangkat saat offline, lalu dikirim otomatis ketika koneksi tersedia. Lima laporan contoh di Bandung diberi label simulasi dan dapat disembunyikan.

## Progress Mingguan

| Minggu | Fokus | Hasil utama | Status |
|---|---|---|---|
| 9 | Inisialisasi dan lokasi | Struktur Expo/React Native, Expo Router, peta native, fallback web, marker kategori, GPS foreground, permission handling, dan jarak Haversine. | Selesai |
| 10 | Pelaporan dan UI | Form laporan bertahap, GPS/koordinat manual, foto persisten, draft, edit/hapus, repository lokal tervalidasi, pencarian/filter, UI responsif, dan CI GitHub Actions. | Selesai |
| 11 | Riwayat, berbagi, dan akun | Riwayat terhubung ke peta, filter status, timeline penanganan lokal, berbagi laporan, login/daftar Supabase, sesi persisten, route guard, profil, dan logout. | Selesai |

Detail kronologis dan hasil verifikasi tersedia di [catatan progress Minggu 9–11](docs/PROGRESS_2026-12-07.md).

## Progress Milestone

| Milestone | Fokus | Progress utama | Status |
|---|---|---|---|
| 4 | Production readiness & operational platform | Retry sync, Supabase Realtime, dashboard petugas, push notification, preferensi notifikasi, migrasi database, dan Edge Function webhook. | Selesai |
| 5 | Refactoring, profiling & memory-leak audit | Error boundary, fallback dan skeleton UI, cleanup listener/channel/GPS/timer, React memoization, optimasi FlatList, serta React Profiler 16 ms. | Selesai |

Detail lengkap tersedia di [catatan progress Milestone 4–5](docs/PROGRESS_MILESTONE_4_5.md).

## Menjalankan

```sh
npm ci
npx expo start
```

Salin `.env.example` menjadi `.env.local`, lalu isi `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dari project Supabase. Jangan memasukkan secret/service-role key ke aplikasi mobile.

Gunakan runtime Android/iOS yang kompatibel dengan SDK 58. Karena ada dependency native, gunakan development build yang sesuai jika runtime Expo Go tidak mendukung versi terpasang. Browser dapat dijalankan dengan `npm run web`; web menampilkan daftar, sedangkan peta interaktif tersedia pada Android/iOS.

## Fitur

- **Jelajahi:** pencarian judul/deskripsi/kategori, filter kategori dan bahaya tinggi, toggle data simulasi, urutan terdekat setelah lokasi tersedia, serta pilihan peta/daftar di mobile.
- **Laporkan:** kategori, judul, deskripsi, tingkat bahaya, kamera/galeri, koordinat GPS atau input manual. Form memiliki validasi inline, indikator penyimpanan, dan pesan kegagalan yang bisa ditindaklanjuti.
- **Draft:** satu draft lokal per perangkat, disimpan secara eksplisit melalui tombol **Simpan sebagai draft**. Draft dapat dilanjutkan setelah aplikasi dibuka ulang atau dihapus dengan konfirmasi. Belum ada autosave.
- **Laporan saya:** pencarian, filter bahaya tinggi, edit laporan, dan hapus dengan konfirmasi.
- **Akun:** login email/password, pendaftaran akun, konfirmasi email Supabase, reset password melalui deep link, edit nama profil, sesi persisten, dan logout.
- **Sinkronisasi:** antrean `pending`, `uploading`, `synced`, dan `failed`, retry otomatis saat online, retry manual, serta idempotency key agar pengiriman ulang tidak menggandakan record.
- **Petugas:** akses berbasis role melalui Supabase, dashboard operasional, filter laporan, perubahan status, dan riwayat status untuk audit.
- **Foto:** maksimal 5 MB. Native menyalin foto ke direktori dokumen privat aplikasi; web menyimpan data URL bersama laporan sehingga tidak bergantung pada blob URL sementara. Kuota browser tetap berlaku dan kegagalan ditampilkan.
- **UI:** tema hijau, komponen tombol/kartu yang konsisten, navigasi bawah dengan safe-area, daftar tervirtualisasi, serta layout yang dapat digulir pada layar kecil.

## Penyimpanan dan integritas data

`src/stores/reportRepository.ts` menyediakan satu sumber data bersama dan antrean penulisan untuk seluruh layar. Laporan baru tampil sebagai tersimpan hanya setelah penulisan berhasil. Gagal menyimpan mempertahankan isian form; gagal membaca tidak dianggap sebagai daftar kosong.

Key `@laporkeun/reports/v2` memuat laporan, draft, dan metadata antrean. Saat key ini belum ada, laporan versi pertama dimuat dari `@laporkeun/reports/v1`. Data lama tidak dihapus atau diubah. JSON rusak, koordinat invalid, kategori/status tidak dikenal, atau ID duplikat memblokir mutasi agar data asli tidak tertimpa. Pemulihan data rusak masih memerlukan pemeriksaan teknis; tombol retry digunakan untuk kegagalan baca sementara.

Sesi autentikasi native disimpan melalui SecureStore dengan pemecahan payload untuk menghindari batas ukuran Keychain. Web memakai localStorage karena SecureStore hanya tersedia pada native. Foto native disalin ke direktori dokumen privat, sedangkan foto web disimpan sebagai data URL. Foto lokal tetap menjadi cache setelah upload berhasil agar laporan tetap dapat dilihat saat offline. Jika cache hilang, signed URL dari Storage digunakan sebagai fallback.

Foto yang baru disalin dibersihkan jika metadata gagal disimpan. Foto lama hanya dihapus setelah perubahan tersimpan dan tidak lagi direferensikan laporan/draft. Pembersihan file bersifat best-effort; kegagalan penghapusan file tidak membatalkan laporan yang sudah tersimpan.

Laporan baru menyimpan timestamp ISO. Teks waktu lama seperti “Baru saja” ditampilkan sebagai “Waktu tidak tercatat” karena waktu aslinya tidak dapat direkonstruksi.

## Lokasi

Izin diminta ketika pengguna memilih lokasi. GPS berhenti saat layar kehilangan fokus atau aplikasi masuk background, dan status izin diperiksa saat kembali aktif. Pembacaan posisi dan pembuatan subscription memiliki batas tunggu 20 detik; callback yang datang setelah pembatalan tidak menghidupkan kembali tracking.

Interval perpindahan adaptif: 20 m / 30 m untuk posisi presisi pada iOS / Android, dan 60 m / 100 m untuk posisi perkiraan. Android memiliki interval minimum 10 detik. Jarak memakai Haversine dan merupakan jarak garis lurus, bukan rute perjalanan. Form menyimpan posisi saat tombol digunakan; pengguna dapat memperbaikinya melalui koordinat manual.

## Struktur

- `src/app/` — route login, Jelajahi, Laporkan, Laporan saya, dan Akun.
- `src/components/` — komponen UI, navigasi, kartu, dan peta per platform.
- `src/constants/theme.ts` — warna dan gaya bersama.
- `src/hooks/` — pembacaan store bersama dan lifecycle lokasi.
- `src/stores/reportRepository.ts` — validasi, migrasi, transaksi lokal, draft, dan notifikasi perubahan.
- `src/services/reportPhotos.*` — pengelolaan foto native/web.
- `src/services/reportSync.*` — upload idempotent, status antrean, retry, dan sinkronisasi saat online.
- `src/services/supabase.ts` — client Supabase dengan storage sesi aman untuk native dan static web rendering.
- `src/hooks/useAuth.tsx` — lifecycle sesi, login, pendaftaran, profil, dan logout.
- `src/utils/` — pencarian, tanggal, validasi, jarak, dan interval lokasi.
- `tests/reports.test.cjs` — pengujian regresi domain dan kegagalan penyimpanan.
- `docs/LOCAL_AUDIT_2026-12-07.md` — hasil audit dan batasan verifikasi.
- `docs/MILESTONE_2_IMPLEMENTATION.md` — alur offline-first dan kebutuhan backend.
- `docs/MILESTONE_3_IMPLEMENTATION.md` — kesiapan produksi akun, deep link, dashboard, dan EAS.
- `docs/MILESTONE_4_IMPLEMENTATION.md` — realtime, push notification, retry hardening, dan aktivasi operasional.
- `docs/MILESTONE_5_IMPLEMENTATION.md` — refactoring arsitektur, cleanup lifecycle, skeleton UI, dan profiling 16 ms.

## Pemeriksaan

```sh
npm run check          # lint, typecheck, dan pengujian regresi
npx expo-doctor
npx expo export --platform all
npm audit
```

CI GitHub menjalankan lint, typecheck, test, dan export web. Audit dependency masih memiliki temuan moderate pada rantai `minimatch` → `@expo/fingerprint` → `expo`; jangan menggunakan `npm audit fix --force` yang menawarkan downgrade Expo lintas SDK.

## Milestone 4–5 dan tahap berikutnya

Catatan gabungan progress tersedia di [Milestone 4–5](docs/PROGRESS_MILESTONE_4_5.md). Detail implementasi tersedia di [Milestone 4](docs/MILESTONE_4_IMPLEMENTATION.md) dan [Milestone 5](docs/MILESTONE_5_IMPLEMENTATION.md).

1. Jalankan migrasi Milestone 2 dan `supabase/migrations/20261221_milestone4.sql`, lalu deploy Edge Function webhook.
2. Jalankan `eas init` dan profile preview untuk menguji push pada perangkat Android/iOS fisik.
3. Lakukan profiling native pada dataset besar dan tetapkan kebutuhan clustering serta kebijakan radius produksi.
4. Tambahkan pengujian integrasi Supabase, E2E device, monitoring, dan checklist store.

Dokumen Milestone 1 merupakan catatan tahap awal. Lihat audit terbaru untuk perubahan UI dan fitur setelah milestone tersebut.

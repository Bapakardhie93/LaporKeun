# LaporKeun — Milestone 1 Demo

> Catatan historis tahap awal. Versi dependency, UI, pengelolaan foto, dan hasil pengujian telah berubah. Lihat [audit lokal terbaru](LOCAL_AUDIT_2026-12-07.md) dan README untuk kondisi saat ini.

Dokumen ini menjadi panduan audit dan demonstrasi Milestone 1 untuk tugas besar SDG 11 — Sustainable Cities & Communities.

## Status audit

Repository memenuhi target Expo SDK 58:

- Expo: `58.0.26`
- React Native: `0.88.1`
- React: `19.3.0`
- Expo Router: `58.0.32`
- `expo-location`: `58.0.22`
- `react-native-maps`: `1.29.11`
- Tidak terdapat folder `ios/` atau `android/`; proyek menggunakan Continuous Native Generation.

Peta native dipisahkan dari fallback web melalui `ReportMapSurface.native.tsx` dan `ReportMapSurface.web.tsx`. Hal ini mencegah modul native `react-native-maps` masuk ke bundle web.

## Fitur Milestone 1

### A. Peta dan lokasi

- Peta interaktif native menggunakan `react-native-maps`.
- Izin lokasi foreground menggunakan `expo-location`.
- Tombol lokasi meminta izin ketika koordinat belum tersedia.
- Posisi pengguna ditampilkan sebagai marker biru.
- Peta memusat ke posisi pengguna setelah koordinat berhasil dibaca.
- Loading, error, GPS nonaktif, izin ditolak, dan akses ke pengaturan ditangani oleh UI.
- Web memakai daftar laporan sebagai fallback karena `react-native-maps` hanya tersedia untuk Android/iOS.

Bukti kode:

- [src/components/ReportMapSurface.native.tsx](../src/components/ReportMapSurface.native.tsx)
- [src/components/ReportMapSurface.web.tsx](../src/components/ReportMapSurface.web.tsx)
- [src/hooks/useLocationTracking.ts](../src/hooks/useLocationTracking.ts)
- [app.json](../app.json)

### B. Custom hook `useLocationTracking`

Hook memisahkan seluruh logika lokasi dari UI dan menyediakan:

- `coordinate`
- `permission`
- `services`
- `loading`
- `error`
- `tracking`
- `startTracking`
- `stopTracking`
- `openLocationSettings`

Hook menggunakan posisi terakhir untuk respons awal, posisi terkini untuk akurasi, dan `watchPositionAsync` untuk pembaruan foreground. Subscription dihapus ketika tracking dihentikan atau komponen dilepas. Guard `startInProgress` mencegah subscription ganda.

Interval adaptif:

| Platform | Presisi | Interval |
|---|---:|---:|
| iOS | presisi | 20 m |
| Android | presisi | 30 m |
| iOS | perkiraan | 60 m |
| Android | perkiraan | 100 m |

Implementasi interval ada di [src/utils/location.ts](../src/utils/location.ts) dan dipakai oleh hook.

### C. Custom marker dan Haversine

- Marker kategori: jalan berlubang, jalan rusak, banjir, tanah longsor, dan infrastruktur umum rusak.
- Warna bahaya: rendah, sedang, tinggi.
- Tekan marker untuk membuka detail laporan.
- Jarak dihitung dengan Haversine.
- Format jarak menggunakan meter di bawah 1 km dan kilometer di atasnya.
- Lima titik di `src/data/mock-reports.ts` diberi `source: 'simulasi'` dan ditampilkan sebagai data simulasi.

Bukti kode:

- [src/components/ReportMarker.tsx](../src/components/ReportMarker.tsx)
- [src/components/ReportDetailCard.tsx](../src/components/ReportDetailCard.tsx)
- [src/utils/distance.ts](../src/utils/distance.ts)
- [src/data/mock-reports.ts](../src/data/mock-reports.ts)

## Urutan demonstrasi video

1. Jalankan `npm install`.
2. Jalankan `npx expo start --clear`.
3. Buka di perangkat/emulator dengan runtime yang kompatibel dengan Expo SDK 58.
4. Tampilkan halaman Peta LaporKeun.
5. Tekan tombol lokasi atau tombol **Aktifkan** pada kartu laporan.
6. Tunjukkan dialog izin lokasi.
7. Setelah izin diberikan, tunjukkan marker lokasi pengguna dan peta yang berpindah ke lokasi pengguna.
8. Tekan salah satu marker laporan.
9. Tunjukkan kategori, judul, deskripsi, status, tingkat bahaya, label simulasi, dan jarak.
10. Pilih filter kategori dan tunjukkan perubahan marker serta detail.
11. Buka halaman **Laporkan** hanya sebagai konteks fitur aplikasi saat ini; alur upload server belum termasuk Milestone 1.

Jika izin ditolak, demonstrasikan error state dan tombol **Pengaturan**. Jangan menyebut titik simulasi sebagai laporan masyarakat nyata.

## Bukti pengujian

Pengujian yang sudah dijalankan pada repository:

- `npx expo-doctor` — **20/20 checks passed**.
- `npx tsc --noEmit` — **berhasil tanpa error**.
- `npm run lint` — **berhasil tanpa error**.
- `npx expo export --platform web` — **berhasil**, lima route ter-render: `/`, `/report`, `/my-reports`, `/_sitemap`, dan `+not-found`.
- Haversine test — **berhasil**; koordinat `(0, 0)` ke `(0, 0.01)` menghasilkan sekitar `1112 m`.
- Format jarak — **berhasil** untuk meter dan kilometer.
- Pemeriksaan interval adaptif — fungsi diuji sebagai utilitas murni dengan hasil 20/30/60/100 meter sesuai matriks platform dan presisi.

Belum dapat diklaim sebagai pengujian perangkat penuh:

- Belum ada Android emulator/iOS simulator atau perangkat fisik yang tersedia dalam sesi audit ini.
- Dialog permission, GPS nyata, marker native, kamera, dan `react-native-maps` belum diverifikasi secara manual pada perangkat.
- Build store/EAS belum dijalankan.

## Daftar screenshot untuk PPT

Ambil screenshot nyata berikut saat demonstrasi:

1. Halaman awal Peta.
2. Dialog izin lokasi.
3. Peta setelah posisi pengguna tersedia.
4. Marker bahaya tinggi, sedang, dan rendah.
5. Kartu detail marker dengan jarak.
6. Filter kategori aktif.
7. Error state setelah izin lokasi ditolak atau GPS dinonaktifkan.

Dokumen ini tidak mengklaim screenshot yang belum diambil.

## Batasan yang masih ada

- Titik laporan bawaan masih data simulasi sekitar Bandung.
- Laporan warga tersimpan lokal melalui Async Storage dan belum dikirim ke backend.
- Status laporan belum memiliki alur verifikasi petugas.
- Foto masih berupa URI lokal; belum ada upload cloud.
- Belum ada autentikasi, notifikasi, sinkronisasi real-time, atau query laporan berdasarkan radius dari server.

## Kesimpulan presentasi

Milestone 1 telah memenuhi fondasi teknis: peta, lokasi foreground, permission handling, custom marker, detail laporan, dan Haversine. Fokus Milestone 2 sebaiknya bukan menambah fitur publik baru terlebih dahulu, tetapi menyiapkan penyimpanan lokal yang aman dan antrean offline sebelum integrasi backend.

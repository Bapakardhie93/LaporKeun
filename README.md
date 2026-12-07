# LaporKeun

Aplikasi mobile untuk mencatat kondisi infrastruktur dan bencana di sekitar warga. Dibangun dengan Expo SDK 58, React Native, TypeScript, dan Expo Router.

**Status: MVP lokal.** Laporan dan foto disimpan di perangkat, belum dikirim ke server atau petugas. Lima laporan contoh di Bandung diberi label simulasi dan dapat disembunyikan.

## Menjalankan

```sh
npm ci
npx expo start
```

Gunakan runtime Android/iOS yang kompatibel dengan SDK 58. Karena ada dependency native, gunakan development build yang sesuai jika runtime Expo Go tidak mendukung versi terpasang. Browser dapat dijalankan dengan `npm run web`; web menampilkan daftar, sedangkan peta interaktif tersedia pada Android/iOS.

## Fitur

- **Jelajahi:** pencarian judul/deskripsi/kategori, filter kategori dan bahaya tinggi, toggle data simulasi, urutan terdekat setelah lokasi tersedia, serta pilihan peta/daftar di mobile.
- **Laporkan:** kategori, judul, deskripsi, tingkat bahaya, kamera/galeri, koordinat GPS atau input manual. Form memiliki validasi inline, indikator penyimpanan, dan pesan kegagalan yang bisa ditindaklanjuti.
- **Draft:** satu draft lokal per perangkat, disimpan secara eksplisit melalui tombol **Simpan sebagai draft**. Draft dapat dilanjutkan setelah aplikasi dibuka ulang atau dihapus dengan konfirmasi. Belum ada autosave.
- **Laporan saya:** pencarian, filter bahaya tinggi, edit laporan, dan hapus dengan konfirmasi.
- **Foto:** maksimal 5 MB. Native menyalin foto ke direktori dokumen privat aplikasi; web menyimpan data URL bersama laporan sehingga tidak bergantung pada blob URL sementara. Kuota browser tetap berlaku dan kegagalan ditampilkan.
- **UI:** tema hijau, komponen tombol/kartu yang konsisten, navigasi bawah dengan safe-area, daftar tervirtualisasi, serta layout yang dapat digulir pada layar kecil.

## Penyimpanan dan integritas data

`src/stores/reportRepository.ts` menyediakan satu sumber data bersama dan antrean penulisan untuk seluruh layar. Laporan baru tampil sebagai tersimpan hanya setelah penulisan berhasil. Gagal menyimpan mempertahankan isian form; gagal membaca tidak dianggap sebagai daftar kosong.

Key `@laporkeun/reports/v2` memuat laporan dan draft. Saat key ini belum ada, laporan versi pertama dimuat dari `@laporkeun/reports/v1`. Data lama tidak dihapus atau diubah. JSON rusak, koordinat invalid, kategori/status tidak dikenal, atau ID duplikat memblokir mutasi agar data asli tidak tertimpa. Pemulihan data rusak masih memerlukan pemeriksaan teknis; tombol retry digunakan untuk kegagalan baca sementara.

Foto yang baru disalin dibersihkan jika metadata gagal disimpan. Foto lama hanya dihapus setelah perubahan tersimpan dan tidak lagi direferensikan laporan/draft. Pembersihan file bersifat best-effort; kegagalan penghapusan file tidak membatalkan laporan yang sudah tersimpan.

Laporan baru menyimpan timestamp ISO. Teks waktu lama seperti “Baru saja” ditampilkan sebagai “Waktu tidak tercatat” karena waktu aslinya tidak dapat direkonstruksi.

## Lokasi

Izin diminta ketika pengguna memilih lokasi. GPS berhenti saat layar kehilangan fokus atau aplikasi masuk background, dan status izin diperiksa saat kembali aktif. Pembacaan posisi dan pembuatan subscription memiliki batas tunggu 20 detik; callback yang datang setelah pembatalan tidak menghidupkan kembali tracking.

Interval perpindahan adaptif: 20 m / 30 m untuk posisi presisi pada iOS / Android, dan 60 m / 100 m untuk posisi perkiraan. Android memiliki interval minimum 10 detik. Jarak memakai Haversine dan merupakan jarak garis lurus, bukan rute perjalanan. Form menyimpan posisi saat tombol digunakan; pengguna dapat memperbaikinya melalui koordinat manual.

## Struktur

- `src/app/` — route Jelajahi, Laporkan, dan Laporan saya.
- `src/components/` — komponen UI, navigasi, kartu, dan peta per platform.
- `src/constants/theme.ts` — warna dan gaya bersama.
- `src/hooks/` — pembacaan store bersama dan lifecycle lokasi.
- `src/stores/reportRepository.ts` — validasi, migrasi, transaksi lokal, draft, dan notifikasi perubahan.
- `src/services/reportPhotos.*` — pengelolaan foto native/web.
- `src/utils/` — pencarian, tanggal, validasi, jarak, dan interval lokasi.
- `tests/reports.test.cjs` — pengujian regresi domain dan kegagalan penyimpanan.
- `docs/LOCAL_AUDIT_2026-12-07.md` — hasil audit dan batasan verifikasi.

## Pemeriksaan

```sh
npm run check          # lint, typecheck, dan pengujian regresi
npx expo-doctor
npx expo export --platform all
npm audit
```

CI GitHub menjalankan lint, typecheck, test, dan export web. Audit dependency masih memiliki temuan moderate pada rantai `minimatch` → `@expo/fingerprint` → `expo`; jangan menggunakan `npm audit fix --force` yang menawarkan downgrade Expo lintas SDK.

## Tahap berikutnya

1. Uji lapangan Android/iOS: GPS perkiraan, izin permanen ditolak, kamera fisik, restart, dan penyimpanan penuh.
2. Pilih backend dan alur operasional petugas, lalu tambah autentikasi/otorisasi, upload foto, antrean sinkronisasi idempotent, serta status penanganan.
3. Simpan token di SecureStore ketika autentikasi benar-benar tersedia. Tidak ada token atau login semu pada MVP ini.
4. Konfigurasi identitas aplikasi, key Google Maps yang dibatasi, dan profil EAS sebelum distribusi mandiri.

Dokumen Milestone 1 merupakan catatan tahap awal. Lihat audit terbaru untuk perubahan UI dan fitur setelah milestone tersebut.

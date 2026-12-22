# LaporKeun — Milestone 2

> Status implementasi: fondasi aplikasi dan antrean sinkronisasi sudah tersedia. Migrasi Supabase perlu dijalankan pada project backend sebelum upload nyata digunakan. Lihat [catatan implementasi](MILESTONE_2_IMPLEMENTATION.md).

## Tema

**Offline-First Architecture & Secure Storage Integration**

Pembaruan 14 Desember 2026: SecureStore, antrean upload, status sinkronisasi, retry, deteksi koneksi, dan integrasi Supabase sudah diimplementasikan. Skema tabel, RLS, dan bucket privat tersedia di `supabase/migrations/20261214_milestone2.sql`.

## Tujuan

Pengguna tetap dapat menyiapkan laporan ketika jaringan tidak tersedia, sementara data sensitif dan foto dikelola dengan penyimpanan yang tepat. Saat koneksi tersedia, antrean lokal dikirim ke backend tanpa membuat laporan ganda.

## Rancangan arsitektur

### 1. Pemisahan jenis data

- **SecureStore:** token autentikasi, identifier sesi, dan metadata sensitif berukuran kecil.
- **FileSystem:** foto laporan dan berkas lokal yang menunggu upload.
- **Database lokal/non-sensitif:** metadata laporan, status antrean, retry count, checksum, dan timestamp.
- **Backend:** sumber kebenaran setelah sinkronisasi berhasil.

SecureStore tidak dipakai untuk foto atau payload besar karena nilai besar dapat ditolak oleh platform. Foto disimpan sebagai file dan metadata-nya disimpan terpisah.

### 2. Model antrean laporan

Draft laporan perlu memiliki:

```text
localId
serverId?
payload
photoUris[]
status: draft | pending | uploading | synced | failed
retryCount
lastError?
createdAt
updatedAt
```

Alur utama:

`Buat draft → simpan metadata dan foto → pending → upload foto → kirim metadata → synced`

Jika gagal, laporan tetap terlihat di **Laporan saya** dan dapat dicoba ulang.

### 3. Pengelolaan foto

- Minta izin kamera hanya saat pengguna memilih **Ambil foto**.
- Validasi tipe dan ukuran file.
- Salin foto ke direktori aplikasi sebelum menyimpan draft.
- Beri nama file berdasarkan `localId` dan indeks foto.
- Pertahankan cache lokal setelah upload berhasil agar laporan tetap dapat dilihat offline. Hapus file ketika laporan atau referensi foto sudah dihapus.
- Jangan menyimpan kredensial atau token di URI maupun metadata foto.

### 4. Permission matrix

| Fitur | Permission | Waktu meminta |
|---|---|---|
| Posisi laporan | Foreground location | Saat pengguna menekan gunakan lokasi |
| Kamera | Camera | Saat pengguna memilih ambil foto |
| Galeri | Photos/media | Saat pengguna memilih galeri |
| Penyimpanan sensitif | Tidak meminta permission manual | Ditangani SecureStore/config plugin |
| File aplikasi | Tidak meminta permission manual | Direktori privat aplikasi |

### 5. Tahap implementasi

1. ✅ Tambahkan `expo-secure-store` dan `expo-file-system` dengan versi SDK 58.
2. ✅ Tambahkan config plugin SecureStore.
3. ✅ Buat adapter sesi SecureStore dengan pemecahan payload untuk batas Keychain.
4. ✅ Tambahkan metadata status sinkronisasi pada repository lokal.
5. ✅ Simpan foto di direktori privat aplikasi dan pertahankan sampai server mengonfirmasi.
6. ✅ Tambahkan indikator offline, pending, failed, uploading, synced, dan retry.
7. ✅ Tambahkan `client_id` sebagai idempotency key pada upsert Supabase.
8. ✅ Uji restart, kegagalan storage, retry repository, dan pencegahan duplikasi lokal. Uji upload nyata membutuhkan migrasi backend dan akun Supabase.

## Risiko dan keputusan

- SecureStore cocok untuk data kecil, bukan database laporan.
- API FileSystem perlu dicek kembali pada dokumentasi SDK 58 sebelum implementasi karena API antar-SDK dapat berbeda.
- Expo Go cukup untuk validasi dasar, tetapi permission/config plugin final perlu development build.
- Sinkronisasi server harus idempotent agar retry tidak membuat laporan ganda.

## Kriteria selesai

- ✅ Draft laporan tetap ada setelah aplikasi ditutup dan dibuka kembali.
- ✅ Foto tidak hilang sebelum upload berhasil.
- ✅ Token native tidak disimpan di AsyncStorage, melainkan SecureStore.
- ✅ Laporan gagal memiliki pesan error dan tombol retry.
- ✅ Upload ulang memakai `client_id` unik sehingga tidak membuat record server duplikat.
- 🟡 Pengujian Android/iOS upload nyata menunggu migrasi Supabase dan akun backend. Bundle iOS, Android, dan web sudah berhasil dibuat.

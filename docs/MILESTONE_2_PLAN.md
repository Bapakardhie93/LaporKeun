# LaporKeun — Rencana Milestone 2

## Tema

**Offline-First Architecture & Secure Storage Integration**

Pembaruan 7 Desember 2026: fondasi lokal sudah diimplementasikan—store bersama, draft eksplisit, foto permanen dengan `expo-file-system`, validasi, migrasi, serta penanganan kegagalan simpan. SecureStore, autentikasi, backend, antrean upload, dan sinkronisasi di bawah ini masih merupakan rencana. Lihat [audit lokal](LOCAL_AUDIT_2026-12-07.md) untuk bukti pengujian.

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
- Hapus file setelah upload berhasil dan server mengonfirmasi.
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

1. Tambahkan `expo-secure-store` dan `expo-file-system` dengan `npx expo install` versi SDK 58.
2. Tambahkan config plugin dan permission message yang diperlukan.
3. Buat abstraction `secureSession.ts` agar UI tidak mengakses SecureStore langsung.
4. Buat `reportDraftStore.ts` untuk metadata dan status antrean.
5. Buat `reportFileStore.ts` untuk copy, validasi, dan hapus foto.
6. Tambahkan indikator offline, pending, failed, dan retry.
7. Tambahkan idempotency key saat integrasi backend.
8. Uji restart aplikasi, izin ditolak, jaringan putus saat upload, retry, dan duplikasi submit.

## Risiko dan keputusan

- SecureStore cocok untuk data kecil, bukan database laporan.
- API FileSystem perlu dicek kembali pada dokumentasi SDK 58 sebelum implementasi karena API antar-SDK dapat berbeda.
- Expo Go cukup untuk validasi dasar, tetapi permission/config plugin final perlu development build.
- Sinkronisasi server harus idempotent agar retry tidak membuat laporan ganda.

## Kriteria selesai

- Draft laporan tetap ada setelah aplikasi ditutup dan dibuka kembali.
- Foto tidak hilang sebelum upload berhasil.
- Token tidak disimpan di Async Storage biasa.
- Laporan gagal memiliki pesan error dan tombol retry.
- Upload ulang tidak membuat record server duplikat.
- Pengujian Android/iOS dan web fallback terdokumentasi terpisah.

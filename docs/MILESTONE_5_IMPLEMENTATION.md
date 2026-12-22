# LaporKeun — Milestone 5

## AI vibe coding refactoring, profiling & memory-leak audit

Milestone 5 menerapkan audit arsitektur pada jalur render utama dan lifecycle async.

### Architect's Audit Protocol

#### Check 1 — Explicit error handling & permissions

- Root `AppErrorBoundary` menangkap error render dan menyediakan recovery tanpa menghapus data lokal.
- Auth session check, Realtime subscription, remote status merge, push registration, dan timer reset memiliki error path eksplisit.
- Permission location, kamera, push notification, dan layanan GPS tetap diminta hanya pada alur fitur yang relevan serta memiliki fallback manual/settings.

#### Check 2 — Graceful fallbacks & skeleton UI

- `ScreenSkeleton` dipakai saat daftar laporan warga dan dashboard petugas masih hydration/loading.
- Error backend menampilkan `Notice` dengan retry, bukan daftar kosong diam-diam.
- Web tetap memakai fallback daftar untuk peta native.

#### Check 3 — Unsubscribe & cleanup

- Auth listener dan AppState listener di-unsubscribe saat provider dilepas.
- Realtime channels warga/petugas di-remove saat screen kehilangan lifecycle.
- GPS watcher dihentikan saat screen blur/background/unmount.
- Timer deep-link dan reset password dibersihkan saat unmount.
- Async callbacks memakai guard `active`/`mounted` agar hasil lama tidak mengubah state baru.

### Profiling & performance

- Root React `Profiler` mencatat render di atas 16 ms pada development build.
- `ReportDetailCard`, `ReportMarker`, `Button`, `Chip`, dan bottom navigation dimemoisasi.
- Filter, sort, dan gabungan laporan memakai `useMemo`; action penting memakai `useCallback`.
- `FlatList` memiliki `initialNumToRender`, `maxToRenderPerBatch`, `windowSize`, dan clipping native.
- Data list tidak lagi dibuat ulang setiap render tanpa perubahan sumber.

### Batas verifikasi

`Profiler` memberi sinyal render aktual di development. Bukti 60 FPS penuh tetap membutuhkan profiling pada perangkat fisik dengan dataset besar melalui React DevTools/Flipper dan Android Studio/Xcode Instruments. Tidak ada klaim bahwa export web saja membuktikan 60 FPS native.

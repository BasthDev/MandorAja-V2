# MandorAja v2 — Stress & Resilience Test Report

> **Script:** [scripts/stress-test.mjs](file:///d:/MandorAjav2/scripts/stress-test.mjs)
> **Command:** `node scripts/stress-test.mjs`
> **Overall Status:** **6 / 6 Suites PASSED** (Exit Code `0`)

---

## 1. Ringkasan Hasil Uji (Observed Output)

| # | Skenario Pengujian | Beban / Iterasi | Durasi | Status |
| :-: | :--- | :--- | :---: | :---: |
| 1 | Cache Stampede & TTL Eviction | 200 panggilan paralel + expiry re-fetch | `89.45 ms` | **PASS** |
| 2 | Slow Network, Timeout Abort & Retry Recovery | Simulasi latensi 300ms vs timeout 80ms + retry | `310.61 ms` | **PASS** |
| 3 | Chunked SecureStore Rotation & Shrink Cleanup | 100 siklus rotasi token 5.2 KB ↔ 0.9 KB | `2.40 ms` | **PASS** |
| 4 | RAB WBS Precision, Percentage/Flat Fee & Edge Cases | 1.000 skenario acak (1–15 item per RAB) | `7.55 ms` | **PASS** |
| 5 | Chat Burst & Identical-Message 1-to-1 Reconciliation | 2 pesan identik beruntun + partial server ack | `2.80 ms` | **PASS** |
| 6 | Security Sanitization & Upload Extension Fuzzing | Null-byte, control char, 5.000-char clamp, `.exe` fuzz | `0.26 ms` | **PASS** |

---

## 2. Detail Skenario & Metrik

### Suite 1 — Cache Stampede & TTL Eviction (`89.45 ms`)
- **Tujuan:** Memastikan pemanggilan paralel ke `getSignedPhotoUrls` / `cachedFetch` tidak memicu *cache stampede* ke Supabase Storage.
- **Skenario:** 200 panggilan bersamaan ke key `signedUrl:photo.jpg` (TTL `40ms`), dilanjutkan menunggu kedaluwarsa (`55ms`) lalu memicu fetch ulang.
- **Hasil:** 200 panggilan paralel ter-deduplikasi menjadi tepat **1 network fetch**, dan setelah TTL habis otomatis melakukan fetch ulang (`calls === 2`).

### Suite 2 — Slow Network, Timeout Abort & Retry Recovery (`310.61 ms`)
- **Tujuan:** Menguji ketahanan alur saat koneksi seluler lambat atau putus sementara (*flaky network*).
- **Skenario:**
  - **Case A:** Percobaan ke-1 dan ke-2 mengalami latensi tinggi (`300ms` > batas timeout `80ms`), percobaan ke-3 merespons dalam `20ms` → berhasil pulih di `attempt === 2`.
  - **Case B:** Koneksi terus hang (`250ms` > timeout `40ms`) → gagal bersih dengan `NETWORK_TIMEOUT` tanpa *infinite hang*.

### Suite 3 — Chunked SecureStore Rotation & Shrink Cleanup (`2.40 ms`)
- **Tujuan:** Memverifikasi adapter penyimpanan sesi JWT ([src/lib/supabase.ts](file:///d:/MandorAjav2/src/lib/supabase.ts)) tidak meninggalkan chunk usang saat ukuran token berubah.
- **Skenario:** 100 siklus rotasi bergantian antara token besar (`5.200` karakter → 3 chunk) dan token kecil (`900` karakter → 1 key).
- **Hasil:** Seluruh 100 baca-ulang identik 100% dengan token terakhir, dan saat menyusut ke `900` karakter seluruh key `*_chunks` & `*_0..2` bersih terhapus.

### Suite 4 — RAB WBS Precision & Fee (`7.55 ms`)
- **Tujuan:** Memverifikasi akurasi kalkulasi RAB (`Volume × Harga Satuan`), `weight_percent`, dan biaya jasa Admin (`percentage` & `flat`).
- **Skenario:** 1.000 proyek acak (1–15 item, volume desimal `0.10–100.10`, harga `Rp 1.000–2.001.000`).
- **Hasil:** Tidak ada `NaN`/`Infinity`, total `weight_percent` selalu `100% ± 0.01%`, dan `base + serviceFee >= base`.

### Suite 5 — Chat Burst & Identical-Message 1-to-1 Reconciliation (`2.80 ms`)
- **Tujuan:** Menguji logika rekonsiliasi [src/app/chat/[projectId].tsx](file:///d:/MandorAjav2/src/app/chat/%5BprojectId%5D.tsx) ketika user mengirim 2 pesan identik beruntun (`"Oke pak"`) sebelum ack server tiba.
- **Hasil:** 1 server ack hanya mengonsumsi 1 pesan `temp-1`, sedangkan `temp-2` tetap dipertahankan hingga ack ke-2 tiba — total tetap **2 pesan** tanpa duplikasi atau pesan hilang.

### Suite 6 — Security Sanitization & Extension Fuzzing (`0.26 ms`)
- **Tujuan:** Menguji helper [src/lib/security.ts](file:///d:/MandorAjav2/src/lib/security.ts).
- **Hasil:** Karakter kontrol & null-byte (`\u0000`, `\u0007`) dibersihkan, string 5.000 karakter dipotong aman ke `2.000`, query string pada `.png?v=1` terdeteksi sebagai `png`, dan ekstensi berbahaya `.exe` ditolak ke fallback `jpg`.

---

## 3. Batasan Uji Lokal & Rekomendasi Uji Lapangan
Uji di atas memvalidasi logika aplikasi secara deterministik di Node.js. Untuk validasi produksi penuh di perangkat nyata:
1. Uji **Airplane Mode / 3G Throttling** saat upload foto progres harian (`submitDailyLog`) dan kirim chat di HP fisik.
2. Uji **Background → Foreground** pada aplikasi Expo saat pesan Realtime masuk.
3. Uji **RLS Lintas Akun** di Supabase (Client A vs Client B vs Mandor vs Admin) setelah migrasi `001`–`013` dijalankan.

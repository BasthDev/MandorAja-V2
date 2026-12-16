# MandorAja v2 — Comprehensive Performance, Caching, Security, Realtime Chat & Stress-Test Plan

> **Target Workspace:** `d:\MandorAjav2` (Expo React Native + Supabase + `admin-web`)

---

## 1. Audit Temuan Saat Ini
Hasil inspeksi codebase (`src/lib/`, `src/app/`, `supabase/migrations/`):
1. **Belum Ada Caching Data & Gambar:** `getSignedPhotoUrls` dan `fetchProjects` selalu memanggil Supabase dari awal setiap kali layar dibuka. Belum ada `expo-image` maupun TTL cache untuk signed URL / data proyek.
2. **Auth Token di `AsyncStorage`:** `src/lib/supabase.ts` masih menyimpan sesi JWT di `AsyncStorage` biasa, padahal `expo-secure-store` sudah terpasang di `package.json`.
3. **Chat Belum Realtime & Belum Optimistic:** `src/app/chat/[projectId].tsx` belum berlangganan `supabase.channel(...)` (Realtime) dan belum memiliki optimistic UI saat mengirim pesan.
4. **RLS Policy Masih Terlalu Terbuka di Beberapa Tabel:** Beberapa policy (`rab_items`, `daily_logs`, `quotations`, `chat_messages`) masih menggunakan `USING (true)` untuk `authenticated` alih-alih membatasi berdasarkan kepemilikan proyek (`client_id`, `mandor_id`, `surveyor_id`, `admin`).
5. **Belum Ada Automated Stress Test:** Belum ada script uji beban untuk kalkulasi RAB, cache concurrency, dan burst chat.

---

## 2. Arsitektur Perbaikan (5 Pilar)

### Pilar 1 — App Speed, Data & Image Caching
- **Signed URL & Query SWR Cache (`src/lib/cache.ts`)**:
  - In-memory + `AsyncStorage` cache dengan TTL (Signed URLs di-cache 45 menit sebelum expired 60 menit; `units` di-cache 24 jam; `projects` & `daily_logs` memakai pola *stale-while-revalidate* sehingga UI langsung tampil instan lalu sinkron di background).
  - Request deduplication agar pemanggilan paralel ke endpoint yang sama tidak mengirim query ganda.
- **Image Caching (`expo-image`)**:
  - Pasang `expo-image` via `npx expo install expo-image`.
  - Perbarui `FadeImage.tsx` & thumbnail galeri menggunakan `expo-image` (`cachePolicy="memory-disk"`, `transition={250}`).

### Pilar 2 — Fast & Secure Realtime Chat
- **Supabase Realtime (`src/app/chat/[projectId].tsx`)**:
  - Subscribe ke `postgres_changes` (`INSERT` & `UPDATE` pada `chat_messages` filter `project_id=eq.${projectId}`) untuk pesan masuk instan dan pembaruan status `seen` secara real-time.
- **Optimistic Send Queue**:
  - Pesan langsung muncul di layar pengirim dengan status lokal (`sending`), lalu diganti dengan row asli dari server saat ack diterima (deduplikasi berdasarkan `id` / client nonce).
- **Edge Function Opsional (`supabase/functions/send-chat/index.ts`)**:
  - Validasi panjang pesan, rate-limit sederhana, sanitasi teks, dan verifikasi keanggotaan proyek sebelum insert.
- **Unread Badge & `seen` Boolean**:
  - Badge jumlah pesan belum dibaca pada kartu **Diskusi Proyek** di `client/project/[id].tsx` & `mandor/project/[id].tsx`, hanya berubah `seen = true` saat user masuk ke `chat/[projectId].tsx`.

### Pilar 3 — High Security Protection
- **Encrypted Session Storage (`src/lib/supabase.ts`)**:
  - Ganti adapter `AsyncStorage` pada `supabase.auth` menjadi **chunked `expo-secure-store` adapter** (aman untuk token >2048 byte di iOS Keychain & Android Keystore).
- **Hardened RLS (`supabase/migrations/013_hardened_project_rls.sql`)**:
  - Perketat policy `SELECT`/`INSERT`/`UPDATE` pada `quotations`, `rab_items`, `daily_logs`, dan `chat_messages` agar hanya `client_id`, `mandor_id`, `surveyor_id` proyek terkait atau `admin` yang memiliki akses.
- **Input Sanitization (`src/lib/security.ts`)**:
  - Validasi ketat nominal angka, panjang teks, tipe file upload (hanya `jpg/jpeg/png/webp`), dan ukuran maksimal.

### Pilar 4 — Smooth App Animations
- **Staggered `FadeSlideIn` & Layout Transitions**:
  - Transisi halus pada setiap perubahan state kartu, modal, dan daftar log tanpa *blocking spinner*.
  - `expo-image` cross-fade `250ms` untuk seluruh foto proyek, avatar, dan bukti transfer.

### Pilar 5 — Bug Check, Unit & Stress Testing
- **Automated Checks**:
  - `npx expo lint` (0 errors)
  - `npx tsc --noEmit` (0 errors)
  - `cd admin-web; npm run build` (exit code 0)
- **Stress & Logic Test Suite (`scripts/stress-test.mjs`)**:
  - Uji 100+ operasi paralel pada `cache.ts` (verifikasi deduplikasi & TTL eviction).
  - Uji 1.000 kalkulasi RAB acak (verifikasi presisi `weight_percent` total = 100%, `service_fee` percentage/flat, tidak ada `NaN`/`Infinity`).
  - Uji simulasi burst 50 pesan chat berurutan untuk memastikan deduplikasi & urutan kronologis tetap konsisten.

---

## 3. Urutan Eksekusi
1. **Fase 1 (Security & Database):** `expo-secure-store` adapter di `src/lib/supabase.ts`, `src/lib/security.ts`, dan `013_hardened_project_rls.sql`.
2. **Fase 2 (Caching & Speed):** `src/lib/cache.ts`, integrasi ke `src/lib/api.ts`, serta instalasi & integrasi `expo-image` di `FadeImage.tsx`.
3. **Fase 3 (Realtime Fast Chat & Unread Badge):** Realtime subscription + optimistic UI di `chat/[projectId].tsx`, Edge Function `send-chat`, serta badge unread di `client/project/[id].tsx` & `mandor/project/[id].tsx`.
4. **Fase 4 (Verification & Stress Test):** Jalankan `scripts/stress-test.mjs`, `npx expo lint`, `npx tsc --noEmit`, dan `admin-web` build.

# MandorAja v2 — Comprehensive Engineering Progress, Architecture, Flow, Bug & Stress-Test Report

> **Workspace:** `d:\MandorAjav2`
> **Stack:** Expo SDK 58 (React Native 0.88.2, Expo Router) + Vite React TypeScript Tailwind (`admin-web`) + Supabase (Auth, PostgreSQL, Storage, Realtime, Edge Functions)
> **Status:** Implementasi inti, keamanan, caching, realtime chat, admin dashboard, dan verifikasi lint/typecheck/build/stress-test selesai.

---

## 1. Ringkasan Eksekutif

**MandorAja v2** adalah platform manajemen proyek konstruksi dan renovasi rumah dengan 3 peran utama:
1. **Client (Pemilik Proyek)** — Aplikasi Mobile (Expo React Native)
2. **Mandor (Pelaksana & Surveyor Lapangan)** — Aplikasi Mobile (Expo React Native)
3. **Admin / Owner** — Dashboard Web Responsif (`admin-web/`)

Seluruh sistem terhubung ke satu backend **Supabase** (`https://ndjziuriqmcbbutpcvch.supabase.co`) dengan kontrol akses berbasis **Row Level Security (RLS)**, penyimpanan sesi terenkripsi (`expo-secure-store`), caching gambar (`expo-image`), caching data TTL + deduplikasi (`src/lib/cache.ts`), serta chat real-time (`postgres_changes` + optimistic UI).

Peta struktur dari akun kosong sampai proyek selesai ada di [SYSTEM-STRUCTURE.md](./SYSTEM-STRUCTURE.md). Lapisan cache dan chat ada di [CACHE-AND-CHAT.md](./CACHE-AND-CHAT.md). Migrasi `018_chat_load_perf_and_seen_lock.sql` sudah dijalankan di database.

---

## 2. Struktur Direktori & Inventaris File

### A. Aplikasi Mobile (`src/`)
- **`src/app/` (Expo Router)**
  - `_layout.tsx` — Root layout, `AuthProvider`, `BottomSheetModalProvider`, `PaperProvider`.
  - `index.tsx` — Splash & role-based routing gate (`client` → `/client`, `mandor` → `/mandor`).
  - `auth.tsx` — Login, registrasi dengan pemilihan role, verifikasi OTP email.
  - `profile.tsx` — Edit profil (`fullName`, `phone`), upload avatar dengan *fade-in* (`FadeImage`), tombol **Simpan Perubahan** aktif hanya saat ada perubahan (`isDirty`).
  - `change-password.tsx` — Ubah kata sandi dengan re-autentikasi password lama.
  - `client/index.tsx` — Beranda Client, daftar `ProjectCard` dengan `FadeSlideIn` bertahap, pull-to-refresh, dan `CreateProjectSheet` untuk membuat permintaan survei baru.
  - `client/project/[id].tsx` — Detail proyek Client: informasi proyek, foto awal (`PhotoViewer`), rincian **Penawaran RAB Resmi** (`Subtotal Pekerjaan`, `Biaya Jasa`, `Total Penawaran`), tombol **Setujui RAB**, status **Menunggu Pembayaran DP**, **Diskusi Proyek** dengan badge jumlah pesan belum dibaca (`unreadChat`), serta **Riwayat Laporan** (`ProjectLogTimeline`).
  - `mandor/index.tsx` — Beranda Mandor dengan filter status (`Semua`, `Survei`, `Negosiasi RAB`, `Menunggu DP`, `Berjalan`, `Selesai`), pull-to-refresh, dan `FadeSlideIn` bertahap.
  - `mandor/project/[id].tsx` — Workspace lengkap Mandor: informasi proyek + tombol merah **Lihat di Map** (Google Maps), klaim survei, **RAB Builder** (9 Divisi WBS, Spesifikasi RKS, Tipe Biaya `Borongan`/`Material`/`Upah`, Volume, Satuan dari tabel `units`, Harga Satuan, Subtotal & Bobot %, tombol `+ Isi Contoh RAB`), status **RAB Sudah Dikirim** (mencegah kirim ulang), status **Menunggu Pembayaran DP**, **Laporan Progres Harian** (kamera/galeri + persentase + catatan), **Tandai Proyek Selesai (100%)**, **Diskusi Proyek** dengan badge unread, dan `ProjectLogTimeline`.
  - `mandor/project/rab/[id].tsx` — Halaman khusus rincian RAB (navigasi `router.push`) dengan kartu terpisah untuk tiap item agar lega dan mudah dibaca.
  - `chat/[projectId].tsx` — Ruang diskusi real-time (`postgres_changes`), optimistic UI saat kirim pesan dengan deduplikasi `temp-*`, dan pemicu `markChatMessagesSeen` saat user masuk ke ruang chat.

- **`src/components/`**
  - `GradientHeader.tsx` — Header gradien konsisten dengan avatar `FadeImage` dan slot `leading`/`trailing`.
  - `FadeSlideIn.tsx` — Micro-animasi *fade + slide* dengan dukungan `beginY`, `duration`, dan `delay`.
  - `FadeImage.tsx` — Wrapper `expo-image` (`cachePolicy="memory-disk"`, `transition={250}`).
  - `ProjectLogTimeline.tsx` — Stepper vertikal riwayat laporan progres lapangan (judul di dalam kartu).
  - `ProjectCard.tsx`, `CreateProjectSheet.tsx`, `MapLocationPicker.tsx`, `ConfirmDialog.tsx`, `OtpPinInput.tsx`, `FloatingInput.tsx`, `PressableButton.tsx`, `SplashScreen.tsx`.

- **`src/lib/`**
  - `supabase.ts` — Supabase client dengan **chunked `expo-secure-store` adapter** (pembersihan chunk lama saat rotasi/penyusutan token, fallback `AsyncStorage` di web).
  - `cache.ts` — In-memory TTL cache + *in-flight request deduplication* (`cachedFetch`, `getCached`, `setCached`, `invalidateCache`).
  - `security.ts` — `sanitizeText`, `sanitizePositiveNumber`, `validateImageExtension`.
  - `api.ts` — Seluruh fungsi API Supabase (auth, projects, parallel `getSignedPhotoUrls` dengan TTL 45 menit, `submitProjectRab`, `approveQuotation`, `fetchApprovedQuotationForProject`, `fetchDailyLogs`, `submitDailyLog`, `fetchUnits`, `fetchChatMessages`, `sendChatMessage`, `fetchUnreadChatCount`, `markChatMessagesSeen`).
  - `theme.ts` — Palet warna terpusat termasuk `Colors.bgGradient: ['#FFFFFF', '#F1F5F9']`.
  - `types.ts` — Tipe TypeScript (`UserRole`, `ProjectStatus`, `Project`, `RabItemInput`, `DailyLog`).

### B. Admin Web Dashboard (`admin-web/`)
- `admin-web/src/App.tsx` — Dashboard SaaS modern & responsif (Vite + React + TypeScript + Tailwind CSS v4 + Lucide Icons):
  - Halaman Login Admin (`supabase.auth.signInWithPassword`) + tombol Keluar.
  - Sidebar responsif (fixed di desktop, slide-over drawer di mobile/tablet).
  - **Overview:** 4 KPI cards (`Total Proyek`, `Menunggu Survei`, `Sedang Berjalan`, `Proyek Selesai`) + daftar proyek terbaru.
  - **Manajemen Proyek:** Filter status, pencarian, dropdown pilih Mandor dengan tombol konfirmasi **Tugaskan**, serta tombol **Detail** yang membuka modal rincian lengkap (**Rincian RAB & List Bahan**, **RAB Modal Mandor**, **Biaya Jasa**, **Total Penawaran ke Client**, dan **Log Stepper Riwayat Progres Lapangan**).
  - **Verifikasi RAB & DP:**
    - **Review RAB Mandor & Setup Harga Jasa:** Admin memilih tipe jasa **Persentase (%)** atau **Flat (Rp)**, melihat kalkulasi langsung `RAB + Jasa = Total ke Client`, lalu klik **Terbitkan ke Client**.
    - **Antrean Verifikasi DP:** Verifikasi pembayaran DP Client dengan tombol **Verifikasi DP & Mulai**.
  - **Pengguna & Mandor:** Daftar seluruh pengguna (`client`, `mandor`, `admin`).

### C. Database & Edge (`supabase/`)
- `supabase/migrations/`:
  - `001_init_hardened.sql` — Skema inti (`profiles`, `projects`, `quotations`, `payments`, `project_logs`, `chat_messages`, dll.).
  - `002_project_initial_photos.sql` — Foto awal proyek.
  - `003_profile_avatar.sql` — Avatar profil.
  - `004_admin_and_mandor_rls.sql` — `GRANT` & RLS policy Admin + Mandor pada `projects`.
  - `005_rab_items_and_daily_logs.sql` — Tabel `rab_items` & `daily_logs` + RLS.
  - `006_units_table.sql` — Tabel master `units` (26 satuan konstruksi & infrastruktur: `mm`, `cm`, `m`, `km`, `m2`, `m3`, `liter`, `gram`, `kg`, `ton`, `sak`, `pack`, `dus`, `kaleng`, `roll`, `batang`, `lembar`, `buah`, `unit`, `set`, `titik`, `rit`, `ls`, `paket`, `hari`, `jam`).
  - `007_quotation_service_fee.sql` — Kolom `base_amount`, `fee_type`, `fee_value`, `service_fee`, `admin_approved` pada `quotations` + RLS Admin.
  - `008_rab_wbs_and_material_labor.sql` — Kolom `division` (WBS I–IX), `spec`, `cost_type` (`borongan`/`material`/`upah`), `weight_percent` pada `rab_items`.
  - `009_mandor_insert_quotations.sql` — Izin `INSERT` & `SELECT` untuk `mandor` pada `quotations`.
  - `010_client_approve_rab_rls.sql` — Izin `UPDATE` untuk `client` pada proyek & quotation miliknya saat menyetujui RAB.
  - `011_storage_mandor_read.sql` — Izin `SELECT` pada `storage.objects` (`project-photos`).
  - `012_chat_seen.sql` — Kolom `seen boolean` & izin `UPDATE` pada `chat_messages`.
  - `013_hardened_project_rls.sql` — Fungsi `is_project_member(uuid)` dan pengetatan RLS lintas tabel.
- `supabase/functions/send-chat/index.ts` — Edge Function untuk validasi JWT, sanitasi teks, dan insert pesan chat.

---

## 3. Alur Bisnis End-to-End (Verified Flow)

```
1. Client buat proyek + foto + koordinat ──► status: pending_survey
2. Admin pilih Mandor & klik "Tugaskan"    ──► status: negotiating
3. Mandor survei & susun RAB (WBS + Units) ──► quotations (admin_approved = false)
4. Admin review RAB & tambah Jasa (% / Rp) ──► quotations (admin_approved = true)
5. Client lihat RAB + Jasa & "Setujui RAB" ──► status: awaiting_dp
6. Admin klik "Verifikasi DP & Mulai"      ──► status: in_progress
7. Mandor kirim Laporan Harian + Foto      ──► project_logs / daily_logs
8. Mandor klik "Tandai Selesai (100%)"     ──► status: completed + warranty_end_date
```

---

## 4. Daftar Bug yang Ditemukan & Sudah Diperbaiki

| No | Area | Masalah yang Ditemukan | Solusi yang Diterapkan |
| :-: | :--- | :--- | :--- |
| 1 | `admin-web` | Vite `404` karena `--port 5173` terbaca sebagai root folder | Jalankan `npm run dev` bersih |
| 2 | `admin-web` | `504 (Outdated Optimize Dep)` | Restart dengan `npx vite --force` |
| 3 | `admin-web` | Pilih Mandor langsung update tanpa konfirmasi & gagal diam-diam saat RLS menolak | Tambah tombol **Tugaskan** + cek `error` dari Supabase + `004_admin_and_mandor_rls.sql` |
| 4 | `mandor` | Error `Gagal memuat laporan harian` & `relation rab_items does not exist` | Buat tabel `rab_items` & `daily_logs` di `005_rab_items_and_daily_logs.sql` |
| 5 | `mandor` | `submitProjectRab` gagal: `NOT NULL` pada `version`, `items`, `termin_plan`, `estimated_days`, serta `quotations_status_check` | Auto-increment `version`, kirim `itemsJson`, `defaultTerminPlan`, `estimated_days: 14`, dan pakai `DEFAULT` status DB |
| 6 | `client` | `approveQuotation` gagal & status di layar tidak langsung berubah | Tambah fallback direct update + `010_client_approve_rab_rls.sql` + update `projectState` langsung |
| 7 | `mandor` | `useEffect` memicu ESLint `react-hooks/set-state-in-effect` & full-screen spinner | Pindahkan async logic ke IIFE ber-cleanup + hapus `ActivityIndicator` full-screen |
| 8 | `mandor` | Gap antar kartu hilang saat dibungkus `FadeSlideIn` | Tambahkan `style={{ gap: 16 }}` pada `<FadeSlideIn>` |
| 9 | `security` | Token JWT disimpan di `AsyncStorage` biasa & potensi sisa chunk lama saat rotasi | Migrasi ke chunked `expo-secure-store` dengan pembersihan chunk lama di `setItem` |
| 10 | `chat` | Potensi duplikasi pesan optimistic saat event Realtime `INSERT` datang | Deduplikasi `temp-*` terhadap pesan server berdasarkan `senderId` & `content` |

---

## 5. Hal yang Belum Terverifikasi / Perlu Pengujian Lapangan (Device Test)

1. **Uji Perangkat Nyata (`Expo Go` / Development Build):**
   - Uji `SecureStorageAdapter` saat login, token rotation, dan logout berulang di iOS & Android fisik.
   - Uji kamera (`ImagePicker.launchCameraAsync`) dan lokasi GPS (`MapLocationPicker`) di perangkat fisik.
2. **Uji RLS Lintas Akun di Supabase:**
   - Pastikan seluruh migrasi (`004` s/d `013`) sudah dijalankan di Supabase SQL Editor.
   - Uji akses silang: akun Client A tidak bisa membaca `chat_messages` / `quotations` / `daily_logs` milik Client B.
3. **Deploy Edge Function (`send-chat`):**
   - Jika ingin memakai jalur Edge Function untuk chat, deploy dengan `supabase functions deploy send-chat`.

---

## 6. Hasil Verifikasi Otomatis & Stress Test

1. **`node scripts/stress-test.mjs`** → **PASSED (Exit Code 0)**
   - Cache concurrency & deduplication: 150 panggilan paralel → 1 eksekusi fetcher.
   - Presisi kalkulasi RAB: 1.000 skenario acak (verifikasi `weight_percent` total ≈ 100%, `service_fee`, dan `total_amount` finite).
   - Optimistic chat burst: 50 pesan beruntun ter-deduplikasi bersih menjadi tepat 50 pesan.
2. **`npx expo lint`** → **PASSED (Exit Code 0, 0 errors, 0 warnings)**
3. **`npx tsc --noEmit`** → **PASSED (Exit Code 0, 0 errors)**
4. **`cd admin-web; npm run build`** → **PASSED (Exit Code 0, bundle production terbuat di `admin-web/dist/`)**

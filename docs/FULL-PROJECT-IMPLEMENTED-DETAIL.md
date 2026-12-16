# MandorAja v2 — Full Project Implemented Detail

> **Workspace:** `d:\MandorAjav2`
> **Platform:** Expo SDK 58 (React Native 0.88.2, Expo Router) + Vite React TypeScript Tailwind (`admin-web/`) + Supabase (Auth, PostgreSQL, Storage, Realtime, Edge Functions)
> **Dokumen Sumber Terkait:**
> - [MANDORAJA_SPEC.md](file:///d:/MandorAjav2/docs/MANDORAJA_SPEC.md)
> - [IMPROVEMENT_PLAN.md](file:///d:/MandorAjav2/docs/IMPROVEMENT_PLAN.md)
> - [PROGRESS.md](file:///d:/MandorAjav2/docs/PROGRESS.md)
> - [STRESS_TEST_REPORT.md](file:///d:/MandorAjav2/docs/STRESS_TEST_REPORT.md)

---

## 1. Arsitektur Sistem Terpadu

```
┌──────────────────────────────────────────────────────────────────────┐
│                          SUPABASE BACKEND                            │
│  • Auth (Email/Password + Role Metadata: client | mandor | admin)    │
│  • PostgreSQL (13 Migrasi SQL + RLS is_project_member)               │
│  • Storage (project-photos, avatars, payment-proofs)                 │
│  • Realtime (postgres_changes pada chat_messages)                    │
│  • Edge Functions (supabase/functions/send-chat/index.ts)            │
└──────────────────┬───────────────────────────────┬───────────────────┘
                   │                               │
                   ▼                               ▼
┌──────────────────────────────────┐ ┌─────────────────────────────────┐
│   MOBILE APP (Expo React Native) │ │   ADMIN WEB APP (admin-web/)    │
│   • SecureStore Chunked Session  │ │   • Vite + React + Tailwind v4  │
│   • SWR Cache + expo-image       │ │   • Responsive Sidebar / Drawer │
│   • Client & Mandor Role Screens │ │   • KPI Overview & Project List │
│   • Incremental Realtime Chat    │ │   • Mandor Assign & Fee Setup   │
└──────────────────────────────────┘ └─────────────────────────────────┘
```

---

## 2. Daftar Lengkap File yang Diimplementasikan

### A. Aplikasi Mobile (`src/`)
- **Navigasi & Layar (`src/app/`)**:
  - `src/app/_layout.tsx` — Root navigator & providers (`AuthProvider`, `BottomSheetModalProvider`, `PaperProvider`).
  - `src/app/index.tsx` — Splash & role gate (`client` → `/client`, `mandor` → `/mandor`).
  - `src/app/auth.tsx` — Login, registrasi role, OTP email.
  - `src/app/profile.tsx` — Edit profil (`fullName`, `phone`), upload avatar (`FadeImage`), tombol **Simpan Perubahan** dengan *dirty check* (`isDirty`), background `Colors.bgGradient`, dan `FadeSlideIn`.
  - `src/app/change-password.tsx` — Ubah kata sandi dengan re-autentikasi.
  - `src/app/client/index.tsx` — Daftar proyek Client, `FadeSlideIn` bertahap, pull-to-refresh, `CreateProjectSheet`, dan `Colors.bgGradient`.
  - `src/app/client/project/[id].tsx` — Detail proyek Client: foto awal (`PhotoViewer`), rincian **Penawaran RAB Resmi** (`Subtotal Pekerjaan`, `Biaya Jasa`, `Total Penawaran`), tombol **Setujui RAB**, status **Menunggu Pembayaran DP (30%)**, kartu **Diskusi Proyek** dengan badge pesan belum dibaca (`unreadChat`), dan **Riwayat Laporan** (`ProjectLogTimeline`).
  - `src/app/mandor/index.tsx` — Daftar tugas Mandor dengan filter status (`Semua`, `Survei`, `Negosiasi RAB`, `Menunggu DP`, `Berjalan`, `Selesai`), pull-to-refresh, `FadeSlideIn` bertahap, dan `Colors.bgGradient`.
  - `src/app/mandor/project/[id].tsx` — Workspace Mandor: informasi proyek + tombol merah **Lihat di Map** (Google Maps), tombol **Lihat RAB →**, klaim survei, **RAB Builder** (9 Divisi WBS, Spesifikasi RKS, Tipe Biaya `Borongan`/`Material`/`Upah`, satuan dari tabel `units`, `PaperInput` multiline, subtotal & bobot %, tombol `+ Isi Contoh RAB`), status **RAB Sudah Dikirim**, status **Menunggu Pembayaran DP**, **Laporan Progres Harian** (Kamera/Galeri + persentase + catatan), **Tandai Proyek Selesai (100%)**, kartu **Diskusi Proyek** dengan badge `unreadChat`, dan `ProjectLogTimeline`.
  - `src/app/mandor/project/rab/[id].tsx` — Halaman navigasi khusus rincian RAB dengan kartu terpisah dan berlabel jelas per item.
  - `src/app/chat/[projectId].tsx` — Ruang diskusi real-time:
    - Subscription `postgres_changes` (`INSERT`) inkremental dari `payload.new` (tanpa memanggil `load()` penuh).
    - Optimistic UI dengan rekonsiliasi **1-to-1** dan selisih waktu absolut (`Math.abs(...) <= 10000`).
    - Jika kirim gagal, pesan tetap tampil di chat dengan status `failed` dan tombol ikon **`refresh-circle` ("Gagal terkirim • Kirim ulang")** (`handleResend`).
    - Pemicu `markChatMessagesSeen(projectId)` hanya aktif saat user masuk ke halaman chat.

- **Komponen UI (`src/components/`)**:
  - `FadeImage.tsx` — `expo-image` (`cachePolicy="memory-disk"`, `transition={250}`).
  - `FadeSlideIn.tsx` — Micro-animasi *fade + slide* dengan prop `beginY`, `duration`, `delay`.
  - `GradientHeader.tsx` — Header gradien seragam dengan slot `leading`/`trailing` dan avatar `FadeImage`.
  - `ProjectLogTimeline.tsx` — Stepper vertikal riwayat laporan progres dengan judul **Riwayat Laporan** di dalam kartu.
  - `ChatBubble.tsx` — Memoized chat bubble (`function ChatBubble`).

- **Core Library (`src/lib/`)**:
  - `supabase.ts` — Chunked `expo-secure-store` adapter (`CHUNK_SIZE = 1800`) dengan pembersihan chunk lama saat rotasi/penyusutan token.
  - `cache.ts` — In-memory TTL cache + *in-flight request deduplication* (`cachedFetch`, `getCached`, `setCached`, `invalidateCache`).
  - `security.ts` — `sanitizeText`, `sanitizePositiveNumber`, `validateImageExtension`.
  - `api.ts` — Integrasi Supabase + parallel `getSignedPhotoUrls` (TTL 45 menit), `submitProjectRab` (WBS + `version` + `items` + `termin_plan` + `estimated_days`), `approveQuotation`, `fetchApprovedQuotationForProject`, `fetchUnits`, `fetchUnreadChatCount`, `markChatMessagesSeen`.
  - `theme.ts` — `Colors.bgGradient: ['#FFFFFF', '#F1F5F9']`.
  - `types.ts` — `UserRole`, `ProjectStatus`, `Project`, `RabItemInput`, `DailyLog`.

### B. Admin Web Dashboard (`admin-web/`)
- `admin-web/src/App.tsx` & `admin-web/src/lib/supabase.ts`:
  - Login Email/Password Admin (`supabase.auth.signInWithPassword`) + tombol Keluar.
  - Sidebar responsif (desktop fixed + mobile drawer).
  - **Overview:** 4 KPI Cards + daftar proyek terbaru.
  - **Manajemen Proyek:** Filter status, pencarian, penugasan Mandor dengan tombol konfirmasi **Tugaskan**, serta modal **Detail** lengkap (Rincian RAB & List Bahan, RAB Modal Mandor, Biaya Jasa, Total Penawaran, dan Log Stepper Riwayat Progres).
  - **Verifikasi RAB & DP:** Review RAB Mandor dengan setup **Biaya Jasa (`Persentase %` atau `Flat Rp`)** + kalkulasi `RAB + Jasa = Total`, tombol **Terbitkan ke Client**, dan **Verifikasi DP & Mulai**.
  - **Pengguna & Mandor:** Daftar Client, Mandor, dan Admin.

### C. Database Migrations & Edge Functions (`supabase/`)
- `001_init_hardened.sql` s/d `003_profile_avatar.sql` — Skema inti, foto awal proyek, avatar.
- `004_admin_and_mandor_rls.sql` — Akses Admin & Mandor pada `projects`.
- `005_rab_items_and_daily_logs.sql` — Tabel `rab_items` & `daily_logs`.
- `006_units_table.sql` — Tabel `units` + 26 satuan konstruksi & infrastruktur.
- `007_quotation_service_fee.sql` — Kolom `base_amount`, `fee_type`, `fee_value`, `service_fee`, `admin_approved` pada `quotations`.
- `008_rab_wbs_and_material_labor.sql` — Kolom WBS (`division`, `spec`, `cost_type`, `weight_percent`) pada `rab_items`.
- `009_mandor_insert_quotations.sql` — Kebijakan `INSERT`/`SELECT` Mandor pada `quotations`.
- `010_client_approve_rab_rls.sql` — Kebijakan `UPDATE` Client saat menyetujui RAB.
- `011_storage_mandor_read.sql` — Kebijakan baca `storage.objects` (`project-photos`).
- `012_chat_seen.sql` — Kolom `seen boolean` & izin `UPDATE` pada `chat_messages`.
- `013_hardened_project_rls.sql` — Fungsi `is_project_member(uuid)` dan pengetatan RLS lintas tabel.
- `supabase/functions/send-chat/index.ts` — Edge Function opsional untuk validasi & sanitasi pesan chat di server.

---

## 3. Ringkasan Verifikasi & Stress Test

| Jenis Pengujian | Perintah | Hasil Observasi |
| :--- | :--- | :--- |
| Stress & Resilience Test (6 Suites) | `node scripts/stress-test.mjs` | **6 / 6 PASS** (Exit Code `0`) |
| Expo ESLint | `npx expo lint` | **0 error, 0 warning** (Exit Code `0`) |
| TypeScript Typecheck | `npx tsc --noEmit` | **0 error** (Exit Code `0`) |
| Admin Web Production Build | `cd admin-web; npm run build` | **Built cleanly** (Exit Code `0`) |

Rincian lengkap metrik 6 skenario stress test (cache stampede 200 paralel, jaringan lambat 300ms + timeout + retry, rotasi chunk `SecureStore` 100 siklus, 1.000 kalkulasi RAB WBS, chat burst 1-to-1 reconciliation, dan fuzzing sanitasi keamanan) terdokumentasi di [STRESS_TEST_REPORT.md](file:///d:/MandorAjav2/docs/STRESS_TEST_REPORT.md).

---

## 4. Checklist Aktivasi Produksi (Manual)
1. Jalankan seluruh migrasi SQL (`001`–`013`) secara berurutan di **Supabase SQL Editor**.
2. Uji lintas akun di perangkat fisik (`Expo Go` / Development Build): login/logout berulang, kamera, GPS, background-to-foreground Realtime chat, dan verifikasi bahwa akun non-anggota proyek diblokir oleh `is_project_member`.
3. (Opsional) Deploy Edge Function chat jika dipakai: `supabase functions deploy send-chat`.

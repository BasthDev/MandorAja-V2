# MandorAja

Platform manajemen proyek konstruksi & renovasi: **klien** mengajukan survei → **mandor** survei & susun RAB → **admin** terbitkan harga → klien setujui & bayar DP → pengerjaan dengan laporan progres harian betulan (foto) → serah terima.

Repo ini (`D:\MandorAjav2`) berisi **2 komponen aktif** yang berbagi satu backend Supabase.
Ada juga **app Flutter v1** di `D:\MandorAja` (di luar repo ini) — legacy, referensi migrasi saja.

| Komponen | Path | Stack | Status |
| :--- | :--- | :--- | :--- |
| **Mobile App** | repo ini (`src/`) | Expo SDK 58 + React Native + TypeScript + expo-router | **AKTIF — versi utama** |
| **Admin Web** | `admin-web/` | Vite + React + Tailwind v4 + Supabase JS | Aktif — dashboard admin |
| **Mobile App v1** | `D:\MandorAja` | Flutter + Riverpod | Legacy — jangan tambah fitur |

---

## 1. Struktur Proyek

```text
MandorAjav2/
├── app.json                     # Expo config: plugins splash-screen, router root src/app
├── assets/                      # logo.jpg, branding.png, icon, splash assets
├── src/
│   ├── app/                     # Expo Router — setiap file = 1 screen
│   │   ├── _layout.tsx          # Root: GestureHandlerRootView + BottomSheetModalProvider
│   │   │                        #   + PaperProvider (tema #C81E2B) + AuthProvider + Stack
│   │   │                        #   transisi global fade; splash gate via expo-splash-screen
│   │   ├── index.tsx            # Redirect by role → /client | /mandor | /auth
│   │   ├── auth.tsx             # Login / Daftar / OTP 6 digit (Paper inputs, eye toggle,
│   │   │                        #   konfirmasi password saat register)
│   │   ├── profile.tsx          # Profil: avatar upload, nama, WA, ganti password
│   │   ├── change-password.tsx  # Re-auth password lama → updateUser (halaman sendiri)
│   │   ├── chat/
│   │   │   └── [projectId].tsx  # Room diskusi per proyek (shared client↔mandor):
│   │   │                        #   bubble chat, Supabase Realtime, composer multiline
│   │   ├── client/
│   │   │   ├── index.tsx        # Home klien: list proyek, FAB "Survei Baru", pull-refresh
│   │   │   └── project/
│   │   │       ├── [id].tsx     # Detail proyek: info card, kartu RAB ringkas, kartu DP
│   │   │       │                #   (upload bukti TF), card Diskusi, log timeline
│   │   │       └── rab/[id].tsx # Detail RAB & harga: item cards + subtotal/jasa/total
│   │   │                        #   + Setujui RAB / info DP
│   │   └── mandor/
│   │       ├── index.tsx        # Home mandor: filter status chip, list proyek
│   │       └── project/
│   │           ├── [id].tsx     # Detail mandor: info, klaim survei, RAB builder (unit
│   │           │                #   dropdown), laporan harian + foto, tanda selesai
│   │           │                #   (auto-log 100%), card Diskusi
│   │           └── rab/[id].tsx # Rincian RAB yang sudah dikirim
│   ├── components/
│   │   ├── ExpenseRequestModal.tsx # Form pengajuan biaya mandor (tipe/desc/nominal/
│   │   │                            #   struk opsional → expense-receipts)
│   │   ├── ExpenseReceiptThumb.tsx # Thumbnail struk → PhotoViewer fullscreen
│   │   ├── CreateProjectSheet.tsx  # BottomSheetModal form survei (Paper inputs, Menu kategori,
│   │   │                            #   MapLocationPicker, foto 1–5, validasi lengkap,
│   │   │                            #   border radius 24)
│   │   ├── ProjectLogTimeline.tsx  # Timeline log stepper: rail dot+garis, entry terbaru
│   │   │                            #   aksen merah, badge %, foto → PhotoViewer
│   │   ├── PhotoViewer.tsx          # Fullscreen image viewer reusable (Carousel swipe +
│   │   │                            #   counter 1/n) — foto survei & foto laporan
│   │   ├── ConfirmDialog.tsx        # Popup konfirmasi custom (bukan Alert native)
│   │   ├── GradientHeader.tsx       # Header gradasi merah + avatar/chevron 44px
│   │   ├── MapLocationPicker.tsx    # Peta react-native-maps + expo-location (bounds Indonesia)
│   │   ├── OtpPinInput.tsx          # Input OTP 6 kotak
│   │   ├── ProjectCard.tsx          # Kartu proyek + badge status berwarna
│   │   ├── FadeSlideIn.tsx          # Animasi masuk halus
│   │   ├── PressableButton.tsx      # Tombol pressable reusable
│   │   └── SplashScreen.tsx         # Logo center + branding 15% dari bawah
│   └── lib/
│       ├── supabase.ts            # createClient; fallback URL+anon key hardcoded,
│       │                          #   override via EXPO_PUBLIC_SUPABASE_URL/_ANON_KEY
│       ├── auth.tsx               # AuthContext: session + profile cache, navigateByRole()
│       │                          #   (role admin → sign out, admin hanya di web)
│       ├── api.ts                 # Semua fungsi Supabase: projects, logs (project_logs),
│       │                          #   RAB/quotations, payments + DP proof, chat, profile,
│       │                          #   storage signed URLs, upload avatar/foto
│       ├── types.ts               # Project, ProjectStatus, PROJECT_STATUS_LABEL, dll.
│       ├── theme.ts               # Colors (primaryRed #C81E2B, darkNavy, dst.)
│       ├── utils.ts               # phone normalize, Indonesia bounds, friendlyError,
│       │                          #   base64ToArrayBuffer, UUID v4 manual (Hermes)
│       └── rab.ts                 # Helper kalkulasi RAB
├── admin-web/                     # Dashboard admin — lihat §1.2
├── supabase/migrations/           # Semua migrasi SQL (001–014) — canonical copy
├── docs/                          # Dokumentasi tambahan
└── AGENTS.md                      # Rules project (expo install, CNG, docs SDK 58)
```

### 1.2 Admin Web — `admin-web/`

Vite + React + TypeScript + Tailwind v4 + Supabase JS. UI minimalis modern
(font Inter, sidebar terang, kartu border halus).

```text
admin-web/
├── index.html                    # Title "MandorAja Admin", favicon logo.jpg,
│                                #   Google Fonts Inter
├── public/logo.jpg               # Logo app (dipakai di login & sidebar)
└── src/
    ├── main.tsx                  # Entry Vite
    ├── App.tsx                   # Shell tipis (~300 baris): auth state, fetchData,
    │                            #   filter/search, handler mutasi, layout + tab switch
    ├── lib/
    │   ├── supabase.ts           # createClient dari VITE_SUPABASE_URL/_ANON_KEY
    │   ├── types.ts              # Semua interface DB row + STATUS_META + DEMO data
    │   └── navItems.tsx          # Definisi menu sidebar (key, label, icon)
    ├── components/
    │   ├── Sidebar.tsx           # Sidebar terang minimalis + email admin di footer
    │   ├── TopBar.tsx            # Judul tab, search, refresh, logout (blur)
    │   ├── KpiCard.tsx           # Card statistik overview
    │   ├── StorageGallery.tsx    # Thumbnail foto bucket manapun → fullscreen viewer
    │   │                        #   (prev/next + counter, signed URL 1 jam)
    │   ├── PaymentProofThumb.tsx # Thumbnail bukti TF → fullscreen viewer
    │   └── ProjectDetailModal.tsx# Modal detail lengkap: info proyek (klien/mandor/
    │                            #   surveyor/koordinat/garansi), foto survei, rincian
    │                            #   RAB + total, riwayat pembayaran + bukti, log
    │                            #   progres + foto laporan
    └── pages/
        ├── LoginPage.tsx         # Form login + error Supabase (kartu rounded-3xl)
        ├── OverviewPage.tsx      # 4 KPI + proyek terbaru
        ├── ProjectsPage.tsx      # Tabel proyek, filter status, tugaskan mandor
        ├── PaymentsPage.tsx      # Review RAB (fee %/flat) + verifikasi DP bergambar
        └── UsersPage.tsx         # Tabel client/mandor/admin
    index.css                     # Tailwind v4 + font Inter + scrollbar slim
```

> Catatan: `App.tsx` sengaja tetap memegang semua state & fetch (single source of
> truth) — pages menerima data via props. Pola ini memudahkan split lebih lanjut
> (mis. React Query / context) saat fitur bertambah.

### 1.3 Mobile App v1 — `D:\MandorAja` (Flutter, legacy)

```text
lib/
├── main.dart                     # Entry + auth listener → role router
├── core/                         # theme, constants, utils, widgets reusable
│   └── widgets/                  # otp_pin_input, map_location_picker, gradient_header,
│                                #   confirm_dialog, fade_slide_in, dll.
├── models/project_model.dart     # ProjectModel + enum UserRole/ProjectStatus
├── services/supabase_service.dart# Wrapper Supabase (referensi porting ke api.ts v2)
└── features/
    ├── auth/auth_screen.dart     # Login/register/OTP
    ├── splash/splash_screen.dart # Logo + branding
    ├── client/                   # Home + create_project_sheet
    └── mandor/mandor_home_screen.dart
supabase/migrations/              # 001–003 (canonical awal — 004+ ada di repo ini)
```

---

## 2. Fitur per Role

### Client (mobile)
- Daftar + verifikasi OTP email 6 digit, login, ganti password (re-auth, halaman sendiri)
- Profil: upload avatar (bucket `avatars`), edit nama & WA
- Buat pengajuan survei via bottom sheet: judul, kategori (dropdown), deskripsi,
  alamat, **lokasi peta wajib**, foto **min 1 / maks 5**
- Detail proyek: info card (kategori/alamat/koordinat/deskripsi/foto survei fullscreen),
  kartu RAB ringkas → halaman **RAB & Harga** detail per item (uraian, spec, volume,
  harga satuan, subtotal) + Subtotal/Jasa/**Total** → **Setujui RAB** → status DP;
  tombol **Minta Revisi RAB** (sebelum & sesudah approve, via `rpc_request_revision`)
- **Pembayaran Termin**: semua termin `termin_plan` (DP 30% + Termin Progres 40% +
  Pelunasan 30%) — nominal, badge status, thumbnail bukti, upload per termin
  (termin 1 saat `awaiting_dp`, termin ≥2 saat `in_progress`/`completed`) →
  bucket `payment-proofs` → `pending_verification` → admin verifikasi
- Riwayat laporan mandor: timeline stepper + foto thumbnail → fullscreen swipe viewer
- **Diskusi Proyek**: card link → `/chat/[projectId]` — chat text realtime
  (Supabase Realtime, bubble sendiri/partner + nama pengirim)

### Mandor (mobile)
- Home: daftar proyek + filter status (survei/negosiasi/DP/berjalan/selesai)
- Detail proyek: info card sama seperti client + klaim survei (`pending_survey`)
- **RAB Builder** (`negotiating`): item dinamis — divisi, uraian, spec, tipe biaya
  (borongan/material/upah), volume, satuan (dropdown dari tabel `units`, auto-sort
  natural m/m2/m3/m10), harga satuan, subtotal + % — kirim ke admin (satu kali,
  terkunci setelah submit)
- **Laporan harian** (`in_progress`): progress % + catatan + foto (kamera/galeri)
  → upload `project-photos/{project}/{uid}/log_*.jpg` → insert `project_logs`
- **Tandai Selesai** → auto-insert log 100% lalu status `completed`
- Riwayat laporan + foto fullscreen (tetap tampil setelah completed — migrasi 011)
- **Pengajuan Biaya** (`in_progress`): form modal — jenis (material/upah/
  operasional), deskripsi, nominal, foto struk opsional → `expense-receipts` →
  admin approve; list status pengajuan sendiri
- **Diskusi Proyek**: card link → `/chat/[projectId]` — chat text realtime (Supabase
  Realtime) dengan client

### Admin (web)
- Login dashboard (wajib role admin + aktif)
- Overview KPI + proyek terbaru
- Manajemen proyek: filter status, search, **tugaskan mandor** (set `mandor_id`,
  status → `negotiating`)
- Verifikasi RAB & DP: review RAB mandor → atur **biaya jasa** (% atau flat) →
  terbitkan (`admin_approved=true`, hitung `service_fee`+`total_amount`);
  antrean DP → **lihat bukti TF** → verifikasi → `in_progress` / tolak + alasan
- Pengguna: daftar client/mandor/admin
- Modal detail proyek lengkap: info (klien/mandor/surveyor/koordinat/garansi),
  **foto survei**, rincian RAB + total, **riwayat pembayaran + bukti TF**,
  log progres + **foto laporan** (semua via signed URL + fullscreen viewer)

---

## 3. Alur End-to-End (Project Lifecycle)

```text
pending_survey          negotiating            awaiting_dp          in_progress              completed
     │                      │                       │                      │                      │
 Client buat survei    Admin tugaskan mandor   Client setujui RAB   Admin verif DP         Mandor lapor
 (foto + lokasi)            ↓                   (approveQuotation)  (status → in_progress)  harian + foto
                      Mandor klaim survei          ↓                      ↓                  Mandor "Selesai"
                      → susun RAB → kirim     Admin review RAB      Mandor langsung        → auto log 100%
                      (quotations, items)    + fee jasa → terbit   dikerjakan             → status completed
                                             (admin_approved)                            → garansi via
                                                                                          warranty_end_date

  ↩ REVISI: client "Minta Revisi RAB" (negotiating ATAU awaiting_dp)
    → rpc_request_revision → quotation 'revision_requested' (+ payments
    dibatalkan jika sudah approve) → project kembali negotiating →
    mandor kirim versi baru → admin terbitkan ulang

  → PEMBAYARAN: termin_plan 3 tahap (DP 30% / Termin Progres 40% /
    Pelunasan 30%) — client upload bukti per termin → admin verifikasi.
    Hanya DP yang memicu awaiting_dp → in_progress.
```

Catatan flow:
- `projects.status` dijaga trigger `enforce_project_status_transition` — transisi
  hanya boleh sesuai urutan di atas.
- `project_logs` punya trigger `enforce_monotonic_progress`: hanya saat
  `in_progress`, dan `progress_percentage` tidak boleh lebih kecil dari maks sebelumnya.
- `quotations`: mandor insert → admin update `admin_approved`+fee → client approve
  via RPC `rpc_approve_quotation` (fallback update langsung).
- `payments`: client insert/update DP (termin_order=1) → `pending_verification` →
  admin verify → `verified` + project → `in_progress`. Maks 5x upload attempt.
- `chat_messages`: per-project, client↔mandor (admin read), text/image;
  insert dibatasi status proyek aktif (client bisa sampai masa garansi).

---

## 4. Backend & Database (Supabase)

Semua backend = **Supabase** (Postgres + Auth + Storage + RLS). Tidak ada server
custom — client talk langsung ke Supabase dengan anon key; keamanan murni RLS.

### Tabel utama (`public`)

| Tabel | Isi | Catatan |
| :--- | :--- | :--- |
| `profiles` | id (=auth.uid), full_name, phone, role, is_active, avatar_url, timestamps | role: client/mandor/admin |
| `projects` | client_id, title, category, description, address, lat/lng, status, photo_paths, mandor_id, surveyor_id, warranty_end_date | status enum di §3 |
| `survey_reports` | project_id, surveyor_id, field_notes, estimated_volume, photo_paths | hasil survei mandor |
| `quotations` | project_id, version, items (JSONB), base_amount, fee_type/value, service_fee, total_amount, admin_approved, status | items: uraian/spec/cost_type/vol/unit/harga |
| `payments` | project_id, quotation_id, termin_order/name, amount, proof_image_path, upload_attempt_count (≤5), status, rejection_reason, verified_by/at | DP/termin — client upload bukti → admin verifikasi |
| `project_logs` | client_report_id (UUID unik), project_id, mandor_id, progress_percentage, notes, photo_paths, created_at | **bukan `daily_logs`** — `daily_logs` (migrasi 005) legacy, jangan dipakai |
| `project_expenses` | pengajuan biaya mandor (material/labor/operational) + receipt_path + status pending/approved/rejected | Mandor ajukan + admin approve (migrasi 014) |
| `chat_messages` | project_id, sender_id, message_type (text/image/quotation_card), content, quotation_id | Chat per proyek client↔mandor, **Supabase Realtime** (migrasi 013+014) |
| `units` | kode & nama satuan RAB (m2, m3, ls, dll.) | dipakai RAB builder |
| `push_tokens` | token Expo push per user | infrastruktur notif |
| `audit_logs` | jejak aksi admin | read-only admin |
| `app_settings` | konfigurasi global | read authenticated |

### Storage buckets (private, semua butuh signed URL)

| Bucket | Dipakai untuk | Path policy |
| :--- | :--- | :--- |
| `project-photos` | foto survei proyek & foto laporan harian | `{project_id}/{user_id}/{file}.jpg` — INSERT: admin, client pemilik, surveyor (pending_survey), mandor (in_progress); SELECT sama + mandor assigned semua status (migrasi 011) |
| `avatars` | foto profil | `{user_id}/avatar.jpg` — hanya milik sendiri (migrasi 003) |
| `payment-proofs` | bukti transfer DP | `{project_id}/{payment_id}/...` max 6 file |
| `expense-receipts` | struk pengeluaran mandor | `{project_id}/{user_id}/...` — INSERT mandor (in_progress), SELECT mandor sendiri + admin |

### Migrasi (`supabase/migrations/` — canonical copy di repo ini)

| File | Isi |
| :--- | :--- |
| `001_init_hardened.sql` | Schema inti: `private` schema, semua tabel, trigger status & monotonic progress, RLS lengkap, per-column GRANT, bucket + policy, hardened RPCs |
| `002_project_initial_photos.sql` | `projects.photo_paths` + policy update foto survei |
| `003_profile_avatar.sql` | `profiles.avatar_url`, GRANT update phone/avatar, bucket `avatars` + policy |
| `004_admin_and_mandor_rls.sql` | Akses admin penuh; mandor baca proyek assigned/pending semua status |
| `005_rab_items_and_daily_logs.sql` | `rab_items` & `daily_logs` (**legacy — app pakai `project_logs`**) |
| `006_units_table.sql` | Tabel `units` satuan RAB |
| `007_quotation_service_fee.sql` | Kolom fee di `quotations` |
| `008_rab_wbs_and_material_labor.sql` | Item RAB: divisi/WBS, spec, cost_type, bobot |
| `009_mandor_insert_quotations.sql` | Mandor boleh insert quotations |
| `010_client_approve_rab_rls.sql` | Client update status project & quotations miliknya (approve RAB) |
| `011_mandor_read_completed_history.sql` | Mandor assigned tetap baca `project_logs` + foto di semua status (completed/cancelled) |
| `012_payments_dp_flow.sql` | Policy INSERT/UPDATE `payments` (client upload bukti DP) + bucket `payment-proofs` |
| `013_chat_mandor_access.sql` | RLS `chat_messages`: mandor assigned boleh SELECT + INSERT text/image (client tetap bisa sampai masa garansi) |
| `014_expenses_admin_update_and_realtime.sql` | `chat_messages` masuk publication `supabase_realtime` (chat realtime) + GRANT/policy UPDATE `project_expenses` untuk admin approve/reject |
| `015_cash_visibility_and_client_update_lockdown.sql` | **Lockdown RLS client**: client UPDATE `quotations`/`projects` hanya kolom yang aman (approve RAB wajib lewat RPC `rpc_approve_quotation`); `quotations_select` diperketat (tidak lagi `USING (true)`); policy SELECT `payments` untuk mandor (rekonsiliasi kas) |
| `016_rab_revision_post_approval.sql` | State machine izinkan `awaiting_dp → negotiating`; `rpc_request_revision` dua fase (revisi sebelum & sesudah approve — payments dibatalkan); resubmit bukti termin dibatasi per status proyek |

⚠️ **Wajib dijalankan manual** di Supabase Dashboard → SQL Editor secara berurutan.
Status: **001–015 sudah dijalankan**; **016 perlu di-run** (revisi RAB pasca-approve + termin pelunasan).

### Konfigurasi

- **App**: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` di `.env`
  (jangan commit `.env`; lihat `.env.example`). `src/lib/supabase.ts` **env-only** —
  throw error eksplisit saat startup jika env kosong (tidak ada fallback hardcoded).
- **Admin web**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` di `admin-web/.env`.
- **Auth**: email+password, OTP 6 digit via email (Resend SMTP), phone disimpan
  format `62xxx` (cek `profiles.phone ~ '^62[0-9]{8,13}$'`).

---

## 5. Commands

```bash
# Mobile app (root repo)
npx expo install <pkg>     # WAJIB untuk semua dependency
npx expo start             # dev server → scan QR Expo Go (SDK 58)
npx tsc --noEmit           # typecheck
npx expo lint              # lint
npx expo-doctor            # health check dependency

# Admin web
cd admin-web
npm run dev                # vite dev server (localhost:5173)
npm run build              # tsc -b + vite build → dist/
npm run lint               # oxlint
```

Verifikasi terakhir: `tsc` ✅ `expo lint` ✅ (app); admin-web `tsc -b` + `oxlint` + `vite build` ✅.

---

## 6. Roadmap / Rencana Fitur

| Fitur | Status | Catatan |
| :--- | :--- | :--- |
| Upload bukti DP (client) + verifikasi bergambar (admin) | **Selesai (v1)** | Client upload bukti TF → `payment-proofs` → `pending_verification`; admin web tampilkan gambar + verify/tolak |
| Chat proyek | **Selesai (v2)** | `/chat/[projectId]` shared client↔mandor via **Supabase Realtime** postgres_changes. Next: kirim gambar, "tag proyek" lintas sesi, unread badge |
| Payment gateway (Midtrans/Xendit/dsb.) | **Nanti** | DP & termin via gateway; `payments` + `payment-proofs` sudah jadi fallback manual |
| Pengajuan biaya mandor (`project_expenses`) | **Selesai (v1)** | Mandor: form di detail proyek (tipe/desc/nominal/struk opsional) → `expense-receipts`; admin web: antrean approve/tolak di tab Verifikasi |
| Ringkasan kas proyek | **Selesai (v1)** | "Ringkasan Kas" di modal detail admin + grid kas di detail mandor: Dana Masuk (payments verified) vs Biaya Disetujui (expenses approved) vs Menunggu vs **Sisa Kas** + pagu RAB modal |
| Termin pelunasan (3 tahap) | **Selesai (v1)** | `termin_plan` DP 30%/Progres 40%/Pelunasan 30% auto-insert ke `payments` saat approve; client upload bukti per termin; admin verif hanya DP yang trigger `in_progress` |
| Revisi RAB oleh klien | **Selesai (v1)** | Tombol "Minta Revisi" di halaman RAB (negotiating & awaiting_dp) → `rpc_request_revision` → project kembali `negotiating` → mandor kirim versi baru |
| Notifikasi push | Infrastruktur siap | `push_tokens` ada; perlu setup Expo push / FCM |
| Deploy admin-web | Belum | `npm run build` → hosting statis (Vercel/Netlify/VM) |
| Admin di mobile | Tidak direncanakan | Admin sengaja dibatasi ke web (mobile auto sign-out role admin) |

---

## 7. Saran & Catatan Penting

1. **Jangan pakai `daily_logs`** — itu tabel legacy dari migrasi 005. Semua kode
   app & web memakai **`project_logs`** (`progress_percentage`, `client_report_id`).
2. **Upload foto wajib format path `{project_id}/{user_id}/file.jpg`** — policy
   storage menolak path lain. Bucket hanya menerima `image/jpeg` & `image/png`.
3. **`crypto.randomUUID` tidak ada di Hermes** — generate UUID manual (lihat
   `submitDailyLog` di `api.ts`).
4. **Insert log harus sebelum update status `completed`** — trigger menolak log
   saat status bukan `in_progress`.
5. **Admin web butuh `.env`** (`VITE_SUPABASE_*`) — tanpa itu jalan mode demo
   data palsu.
6. **Flutter v1 (`D:\MandorAja`) adalah referensi migrasi** — jangan tambah fitur
   baru di sana; semua pengembangan baru di repo ini.
7. **Uji migrasi baru selalu di SQL Editor dulu** — app tidak auto-migrate.
8. **`surveyor_id` vs `mandor_id`** — `handleAssignMandor` di web sudah
   diperbaiki: hanya mengisi `surveyor_id` jika masih NULL (tidak menimpa
   surveyor yang sudah klaim). `audit_logs` belum ditampilkan di web.
9. **Approve RAB wajib lewat RPC** — `api.ts approveQuotation()` hanya memanggil
   `rpc_approve_quotation` (validasi versi terbaru + auto-insert payments +
   audit log). Jangan tambahkan fallback UPDATE langsung — migrasi 015 sudah
   mengunci UPDATE client di `quotations`/`projects` ke kolom aman.
10. **`quotations_select` tidak lagi `USING (true)`** (migrasi 015) — sebelum itu
    semua user login bisa membaca harga RAB semua proyek.

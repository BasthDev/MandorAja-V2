# MandorAja v2 — Full System & Role Specification

> **Platform:** Expo React Native (Mobile: Client & Mandor) + Vite React Tailwind (Web: Admin Dashboard) + Supabase (Auth, Postgres, Storage, RLS).

---

## 1. Arsitektur Sistem

```
┌─────────────────────────────────────────────────────────────────┐
│                        SUPABASE BACKEND                         │
│  • Auth (Email/Password + Role Metadata)                        │
│  • PostgreSQL (profiles, projects, rab_items, daily_logs, ...)  │
│  • Storage (project-photos, rab-docs, dp-proofs, avatars)       │
│  • Row Level Security (RLS) per Role                            │
└───────────────┬───────────────────────────────┬─────────────────┘
                │                               │
                ▼                               ▼
┌───────────────────────────────┐ ┌───────────────────────────────┐
│   MOBILE APP (MandorAjav2)    │ │   ADMIN WEB APP (admin-web)   │
│   Expo Router + React Native  │ │   Vite + React + Tailwind     │
│   • Client Role               │ │   • Responsive Sidebar/Drawer │
│   • Mandor Role               │ │   • KPI & Analytics           │
└───────────────────────────────┘ │   • Project & Mandor Assign   │
                                  │   • RAB & DP Verification     │
                                  │   • User Management           │
                                  └───────────────────────────────┘
```

---

## 2. Role & Hak Akses

| Role | Platform | Tanggung Jawab Utama |
| :--- | :--- | :--- |
| **`client`** | Mobile App | Membuat proyek, mengunggah foto awal & lokasi peta, meninjau & menyetujui/revisi RAB, mengunggah bukti DP, memantau progres harian, melihat garansi. |
| **`mandor`** | Mobile App | Melihat proyek tersedia untuk survei, mengklaim survei, menyusun & mengirim RAB, mengunggah laporan progres harian + foto lapangan, menyelesaikan proyek. |
| **`admin`** | Web Dashboard | Memantau KPI platform, menugaskan Mandor/Surveyor ke proyek, memverifikasi RAB & bukti pembayaran DP, mengelola data pengguna & mandor. |

---

## 3. Siklus Hidup Proyek (Project Lifecycle)

```
pending_survey ──► negotiating ──► awaiting_dp ──► in_progress ──► completed
      │                 │               │               │
      └─────────────────┴───────────────┴───────────────┴──► cancelled
```

1. **`pending_survey` (Menunggu Survei):** Client membuat proyek baru beserta alamat, titik koordinat peta, deskripsi, dan foto awal.
2. **`negotiating` (Negosiasi RAB):** Mandor mengklaim survei, melakukan survei lapangan, lalu menyusun rincian RAB (uraian, volume, satuan, harga satuan). Client meninjau RAB dan dapat **Setujui** atau **Minta Revisi**.
3. **`awaiting_dp` (Menunggu DP):** Setelah RAB disetujui, Client mengunggah bukti transfer DP. Admin memverifikasi pembayaran DP.
4. **`in_progress` (Sedang Berjalan):** Mandor mengerjakan proyek dan mengirimkan **Daily Progress Log** (persentase progres, catatan lapangan, foto progres) secara berkala.
5. **`completed` (Selesai):** Progres mencapai 100%, proyek ditandai selesai, dan masa garansi (`warranty_end_date`) aktif.
6. **`cancelled` (Dibatalkan):** Proyek dibatalkan oleh Client atau Admin sebelum selesai.

---

## 4. Rincian Layar per Role

### A. Shared Screens (Mobile)
- **`/` (`index.tsx`)**: Splash / auth gate yang mengarahkan user berdasarkan role (`client` → `/client`, `mandor` → `/mandor`).
- **`/auth`**: Login & Register dengan pemilihan role (`client` / `mandor`), OTP/verifikasi, dan validasi.
- **`/profile`**: Edit profil, upload avatar, lihat role, dan tombol logout.
- **`/change-password`**: Ubah kata sandi akun.

### B. Client Role (`src/app/client/`)
- **`/client` (`index.tsx`)**:
  - Header dengan sapaan nama user & tombol profil.
  - Filter status proyek (Semua, Menunggu Survei, Negosiasi, Menunggu DP, Berjalan, Selesai).
  - Daftar `ProjectCard` dengan pull-to-refresh.
  - FAB / tombol **Buat Proyek Baru** (`CreateProjectSheet` dengan `MapLocationPicker` & multi-foto).
- **`/client/project/[id]` (`project/[id].tsx`)**:
  - Detail lengkap proyek, status badge, galeri foto awal, dan lokasi.
  - **Panel RAB** (saat `negotiating`): rincian item RAB, total biaya, tombol **Setujui RAB** & **Minta Revisi**.
  - **Panel Pembayaran DP** (saat `awaiting_dp`): instruksi transfer & upload bukti DP.
  - **Timeline Progres Harian** (saat `in_progress` / `completed`): daftar log harian, persentase progres, dan foto lapangan.
  - **Info Garansi** (saat `completed`).

### C. Mandor Role (`src/app/mandor/`)
- **`/mandor` (`index.tsx`)**:
  - Tab filter: **Tersedia (Survei)**, **Tugas Saya**, **Berjalan**, **Selesai**.
  - Daftar proyek dengan badge status & lokasi.
  - Navigasi ke `/mandor/project/[id]`.
- **`/mandor/project/[id]` (`project/[id].tsx`)**:
  - Informasi proyek, alamat, tombol **Lihat di Map** (Google Maps), dan foto awal dari Client.
  - **Klaim Survei** (saat `pending_survey` & belum ada mandor).
  - **RAB Builder** (saat `negotiating`): 9 divisi WBS, spesifikasi RKS, tipe biaya (`Borongan`/`Material`/`Upah`), satuan dari tabel `units`, kalkulasi subtotal & bobot % otomatis, dan kirim RAB ke Admin (`admin_approved = false`).
  - **Input Progres Harian** (saat `in_progress`): persentase progres, catatan lapangan, upload foto progres (Kamera / Galeri), dan tombol **Tandai Selesai** jika progres 100%.
- **`/mandor/project/rab/[id]` (`project/rab/[id].tsx`)**:
  - Halaman khusus rincian RAB dengan kartu terpisah per item.
- **`/chat/[projectId]` (`chat/[projectId].tsx`)**:
  - Ruang diskusi proyek real-time (`postgres_changes`), optimistic UI, dan pemicu `seen = true` saat user masuk ke halaman chat.

### D. Admin Web Dashboard (`admin-web/`)
- **Responsive Layout**: Sidebar tetap di desktop (`lg+`), drawer/hamburger menu di tablet & mobile, top bar dengan pencarian & profil admin.
- **Overview (`/`)**: 4 KPI Cards (Total Proyek, Menunggu Survei, Sedang Berjalan, Total Nilai RAB), grafik distribusi status proyek, dan aktivitas terbaru.
- **Manajemen Proyek (`/projects`)**: Tabel proyek dengan filter status & pencarian, modal detail proyek, dan fitur **Tugaskan Mandor**.
- **Verifikasi RAB & DP (`/payments`)**: Daftar proyek `awaiting_dp` & `negotiating` untuk verifikasi bukti DP dan persetujuan admin.
- **Manajemen Pengguna (`/users`)**: Daftar Client, Mandor, dan Admin dengan pencarian, filter role, dan status aktif.

---

## 5. Struktur Database Utama (Supabase)

- **`profiles`**: `id`, `full_name`, `phone`, `role` (`client` | `mandor` | `admin`), `avatar_url`, `created_at`
- **`projects`**: `id`, `client_id`, `surveyor_id`, `mandor_id`, `title`, `category`, `description`, `address`, `latitude`, `longitude`, `status`, `photo_paths`, `warranty_end_date`, `created_at`
- **`quotations`**: `id`, `project_id`, `version`, `items`, `termin_plan`, `estimated_days`, `base_amount`, `fee_type` (`percentage` | `flat`), `fee_value`, `service_fee`, `total_amount`, `admin_approved`, `status`, `created_at`
- **`rab_items`**: `id`, `quotation_id`, `project_id`, `division`, `description`, `spec`, `cost_type`, `volume`, `unit`, `unit_price`, `total_price`, `weight_percent`
- **`units`**: `id`, `code`, `name`, `category`
- **`daily_logs` / `project_logs`**: laporan progres harian, persentase progres, catatan, dan foto lapangan
- **`chat_messages`**: `id`, `project_id`, `sender_id`, `message_type`, `content`, `seen`, `created_at`
- **`payments`**: `id`, `project_id`, `amount`, `proof_url`, `status` (`pending` | `verified` | `rejected`), `created_at`

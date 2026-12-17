# Cache data dan chat

Dokumen ini menjelaskan cara daftar proyek dan ruang chat memuat data, berapa banyak request yang dikirim, dan batas keamanan yang menahan data itu.

## Tujuan

- Buka beranda dan ruang chat dengan data terakhir segera, lalu segarkan dari jaringan.
- Kirim pesan tanpa mengunduh ulang seluruh riwayat.
- Satu request yang sama tidak jalan dua kali bersamaan.
- Cache tidak boleh pindah ke akun lain, dan tidak ditulis ke disk.

## Cache di memori

Implementasi: `src/lib/cache.ts`.

Setiap entri punya dua batas waktu:

| Batas | Arti |
| --- | --- |
| Fresh | `cachedFetch` mengembalikan nilai ini tanpa jaringan |
| Stale | Masih boleh dilukis di layar (`peekCached`) dan dipakai jika jaringan gagal, selama bukan refresh paksa |

Ada tiga pengaman lagi:

1. **Deduplikasi.** Pemanggilan dengan kunci yang sama menunggu Promise yang sedang berjalan.
2. **LRU 200 entri.** Entri yang paling lama tidak disentuh dibuang. Ini mencegah daftar proyek, nama, dan signed URL menumpuk selama sesi panjang.
3. **Epoch.** `invalidateCache` dan pergantian user menaikkan epoch. Request yang sudah terlanjur jalan tidak menulis kembali ke cache setelah dibatalkan.

`bindCacheUser` dipanggil dari `AuthProvider` saat sesi ada, dan dari `signOut`. Bind pertama tidak menghapus apa pun. Bind ke user lain, atau ke `null` saat logout, mengosongkan seluruh Map. Cache tidak masuk AsyncStorage: isi chat dan daftar proyek adalah data pribadi, dan perangkat yang sama bisa dipakai lebih dari satu akun.

### Kunci dan TTL

Kunci pengguna berbentuk `u:<userId>:<suffix>`. Referensi bersama memakai kunci tetap.

| Data | Kunci | Fresh | Stale tambahan | Catatan |
| --- | --- | --- | --- | --- |
| Daftar proyek | `u:<id>:list:projects` | 20 dtk | 5 menit | Pull-to-refresh memakai `force` |
| Detail proyek | `u:<id>:project:<projectId>` | 20 dtk | 5 menit | `null` tidak disimpan |
| Laporan harian | `u:<id>:logs:<projectId>` | 20 dtk | 5 menit | Hanya kolom yang dipakai UI |
| Halaman chat terbaru | `u:<id>:chat:<projectId>:latest` | 15 dtk | 1 menit | Layar chat tetap `force` saat dibuka |
| Nama profil | `u:<id>:name:<profileId>` | 10 menit | 10 menit | Hanya id yang belum ada di cache yang di-query |
| Satuan RAB | `ref:units` | 24 jam | 24 jam | Daftar kosong tidak disimpan; UI punya fallback |
| Signed URL foto | `signedUrl:<path>` | 45 menit | 10 menit | URL kosong tidak disimpan. URL Supabase berlaku 60 menit |
| Signed URL gambar chat | `chatSigned:<path>` | 45 menit | 10 menit | Sama seperti foto proyek |

Halaman chat yang lebih lama (`before`) tidak masuk kunci "latest", supaya scroll ke atas tidak menimpa halaman pertama.

Cache daftar, detail, dan laporan dibuang setelah membuat proyek, mengklaim survei, mengirim RAB, mengubah status, atau mengirim laporan harian. Cache chat dibuang setelah insert pesan.

### Cara layar memakainya

Beranda, detail proyek, RAB, dan chat tidak lagi menutup halaman dengan spinner layar penuh. Header tetap tampil. Kalau cache ada, isi langsung dipakai. Kalau belum ada, area isi kosong sampai data datang, lalu `fetchProjects()` atau fetch halaman itu menyegarkan. Pull-to-refresh memanggil `fetchProjects({ force: true })`. Kalau refresh paksa gagal, daftar yang sudah tampil tidak diganti dengan array kosong.

Ruang chat melakukan hal yang sama dengan `peekProject` dan `peekChatMessages`. Buka kedua kalinya melukis riwayat terakhir segera. `fetchChatMessages(projectId, { force: true })` tetap berjalan supaya pesan yang masuk saat layar tertutup tidak tertahan TTL 15 detik.

## Chat: fetch

`fetchChatMessages` tidak lagi `select('*')` tanpa batas.

Query halaman:

```sql
select id, project_id, sender_id, message_type, content,
       quotation_id, created_at, seen
from public.chat_messages
where project_id = $1
  -- and created_at < $2   -- hanya untuk halaman lebih lama
order by created_at desc
limit 50;
```

Hasil dibalik di klien agar urutan tampilan tetap dari yang lama ke yang baru. FlatList `inverted` lalu membaliknya lagi untuk menaruh pesan terbaru di bawah.

Index yang sudah ada, `idx_chat_messages_project_created (project_id, created_at)`, mendukung filter + urutan ini lewat pemindaian mundur. Tidak ditambah btree kedua pada kolom yang sama.

Gambar tidak lagi minta signed URL satu per satu. Path yang belum ada di cache dikirim sekali lewat `storage.createSignedUrls`. Path yang masih fresh dilewati.

Nama pengirim diambil lewat `getProfileNames`, yang hanya men-query id yang belum di-cache.

Identitas pengirim untuk kirim, badge belum dibaca, dan tandai dibaca memakai `getSession()` (JWT yang sudah ada di perangkat). `getUser()` memukul server Auth pada setiap aksi. RLS tetap yang memutuskan apakah baris itu boleh dibaca atau ditulis.

Badge belum dibaca tetap satu query `count` dengan `head: true` (tanpa mengunduh baris). Index parsialnya ada di migrasi 018.

`markChatMessagesSeen` menunggu 400 ms dan menggabungkan event buka layar serta beberapa insert realtime menjadi satu `UPDATE`.

### Memuat pesan lebih lama

Saat daftar di-scroll sampai pesan tertua, layar memanggil `fetchChatMessages(projectId, { before })`. `before` adalah `created_at` pesan tertua yang sudah ada. Halaman berikutnya disisipkan di depan. Kalau jumlah baris kurang dari 50, tidak ada permintaan berikutnya.

## Chat: kirim

Alur teks:

1. UI menambah gelembung `temp-*` dengan status `sending` dan mengosongkan input.
2. `sendChatMessage` memotong teks (maks. 3000, sama dengan check database), lalu `insert ... select` satu baris.
3. Layar mengganti `temp-*` dengan id server. Tidak ada `fetchChatMessages` ulang.
4. Realtime `INSERT` yang datang kemudian mengenali id yang sama, atau mencocokkan gelembung `temp-*`, dan tidak menduplikasi.
5. Gambar lokal (`localUri`) dipertahankan saat baris server menggantikan gelembung, jadi pratinjau tidak berkedip menunggu signed URL.

Gambar mengikuti urutan yang sama setelah upload ke bucket `chat-images`. Path tetap `{projectId}/{userId}/{waktu}.jpg`, sesuai kebijakan storage di migrasi 017.

Timeout kirim 15 detik dibatalkan kalau insert selesai lebih dulu, supaya Promise timeout tidak menjadi rejection yang tidak ditangkap.

## Keamanan

### Cache

- Tidak ada cache disk untuk daftar proyek atau isi chat.
- Kunci daftar, detail, laporan, chat, dan nama diawali user id.
- Logout dan pergantian user menghapus semua entri, termasuk signed URL.

### Update pesan

Sebelum migrasi 018, `GRANT UPDATE` pada `chat_messages` mencakup semua kolom, dan policy `Authenticated mark chat_messages seen` mengizinkan user terautentikasi mengubah baris selama `sender_id <> auth.uid()`, tanpa cek keanggotaan proyek. Itu memungkinkan perubahan `content` pesan orang lain.

`supabase/migrations/018_chat_load_perf_and_seen_lock.sql` menggantinya dengan:

- `REVOKE UPDATE` lalu `GRANT UPDATE (seen)` saja.
- Policy `chat_mark_seen`: baris harus `seen = false`, pengirim bukan diri sendiri, dan `private.can_access_chat_project(project_id)` benar.
- `WITH CHECK` mengharuskan hasil akhirnya `seen = true`. User tidak bisa mengembalikan pesan menjadi belum dibaca, dan tidak bisa mengubah isi.

`auth.uid()` dan helper keanggotaan dibungkus `(SELECT ...)` supaya Postgres menghitung nilainya sekali per pernyataan, sesuai pola performa RLS. `can_access_chat_project` sudah `SECURITY DEFINER` dan `STABLE` di migrasi 017, dan tetap memeriksa `auth.uid()` di dalam fungsi.

### Index

| Index | Untuk query |
| --- | --- |
| `idx_projects_client_created (client_id, created_at DESC)` | Daftar proyek pemilik, terbaru dulu. Prefix `client_id` juga melayani RLS |
| `idx_projects_mandor_created (mandor_id, created_at DESC) WHERE mandor_id IS NOT NULL` | Daftar dan RLS mandor yang sudah ditugaskan. Lebih kecil karena proyek tanpa mandor tidak masuk |
| `idx_chat_messages_unread (project_id, sender_id) WHERE seen = false` | Badge `seen = false AND sender_id <> saya` |

`idx_projects_client_id` dan `idx_projects_mandor_id` dihapus karena prefix index komposit sudah menutup pencarian kesetaraan itu. Pencarian `mandor_id IS NULL` tidak memakai index parsial; daftar admin tidak memfilter dengan cara itu.

## Menerapkan migrasi

File: `supabase/migrations/018_chat_load_perf_and_seen_lock.sql`.

Jalankan terhadap database Supabase project yang sama dengan aplikasi, setelah migrasi 017 (fungsi `private.can_access_chat_project` harus sudah ada). Sampai migrasi ini jalan, aplikasi tetap bisa menandai pesan dibaca lewat policy lama, tetapi kunci kolom `seen` dan index baru belum aktif.

Perilaku klien (halaman 50 pesan, batch signed URL, cache) tidak menunggu migrasi.

## Yang sengaja tidak dilakukan

- Cache disk untuk chat dan daftar proyek. Kecepatan buka kedua kalinya datang dari memori proses, bukan dari menyimpan percakapan di AsyncStorage.
- Mengganti `getUser()` pada aksi sensitif di luar chat (ganti password, peran). Jalur itu masih memvalidasi user ke server Auth.
- Pagination mundur memakai `created_at` saja. Dua pesan dengan timestamp yang benar-benar sama bisa terlewat satu; `created_at` default `now()` dan presisinya mikrodetik, jadi ini jarang.

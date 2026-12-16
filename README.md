# CloudPad++ (CloudNote) — Cloud Sync Web Notepad

Aplikasi web editor teks & kode modern bergaya **Notepad++** yang responsif untuk Desktop, Tablet, dan HP. Dilengkapi autentikasi dan sinkronisasi *real-time* lintas perangkat menggunakan **Supabase**.

---

## Fitur Utama

- **Multi-Tab Editor:** Buat, tutup, duplikat, dan ganti nama tab (klik dua kali pada judul). Ekstensi file seperti `.js`, `.py`, `.json`, `.sql`, `.md` otomatis mengaktifkan syntax highlighting.
- **Syntax Highlighting (CodeMirror 6):** Mendukung banyak bahasa (JS/TS, Python, HTML, CSS, JSON, SQL, PHP, XML, Markdown, dll) serta pemilihan bahasa manual di status bar.
- **Find & Replace:** Pencarian teks lengkap (`Ctrl+F` / `Cmd+F`) dengan dukungan case-sensitive dan regex.
- **Text & File Utilities:** Word Wrap, Zoom In/Out, konversi huruf (`UPPERCASE`, `lowercase`, `Title Case`), Undo/Redo, import & export file lokal (maks 5 MB).
- **Safe File Import:** Deteksi file biner sebelum dibuka sebagai teks, dukungan encoding UTF-8 & UTF-16 (LE/BE via BOM), serta error handling saat membaca file.
- **Responsive & Touch-Friendly:** Dilengkapi *Mobile Tab Drawer* dan *Quick-Action Bar* (`Tab`, `{`, `}`, `(`, `)`, `;`, `""`, `''`, dll) untuk layar sentuh HP & iPad.
- **Guest Mode & Cloud Sync:** Langsung pakai tanpa login (tersimpan di `localStorage`), lalu sinkronisasi otomatis ke semua perangkat saat login.
- **Offline-First & Antrean Persisten:** Edit dan hapus tab saat offline tetap aman; perubahan dikirim otomatis saat kembali online (termasuk saat aplikasi kembali aktif di HP).
- **Soft Delete (Tombstone):** Tab yang dihapus di satu perangkat tidak akan "bangkit lagi" di perangkat lain. Penghapusan permanen tombstone lama dijadwalkan otomatis via `pg_cron`.
- **Conflict Resolution (Optimistic Locking):** Jika terjadi edit bersamaan/offline pada tab yang sama, versi dengan `updated_at` lebih baru menjadi tab utama, sedangkan versi yang kalah otomatis disimpan sebagai tab baru `conflict-<nama>`.
- **Error Boundary:** Kesalahan runtime ditangkap dan ditampilkan dengan tombol muat ulang, bukan layar putih.
- **Debug Panel (`?debug=1`):** Panel debug opsional untuk memantau status online, antrean sync, metadata cloud, dan event terakhir langsung dari browser/HP.

---

## Teknologi

- **Frontend:** Vite, React, TypeScript, Tailwind CSS
- **Editor:** CodeMirror 6 (`@uiw/react-codemirror`)
- **Backend / BaaS:** Supabase (Auth, PostgreSQL, Row Level Security, Realtime)
- **Hosting:** Vercel / Cloudflare Pages

---

## Cara Setup & Deploy

### 1. Setup Database Supabase

1. Buat proyek baru di [supabase.com](https://supabase.com).
2. Buka **SQL Editor** → **New Query**, lalu salin dan jalankan seluruh isi file `supabase-schema.sql`.
   - File ini bersifat *idempotent* (aman dijalankan berulang kali).
   - Mencakup: tabel `notes` (dengan `deleted_at`), index komposit `(user_id, position)`, RLS granular untuk role `authenticated`, publikasi Realtime, dan jadwal pembersihan tombstone otomatis (`pg_cron`).
3. Pastikan ekstensi **`pg_cron`** aktif di **Database → Extensions** (jika SQL Editor meminta aktivasi manual).
4. Salin **Project URL** dan **anon public key** dari **Project Settings → API**.

> **Catatan keamanan:** Jangan pernah menaruh `service_role key` di frontend/environment Vercel. Cukup gunakan `anon public key`; keamanan data dijaga oleh RLS.

### 2. Deploy ke Vercel / Cloudflare Pages

1. Upload seluruh isi folder/repository ini ke **GitHub**.
2. Hubungkan repository ke [vercel.com](https://vercel.com) atau Cloudflare Pages.
3. Tambahkan **Environment Variables**:
   - `VITE_SUPABASE_URL` = Project URL Supabase
   - `VITE_SUPABASE_ANON_KEY` = anon public key Supabase
4. Klik **Deploy**.

### 3. Deploy Ulang / Instalasi Baru

Jika suatu saat ingin deploy ulang di proyek Supabase baru:
1. Jalankan lagi `supabase-schema.sql` di SQL Editor proyek baru.
2. Set `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di hosting.
3. Deploy — tidak perlu setup manual tambahan.

---

## Cara Pengujian Cepat

Buka aplikasi dengan tambahan `?debug=1` di URL untuk menampilkan **Debug Panel**:

```text
https://<domain-anda>/?debug=1

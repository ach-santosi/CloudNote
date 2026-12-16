# CloudPad++ (CloudNote) — Cloud Sync Web Notepad

Aplikasi web editor teks & kode modern bergaya Notepad++ yang responsif untuk Desktop, Tablet, dan HP. Dilengkapi autentikasi dan sinkronisasi real-time lintas perangkat menggunakan Supabase.

============================================================
FITUR UTAMA
============================================================
- Multi-Tab Editor: buat, tutup, duplikat, ganti nama tab (klik dua kali judul).
- Syntax Highlighting (CodeMirror 6): JS/TS, Python, HTML, CSS, JSON, SQL, PHP, XML, Markdown, dll.
- Find & Replace: pencarian teks (Ctrl+F / Cmd+F), case-sensitive & regex.
- Text & File Utilities: Word Wrap, Zoom In/Out, konversi huruf, Undo/Redo, import & export (maks 5 MB).
- Safe File Import: deteksi file biner, dukungan UTF-8 & UTF-16 (LE/BE via BOM), error handling.
- Responsive & Touch-Friendly: Mobile Tab Drawer + Quick-Action Bar untuk HP & iPad.
- Guest Mode & Cloud Sync: pakai tanpa login (localStorage), sinkron otomatis saat login.
- Offline-First & Antrean Persisten: edit/hapus saat offline dikirim otomatis saat online.
- Soft Delete (Tombstone): tab terhapus tidak muncul kembali di perangkat lain.
- Conflict Resolution (Optimistic Locking): versi lebih baru jadi tab utama, versi kalah jadi conflict-<nama>.
- Error Boundary: error runtime ditangkap dengan tampilan pemulihan.
- Debug Panel (?debug=1): pantau status sync dan antrean dari browser/HP.

============================================================
TEKNOLOGI
============================================================
- Frontend  : Vite, React, TypeScript, Tailwind CSS
- Editor    : CodeMirror 6 (@uiw/react-codemirror)
- Backend   : Supabase (Auth, PostgreSQL, RLS, Realtime, pg_cron)
- Hosting   : Vercel / Cloudflare Pages

============================================================
CARA SETUP & DEPLOY
============================================================
1. Setup Database Supabase
   - Buat proyek di supabase.com.
   - Buka SQL Editor, jalankan seluruh isi supabase-schema.sql (idempotent).
   - Pastikan ekstensi pg_cron aktif di Database → Extensions.
   - Salin Project URL dan anon public key dari Project Settings → API.
   - Jangan taruh service_role key di frontend/hosting.

2. Deploy ke Vercel / Cloudflare Pages
   - Upload repo ke GitHub.
   - Hubungkan ke Vercel / Cloudflare Pages.
   - Tambahkan Environment Variables:
       VITE_SUPABASE_URL
       VITE_SUPABASE_ANON_KEY
   - Deploy.

3. Deploy Ulang / Instalasi Baru
   - Jalankan lagi supabase-schema.sql di proyek Supabase baru.
   - Set Environment Variables di hosting.
   - Deploy. Tidak ada langkah manual tambahan.

============================================================
CARA PENGUJIAN CEPAT
============================================================
Buka aplikasi dengan ?debug=1:

https://<domain-anda>/?debug=1

Panel debug menampilkan:
Online, Status, Tabs, Dirty, PendingDel, CloudMeta, Event,
serta tombol Resync, Flush, Copy, dan Tutup.

Skenario penting:
1. Offline Delete: buat tab → synced → Mode Pesawat → hapus tab → online.
   Cek Supabase: deleted_at terisi; refresh perangkat lain → tab tidak kembali.
2. Realtime: dua perangkat login akun sama → edit di satu → perangkat lain berubah.
3. Konflik: A offline edit "dari A"; B online edit "dari B" → A online:
   tab utama "dari B", muncul conflict-<nama> berisi "dari A".
4. Guest Mode: logout → edit → refresh → tetap tersimpan lokal.

============================================================
ARSITEKTUR SINKRONISASI SINGKAT
============================================================
- State lokal:
    cloudpad_tabs_v1          = daftar tab aktif
    cloudpad_pending_deletes_v1 = antrean hapus
- Soft delete: menghapus tab mengisi deleted_at, bukan delete fisik.
- Optimistic locking: cek updated_at & deleted_at sebelum upsert;
  jika konflik, versi kalah disimpan sebagai conflict-<title>.
- Realtime: postgres_changes pada tabel notes filter user_id=eq.<uid>.

============================================================
PEMELIHARAAN DATABASE
============================================================
Seluruh perintah SQL operasional Supabase (pg_cron, pembersihan tombstone,
retensi, verifikasi RLS/index/Realtime, troubleshooting) ada di:

  SUPABASE.md

File terkait:
- supabase-schema.sql : skema & setup awal / deploy ulang
- SUPABASE.md         : panduan operasional & SQL pemeliharaan

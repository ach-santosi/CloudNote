# CloudPad++ — Cloud Sync Web Notepad

Aplikasi web editor teks dan kode modern bergaya **Notepad++** yang responsif (Desktop, Laptop, iPad/Tablet, dan Mobile) dengan fitur autentikasi dan sinkronisasi *real-time* lintas perangkat menggunakan **Supabase**.

## Fitur Utama
- **Multi-Tab Editor:** Buat, tutup, duplikat, dan ganti nama tab (klik dua kali pada judul tab).
- **Syntax Highlighting (CodeMirror 6):** Deteksi otomatis berdasarkan ekstensi file (`.js`, `.ts`, `.py`, `.html`, `.css`, `.json`, `.md`, `.sql`, `.php`, `.xml`) atau pilih manual di status bar.
- **Find & Replace:** Pencarian teks lengkap (`Ctrl+F` / `Cmd+F`) dengan Case Sensitive, Whole Word, dan Regex.
- **Text & File Utilities:** Word Wrap, Zoom In/Out, konversi huruf (`UPPERCASE`, `lowercase`, `Title Case`), serta Import & Export file lokal.
- **Responsive & Touch-Friendly:** Dilengkapi *Mobile Tab Drawer* dan *Quick-Action Bar* (`TAB`, `Undo`, `Redo`, `Find`, `{}`, `()`, `""`, `;`) untuk layar sentuh HP & iPad.
- **Guest Mode & Cloud Sync:** Langsung pakai tanpa login (tersimpan di `localStorage`), atau login dengan Email/Google untuk sinkronisasi otomatis ke semua perangkat.

## Cara Setup & Deploy

1. **Setup Database Supabase:**
   - Buat proyek baru di [supabase.com](https://supabase.com).
   - Buka menu **SQL Editor** -> **New Query**, lalu jalankan isi file `supabase-schema.sql`.
   - Salin **Project URL** dan **anon public key** dari **Project Settings -> API**.

2. **Deploy ke Vercel / Cloudflare Pages:**
   - Upload seluruh isi folder ini ke repositori **GitHub**.
   - Hubungkan repositori ke [vercel.com](https://vercel.com) atau Cloudflare Pages.
   - Tambahkan **Environment Variables**:
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_ANON_KEY`
   - Klik **Deploy**.

## Known Limitations (Jujur sesuai PRD)
- **Belum E2EE:** Konten tersimpan sebagai plaintext di Supabase. Jangan simpan data sangat sensitif sampai enkripsi client-side diimplementasikan.
- **Conflict resolution:** Last-writer-wins berbasis `updated_at`, belum CRDT/Yjs. Dua perangkat mengedit tab yang sama bersamaan -> versi terbaru menang, bukan merge.
- **Import file:** Maksimal 5 MB per file; file biner akan ditolak dengan konfirmasi (tidak dibuka diam-diam).
- **Offline:** Perubahan offline otomatis terkirim saat koneksi kembali (ditandai titik kuning pada tab), tapi antrean delete hanya dijalankan saat event `online`/login berikutnya.
- **Undo history** bersifat per-tab dan hilang saat pindah tab.

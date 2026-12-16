# Panduan Operasional & Pemeliharaan Database Supabase — CloudPad++

Semua perintah SQL di bawah dijalankan di Supabase → SQL Editor.

============================================================
1. SETUP AWAL / DEPLOY ULANG
============================================================
1. Buka Supabase → SQL Editor.
2. Salin seluruh isi file supabase-schema.sql.
3. Klik Run.

Pastikan ekstensi pg_cron aktif di Database → Extensions bila diminta.

============================================================
2. CEK JADWAL PEMBERSIHAN TOMBSTONE (pg_cron)
============================================================
SQL:

select jobid, jobname, schedule, active
from cron.job
where jobname = 'cleanup-old-note-tombstones';

Ekspektasi:
- jobname : cleanup-old-note-tombstones
- schedule: 0 3 * * *  (setiap hari 03:00 UTC / 10:00 WIB)
- active  : true

Jika belum ada atau tidak aktif, jalankan ulang blok nomor 9 di supabase-schema.sql.

============================================================
3. CEK RIWAYAT EKSEKUSI CRON
============================================================
SQL:

select jobid, status, return_message, start_time, end_time
from cron.job_run_details
order by start_time desc
limit 10;

Jika status bukan succeeded, baca return_message untuk melihat penyebab.

============================================================
4. JUMLAH TAB AKTIF VS TOMBSTONE
============================================================
SQL (total):

select
  count(*) filter (where deleted_at is null) as active_notes,
  count(*) filter (where deleted_at is not null) as tombstones,
  count(*) as total_rows
from public.notes;

SQL (per user):

select
  user_id,
  count(*) filter (where deleted_at is null) as active_notes,
  count(*) filter (where deleted_at is not null) as tombstones
from public.notes
group by user_id
order by active_notes desc;

Keterangan:
- active_notes = tab yang tampil di aplikasi
- tombstones   = tab terhapus (soft delete), dibersihkan otomatis setelah 30 hari
- total_rows   = seluruh baris

============================================================
5. PEMBERSIHAN MANUAL TOMBSTONE LAMA (AD-HOC)
============================================================
SQL:

delete from public.notes
where deleted_at is not null
  and deleted_at < now() - interval '30 days';

PERINGATAN:
Jangan hapus tombstone yang baru berumur beberapa jam/hari.
Perangkat offline masih membutuhkan tombstone agar tab tidak muncul kembali.

============================================================
6. MENGUBAH MASA RETENSI TOMBSTONE
============================================================
Default 30 hari. Ganti angka 60 sesuai kebutuhan:

SQL:

do $$
declare job_id bigint;
begin
  select jobid into job_id from cron.job
  where jobname = 'cleanup-old-note-tombstones';

  if job_id is not null then
    perform cron.unschedule(job_id);
  end if;
end $$;

select cron.schedule(
  'cleanup-old-note-tombstones',
  '0 3 * * *',
  $$
  delete from public.notes
  where deleted_at is not null
    and deleted_at < now() - interval '60 days';
  $$
);

Jangan gunakan interval terlalu pendek (minimal 14-30 hari).

============================================================
7. VERIFIKASI KEAMANAN & STRUKTUR DATABASE
============================================================

7.1 POLICY RLS (harus 4 baris, role authenticated)
SQL:

select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'notes'
order by cmd;

Ekspektasi: notes_delete_own, notes_insert_own, notes_select_own, notes_update_own.

7.2 INDEX (harus ada notes_user_position_idx)
SQL:

select indexname, indexdef
from pg_indexes
where tablename = 'notes';

Ekspektasi: notes_pkey pada (id) dan notes_user_position_idx pada (user_id, position).

7.3 PRESISI TIMESTAMP (harus precision 3)
SQL:

select column_name, data_type, datetime_precision
from information_schema.columns
where table_name = 'notes'
  and column_name in ('updated_at', 'deleted_at');

Ekspektasi: timestamp with time zone, precision 3.

7.4 PUBLIKASI REALTIME (harus ada public.notes)
SQL:

select *
from pg_publication_tables
where pubname = 'supabase_realtime'
  and schemaname = 'public'
  and tablename = 'notes';

============================================================
8. TROUBLESHOOTING SINGKAT
============================================================
- Tab terhapus muncul lagi (zombie):
  Pastikan deleted_at terisi, retensi tidak terlalu pendek, dan job cron aktif.
- Error 42501 (RLS violation):
  Cek query RLS di 7.1 dan pastikan user login (authenticated), bukan anon.
- Realtime tidak menerima update:
  Cek 7.4 dan pastikan filter user_id=eq.<uid> sesuai.
- Proyek Supabase Free Tier pause:
  Proyek tidak aktif ±7 hari akan pause dan cron berhenti sementara.
  Aktifkan kembali proyek dari dashboard.
- Rotasi kunci:
  Jika anon key terekspos, rotasi di Project Settings → API lalu update env Vercel.

============================================================
9. BACKUP (OPSIONAL)
============================================================
- Gunakan fitur backup Supabase Dashboard secara berkala.
- Sebelum migrasi/perubahan skema besar, jalankan pg_dump atau unduh backup.

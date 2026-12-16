-- ============================================================
-- CloudPad++ / CloudNote — Supabase Schema (Final)
-- Jalankan seluruh file ini di Supabase SQL Editor.
-- Aman dijalankan berulang kali (idempotent).
-- ============================================================

-- 1) Tabel notes
create table if not exists public.notes (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'untitled.txt',
  content text not null default '',
  language text not null default 'plaintext',
  position integer not null default 0,
  updated_at timestamptz(3) not null default now(),
  deleted_at timestamptz(3)
);

-- 2) Migrasi untuk instalasi lama
alter table public.notes
  add column if not exists deleted_at timestamptz(3);

alter table public.notes
  alter column updated_at type timestamptz(3);

-- 3) Index komposit untuk query: where user_id = ... order by position
create index if not exists notes_user_position_idx
  on public.notes(user_id, position);

-- Index tunggal lama yang redundan
drop index if exists public.notes_user_id_idx;

-- 4) Aktifkan RLS
alter table public.notes enable row level security;

-- 5) Hapus policy lama jika ada
drop policy if exists "Users manage own notes" on public.notes;
drop policy if exists "notes_select_own" on public.notes;
drop policy if exists "notes_insert_own" on public.notes;
drop policy if exists "notes_update_own" on public.notes;
drop policy if exists "notes_delete_own" on public.notes;

-- 6) Policy granular untuk role authenticated
create policy "notes_select_own" on public.notes
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "notes_insert_own" on public.notes
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "notes_update_own" on public.notes
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "notes_delete_own" on public.notes
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 7) Grant eksplisit
grant select, insert, update, delete on public.notes to authenticated;

-- 8) Aktifkan Realtime untuk tabel notes
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'notes'
     ) then
    execute 'alter publication supabase_realtime add table public.notes';
  end if;
end $$;
-- ============================================================
-- 9) Jadwal pembersihan tombstone otomatis (pg_cron)
-- ============================================================
create extension if not exists pg_cron;

do $$
declare
  job_id bigint;
begin
  select jobid into job_id
  from cron.job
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
    and deleted_at < now() - interval '30 days';
  $$
);

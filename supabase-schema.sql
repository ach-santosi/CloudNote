-- 1. Buat tabel notes
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null default 'untitled.txt',
  content text not null default '',
  language text not null default 'plaintext',
  position integer not null default 0,
  updated_at timestamptz not null default now()
);

-- 1b. Index untuk query berbasis user_id (RLS + order by position)
create index if not exists notes_user_id_idx on public.notes(user_id);

-- 1. Pastikan RLS aktif (wajib)
alter table public.notes enable row level security;

-- 2. Ganti policy lama (nama sudah dikonfirmasi dari screenshot)
drop policy if exists "Users manage own notes" on public.notes;

-- 3. Buat 4 policy granular dengan (select auth.uid()) untuk optimasi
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

-- 4. Index komposit untuk query user_id + order by position
create index if not exists notes_user_position_idx
  on public.notes(user_id, position);

-- 5. Pastikan presisi updated_at minimal milidetik
alter table public.notes
  alter column updated_at type timestamptz(3);

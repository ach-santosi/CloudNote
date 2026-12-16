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

-- 2. Aktifkan Row-Level Security (RLS)
alter table public.notes enable row level security;

create policy "Users manage own notes"
  on public.notes
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Aktifkan Realtime agar sinkron instan antar device
alter publication supabase_realtime add table public.notes;

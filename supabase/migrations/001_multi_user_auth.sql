-- =========================================================
-- Multi-user Auth Migration for My K-Drama Journal
-- Jalankan di Supabase Dashboard -> SQL Editor
-- =========================================================

-- 1. Tambah kolom user_id ke tabel dramas (nullable dulu untuk data lama)
alter table public.dramas
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

-- 2. Index agar query per user cepat
create index if not exists dramas_user_id_idx
  on public.dramas (user_id);

-- 3. Default user_id otomatis mengambil user yang sedang login
alter table public.dramas
  alter column user_id set default auth.uid();

-- 4. Aktifkan Row Level Security (RLS)
alter table public.dramas enable row level security;

-- 5. Hapus policy lama jika ada, lalu buat policy per user
drop policy if exists "Users can view own dramas" on public.dramas;
drop policy if exists "Users can insert own dramas" on public.dramas;
drop policy if exists "Users can update own dramas" on public.dramas;
drop policy if exists "Users can delete own dramas" on public.dramas;

create policy "Users can view own dramas"
  on public.dramas for select
  using (auth.uid() = user_id);

create policy "Users can insert own dramas"
  on public.dramas for insert
  with check (auth.uid() = user_id);

create policy "Users can update own dramas"
  on public.dramas for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own dramas"
  on public.dramas for delete
  using (auth.uid() = user_id);

-- =========================================================
-- LANGKAH SETELAH MENDAFTAR AKUN "riyan" DI HALAMAN /login
-- (Tab "Daftar"):
-- Jalankan query di bawah ini untuk memindahkan semua data
-- drama lama menjadi milik akun riyan:
-- =========================================================
-- update public.dramas
-- set user_id = (
--   select id
--   from auth.users
--   where email = 'riyan@kdrama-journal.local'
--   limit 1
-- )
-- where user_id is null;
--
-- alter table public.dramas
--   alter column user_id set not null;

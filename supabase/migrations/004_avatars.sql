-- =========================================================
-- Profile Photos (Avatars) via Supabase Storage
-- Jalankan di Supabase Dashboard -> SQL Editor
-- (Setelah 003_top_dramas.sql)
-- =========================================================

-- 1. Buat bucket publik "avatars"
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

-- 2. Storage RLS Policies untuk bucket avatars
drop policy if exists "Public can view avatars" on storage.objects;
drop policy if exists "Users can upload own avatar" on storage.objects;
drop policy if exists "Users can update own avatar" on storage.objects;
drop policy if exists "Users can delete own avatar" on storage.objects;

create policy "Public can view avatars"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "Users can upload own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can update own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can delete own avatar"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 3. Update fungsi leaderboard agar ikut mengembalikan avatar_url
drop function if exists public.get_leaderboard();

create or replace function public.get_leaderboard()
returns table (
  user_id uuid,
  username text,
  avatar_url text,
  completed_count bigint,
  watching_count bigint,
  total_dramas bigint,
  avg_rating numeric,
  top_dramas jsonb
)
language sql
security definer
set search_path = public, auth
as $$
  select
    u.id as user_id,
    coalesce(
      nullif(trim(u.raw_user_meta_data ->> 'username'), ''),
      split_part(u.email, '@', 1)
    ) as username,
    nullif(trim(u.raw_user_meta_data ->> 'avatar_url'), '') as avatar_url,
    count(d.id) filter (where d.status = 'COMPLETED')::bigint as completed_count,
    count(d.id) filter (where d.status = 'WATCHING')::bigint as watching_count,
    count(d.id)::bigint as total_dramas,
    round(avg(d.tmdb_rating)::numeric, 1) as avg_rating,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'rank', fav.favorite_rank,
            'title', fav.title,
            'poster_path', fav.poster_path
          )
          order by fav.favorite_rank asc
        )
        from public.dramas fav
        where fav.user_id = u.id
          and fav.favorite_rank between 1 and 3
      ),
      '[]'::jsonb
    ) as top_dramas
  from auth.users u
  left join public.dramas d on d.user_id = u.id
  group by u.id, u.raw_user_meta_data, u.email
  order by completed_count desc, total_dramas desc, username asc;
$$;

revoke all on function public.get_leaderboard() from public;
grant execute on function public.get_leaderboard() to authenticated;

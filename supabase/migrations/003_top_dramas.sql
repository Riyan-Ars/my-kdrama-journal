-- =========================================================
-- Top 3 Favorite Dramas + Leaderboard Posters
-- Jalankan di Supabase Dashboard -> SQL Editor
-- (Setelah 001_multi_user_auth.sql & 002_leaderboard.sql)
-- =========================================================

-- 1. Tambah kolom favorite_rank (1, 2, atau 3) di tabel dramas
alter table public.dramas
  add column if not exists favorite_rank smallint;

-- Constraint nilai hanya boleh 1, 2, 3 (atau null)
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'dramas_favorite_rank_check'
  ) then
    alter table public.dramas
      add constraint dramas_favorite_rank_check
      check (favorite_rank is null or favorite_rank between 1 and 3);
  end if;
end $$;

-- 2. Pastikan setiap user hanya punya 1 drama per peringkat Top 3
create unique index if not exists dramas_user_favorite_rank_idx
  on public.dramas (user_id, favorite_rank)
  where favorite_rank is not null;

-- 3. Update fungsi leaderboard agar ikut mengembalikan Top 3 poster
drop function if exists public.get_leaderboard();

create or replace function public.get_leaderboard()
returns table (
  user_id uuid,
  username text,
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

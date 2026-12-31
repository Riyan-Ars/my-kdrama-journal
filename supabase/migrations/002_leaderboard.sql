-- =========================================================
-- Leaderboard RPC Function for My K-Drama Journal
-- Jalankan di Supabase Dashboard -> SQL Editor
--
-- Aman untuk RLS: hanya mengembalikan statistik agregat
-- (username, jumlah tamat, watching, total, rata-rata rating)
-- tanpa membuka daftar drama privat, email, atau password.
-- =========================================================

drop function if exists public.get_leaderboard();

create or replace function public.get_leaderboard()
returns table (
  user_id uuid,
  username text,
  completed_count bigint,
  watching_count bigint,
  total_dramas bigint,
  avg_rating numeric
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
    round(avg(d.tmdb_rating)::numeric, 1) as avg_rating
  from auth.users u
  left join public.dramas d on d.user_id = u.id
  group by u.id, u.raw_user_meta_data, u.email
  order by completed_count desc, total_dramas desc, username asc;
$$;

revoke all on function public.get_leaderboard() from public;
grant execute on function public.get_leaderboard() to authenticated;

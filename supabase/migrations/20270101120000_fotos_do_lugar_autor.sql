-- 01/01/2027 (fundadora): tocar na foto de quem foi abre o perfil de quem publicou.
-- Igual à anterior, com o user_id do autor (o mural já mostra o mesmo dado; o perfil respeita a privacidade).
drop function if exists public.fotos_do_lugar(text[]);
create function public.fotos_do_lugar(ids text[])
returns table(id uuid, place_id text, caminho text, tipo text, legenda text, usuario text, created_at timestamptz, user_id uuid)
language sql stable security definer set search_path to ''
as $$
  select f.id, f.place_id, f.caminho, f.tipo, f.legenda, p.username, f.created_at, f.user_id
  from public.fotos_enviadas f left join public.profiles p on p.user_id = f.user_id
  where f.status = 'aprovada' and f.place_id = any (ids[1:200])
  order by f.created_at desc;
$$;
grant execute on function public.fotos_do_lugar(text[]) to anon, authenticated;

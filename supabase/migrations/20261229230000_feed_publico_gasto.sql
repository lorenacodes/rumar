-- 29/12/2026: o post do Descobrir mostra quanto a pessoa gastou por pessoa (só em reais).
drop function if exists public.feed_publico(timestamptz, int);
create function public.feed_publico(antes timestamptz default null, limite int default 12)
returns table(avaliacao_id uuid, user_id uuid, nome text, username text, place_id text, lugar text, destino_id text,
  nota smallint, comentario text, criada_em timestamptz, fotos text[], gasto_centavos integer)
language sql stable security definer set search_path to ''
as $$
  select a.id, a.user_id, p.display_name, p.username, a.place_id, l.nome, l.destino_id, a.nota,
    nullif(btrim(a.comentario), ''), a.created_at,
    coalesce((select array_agg(f.caminho order by f.created_at) from public.fotos_enviadas f
      where (f.avaliacao_id = a.id or (f.avaliacao_id is null and f.user_id = a.user_id and f.place_id = a.place_id)) and f.status = 'aprovada' and coalesce(f.tipo, 'foto') <> 'video'), '{}'),
    case when coalesce(a.gasto_moeda, 'BRL') = 'BRL' then a.gasto_centavos end
  from public.avaliacoes a
  join public.profiles p on p.user_id = a.user_id
  join public.lugares l on l.id = a.place_id
  join auth.users u on u.id = a.user_id
  where not coalesce(a.escondida, false)
    and not coalesce(p.perfil_privado, false)
    and u.email not like 'e2e.%'
    and (antes is null or a.created_at < antes)
    and ((select auth.uid()) is null or not exists (select 1 from public.bloqueios b
      where (b.quem = (select auth.uid()) and b.bloqueado = a.user_id) or (b.quem = a.user_id and b.bloqueado = (select auth.uid()))))
    and (nullif(btrim(a.comentario), '') is not null or exists (select 1 from public.fotos_enviadas f
      where (f.avaliacao_id = a.id or (f.avaliacao_id is null and f.user_id = a.user_id and f.place_id = a.place_id)) and f.status = 'aprovada'))
  order by a.created_at desc
  limit least(greatest(limite, 1), 30);
$$;
revoke all on function public.feed_publico(timestamptz, int) from public;
grant execute on function public.feed_publico(timestamptz, int) to anon, authenticated;

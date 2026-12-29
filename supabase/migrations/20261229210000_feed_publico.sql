-- 29/12/2026 (fundadora): o Descobrir vira um feed com posts e avaliações de quem tem perfil público.
-- Só perfil público, avaliação não escondida, com foto aprovada ou comentário; sem bloqueio nos dois sentidos;
-- contas de teste fora. Paginação por data (antes).
create or replace function public.feed_publico(antes timestamptz default null, limite int default 12)
returns table(avaliacao_id uuid, user_id uuid, nome text, username text, place_id text, lugar text, destino_id text,
  nota smallint, comentario text, criada_em timestamptz, fotos text[])
language sql stable security definer set search_path to ''
as $$
  select a.id, a.user_id, p.display_name, p.username, a.place_id, l.nome, l.destino_id, a.nota,
    nullif(btrim(a.comentario), ''), a.created_at,
    coalesce((select array_agg(f.caminho order by f.created_at) from public.fotos_enviadas f
      where (f.avaliacao_id = a.id or (f.avaliacao_id is null and f.user_id = a.user_id and f.place_id = a.place_id)) and f.status = 'aprovada' and coalesce(f.tipo, 'foto') <> 'video'), '{}')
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

-- Mais salvos no app (2+ pessoas reais; contas de teste fora). Só contagem, nunca quem salvou.
create or replace function public.mais_salvos_no_app(limite int default 12)
returns table(place_id text, pessoas int)
language sql stable security definer set search_path to ''
as $$
  select s.place_id, count(distinct s.user_id)::int
  from public.saved_places s join auth.users u on u.id = s.user_id
  where u.email not like 'e2e.%'
  group by s.place_id having count(distinct s.user_id) >= 2
  order by 2 desc, max(s.created_at) desc
  limit least(greatest(limite, 1), 30);
$$;
revoke all on function public.mais_salvos_no_app(int) from public;
grant execute on function public.mais_salvos_no_app(int) to anon, authenticated;

-- Selos de praia (curadoria com fonte, 29/12): Tripadvisor Travellers' Choice 2025, via Panrotas.
-- Gravados direto no banco (conteúdo de curadoria não fica no repositório).

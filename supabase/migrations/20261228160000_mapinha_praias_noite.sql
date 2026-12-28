-- Mapinha (D-164): filtros "Praias" e "À noite", para todas as cidades (por destino_id).
-- Praias: lugares da categoria praias (com foto primeiro, depois fama e curadoria). Noite: experiências de noite
-- da curadoria e bares/vida noturna que a curadoria marcou (popularidade) ou têm fama/foto. Até 10 famosos e 8 de cada outro filtro.
-- Praia e noite ganham prioridade na hora de tirar repetidos (o mesmo lugar não aparece em dois filtros).
create or replace function public.mapinha_da_cidade(p_destino text)
returns table(id text, place_id text, nome text, lat double precision, lon double precision, foto text, texto text, categoria text, tipo text, fonte text, fonte_url text)
language sql stable security definer set search_path to ''
as $$
  with gratis as (
    select 'e-' || e.id as id, e.place_id, e.titulo as nome, coalesce(e.lat, l.lat) lat, coalesce(e.lon, l.lon) lon, l.foto, e.resumo as texto, l.categoria, 'gratis' as tipo, 1 as ord, e.preco_fonte as fonte, e.preco_fonte_url as fonte_url
    from public.experiencias e left join public.lugares l on l.id = e.place_id
    where e.destino_id = p_destino and e.ativo and e.gratis and coalesce(e.lat, l.lat) is not null
    union all
    select l.id, l.id, l.nome, l.lat, l.lon, l.foto, l.destaque, l.categoria, 'gratis', 2, 'OpenStreetMap', 'https://www.openstreetmap.org'
    from public.lugares l
    where l.destino_id = p_destino and l.ativo and l.gratuito and l.foto is not null and l.foto_vetada is null
  ), escondidos as (
    select 'e-' || e.id, e.place_id, e.titulo, coalesce(e.lat, l.lat), coalesce(e.lon, l.lon), l.foto, e.resumo, l.categoria, 'escondido', 1, 'Curadoria Voalá', e.preco_fonte_url
    from public.experiencias e left join public.lugares l on l.id = e.place_id
    where e.destino_id = p_destino and e.ativo and e.diferente and not e.gratis and coalesce(e.lat, l.lat) is not null
      and e.tipo in ('passeio', 'cultura', 'museu', 'natureza', 'noite', 'gastronomia')
    union all
    select l.id, l.id, l.nome, l.lat, l.lon, l.foto, l.destaque, l.categoria, 'escondido', 2, 'Curadoria Voalá', null::text
    from public.lugares l
    where l.destino_id = p_destino and l.ativo and l.foto is not null and l.foto_vetada is null
      and l.popularidade in ('regional', 'pouco_divulgado', 'descoberta_local')
  ), famosos as (
    select * from (
      select l.id, l.id as place_id, l.nome, l.lat, l.lon, l.foto, l.destaque, l.categoria, 'famoso' as tipo, 1 as ord, 'Wikidata e OpenStreetMap' as fonte, null::text as fonte_url
      from public.lugares l
      where l.destino_id = p_destino and l.ativo and l.foto is not null and l.foto_vetada is null and l.fama is not null and coalesce(l.gratuito, false) = false
        and l.categoria in ('atracoes', 'historico', 'natureza', 'praias', 'museus', 'parques', 'mirantes', 'cultura', 'mercados')
      order by l.fama desc limit 10) f
  ), praias as (
    select * from (
      select l.id, l.id as place_id, l.nome, l.lat, l.lon, l.foto, l.destaque, l.categoria, 'praia' as tipo,
        row_number() over (order by (l.foto is null), l.fama desc nulls last, (l.popularidade is null), l.relevancia desc nulls last, l.nome)::int as ord,
        'OpenStreetMap' as fonte, 'https://www.openstreetmap.org' as fonte_url
      from public.lugares l
      where l.destino_id = p_destino and l.ativo and l.categoria = 'praias' and l.foto_vetada is null and l.duplicado_de is null
        and l.nome !~* '^(plage|praia|beach|playa)$'
    ) p where p.ord <= 8
  ), noite as (
    select 'e-' || e.id, e.place_id, e.titulo, coalesce(e.lat, l.lat), coalesce(e.lon, l.lon), l.foto, e.resumo, coalesce(l.categoria, 'vida-noturna'), 'noite', 1, 'Curadoria Voalá', e.preco_fonte_url
    from public.experiencias e left join public.lugares l on l.id = e.place_id
    where e.destino_id = p_destino and e.ativo and e.tipo = 'noite' and coalesce(e.lat, l.lat) is not null
    union all
    select l.id, l.id, l.nome, l.lat, l.lon, l.foto, l.destaque, l.categoria, 'noite',
      2 + (case when l.foto is not null then 0 else 1 end), 'Curadoria Voalá', null::text
    from public.lugares l
    where l.destino_id = p_destino and l.ativo and l.categoria in ('bares', 'vida-noturna') and l.foto_vetada is null and l.duplicado_de is null
      and (l.popularidade is not null or l.fama is not null or l.selo is not null or l.foto is not null)
  ), tudo as (
    select t.*, row_number() over (partition by coalesce(t.place_id, t.id) order by case t.tipo when 'praia' then 0 when 'noite' then 0 when 'gratis' then 1 when 'escondido' then 2 else 3 end) as dup
    from (select * from gratis union all select * from escondidos union all select * from famosos union all select * from praias union all select * from noite) t
  ), unicos as (
    select tudo.*, row_number() over (partition by tudo.tipo order by (tudo.tipo not in ('praia', 'noite') and tudo.foto is null), tudo.ord, tudo.nome) as n from tudo where dup = 1
  )
  select u.id, u.place_id, u.nome, u.lat, u.lon, u.foto, u.texto, u.categoria, u.tipo, u.fonte, u.fonte_url from unicos u
  where (u.tipo = 'famoso' and u.n <= 10) or (u.tipo <> 'famoso' and u.n <= 8)
  order by case u.tipo when 'famoso' then 1 when 'praia' then 2 when 'escondido' then 3 when 'noite' then 4 else 5 end, u.n;
$$;

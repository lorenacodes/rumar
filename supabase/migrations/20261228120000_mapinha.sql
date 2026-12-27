-- Mapinha da cidade (D-155): lugares para tocar logo depois de escolher o destino.
-- Vale para qualquer destino: famosos (fama), pouco conhecidos (experiencias.diferente ou popularidade
-- regional/pouco divulgado/descoberta local) e grátis (experiencias.gratis ou lugares.gratuito).
drop function if exists public.mapinha_da_cidade(text);
create function public.mapinha_da_cidade(p_destino text)
returns table (id text, place_id text, nome text, lat double precision, lon double precision, foto text, texto text, categoria text, tipo text, fonte text, fonte_url text)
language sql stable security definer set search_path = '' as $$
  with gratis as (
    select 'e-' || e.id as id, e.place_id, e.titulo as nome, coalesce(e.lat, l.lat) lat, coalesce(e.lon, l.lon) lon, l.foto, e.resumo as texto, l.categoria, 'gratis' as tipo, 1 as ord, e.preco_fonte as fonte, e.preco_fonte_url as fonte_url
    from public.experiencias e left join public.lugares l on l.id = e.place_id
    where e.destino_id = p_destino and e.ativo and e.gratis and coalesce(e.lat, l.lat) is not null
    union all
    select l.id, l.id, l.nome, l.lat, l.lon, l.foto, l.destaque, l.categoria, 'gratis', 2, 'OpenStreetMap', 'https://www.openstreetmap.org'
    from public.lugares l
    where l.destino_id = p_destino and l.ativo and l.gratuito and l.foto is not null and l.foto_vetada is null
  ), escondidos as (
    select 'e-' || e.id, e.place_id, e.titulo, coalesce(e.lat, l.lat), coalesce(e.lon, l.lon), l.foto, e.resumo, l.categoria, 'escondido', 1, 'Curadoria Bo Vair', e.preco_fonte_url
    from public.experiencias e left join public.lugares l on l.id = e.place_id
    where e.destino_id = p_destino and e.ativo and e.diferente and not e.gratis and coalesce(e.lat, l.lat) is not null
      and e.tipo in ('passeio', 'cultura', 'museu', 'natureza', 'noite', 'gastronomia')
    union all
    select l.id, l.id, l.nome, l.lat, l.lon, l.foto, l.destaque, l.categoria, 'escondido', 2, 'Curadoria Bo Vair', null::text
    from public.lugares l
    where l.destino_id = p_destino and l.ativo and l.foto is not null and l.foto_vetada is null
      and l.popularidade in ('regional', 'pouco_divulgado', 'descoberta_local')
  ), famosos as (
    select * from (
      select l.id, l.id as place_id, l.nome, l.lat, l.lon, l.foto, l.destaque, l.categoria, 'famoso' as tipo, 1 as ord, 'Wikidata e OpenStreetMap' as fonte, null::text as fonte_url
      from public.lugares l
      where l.destino_id = p_destino and l.ativo and l.foto is not null and l.foto_vetada is null and l.fama is not null and coalesce(l.gratuito, false) = false
        and l.categoria in ('atracoes', 'historico', 'natureza', 'praias', 'museus', 'parques', 'mirantes', 'cultura', 'mercados')
      order by l.fama desc limit 6) f
  ), tudo as (
    select t.*, row_number() over (partition by coalesce(t.place_id, t.id) order by case t.tipo when 'gratis' then 1 when 'escondido' then 2 else 3 end) as dup
    from (select * from gratis union all select * from escondidos union all select * from famosos) t
  ), unicos as (
    select tudo.*, row_number() over (partition by tudo.tipo order by (tudo.foto is null), tudo.ord, tudo.nome) as n from tudo where dup = 1
  )
  select u.id, u.place_id, u.nome, u.lat, u.lon, u.foto, u.texto, u.categoria, u.tipo, u.fonte, u.fonte_url from unicos u
  where (u.tipo = 'famoso' and u.n <= 6) or (u.tipo <> 'famoso' and u.n <= 5)
  order by case u.tipo when 'famoso' then 1 when 'escondido' then 2 else 3 end, u.n;
$$;
grant execute on function public.mapinha_da_cidade(text) to anon, authenticated;

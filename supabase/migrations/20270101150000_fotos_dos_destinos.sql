-- 01/01/2027, desempenho: a foto de capa de cada cidade (mesma regra de fotoDoDestino: entre os 12 lugares
-- mais famosos com foto, o primeiro na ordem praia, parque, atração...) era buscada com um pedido por cidade.
-- O Descobrir abria com uns 30 desses pedidos. Esta função devolve a capa de até 60 cidades de uma vez.
create or replace function public.fotos_dos_destinos(ids text[])
returns table(destino_id text, foto text, foto_credito text)
language sql stable security invoker set search_path to '' as $$
  with ordem(cat, pos) as (select * from unnest(array['praias','parques','atracoes','mercados','cultura','historico','museus']) with ordinality),
  alvo as (select distinct unnest(ids[1:60]) as id)
  select distinct on (a.id) a.id, t.foto, t.foto_credito
  from alvo a
  cross join lateral (
    select l.foto, l.foto_credito, l.categoria, row_number() over (order by l.fama desc nulls last) as rn
    from public.lugares l
    where l.destino_id = a.id and l.ativo and l.foto is not null
      and l.categoria in ('praias','parques','atracoes','mercados','cultura','historico','museus')
    order by l.fama desc nulls last
    limit 12
  ) t
  join ordem o on o.cat = t.categoria
  order by a.id, o.pos, t.rn;
$$;
grant execute on function public.fotos_dos_destinos(text[]) to anon, authenticated;

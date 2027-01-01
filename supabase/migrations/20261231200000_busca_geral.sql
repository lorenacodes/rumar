-- Busca do Descobrir (31/12, fundadora: "só dá pra pesquisar por cidade e sempre quer exatamente o mesmo nome").
-- Uma busca só para cidades e lugares, sem acento e tolerante a erro de digitação ("gramdo" acha Gramado).
-- Pontos: cidade +1; começo do nome; semelhança com o nome inteiro; peso da cidade (1-3); relevância do lugar (0-9).
-- Usa os índices trigram que já existem (destinos_busca_trgm, lugares_busca_trgm). Só leitura; respeita as regras
-- de acesso de quem chama. Lugares de cidades mais visitadas (peso) e mais conhecidos (relevância) vêm antes;
-- nomes repetidos na mesma cidade aparecem uma vez só.
create or replace function public.busca_geral(termo text, limite int default 8)
returns table (tipo text, id text, nome text, detalhe text, destino_id text, categoria text, foto text)
language plpgsql stable security invoker
set search_path = public, extensions
as $$
declare
  t text := lower(regexp_replace(translate(trim(coalesce(termo, '')),
    'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
    'aaaaaeeeeiiiiooooouuuucnaaaaaeeeeiiiiooooouuuucn'), '\s+', ' ', 'g'));
  n int := greatest(least(coalesce(limite, 8), 20), 1);
begin
  if length(t) < 2 then return; end if;
  perform set_config('pg_trgm.word_similarity_threshold', '0.45', true);
  return query
  with cidades as (
    select 'cidade'::text tp, d.id, d.nome,
           concat_ws(' · ', nullif(d.regiao_nome, ''), case when d.pais <> 'BR' then d.pais end) det,
           d.id did, null::text cat, null::text ft,
           1 + (case when d.busca like t || '%' then 2 else 0 end) + 2 * similarity(t, d.busca) + 0.3 * coalesce(d.peso, 1) nota
    from destinos d
    where d.busca like t || '%' or t <% d.busca
    order by nota desc limit n
  ),
  achados as (
    select l.id, l.nome, l.destino_id, l.categoria, l.foto, l.busca, l.relevancia
    from lugares l
    where length(t) >= 3 and l.ativo and t <% l.busca
    limit 400
  ),
  lugares_ as (
    select distinct on (a.busca, a.destino_id)
           'lugar'::text tp, a.id, a.nome, dd.nome det, a.destino_id did, a.categoria cat, a.foto ft,
           (case when a.busca like t || '%' then 1 else 0 end) + 2 * similarity(t, a.busca) + word_similarity(t, a.busca)
             + 0.1 * greatest(coalesce(a.relevancia, 0), 0) + 0.2 * coalesce(dd.peso, 1)
             + case when a.foto is not null then 0.2 else 0 end nota
    from achados a join destinos dd on dd.id = a.destino_id
    order by a.busca, a.destino_id, a.foto is null, a.relevancia desc
  )
  select r.tp, r.id, r.nome, r.det, r.did, r.cat, r.ft
  from (select * from cidades union all (select * from lugares_ order by nota desc limit n)) r
  order by r.nota desc limit n * 2;
end;
$$;

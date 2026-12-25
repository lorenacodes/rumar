-- Para onde dá (D-113): liga as cidades com aeroporto da Travelpayouts (coordenadas) aos nossos destinos
-- (nome em português, fotos, lugares). Para cada ponto, o destino mais importante a até ~33 km.
-- Só leitura de "destinos", que já é pública; security invoker.
create or replace function public.destinos_perto(pontos jsonb)
returns table (i int, id text, nome text, regiao text, pais text)
language sql stable security invoker set search_path = public as $$
  select (p->>'i')::int, d.id, d.nome, d.regiao, d.pais
  from jsonb_array_elements(pontos) p
  cross join lateral (
    select d.id, d.nome, d.regiao, d.pais from public.destinos d
    where abs(d.lat - (p->>'lat')::float8) < 0.3 and abs(d.lon - (p->>'lon')::float8) < 0.3
    order by d.peso desc, (d.lat - (p->>'lat')::float8) ^ 2 + (d.lon - (p->>'lon')::float8) ^ 2
    limit 1
  ) d
  where jsonb_array_length(pontos) <= 200;
$$;
revoke all on function public.destinos_perto(jsonb) from public;
grant execute on function public.destinos_perto(jsonb) to anon, authenticated;

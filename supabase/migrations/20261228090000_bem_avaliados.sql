-- D-154 (27/12): "os melhores para comer" em qualquer cidade, mesmo sem prêmio. Lugares de comer e beber com
-- pelo menos 3 avaliações de quem foi e média 4,5 ou mais. Só agregados (sem quem avaliou).
create or replace function public.bem_avaliados_da_cidade(p_destino text)
returns table (place_id text, media numeric, quantidade integer)
language sql stable security definer set search_path = '' as $$
  select a.place_id, round(avg(a.nota)::numeric, 1), count(*)::int
  from public.avaliacoes a join public.lugares l on l.id = a.place_id
  where l.destino_id = p_destino and l.ativo
    and l.categoria in ('restaurantes', 'cafes', 'mercados', 'bares', 'vida-noturna') and not a.escondida
  group by a.place_id having count(*) >= 3 and avg(a.nota) >= 4.5
  order by avg(a.nota) desc, count(*) desc limit 20;
$$;
grant execute on function public.bem_avaliados_da_cidade(text) to anon, authenticated;

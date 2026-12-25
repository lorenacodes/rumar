-- D-114: quanto quem foi pagou de hospedagem por noite (o quarto todo), em reais, por destino.
-- Fonte: gastos de hospedagem anotados durante a viagem (trip_spend) ou, se não houver, o valor de hospedagem
-- informado na viagem (trip_expenses), só de viagens que já começaram (data de ida no passado, últimos 12 meses).
-- Mesmas regras do D-105: 5 ou mais pessoas diferentes, contas de teste fora, nunca devolve valor individual.
create or replace function public.hospedagem_de_quem_foi(p_destino text)
returns table(por_noite_centavos bigint, faixa_min_centavos bigint, faixa_max_centavos bigint, pessoas integer)
language sql stable security definer set search_path to ''
as $$
  with v as (
    select t.id, t.user_id, t.noites
    from public.trips t join auth.users u on u.id = t.user_id
    where t.destino_id = p_destino and u.email not like 'e2e.%'
      and t.noites between 1 and 60 and t.data_ida <= current_date and t.data_ida >= current_date - 365
  ), anotado as (
    select v.id, sum(sp.valor_ref_centavos) as total from v join public.trip_spend sp on sp.trip_id = v.id
    where sp.categoria = 'hospedagem' and sp.moeda_ref = 'BRL' group by v.id
  ), informado as (
    select v.id, sum(e.valor_centavos) as total from v join public.trip_expenses e on e.trip_id = v.id
    where e.categoria = 'hospedagem' and e.moeda = 'BRL' group by v.id
  ), noite as (
    select v.user_id, coalesce(a.total, i.total)::numeric / v.noites as valor
    from v left join anotado a on a.id = v.id left join informado i on i.id = v.id
    where coalesce(a.total, i.total) > 0
  )
  select round(percentile_cont(0.5) within group (order by valor))::bigint,
    round(percentile_cont(0.25) within group (order by valor))::bigint,
    round(percentile_cont(0.75) within group (order by valor))::bigint,
    count(distinct user_id)::int
  from noite
  having count(distinct user_id) >= 5;
$$;
revoke all on function public.hospedagem_de_quem_foi(text) from public;
grant execute on function public.hospedagem_de_quem_foi(text) to anon, authenticated;

-- D-126: preço de ônibus contado por quem já fez o trecho (26/12/2026, pedido da fundadora).
-- Não há fonte oficial de preço de ônibus no Brasil; a pessoa conta quanto pagou só a ida e onde comprou.
-- "onde" é de uma lista fechada (sem texto livre: ninguém escreve nome ou telefone). Uma linha por pessoa e trecho.
-- Leitura só pela função, agrupada por onde comprou, sem dizer quem informou. Contas de teste só aparecem para elas.
create table if not exists public.preco_onibus (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  origem text not null check (char_length(origem) between 2 and 80),
  destino text not null check (char_length(destino) between 2 and 80),
  ida_centavos integer not null check (ida_centavos between 500 and 500000),
  onde text not null check (onde in ('rodoviaria', 'clickbus', 'buser', 'quero_passagem', 'site_empresa', 'outro')),
  mes date not null default date_trunc('month', current_date)::date,
  criado_em timestamptz not null default now(),
  unique (user_id, origem, destino)
);
alter table public.preco_onibus enable row level security;
create policy "insere o seu" on public.preco_onibus for insert to authenticated with check (user_id = (select auth.uid()));
create policy "muda o seu" on public.preco_onibus for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "apaga o seu" on public.preco_onibus for delete to authenticated using (user_id = (select auth.uid()));
create policy "vê o seu" on public.preco_onibus for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.onibus_de_quem_foi(p_a text, p_b text)
returns table(onde text, menor_ida_centavos integer, pessoas integer, ultimo_mes date)
language sql stable security definer set search_path to ''
as $$
  with eu as (select coalesce((select u.email like 'e2e.%' from auth.users u where u.id = auth.uid()), false) as teste)
  select p.onde, min(p.ida_centavos)::int, count(distinct p.user_id)::int, max(p.mes)
  from public.preco_onibus p join auth.users u on u.id = p.user_id, eu
  where ((p.origem = p_a and p.destino = p_b) or (p.origem = p_b and p.destino = p_a))
    and p.mes >= (current_date - 365)
    and (u.email not like 'e2e.%' or eu.teste)
  group by p.onde
  order by min(p.ida_centavos);
$$;
revoke all on function public.onibus_de_quem_foi(text, text) from public;
grant execute on function public.onibus_de_quem_foi(text, text) to anon, authenticated;
grant select, insert, update, delete on public.preco_onibus to authenticated;

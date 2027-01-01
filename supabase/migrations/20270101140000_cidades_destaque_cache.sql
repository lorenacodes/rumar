-- 01/01/2027, desempenho: "cidades em destaque" contava todos os lugares com foto a cada abertura do Descobrir
-- (cerca de 4 s e a consulta mais pesada vinda do app). Agora a contagem fica guardada numa tabela pequena,
-- refeita a cada 30 minutos pelo pg_cron. Se a tabela estiver vazia (antes da primeira contagem), a função
-- conta na hora, como antes: nunca devolve vazio por falta do cache.
create table if not exists public.cidades_destaque_cache (
  destino_id text primary key,
  nome text not null,
  pais text,
  com_foto integer not null,
  atualizado_em timestamptz not null default now()
);
alter table public.cidades_destaque_cache enable row level security; -- sem política: só as funções abaixo leem e gravam

create or replace function public.atualizar_cidades_destaque()
returns void language plpgsql security definer set search_path to '' as $$
begin
  create temp table _novas on commit drop as
    select l.destino_id, d.nome, d.pais, count(*)::int as com_foto
    from public.lugares l join public.destinos d on d.id = l.destino_id
    where l.ativo and l.foto is not null and l.categoria <> 'transporte' and l.relevancia >= 0
    group by l.destino_id, d.nome, d.pais
    having count(*) >= 20
    order by count(*) desc
    limit 40;
  delete from public.cidades_destaque_cache;
  insert into public.cidades_destaque_cache (destino_id, nome, pais, com_foto) select destino_id, nome, pais, com_foto from _novas;
end $$;
revoke all on function public.atualizar_cidades_destaque() from public, anon, authenticated;

create or replace function public.cidades_em_destaque(n integer default 16)
returns table(destino_id text, nome text, pais text, com_foto integer)
language plpgsql stable security definer set search_path to '' as $$
begin
  return query select c.destino_id, c.nome, c.pais, c.com_foto from public.cidades_destaque_cache c
    order by c.com_foto desc limit least(greatest(n, 1), 40);
  if found then return; end if;
  return query select l.destino_id, d.nome, d.pais, count(*)::int
    from public.lugares l join public.destinos d on d.id = l.destino_id
    where l.ativo and l.foto is not null and l.categoria <> 'transporte' and l.relevancia >= 0
    group by l.destino_id, d.nome, d.pais
    having count(*) >= 20
    order by count(*) desc
    limit least(greatest(n, 1), 40);
end $$;
grant execute on function public.cidades_em_destaque(integer) to anon, authenticated;

select public.atualizar_cidades_destaque();
select cron.schedule('cidades-destaque', '*/30 * * * *', 'select public.atualizar_cidades_destaque()');

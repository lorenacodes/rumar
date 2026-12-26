-- Alerta de passagem barata (D-129, 26/12/2026).
-- Uma vez por dia, a função alerta-passagens olha o voo de cada viagem futura (saindo da cidade de cada pessoa do grupo)
-- e compara com o preço comum do mês para a mesma rota (mediana dos preços vistos no Aviasales/Travelpayouts).
-- Se estiver pelo menos 20% abaixo, grava um aviso. Só avisa de novo se cair mais 5%. "Já comprei" desliga a viagem.
create table if not exists public.aviso_passagem (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  preco_centavos bigint not null check (preco_centavos > 0),
  comum_centavos bigint not null check (comum_centavos > 0),
  amostras int not null,
  ida date not null,
  volta date not null,
  companhia text,
  link text not null,
  criado_em timestamptz not null default now(),
  visto_em timestamptz,
  enviado_push_em timestamptz
);
create index if not exists aviso_passagem_user on public.aviso_passagem (user_id, criado_em desc);

create table if not exists public.alerta_passagem_desligado (
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (trip_id, user_id)
);

alter table public.aviso_passagem enable row level security;
alter table public.alerta_passagem_desligado enable row level security;
revoke all on public.aviso_passagem, public.alerta_passagem_desligado from anon, authenticated;
grant select on public.aviso_passagem to authenticated;
grant select, insert, delete on public.alerta_passagem_desligado to authenticated;
drop policy if exists aviso_passagem_meu on public.aviso_passagem;
create policy aviso_passagem_meu on public.aviso_passagem for select to authenticated using (user_id = auth.uid());
drop policy if exists alerta_desligado_meu on public.alerta_passagem_desligado;
create policy alerta_desligado_meu on public.alerta_passagem_desligado for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and exists (
    select 1 from public.trip_members m where m.trip_id = alerta_passagem_desligado.trip_id and m.user_id = auth.uid() and m.status = 'ativo'));

-- Avisos válidos da pessoa: viagem ainda futura, alerta não desligado, ida ainda não passou; o mais recente por viagem.
create or replace function public.meus_avisos_passagem()
returns table (id bigint, trip_id uuid, destino text, destino_id text, preco_centavos bigint, comum_centavos bigint, amostras int,
               ida date, volta date, companhia text, link text, criado_em timestamptz)
language sql stable security definer set search_path = public as $$
  select distinct on (a.trip_id) a.id, a.trip_id, t.destino, t.destino_id, a.preco_centavos, a.comum_centavos, a.amostras,
         a.ida, a.volta, a.companhia, a.link, a.criado_em
  from aviso_passagem a join trips t on t.id = a.trip_id
  where a.user_id = auth.uid() and a.ida > current_date and a.criado_em > now() - interval '4 days'
    and t.encerrada_em is null
    and not exists (select 1 from alerta_passagem_desligado d where d.trip_id = a.trip_id and d.user_id = a.user_id)
    and exists (select 1 from trip_members m where m.trip_id = a.trip_id and m.user_id = a.user_id and m.status = 'ativo')
  order by a.trip_id, a.criado_em desc;
$$;
revoke all on function public.meus_avisos_passagem() from public, anon;
grant execute on function public.meus_avisos_passagem() to authenticated;

-- O que a checagem diária precisa: cada pessoa ativa de viagem futura, com o aeroporto dela e o destino. Só o serviço lê.
create or replace function public.viagens_para_alerta()
returns table (trip_id uuid, user_id uuid, origem text, lat double precision, lon double precision, data_ida date, noites int,
               data_definida boolean, viajantes int, ultimo_centavos bigint)
language sql stable security definer set search_path = public as $$
  select t.id, m.user_id, p.origin #>> '{aeroportos,0,iata}', d.lat, d.lon, t.data_ida, t.noites, coalesce(t.data_definida, true),
         coalesce(t.viajantes, 1),
         (select min(a.preco_centavos) from aviso_passagem a where a.trip_id = t.id and a.user_id = m.user_id and a.criado_em > now() - interval '30 days')
  from trips t
  join trip_members m on m.trip_id = t.id and m.status = 'ativo'
  join profiles p on p.user_id = m.user_id
  join destinos d on d.id = t.destino_id
  where t.encerrada_em is null and t.data_ida > current_date + 2 and t.data_ida < current_date + 330
    and p.origin #>> '{aeroportos,0,iata}' ~ '^[A-Z]{3}$'
    and not exists (select 1 from alerta_passagem_desligado x where x.trip_id = t.id and x.user_id = m.user_id);
$$;
revoke all on function public.viagens_para_alerta() from public, anon, authenticated;
grant execute on function public.viagens_para_alerta() to service_role;
grant insert, select, update on public.aviso_passagem to service_role;

-- Segredo da chamada diária (gerado no próprio banco, fica no Vault; só o serviço lê).
create or replace function public.segredo_cron() returns text language sql stable security definer set search_path = public, vault as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'cron_alerta_passagens' limit 1;
$$;
revoke all on function public.segredo_cron() from public, anon, authenticated;
grant execute on function public.segredo_cron() to service_role;
-- Feito à mão no banco (não fica no repositório): vault.create_secret(<aleatório>, 'cron_alerta_passagens') e
-- cron.schedule('alerta-passagens', '17 11 * * *', net.http_post(<url>/functions/v1/alerta-passagens, x-cron = segredo)).

-- D-145 (27/12/2026): roteiro por link (influenciadores) e roteiros salvos.
-- Quem abre o link vê o roteiro sem conta, mas só o roteiro: destino, noites, dias e lugares.
-- Nada de datas (segurança de quem viaja: não avisar quando a casa fica vazia), grupo, gastos ou hospedagem.
-- Só para viagens com visibilidade 'publica', escolhida pela dona.

create table if not exists public.roteiros_salvos (
  user_id uuid not null references auth.users(id) on delete cascade,
  trip_id uuid not null references public.trips(id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (user_id, trip_id)
);
alter table public.roteiros_salvos enable row level security;
create policy "salvos: dono vê" on public.roteiros_salvos for select to authenticated using (user_id = (select auth.uid()));
create policy "salvos: dono salva" on public.roteiros_salvos for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.trips t where t.id = trip_id and t.visibilidade = 'publica'));
create policy "salvos: dono tira" on public.roteiros_salvos for delete to authenticated using (user_id = (select auth.uid()));
create index if not exists roteiros_salvos_trip on public.roteiros_salvos (trip_id);

create or replace function public.roteiro_publico(p_trip uuid)
returns table (destino text, destino_id text, noites integer, autor text, usuario text, salvos integer, dono boolean)
language sql stable security definer set search_path = ''
as $$
  select t.destino, t.destino_id, t.noites,
    split_part(coalesce(p.display_name, 'Alguém'), ' ', 1), p.username,
    (select count(*)::int from public.roteiros_salvos s where s.trip_id = t.id),
    t.user_id = (select auth.uid())
  from public.trips t left join public.profiles p on p.user_id = t.user_id
  where t.id = p_trip and t.visibilidade = 'publica';
$$;

create or replace function public.roteiro_publico_itens(p_trip uuid)
returns table (dia integer, periodo text, ordem integer, hora time, place_id text, nome_livre text)
language sql stable security definer set search_path = ''
as $$
  select i.dia, i.periodo, i.ordem, i.hora, i.place_id, i.nome_livre
  from public.trip_items i join public.trips t on t.id = i.trip_id
  where i.trip_id = p_trip and t.visibilidade = 'publica'
  order by i.dia, i.hora nulls last, i.ordem;
$$;

revoke all on function public.roteiro_publico(uuid) from public;
revoke all on function public.roteiro_publico_itens(uuid) from public;
grant execute on function public.roteiro_publico(uuid) to anon, authenticated;
grant execute on function public.roteiro_publico_itens(uuid) to anon, authenticated;

-- A checagem do salvar não pode depender de enxergar a viagem (quem salva não é do grupo).
create or replace function privado.roteiro_aberto(t uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.trips v where v.id = t and v.visibilidade = 'publica'); $$;
grant execute on function privado.roteiro_aberto(uuid) to authenticated;
drop policy "salvos: dono salva" on public.roteiros_salvos;
create policy "salvos: dono salva" on public.roteiros_salvos for insert to authenticated
  with check (user_id = (select auth.uid()) and privado.roteiro_aberto(trip_id));

grant select, insert, delete on public.roteiros_salvos to authenticated;

-- Fotos que a dona tirou nos lugares do roteiro vão junto (só dela, só ligadas a um lugar, só com o roteiro aberto).
-- Fotos de outras pessoas do grupo continuam fechadas. O envio já redesenha a foto, então não leva GPS.
create or replace function privado.foto_de_roteiro_aberto(p_caminho text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.viagem_fotos f join public.trips t on t.id = f.trip_id
    where f.caminho = p_caminho and t.visibilidade = 'publica' and f.user_id = t.user_id and f.place_id is not null and f.tipo = 'foto');
$$;
grant execute on function privado.foto_de_roteiro_aberto(text) to anon, authenticated;
grant usage on schema privado to anon;
create policy "fotos-viagem: roteiro aberto, fotos da dona nos lugares" on storage.objects for select to anon, authenticated
  using (bucket_id = 'fotos-viagem' and privado.foto_de_roteiro_aberto(name));
create or replace function public.roteiro_publico_fotos(p_trip uuid)
returns table (place_id text, caminho text)
language sql stable security definer set search_path = ''
as $$
  select f.place_id, f.caminho from public.viagem_fotos f join public.trips t on t.id = f.trip_id
  where f.trip_id = p_trip and t.visibilidade = 'publica' and f.user_id = t.user_id and f.place_id is not null and f.tipo = 'foto'
  order by f.created_at desc limit 40;
$$;
revoke all on function public.roteiro_publico_fotos(uuid) from public;
grant execute on function public.roteiro_publico_fotos(uuid) to anon, authenticated;

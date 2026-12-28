-- 28/12 (fundadora): a pessoa escolhe perfil público ou privado (privado: só amigos veem viagens e fotos;
-- os outros mandam pedido de amizade) e pode bloquear pessoas. Sem "drop": só colunas, tabela e funções novas/trocadas.

alter table public.profiles add column if not exists perfil_privado boolean not null default false;

create table if not exists public.bloqueios (
  quem uuid not null references auth.users (id) on delete cascade,
  bloqueado uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (quem, bloqueado),
  check (quem <> bloqueado)
);
alter table public.bloqueios enable row level security;
create policy "bloqueio: dono le" on public.bloqueios for select using ((select auth.uid()) = quem);

create or replace function privado.bloqueio_entre(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.bloqueios x where (x.quem = a and x.bloqueado = b) or (x.quem = b and x.bloqueado = a));
$$;

-- Quem vê viagens e fotos de um perfil: a própria pessoa; amigos; qualquer um se o perfil é público. Nunca com bloqueio.
create or replace function privado.ve_perfil(alvo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and (
    alvo = (select auth.uid())
    or (not privado.bloqueio_entre(alvo, (select auth.uid()))
        and (not coalesce((select p.perfil_privado from public.profiles p where p.user_id = alvo), false)
             or privado.sao_amigos(alvo, (select auth.uid())))));
$$;

-- Situação do perfil para a tela: é privado? eu bloqueei? (a pessoa bloqueada não vê o perfil de quem bloqueou)
create or replace function public.privacidade_do_perfil(alvo uuid)
returns table (privado boolean, posso_ver boolean, bloqueei boolean, me_bloqueou boolean)
language sql stable security definer set search_path = '' as $$
  select coalesce(p.perfil_privado, false), privado.ve_perfil(alvo),
    exists (select 1 from public.bloqueios b where b.quem = (select auth.uid()) and b.bloqueado = alvo),
    exists (select 1 from public.bloqueios b where b.quem = alvo and b.bloqueado = (select auth.uid()))
  from public.profiles p where p.user_id = alvo and (select auth.uid()) is not null;
$$;

create or replace function public.perfil_vitrine(alvo uuid)
returns table (user_id uuid, display_name text, username text, origin_city text, bio text, gostos_viagem text[], amigos boolean, eu boolean, viagens bigint, cidades bigint, fotos bigint)
language sql stable security definer set search_path = '' as $$
  with vis as (
    select distinct t.id, coalesce(t.destino_id, lower(t.destino)) as cidade,
           (coalesce((t.diagnostico ->> 'registrada')::boolean, false) or t.data_ida + t.noites < current_date) as foi
    from public.trip_members m join public.trips t on t.id = m.trip_id
    where m.user_id = alvo and m.status = 'ativo' and privado.pode_ver_roteiro(t.id) and privado.ve_perfil(alvo)
  )
  select p.user_id, p.display_name, p.username, p.origin_city, case when privado.ve_perfil(alvo) then p.bio end, case when privado.ve_perfil(alvo) then p.gostos_viagem end,
         privado.sao_amigos(p.user_id, (select auth.uid())), p.user_id = (select auth.uid()),
         (select count(*) from vis),
         (select count(distinct cidade) from vis where foi),
         case when privado.ve_perfil(alvo) then
         (select count(*) from public.viagem_fotos vf where vf.user_id = alvo
            and (alvo = (select auth.uid()) or (privado.pode_ver_roteiro(vf.trip_id) and not privado.foto_viagem_denunciada(vf.id))))
         + (select count(*) from public.fotos_enviadas fe where fe.user_id = alvo and (fe.status = 'aprovada' or alvo = (select auth.uid()))) else 0 end
  from public.profiles p
  where p.user_id = alvo and (select auth.uid()) is not null
    and not exists (select 1 from public.bloqueios b where b.quem = alvo and b.bloqueado = (select auth.uid()));
$$;

create or replace function public.viagens_do_perfil(alvo uuid)
returns table (id uuid, user_id uuid, destino text, destino_id text, data_ida date, noites integer, viajantes integer, visibilidade text, encerrada_em timestamptz, registrada boolean, motivo text, evento text, juntos boolean)
language sql stable security definer set search_path = '' as $$
  select distinct on (t.id) t.id, t.user_id, t.destino, t.destino_id, t.data_ida, t.noites, t.viajantes, t.visibilidade, t.encerrada_em,
         coalesce((t.diagnostico ->> 'registrada')::boolean, false), t.motivo, t.evento, privado.e_membro(t.id)
  from public.trip_members m join public.trips t on t.id = m.trip_id
  where (select auth.uid()) is not null and m.user_id = alvo and m.status = 'ativo' and privado.pode_ver_roteiro(t.id) and privado.ve_perfil(alvo)
  order by t.id
  limit 200;
$$;

create or replace function public.fotos_da_pessoa(dono uuid, limite integer default 60)
returns table (id uuid, origem text, balde text, caminho text, tipo text, trip_id uuid, place_id text, titulo text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select * from (
    select vf.id, 'viagem'::text, 'fotos-viagem'::text, vf.caminho, vf.tipo, vf.trip_id, vf.place_id, t.destino, vf.created_at
    from public.viagem_fotos vf join public.trips t on t.id = vf.trip_id
    where vf.user_id = dono
      and (vf.user_id = (select auth.uid()) or (privado.pode_ver_roteiro(vf.trip_id) and not privado.foto_viagem_denunciada(vf.id)))
    union all
    select fe.id, 'lugar'::text, 'fotos-enviadas'::text, fe.caminho, case when fe.tipo = 'video' then 'video' else 'foto' end, null::uuid, fe.place_id, l.nome, fe.created_at
    from public.fotos_enviadas fe left join public.lugares l on l.id = fe.place_id
    where fe.user_id = dono and (fe.status = 'aprovada' or fe.user_id = (select auth.uid()))
  ) x
  where (select auth.uid()) is not null and privado.ve_perfil(dono)
  order by 9 desc
  limit least(greatest(coalesce(limite, 60), 1), 200);
$$;

-- A busca não mostra quem bloqueou nem quem foi bloqueado.
create or replace function public.buscar_pessoas(termo text)
returns table (user_id uuid, display_name text, username text, origin_city text)
language sql stable security definer set search_path = '' as $$
  with t as (select lower(trim(both '@ ' from coalesce(termo, ''))) as q, trim(coalesce(termo, '')) as bruto)
  select p.user_id, p.display_name, p.username, p.origin_city
  from public.profiles p, t
  where length(t.q) >= 2 and (select auth.uid()) is not null and p.user_id <> (select auth.uid()) and p.deletion_requested_at is null
    and not privado.bloqueio_entre(p.user_id, (select auth.uid()))
    and (lower(p.username) like t.q || '%' or (left(t.bruto, 1) <> '@' and p.display_name ilike '%' || t.q || '%'))
  order by (lower(p.username) = t.q) desc, (lower(p.username) like t.q || '%') desc, p.display_name
  limit 20;
$$;

-- Com bloqueio não há pedido de amizade.
create or replace function privado.amizade_sem_bloqueio() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if privado.bloqueio_entre(new.requester, new.addressee) then raise exception 'bloqueado' using errcode = '42501'; end if;
  return new;
end $$;
create trigger friendships_sem_bloqueio before insert on public.friendships for each row execute function privado.amizade_sem_bloqueio();

-- Curtir e comentar: não em fotos de quem me bloqueou (ou que eu bloqueei).
create or replace function privado.pode_ver_foto(foto uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null
    and not privado.bloqueio_entre(privado.dono_da_foto(foto), (select auth.uid()))
    and (
    exists (select 1 from public.fotos_enviadas fe where fe.id = foto and (fe.status = 'aprovada' or fe.user_id = (select auth.uid())))
    or exists (select 1 from public.viagem_fotos vf where vf.id = foto and (vf.user_id = (select auth.uid())
      or (privado.pode_ver_roteiro(vf.trip_id) and not privado.foto_viagem_denunciada(vf.id)))));
$$;

create or replace function public.bloquear(alvo uuid, sim boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or alvo = (select auth.uid()) then return false; end if;
  if sim then
    insert into public.bloqueios (quem, bloqueado) values ((select auth.uid()), alvo) on conflict do nothing;
    -- Bloquear desfaz a amizade e os pedidos entre as duas pessoas.
    delete from public.friendships f where (f.requester = alvo and f.addressee = (select auth.uid())) or (f.requester = (select auth.uid()) and f.addressee = alvo);
  else
    delete from public.bloqueios where quem = (select auth.uid()) and bloqueado = alvo;
  end if;
  return true;
end $$;

create or replace function public.meus_bloqueados()
returns table (user_id uuid, display_name text, username text)
language sql stable security definer set search_path = '' as $$
  select p.user_id, p.display_name, p.username from public.bloqueios b join public.profiles p on p.user_id = b.bloqueado
  where b.quem = (select auth.uid()) order by b.created_at desc;
$$;

grant execute on function public.privacidade_do_perfil(uuid) to authenticated;
grant execute on function public.bloquear(uuid, boolean) to authenticated;
grant execute on function public.meus_bloqueados() to authenticated;

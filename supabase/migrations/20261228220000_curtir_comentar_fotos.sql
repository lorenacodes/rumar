-- 28/12 (fundadora): curtir e comentar fotos postadas, para formar comunidade.
-- Vale para fotos de lugar (fotos_enviadas) e do álbum de viagem (viagem_fotos).
-- Só quem pode ver a foto curte, comenta e lê os comentários. Tudo pelas funções abaixo (RLS fechada nas tabelas).

create table if not exists public.foto_curtidas (
  foto_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (foto_id, user_id)
);
create table if not exists public.foto_comentarios (
  id uuid primary key default gen_random_uuid(),
  foto_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  texto text not null check (char_length(btrim(texto)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists foto_comentarios_foto on public.foto_comentarios (foto_id, created_at);
alter table public.foto_curtidas enable row level security;
alter table public.foto_comentarios enable row level security;

-- Quem pode ver a foto: a própria pessoa; foto de lugar aprovada; foto de álbum se pode ver o roteiro e não foi denunciada.
create or replace function privado.pode_ver_foto(foto uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and (
    exists (select 1 from public.fotos_enviadas fe where fe.id = foto and (fe.status = 'aprovada' or fe.user_id = (select auth.uid())))
    or exists (select 1 from public.viagem_fotos vf where vf.id = foto and (vf.user_id = (select auth.uid())
      or (privado.pode_ver_roteiro(vf.trip_id) and not privado.foto_viagem_denunciada(vf.id)))));
$$;

create or replace function privado.dono_da_foto(foto uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce((select user_id from public.fotos_enviadas where id = foto), (select user_id from public.viagem_fotos where id = foto));
$$;

-- Curtidas e comentários de várias fotos de uma vez (para a grade do perfil).
create or replace function public.foto_social(ids uuid[])
returns table (foto_id uuid, curtidas bigint, eu_curti boolean, comentarios bigint)
language sql stable security definer set search_path = '' as $$
  select f.id,
    (select count(*) from public.foto_curtidas c where c.foto_id = f.id),
    exists (select 1 from public.foto_curtidas c where c.foto_id = f.id and c.user_id = (select auth.uid())),
    (select count(*) from public.foto_comentarios m where m.foto_id = f.id)
  from unnest(ids[1:200]) as f(id)
  where privado.pode_ver_foto(f.id);
$$;

create or replace function public.curtir_foto(foto uuid, curtir boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not privado.pode_ver_foto(foto) then raise exception 'sem_acesso' using errcode = '42501'; end if;
  if curtir then
    insert into public.foto_curtidas (foto_id, user_id) values (foto, (select auth.uid())) on conflict do nothing;
  else
    delete from public.foto_curtidas where foto_id = foto and user_id = (select auth.uid());
  end if;
  return curtir;
end $$;

create or replace function public.comentarios_da_foto(foto uuid)
returns table (id uuid, user_id uuid, nome text, username text, texto text, created_at timestamptz, meu boolean, posso_apagar boolean)
language sql stable security definer set search_path = '' as $$
  select m.id, m.user_id, p.display_name, p.username, m.texto, m.created_at,
    m.user_id = (select auth.uid()),
    m.user_id = (select auth.uid()) or privado.dono_da_foto(foto) = (select auth.uid())
  from public.foto_comentarios m left join public.profiles p on p.user_id = m.user_id
  where m.foto_id = foto and privado.pode_ver_foto(foto)
  order by m.created_at
  limit 200;
$$;

create or replace function public.comentar_foto(foto uuid, texto text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare novo uuid; recentes int;
begin
  if not privado.pode_ver_foto(foto) then raise exception 'sem_acesso' using errcode = '42501'; end if;
  -- Contra enxurrada: até 20 comentários por minuto por pessoa.
  select count(*) into recentes from public.foto_comentarios where user_id = (select auth.uid()) and created_at > now() - interval '1 minute';
  if recentes >= 20 then raise exception 'muitos_comentarios' using errcode = '54000'; end if;
  insert into public.foto_comentarios (foto_id, user_id, texto) values (foto, (select auth.uid()), btrim(texto)) returning id into novo;
  return novo;
end $$;

-- Apaga quem escreveu ou quem postou a foto.
create or replace function public.apagar_comentario_foto(comentario uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.foto_comentarios m where m.id = comentario
    and (m.user_id = (select auth.uid()) or privado.dono_da_foto(m.foto_id) = (select auth.uid()));
  return found;
end $$;

-- Para os Avisos: o que outras pessoas fizeram nas minhas fotos nos últimos 30 dias, uma linha por foto.
create or replace function public.reacoes_nas_minhas_fotos()
returns table (foto_id uuid, curtidas bigint, comentarios bigint, ultimo_nome text, lugar text, place_id text, trip_id uuid, quando timestamptz)
language sql stable security definer set search_path = '' as $$
  with minhas as (
    select fe.id, l.nome as lugar, fe.place_id, null::uuid as trip_id from public.fotos_enviadas fe left join public.lugares l on l.id = fe.place_id where fe.user_id = (select auth.uid())
    union all
    select vf.id, coalesce(l.nome, t.destino), vf.place_id, vf.trip_id from public.viagem_fotos vf join public.trips t on t.id = vf.trip_id left join public.lugares l on l.id = vf.place_id where vf.user_id = (select auth.uid())
  ), acoes as (
    select c.foto_id, c.user_id, c.created_at, 1 as curt, 0 as com from public.foto_curtidas c join minhas on minhas.id = c.foto_id
    union all
    select m.foto_id, m.user_id, m.created_at, 0, 1 from public.foto_comentarios m join minhas on minhas.id = m.foto_id
  )
  select a.foto_id, sum(a.curt), sum(a.com),
    (select p.display_name from acoes b join public.profiles p on p.user_id = b.user_id where b.foto_id = a.foto_id and b.user_id <> (select auth.uid()) order by b.created_at desc limit 1),
    min(minhas.lugar), min(minhas.place_id), (array_agg(minhas.trip_id))[1], max(a.created_at)
  from acoes a join minhas on minhas.id = a.foto_id
  where a.user_id <> (select auth.uid()) and a.created_at > now() - interval '30 days'
  group by a.foto_id
  order by max(a.created_at) desc
  limit 20;
$$;

-- Foto apagada (pela pessoa, pela moderação ou com a conta): some com as curtidas e os comentários (LGPD).
create or replace function privado.limpar_social_da_foto() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.foto_curtidas where foto_id = old.id;
  delete from public.foto_comentarios where foto_id = old.id;
  return old;
end $$;
create trigger fotos_enviadas_limpar_social after delete on public.fotos_enviadas for each row execute function privado.limpar_social_da_foto();
create trigger viagem_fotos_limpar_social after delete on public.viagem_fotos for each row execute function privado.limpar_social_da_foto();

grant execute on function public.foto_social(uuid[]) to authenticated;
grant execute on function public.curtir_foto(uuid, boolean) to authenticated;
grant execute on function public.comentarios_da_foto(uuid) to authenticated;
grant execute on function public.comentar_foto(uuid, text) to authenticated;
grant execute on function public.apagar_comentario_foto(uuid) to authenticated;
grant execute on function public.reacoes_nas_minhas_fotos() to authenticated;

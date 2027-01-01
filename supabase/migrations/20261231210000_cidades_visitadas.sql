-- 31/12/2026 (primeira usuária nova): registrar cidades onde já foi, sem foto e sem data ("às vezes perdeu a foto").
-- Só a cidade: nada de data inventada. Quem vê segue o perfil (privado.ve_perfil), como o resto do perfil.
create table if not exists public.cidades_visitadas (
  user_id uuid not null references auth.users(id) on delete cascade,
  destino_id text not null references public.destinos(id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (user_id, destino_id)
);
alter table public.cidades_visitadas enable row level security;

create policy cidades_visitadas_ver on public.cidades_visitadas for select to authenticated
  using (user_id = (select auth.uid()) or privado.ve_perfil(user_id));
create policy cidades_visitadas_marcar on public.cidades_visitadas for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy cidades_visitadas_tirar on public.cidades_visitadas for delete to authenticated
  using (user_id = (select auth.uid()));
grant select, insert, delete on public.cidades_visitadas to authenticated;

-- O número de cidades do perfil passa a contar também as marcadas aqui.
create or replace function public.perfil_vitrine(alvo uuid)
 returns table(user_id uuid, display_name text, username text, origin_city text, bio text, gostos_viagem text[], amigos boolean, eu boolean, viagens bigint, cidades bigint, fotos bigint)
 language sql stable security definer set search_path to ''
as $function$
  with vis as (
    select distinct t.id, coalesce(t.destino_id, lower(t.destino)) as cidade,
           (coalesce((t.diagnostico ->> 'registrada')::boolean, false) or t.data_ida + t.noites < current_date) as foi
    from public.trip_members m join public.trips t on t.id = m.trip_id
    where m.user_id = alvo and m.status = 'ativo' and privado.pode_ver_roteiro(t.id) and privado.ve_perfil(alvo)
  ), todas as (
    select cidade from vis where foi
    union select cv.destino_id from public.cidades_visitadas cv where cv.user_id = alvo and privado.ve_perfil(alvo)
  )
  select p.user_id, p.display_name, p.username, p.origin_city, case when privado.ve_perfil(alvo) then p.bio end, case when privado.ve_perfil(alvo) then p.gostos_viagem end,
         privado.sao_amigos(p.user_id, (select auth.uid())), p.user_id = (select auth.uid()),
         (select count(*) from vis),
         (select count(*) from todas),
         case when privado.ve_perfil(alvo) then
         (select count(*) from public.viagem_fotos vf where vf.user_id = alvo
            and (alvo = (select auth.uid()) or (privado.pode_ver_roteiro(vf.trip_id) and not privado.foto_viagem_denunciada(vf.id))))
         + (select count(*) from public.fotos_enviadas fe where fe.user_id = alvo and (fe.status = 'aprovada' or alvo = (select auth.uid()))) else 0 end
  from public.profiles p
  where p.user_id = alvo and (select auth.uid()) is not null
    and not exists (select 1 from public.bloqueios b where b.quem = alvo and b.bloqueado = (select auth.uid()));
$function$;

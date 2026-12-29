-- 29/12/2026 (fundadora): foto da viagem só existe ligada a um lugar.
alter table public.viagem_fotos alter column place_id set not null;

-- 29/12/2026 (fundadora: "muito confuso onde se deve colocar o lugar"): um caminho só para foto de viagem,
-- a avaliação do lugar. O cartão e a página da viagem mostram o álbum antigo e as fotos aprovadas que quem
-- fez a viagem postou em lugares daquela cidade. As funções abaixo foram aplicadas no banco com esse texto.
drop function if exists public.fotos_das_viagens(uuid[], integer);
create function public.fotos_das_viagens(ids uuid[], por_viagem integer default 5)
 returns table(id uuid, trip_id uuid, caminho text, created_at timestamptz, place_id text, balde text)
 language sql stable security definer set search_path to ''
as $function$
  select id, trip_id, caminho, created_at, place_id, balde from (
    select y.*, row_number() over (partition by y.trip_id order by y.created_at desc) as n from (
      select vf.id, vf.trip_id, vf.caminho, vf.created_at, vf.place_id, 'fotos-viagem'::text as balde
      from public.viagem_fotos vf
      where vf.trip_id = any (ids[1:50]) and vf.tipo = 'foto'
        and privado.pode_ver_roteiro(vf.trip_id)
        and (vf.user_id = (select auth.uid()) or not privado.foto_viagem_denunciada(vf.id))
      union all
      select f.id, t.id, f.caminho, f.created_at, f.place_id, 'fotos-enviadas'
      from public.trips t
      join public.fotos_enviadas f on f.user_id = t.user_id and f.status = 'aprovada' and coalesce(f.tipo, 'foto') <> 'video'
      join public.lugares l on l.id = f.place_id and left(l.destino_id, 10) = left(t.destino_id, 10)
      where t.id = any (ids[1:50]) and t.destino_id is not null and privado.pode_ver_roteiro(t.id)
        and (f.user_id = (select auth.uid()) or not privado.foto_viagem_denunciada(f.id))
        and not exists (select 1 from public.viagem_fotos v2 where v2.trip_id = t.id and v2.place_id = f.place_id)
    ) y
  ) x
  where n <= least(greatest(coalesce(por_viagem, 5), 1), 10) and (select auth.uid()) is not null
  order by trip_id, created_at desc;
$function$;
revoke all on function public.fotos_das_viagens(uuid[], integer) from public;
grant execute on function public.fotos_das_viagens(uuid[], integer) to authenticated;

drop function if exists public.feed_viagens(integer, timestamptz);
create function public.feed_viagens(limite integer default 20, antes timestamptz default null)
 returns table(trip_id uuid, user_id uuid, nome text, destino text, destino_id text, data_ida date, noites integer, registrada boolean, motivo text, evento text, amigo boolean, foto_id uuid, caminho text, foto_lugar text, fotos bigint, lugares bigint, quando timestamptz, balde text)
 language sql stable security definer set search_path to ''
as $function$
  with base as (
    select t.*, privado.sao_amigos((select auth.uid()), t.user_id) as amigo
    from public.trips t
    where (select auth.uid()) is not null
      and t.visibilidade in ('amigos', 'publica')
      and (t.user_id = (select auth.uid())
           or (privado.papel_na_viagem(t.id) is null and privado.pode_ver_roteiro(t.id)))
  ),
  com as (
    select b.*,
      capa.id as foto_id, capa.caminho, capa.created_at as foto_em, capa.balde,
      (select count(*) from public.viagem_fotos vf where vf.trip_id = b.id and vf.tipo = 'foto')
        + (select count(*) from public.fotos_enviadas f join public.lugares l on l.id = f.place_id
           where f.user_id = b.user_id and f.status = 'aprovada' and coalesce(f.tipo, 'foto') <> 'video'
             and b.destino_id is not null and left(l.destino_id, 10) = left(b.destino_id, 10)) as fotos,
      (select count(*) from public.trip_items i where i.trip_id = b.id and i.situacao = 'confirmado') as lugares,
      case when capa.id is null then (
        select l.foto from public.trip_items i join public.lugares l on l.id = i.place_id
        where i.trip_id = b.id and l.foto is not null order by l.fama desc nulls last, i.dia, i.ordem limit 1
      ) end as foto_lugar
    from base b
    left join lateral (
      select * from (
        select vf.id, vf.caminho, vf.created_at, 'fotos-viagem'::text as balde from public.viagem_fotos vf
        where vf.trip_id = b.id and vf.tipo = 'foto'
          and (select count(*) from public.denuncias d where d.alvo = 'foto' and d.alvo_id = vf.id) < 2
        union all
        select f.id, f.caminho, f.created_at, 'fotos-enviadas' from public.fotos_enviadas f
        join public.lugares l on l.id = f.place_id
        where f.user_id = b.user_id and f.status = 'aprovada' and coalesce(f.tipo, 'foto') <> 'video'
          and b.destino_id is not null and left(l.destino_id, 10) = left(b.destino_id, 10)
      ) z order by z.created_at desc limit 1
    ) capa on true
  )
  select c.id, c.user_id, p.display_name, c.destino, c.destino_id, c.data_ida, c.noites,
         coalesce((c.diagnostico ->> 'registrada')::boolean, false), c.motivo, c.evento, c.amigo,
         c.foto_id, c.caminho, c.foto_lugar, c.fotos, c.lugares,
         coalesce(c.foto_em, c.created_at) as quando, c.balde
  from com c join public.profiles p on p.user_id = c.user_id
  where (c.caminho is not null or c.foto_lugar is not null)
    and (antes is null or coalesce(c.foto_em, c.created_at) < antes)
  order by coalesce(c.foto_em, c.created_at) desc
  limit least(greatest(coalesce(limite, 20), 1), 50);
$function$;
revoke all on function public.feed_viagens(integer, timestamptz) from public;
grant execute on function public.feed_viagens(integer, timestamptz) to authenticated;

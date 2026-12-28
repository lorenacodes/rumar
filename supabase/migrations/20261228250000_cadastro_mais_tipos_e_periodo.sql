-- 28/12 (fundadora): cadastrar mais tipos de lugar e dizer em que período foi (manhã, tarde, noite),
-- para sabermos quando o lugar funciona. O período é de quem foi; mostramos só a contagem.
create table if not exists public.lugar_periodos (
  place_id text not null references public.lugares(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  periodo text not null check (periodo in ('manha','tarde','noite')),
  em timestamptz not null default now(),
  primary key (place_id, user_id, periodo)
);
alter table public.lugar_periodos enable row level security;

create or replace function public.registrar_periodo(p_lugar text, p_periodos text[])
returns void language plpgsql security definer set search_path = '' as $$
declare eu uuid := auth.uid(); p text;
begin
  if eu is null then raise exception 'entre na sua conta' using errcode = '28000'; end if;
  if not exists (select 1 from public.lugares where id = p_lugar) then raise exception 'lugar invalido' using errcode = '22023'; end if;
  delete from public.lugar_periodos where place_id = p_lugar and user_id = eu;
  foreach p in array coalesce(p_periodos, '{}') loop
    if p in ('manha','tarde','noite') then
      insert into public.lugar_periodos (place_id, user_id, periodo) values (p_lugar, eu, p) on conflict do nothing;
    end if;
  end loop;
end $$;
revoke all on function public.registrar_periodo(text, text[]) from public, anon;
grant execute on function public.registrar_periodo(text, text[]) to authenticated;

create or replace function public.periodos_do_lugar(p_lugar text)
returns table (periodo text, pessoas bigint) language sql stable security definer set search_path = '' as $$
  select periodo, count(*) from public.lugar_periodos where place_id = p_lugar group by periodo;
$$;
grant execute on function public.periodos_do_lugar(text) to anon, authenticated;

create or replace function public.cadastrar_lugar(p_destino text, p_nome text, p_categoria text, p_lat double precision, p_lon double precision, p_endereco text default null)
returns text language plpgsql security definer set search_path = '' as $function$
declare
  eu uuid := auth.uid();
  nome_limpo text := btrim(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g'));
  chave text;
  existente text;
  novo text;
  d record;
begin
  if eu is null then raise exception 'entre na sua conta' using errcode = '28000'; end if;
  if char_length(nome_limpo) < 2 or char_length(nome_limpo) > 120 then raise exception 'nome invalido' using errcode = '22023'; end if;
  if p_categoria not in ('restaurantes', 'bares', 'cafes', 'vida-noturna', 'atracoes', 'praias', 'parques', 'museus', 'compras', 'mercados', 'trabalho', 'cultura') then raise exception 'categoria invalida' using errcode = '22023'; end if;
  if p_lat is null or p_lon is null or p_lat not between -90 and 90 or p_lon not between -180 and 180 then raise exception 'local invalido' using errcode = '22023'; end if;
  select id, lat, lon, coalesce(raio_km, 30) as raio into d from public.destinos where id = p_destino;
  if d.id is null then raise exception 'cidade invalida' using errcode = '22023'; end if;
  if d.lat is not null and sqrt(power((p_lat - d.lat) * 111.0, 2) + power((p_lon - d.lon) * 111.0 * cos(radians(d.lat)), 2)) > d.raio * 1.5 + 5 then
    raise exception 'fora da cidade' using errcode = '22023';
  end if;
  chave := btrim(regexp_replace(regexp_replace(lower(translate(nome_limpo, 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑáàâãäéèêëíìîïóòôõöúùûüçñ', 'AAAAAEEEEIIIIOOOOOUUUUCNaaaaaeeeeiiiiooooouuuucn')), '[^a-z0-9 ]+', ' ', 'g'), '\s+', ' ', 'g'));
  select l.id into existente from public.lugares l
   where l.destino_id = p_destino and l.ativo and l.busca = chave
     and abs(l.lat - p_lat) < 0.0015 and abs(l.lon - p_lon) < 0.0015
   limit 1;
  if existente is not null then return existente; end if;
  if (select count(*) from privado.lugares_cadastrados where user_id = eu and em > now() - interval '1 day') >= 10 then
    raise exception 'limite diario' using errcode = '54000';
  end if;
  novo := 'usr-' || replace(gen_random_uuid()::text, '-', '');
  insert into public.lugares (id, destino_id, fonte, fonte_id, nome, busca, categoria, tipo, lat, lon, endereco, confiabilidade, relevancia)
  values (novo, p_destino, 'usuario', novo, nome_limpo, left(chave, 200), p_categoria,
          case p_categoria when 'restaurantes' then 'restaurant' when 'bares' then 'bar' when 'cafes' then 'cafe'
            when 'vida-noturna' then 'nightclub' when 'praias' then 'beach' when 'parques' then 'park' when 'museus' then 'museum'
            when 'compras' then 'shop' when 'mercados' then 'marketplace' when 'trabalho' then 'coworking' when 'cultura' then 'arts_centre' else 'attraction' end,
          p_lat, p_lon, nullif(left(btrim(coalesce(p_endereco, '')), 200), ''), 'a_confirmar', 0);
  insert into privado.lugares_cadastrados (lugar_id, user_id) values (novo, eu);
  return novo;
end;
$function$;

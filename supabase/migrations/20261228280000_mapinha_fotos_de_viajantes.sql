-- 28/12 (fundadora): lugares que usuários cadastram e fotografam aparecem no mapinha,
-- só com fotos aprovadas de perfis públicos. Uma foto (a mais recente) por lugar, até 12.
create or replace function public.fotos_viajantes_da_cidade(p_destino text)
returns table (place_id text, caminho text, nome text, lat double precision, lon double precision, categoria text, destaque text)
language sql stable security definer set search_path = '' as $$
  select x.place_id, x.caminho, x.nome, x.lat, x.lon, x.categoria, x.destaque from (
    select distinct on (f.place_id) f.place_id, f.caminho, l.nome, l.lat, l.lon, l.categoria, l.destaque, f.created_at
    from public.fotos_enviadas f
    join public.lugares l on l.id = f.place_id
    left join public.profiles p on p.user_id = f.user_id
    where l.destino_id = p_destino and l.ativo and f.status = 'aprovada' and coalesce(f.tipo, 'foto') <> 'video'
      and not coalesce(p.perfil_privado, false) and l.lat is not null and l.lon is not null
    order by f.place_id, f.created_at desc
  ) x order by x.created_at desc limit 12;
$$;
grant execute on function public.fotos_viajantes_da_cidade(text) to anon, authenticated;

-- 28/12 (fundadora): ao postar foto de restaurante, dizer quanto gastou por pessoa.
create table if not exists public.gastos_lugar (
  place_id text not null references public.lugares(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  centavos integer not null check (centavos between 0 and 100000000),
  moeda text not null default 'BRL' check (moeda ~ '^[A-Z]{3}$'),
  em timestamptz not null default now(),
  primary key (place_id, user_id)
);
alter table public.gastos_lugar enable row level security;

create or replace function public.registrar_gasto(p_lugar text, p_centavos integer, p_moeda text default 'BRL')
returns void language plpgsql security definer set search_path = '' as $$
declare eu uuid := auth.uid();
begin
  if eu is null then raise exception 'entre na sua conta' using errcode = '28000'; end if;
  if p_centavos is null or p_centavos < 0 or p_centavos > 100000000 then raise exception 'valor invalido' using errcode = '22023'; end if;
  if coalesce(p_moeda, '') !~ '^[A-Z]{3}$' then raise exception 'moeda invalida' using errcode = '22023'; end if;
  if not exists (select 1 from public.lugares where id = p_lugar) then raise exception 'lugar invalido' using errcode = '22023'; end if;
  update public.avaliacoes set gasto_centavos = p_centavos, gasto_moeda = p_moeda, updated_at = now() where place_id = p_lugar and user_id = eu;
  insert into public.gastos_lugar (place_id, user_id, centavos, moeda) values (p_lugar, eu, p_centavos, p_moeda)
    on conflict (place_id, user_id) do update set centavos = excluded.centavos, moeda = excluded.moeda, em = now();
end $$;
revoke all on function public.registrar_gasto(text, integer, text) from public, anon;
grant execute on function public.registrar_gasto(text, integer, text) to authenticated;

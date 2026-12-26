-- Convite por link (26/12/2026): chamar para a viagem quem ainda não é amigo no app (WhatsApp, por exemplo).
-- Código aleatório e difícil de adivinhar, vale 30 dias; só o dono cria. Sem acesso direto à tabela: só pelas funções.
create table if not exists public.convite_link (
  codigo text primary key,
  trip_id uuid not null references public.trips(id) on delete cascade,
  papel text not null check (papel in ('editor', 'leitor')),
  criado_por uuid not null default auth.uid() references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '30 days'
);
alter table public.convite_link enable row level security;
revoke all on public.convite_link from anon, authenticated;

create or replace function public.criar_convite_link(p_trip uuid, p_papel text default 'editor') returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if p_papel not in ('editor', 'leitor') then raise exception 'papel inválido'; end if;
  if not exists (select 1 from public.trip_members m where m.trip_id = p_trip and m.user_id = auth.uid() and m.papel = 'dono' and m.status = 'ativo') then
    raise exception 'só quem organiza convida';
  end if;
  select l.codigo into c from public.convite_link l where l.trip_id = p_trip and l.papel = p_papel and l.expira_em > now() + interval '7 days' limit 1;
  if c is null then
    c := replace(replace(encode(extensions.gen_random_bytes(12), 'base64'), '/', 'x'), '+', 'y');
    insert into public.convite_link (codigo, trip_id, papel) values (c, p_trip, p_papel);
  end if;
  return c;
end $$;

-- Prévia para quem recebe o link (pode estar sem conta): destino, datas e primeiro nome de quem chamou.
create or replace function public.ver_convite(p_codigo text) returns table (destino text, destino_id text, data_ida date, noites int, quem text, pessoas int)
language sql stable security definer set search_path = '' as $$
  select t.destino, t.destino_id, t.data_ida, t.noites, split_part(coalesce(p.display_name, 'Alguém'), ' ', 1),
    (select count(*)::int from public.trip_members m where m.trip_id = t.id and m.status = 'ativo')
  from public.convite_link l join public.trips t on t.id = l.trip_id
  left join public.profiles p on p.user_id = l.criado_por
  where l.codigo = p_codigo and l.expira_em > now() and t.encerrada_em is null;
$$;

create or replace function public.entrar_por_convite(p_codigo text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare l public.convite_link;
begin
  if auth.uid() is null then raise exception 'entre na conta'; end if;
  select * into l from public.convite_link where codigo = p_codigo and expira_em > now();
  if l.codigo is null then raise exception 'convite vencido'; end if;
  if (select count(*) from public.trip_members m where m.trip_id = l.trip_id) >= 20 then raise exception 'grupo cheio'; end if;
  insert into public.trip_members (trip_id, user_id, papel, status, convidado_por)
    values (l.trip_id, auth.uid(), l.papel, 'ativo', l.criado_por)
    on conflict (trip_id, user_id) do update set status = 'ativo'
      where public.trip_members.status = 'convidado';
  return l.trip_id;
end $$;

revoke execute on function public.criar_convite_link(uuid, text), public.entrar_por_convite(text) from public, anon;
grant execute on function public.criar_convite_link(uuid, text), public.entrar_por_convite(text) to authenticated;
revoke execute on function public.ver_convite(text) from public;
grant execute on function public.ver_convite(text) to anon, authenticated;

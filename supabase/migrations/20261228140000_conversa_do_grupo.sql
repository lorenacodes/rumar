-- D-161: conversa e mural do grupo da viagem. Só quem participa (ativo) lê e escreve.
-- tipo: 'mensagem' (chat), 'nota' (mural), 'link' (mural, com url), 'tarefa' (lista livre, com feita).
create table if not exists public.trip_conversa (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null default 'mensagem' check (tipo in ('mensagem', 'nota', 'link', 'tarefa')),
  texto text not null check (char_length(texto) between 1 and 2000),
  url text check (url is null or (url ~ '^https://' and char_length(url) <= 500)),
  feita boolean not null default false,
  fixada boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists trip_conversa_trip on public.trip_conversa (trip_id, created_at desc);
alter table public.trip_conversa enable row level security;

drop policy if exists "conversa: ver" on public.trip_conversa;
create policy "conversa: ver" on public.trip_conversa for select to authenticated
  using (privado.papel_na_viagem(trip_id) is not null);
drop policy if exists "conversa: escrever" on public.trip_conversa;
create policy "conversa: escrever" on public.trip_conversa for insert to authenticated
  with check (user_id = (select auth.uid()) and privado.papel_na_viagem(trip_id) is not null);
-- Tarefa: qualquer participante marca como feita. Texto e fixar: só quem escreveu (ou quem organiza).
drop policy if exists "conversa: mudar" on public.trip_conversa;
create policy "conversa: mudar" on public.trip_conversa for update to authenticated
  using (privado.papel_na_viagem(trip_id) is not null)
  with check (privado.papel_na_viagem(trip_id) is not null);
drop policy if exists "conversa: apagar" on public.trip_conversa;
create policy "conversa: apagar" on public.trip_conversa for delete to authenticated
  using (user_id = (select auth.uid()) or privado.papel_na_viagem(trip_id) = 'dono');

-- Só "feita" e "fixada" mudam depois de escrito, e o texto só por quem escreveu.
create or replace function privado.guarda_conversa() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.trip_id <> old.trip_id or new.user_id <> old.user_id or new.tipo <> old.tipo or new.created_at <> old.created_at then
    raise exception 'não pode mudar';
  end if;
  if (new.texto <> old.texto or new.url is distinct from old.url) and old.user_id <> (select auth.uid()) then
    raise exception 'só quem escreveu muda o texto';
  end if;
  return new;
end $$;
drop trigger if exists guarda_conversa on public.trip_conversa;
create trigger guarda_conversa before update on public.trip_conversa for each row execute function privado.guarda_conversa();

grant select, insert, update, delete on public.trip_conversa to authenticated;
revoke all on public.trip_conversa from anon;
alter publication supabase_realtime add table public.trip_conversa;

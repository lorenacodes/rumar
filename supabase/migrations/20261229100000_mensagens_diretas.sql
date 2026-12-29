-- Mensagens diretas (29/12/2026, pedido da fundadora).
-- Cada pessoa escolhe quem pode mandar mensagem: só amigos (padrão) ou qualquer pessoa com conta.
-- Bloqueio corta tudo nos dois sentidos. Escrever só pelas funções abaixo (regras no banco).
-- Responder é sempre possível em conversa que a outra pessoa começou (se não houver bloqueio).

alter table public.profiles
  add column if not exists quem_manda_mensagem text not null default 'amigos'
  check (quem_manda_mensagem in ('amigos', 'todos'));

create table if not exists public.dm_conversas (
  id uuid primary key default gen_random_uuid(),
  a uuid not null references auth.users (id) on delete cascade,
  b uuid not null references auth.users (id) on delete cascade,
  criada_em timestamptz not null default now(),
  ultima_em timestamptz not null default now(),
  constraint dm_conversas_ordem check (a < b),
  constraint dm_conversas_par unique (a, b)
);
create index if not exists dm_conversas_b on public.dm_conversas (b);

create table if not exists public.dm_mensagens (
  id uuid primary key default gen_random_uuid(),
  conversa_id uuid not null references public.dm_conversas (id) on delete cascade,
  autor uuid not null references auth.users (id) on delete cascade,
  texto text not null check (char_length(btrim(texto)) between 1 and 2000),
  criada_em timestamptz not null default now(),
  lida_em timestamptz
);
create index if not exists dm_mensagens_conversa on public.dm_mensagens (conversa_id, criada_em);
create index if not exists dm_mensagens_autor on public.dm_mensagens (autor, criada_em);

alter table public.dm_conversas enable row level security;
alter table public.dm_mensagens enable row level security;
revoke all on public.dm_conversas, public.dm_mensagens from anon, authenticated;
grant select on public.dm_conversas, public.dm_mensagens to authenticated;

drop policy if exists dm_conversas_ler on public.dm_conversas;
create policy dm_conversas_ler on public.dm_conversas for select to authenticated
  using ((select auth.uid()) in (a, b) and not privado.bloqueio_entre(a, b));

drop policy if exists dm_mensagens_ler on public.dm_mensagens;
create policy dm_mensagens_ler on public.dm_mensagens for select to authenticated
  using (exists (
    select 1 from public.dm_conversas c
    where c.id = conversa_id and (select auth.uid()) in (c.a, c.b) and not privado.bloqueio_entre(c.a, c.b)
  ));

-- Posso mandar mensagem para alvo?
create or replace function public.pode_mandar_mensagem(alvo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null
    and alvo is not null
    and alvo <> (select auth.uid())
    and exists (select 1 from public.profiles p where p.user_id = alvo and p.deletion_requested_at is null)
    and not privado.bloqueio_entre((select auth.uid()), alvo)
    and (
      (select p.quem_manda_mensagem from public.profiles p where p.user_id = alvo) = 'todos'
      or privado.sao_amigos((select auth.uid()), alvo)
      -- responder a quem já me escreveu
      or exists (
        select 1 from public.dm_mensagens m join public.dm_conversas c on c.id = m.conversa_id
        where c.a = least((select auth.uid()), alvo) and c.b = greatest((select auth.uid()), alvo) and m.autor = alvo
      )
    );
$$;

create or replace function public.enviar_mensagem_direta(alvo uuid, texto text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := (select auth.uid());
  t text := btrim(coalesce(texto, ''));
  conv uuid;
  nova uuid;
begin
  if not public.pode_mandar_mensagem(alvo) then raise exception 'nao_pode' using errcode = '42501'; end if;
  if char_length(t) < 1 or char_length(t) > 2000 then raise exception 'texto_invalido' using errcode = '22023'; end if;
  -- Contra spam: até 30 mensagens por minuto e 20 conversas novas por dia.
  if (select count(*) from public.dm_mensagens m where m.autor = eu and m.criada_em > now() - interval '1 minute') >= 30 then
    raise exception 'devagar' using errcode = '54000';
  end if;
  select c.id into conv from public.dm_conversas c where c.a = least(eu, alvo) and c.b = greatest(eu, alvo);
  if conv is null then
    if (select count(*) from public.dm_conversas c where (c.a = eu or c.b = eu) and c.criada_em > now() - interval '1 day'
        and exists (select 1 from public.dm_mensagens m where m.conversa_id = c.id and m.autor = eu)
        and not exists (select 1 from public.dm_mensagens m where m.conversa_id = c.id and m.autor <> eu)) >= 20 then
      raise exception 'devagar' using errcode = '54000';
    end if;
    insert into public.dm_conversas (a, b) values (least(eu, alvo), greatest(eu, alvo))
      on conflict (a, b) do update set ultima_em = excluded.ultima_em returning id into conv;
  end if;
  insert into public.dm_mensagens (conversa_id, autor, texto) values (conv, eu, t) returning id into nova;
  update public.dm_conversas set ultima_em = now() where id = conv;
  return nova;
end;
$$;

create or replace function public.minhas_conversas() returns table (
  conversa_id uuid, outro uuid, nome text, usuario text, foto_em timestamptz,
  ultima_texto text, ultima_em timestamptz, ultima_minha boolean, nao_lidas integer
)
language sql stable security definer set search_path = '' as $$
  select c.id,
    o.user_id, o.display_name, o.username, o.photo_updated_at,
    u.texto, u.criada_em, u.autor = (select auth.uid()),
    (select count(*)::int from public.dm_mensagens m where m.conversa_id = c.id and m.autor <> (select auth.uid()) and m.lida_em is null)
  from public.dm_conversas c
  join public.profiles o on o.user_id = case when c.a = (select auth.uid()) then c.b else c.a end
  cross join lateral (select m.texto, m.criada_em, m.autor from public.dm_mensagens m where m.conversa_id = c.id order by m.criada_em desc limit 1) u
  where (select auth.uid()) in (c.a, c.b) and not privado.bloqueio_entre(c.a, c.b) and o.deletion_requested_at is null
  order by c.ultima_em desc
  limit 100;
$$;

-- Id da conversa com alvo (ou nulo, se ainda não existe).
create or replace function public.conversa_com(alvo uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select c.id from public.dm_conversas c
  where c.a = least((select auth.uid()), alvo) and c.b = greatest((select auth.uid()), alvo)
    and not privado.bloqueio_entre(c.a, c.b);
$$;

create or replace function public.marcar_mensagens_lidas(conversa uuid) returns void
language sql security definer set search_path = '' as $$
  update public.dm_mensagens m set lida_em = now()
  where m.conversa_id = conversa and m.lida_em is null and m.autor <> (select auth.uid())
    and exists (select 1 from public.dm_conversas c where c.id = conversa and (select auth.uid()) in (c.a, c.b));
$$;

create or replace function public.apagar_minha_mensagem(mensagem uuid) returns boolean
language sql security definer set search_path = '' as $$
  with x as (delete from public.dm_mensagens m where m.id = mensagem and m.autor = (select auth.uid()) returning 1)
  select exists (select 1 from x);
$$;

create or replace function public.mensagens_nao_lidas() returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.dm_mensagens m join public.dm_conversas c on c.id = m.conversa_id
  where (select auth.uid()) in (c.a, c.b) and m.autor <> (select auth.uid()) and m.lida_em is null
    and not privado.bloqueio_entre(c.a, c.b);
$$;

revoke all on function public.pode_mandar_mensagem(uuid), public.enviar_mensagem_direta(uuid, text), public.minhas_conversas(),
  public.conversa_com(uuid), public.marcar_mensagens_lidas(uuid), public.apagar_minha_mensagem(uuid), public.mensagens_nao_lidas() from public, anon;
grant execute on function public.pode_mandar_mensagem(uuid), public.enviar_mensagem_direta(uuid, text), public.minhas_conversas(),
  public.conversa_com(uuid), public.marcar_mensagens_lidas(uuid), public.apagar_minha_mensagem(uuid), public.mensagens_nao_lidas() to authenticated;

-- Ao vivo (Realtime respeita as regras de leitura acima).
do $$ begin
  alter publication supabase_realtime add table public.dm_mensagens;
exception when duplicate_object then null; end $$;

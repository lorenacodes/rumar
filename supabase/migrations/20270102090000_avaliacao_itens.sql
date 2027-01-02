-- D-198 (fundadora, 02/01/2027): quem avalia um restaurante conta o que consumiu. Se o lugar tem cardápio, escolhe
-- o item e corrige o valor pago (o restaurante muda preço com o tempo). Só acrescenta uma tabela.
create table if not exists public.avaliacao_itens (
  id bigint generated always as identity primary key,
  avaliacao_id uuid not null references public.avaliacoes(id) on delete cascade,
  cardapio_id bigint references public.cardapio(id) on delete set null,
  nome text not null check (char_length(btrim(nome)) between 1 and 80),
  preco_centavos integer check (preco_centavos is null or preco_centavos between 1 and 10000000),
  moeda text not null default 'BRL' check (moeda ~ '^[A-Z]{3}$'),
  criado_em timestamptz not null default now()
);
create index if not exists avaliacao_itens_avaliacao on public.avaliacao_itens (avaliacao_id);
create index if not exists avaliacao_itens_cardapio on public.avaliacao_itens (cardapio_id);
alter table public.avaliacao_itens enable row level security;
-- Vê o item quem vê a avaliação (a política de avaliacoes esconde as moderadas).
drop policy if exists avaliacao_itens_ver on public.avaliacao_itens;
create policy avaliacao_itens_ver on public.avaliacao_itens for select to anon, authenticated
  using (exists (select 1 from public.avaliacoes a where a.id = avaliacao_id));
-- Só o dono da avaliação grava, muda ou apaga; o item de cardápio tem de ser do mesmo lugar.
drop policy if exists avaliacao_itens_gravar on public.avaliacao_itens;
create policy avaliacao_itens_gravar on public.avaliacao_itens for all to authenticated
  using (exists (select 1 from public.avaliacoes a where a.id = avaliacao_id and a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.avaliacoes a where a.id = avaliacao_id and a.user_id = (select auth.uid()))
    and (cardapio_id is null or exists (select 1 from public.avaliacoes a join public.cardapio c on c.lugar_id = a.place_id
      where a.id = avaliacao_id and c.id = cardapio_id)));
grant select on public.avaliacao_itens to anon, authenticated;
grant insert, update, delete on public.avaliacao_itens to authenticated;
comment on table public.avaliacao_itens is 'O que a pessoa consumiu no lugar e quanto pagou (D-198).';
-- No máximo 30 itens por avaliação (evita abuso).
create or replace function public.avaliacao_itens_limite() returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from avaliacao_itens where avaliacao_id = new.avaliacao_id) >= 30 then
    raise exception 'limite de itens por avaliação';
  end if;
  return new;
end $$;
drop trigger if exists avaliacao_itens_limite on public.avaliacao_itens;
create trigger avaliacao_itens_limite before insert on public.avaliacao_itens for each row execute function public.avaliacao_itens_limite();

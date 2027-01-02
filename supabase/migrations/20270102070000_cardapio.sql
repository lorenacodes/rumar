-- D-198 (fundadora, 02/01/2027): cardápio de cada restaurante, com o preço de cada prato, bebida e sobremesa.
-- Só acrescenta uma tabela. Fonte: legenda de vídeo (D-195) ou curadoria com link; vale 12 meses (visto_em).
create table if not exists public.cardapio (
  id bigint generated always as identity primary key,
  lugar_id text not null references public.lugares(id) on delete cascade,
  secao text not null check (secao in ('entrada', 'prato', 'rodizio', 'bebida', 'sobremesa')),
  nome text not null check (char_length(nome) between 1 and 80),
  preco_centavos integer not null check (preco_centavos > 0),
  serve_pessoas smallint check (serve_pessoas is null or serve_pessoas between 2 and 20),
  fonte_url text not null check (fonte_url ~ '^https://'),
  visto_em date not null,
  criado_em timestamptz not null default now(),
  unique (lugar_id, secao, nome)
);
create index if not exists cardapio_lugar on public.cardapio (lugar_id);
alter table public.cardapio enable row level security;
-- Leitura para todos (como lugares); escrita só pelo painel/SQL (sem política de escrita).
drop policy if exists cardapio_leitura on public.cardapio;
create policy cardapio_leitura on public.cardapio for select to anon, authenticated using (true);
grant select on public.cardapio to anon, authenticated;
comment on table public.cardapio is 'Itens e preços de cada restaurante, vistos em vídeo ou curadoria (D-198). Some após 12 meses.';

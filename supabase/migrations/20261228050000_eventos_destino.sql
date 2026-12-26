-- Grandes eventos no destino (D-130, 26/12/2026). Lista curada com fonte; o conteúdo entra por SQL (não fica no repositório).
-- precisao: 'exata' = data fixa ou regra do calendário (ex.: Carnaval); 'mes' = acontece naquele período, datas oficiais a confirmar.
create table if not exists public.eventos_destino (
  id bigint generated always as identity primary key,
  destino_id text not null,
  nome text not null,
  inicio date not null,
  fim date not null check (fim >= inicio),
  precisao text not null check (precisao in ('exata', 'mes')),
  resumo text not null,
  fonte_url text not null,
  criado_em timestamptz not null default now()
);
create index if not exists eventos_destino_busca on public.eventos_destino (destino_id, inicio, fim);
alter table public.eventos_destino enable row level security;
revoke all on public.eventos_destino from anon, authenticated;
grant select on public.eventos_destino to authenticated;
drop policy if exists eventos_destino_ler on public.eventos_destino;
create policy eventos_destino_ler on public.eventos_destino for select to authenticated using (true);

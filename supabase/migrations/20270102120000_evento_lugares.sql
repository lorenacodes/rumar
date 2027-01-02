-- D-199 (02/01/2027): lugares ligados a um grande evento (Carnaval etc.), com uma nota curta e a fonte.
-- Tabela nova, leitura só com conta (como eventos_destino); escrita só pela curadoria (SQL com service role).
create table if not exists public.evento_lugares (
  evento_id bigint not null references public.eventos_destino(id) on delete cascade,
  lugar_id text not null references public.lugares(id) on delete cascade,
  papel text not null check (papel in ('ensaio','camarote','bloco','museu','comer','fugir')),
  nota text not null check (char_length(nota) <= 80),
  fonte_url text,
  ordem smallint not null default 0,
  primary key (evento_id, lugar_id)
);
create index if not exists evento_lugares_lugar on public.evento_lugares(lugar_id);
alter table public.evento_lugares enable row level security;
drop policy if exists evento_lugares_ler on public.evento_lugares;
create policy evento_lugares_ler on public.evento_lugares for select to authenticated using (true);
grant select on public.evento_lugares to authenticated;
comment on table public.evento_lugares is 'D-199: o que fazer num grande evento da cidade. Nota curta com fonte; sem preço inventado.';

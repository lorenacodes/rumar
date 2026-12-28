-- 28/12 (fundadora): com qual objetivo a pessoa visitou o lugar (ex.: networking).
alter table public.avaliacoes add column if not exists objetivo text
  check (objetivo is null or objetivo in ('lazer','networking','trabalho','comer','cultura','natureza','compras','familia','romance'));

-- D-151 (27/12): "só o melhor" com dado nosso. Selo da curadoria do Bo Vair: o motivo curto ("Melhor bar de
-- Salvador 2026"), a fonte pública que o comprova (prêmio, ranking, imprensa) e a data da pesquisa.
-- O conteúdo entra só via SQL, nunca no repositório.
alter table public.lugares add column if not exists selo text;
alter table public.lugares add column if not exists selo_fonte text;
alter table public.lugares add column if not exists selo_em date;
alter table public.lugares drop constraint if exists lugares_selo_com_fonte;
alter table public.lugares add constraint lugares_selo_com_fonte check (selo is null or (selo_fonte ~ '^https://' and selo_em is not null));
create index if not exists lugares_selo on public.lugares (destino_id) where selo is not null;

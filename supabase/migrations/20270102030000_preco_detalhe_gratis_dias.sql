-- D-195 (02/01, fundadora): o que ajuda a economizar. Detalhe do preço (inteira, meia, o que inclui) e
-- dias da semana com entrada grátis (0 = domingo ... 6 = sábado), para o roteiro marcar a visita nesse dia.
-- Só acréscimo: colunas vazias, nada muda nos dados que já existem.
alter table public.lugares
  add column if not exists preco_detalhe text check (preco_detalhe is null or char_length(preco_detalhe) <= 120),
  add column if not exists gratis_dias smallint[] check (gratis_dias is null or gratis_dias <@ array[0,1,2,3,4,5,6]::smallint[]);
comment on column public.lugares.preco_detalhe is 'Detalhe curto do preço com a mesma fonte e data do preço (ex.: Inteira R$ 20 · meia R$ 10).';
comment on column public.lugares.gratis_dias is 'Dias da semana com entrada grátis (0=domingo). Mesma fonte e data do preço.';

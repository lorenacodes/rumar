-- 01/01/2027 (desempenho): Descobrir > Vitrine (praias, parques do Brasil por fama) percorria o índice inteiro de
-- lugares (268 ms sem carga; com carga passava dos 3 s do anon e voltava erro 500). Índice parcial pequeno (~96 kB):
-- 268 ms -> 0,3 ms. Aplicado com CREATE INDEX CONCURRENTLY (sem travar escrita).
create index concurrently if not exists lugares_vitrine_cat_fama
  on public.lugares (categoria, fama desc) where ativo and foto is not null and fama is not null;

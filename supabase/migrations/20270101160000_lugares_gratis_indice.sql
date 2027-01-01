-- 01/01/2027, desempenho: "grátis com foto" do Descobrir lia os 150 mil lugares para achar uns 100 (1,6 s com o banco
-- carregado). Índice parcial pequeno: 1 ms. Criado ao vivo com "concurrently" (não trava a tabela).
create index concurrently if not exists lugares_gratis_fama on public.lugares (fama desc nulls last) where ativo and gratuito and foto is not null;

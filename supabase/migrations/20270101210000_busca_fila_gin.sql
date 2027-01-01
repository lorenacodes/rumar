-- 01/01/2027 (D-191): a busca do app (busca_geral) levava 1,2 s em média e até 5,3 s, passando do limite de 3 s
-- do anônimo. Causa medida: a fila pendente do índice GIN de lugares.busca tinha 5.097 entradas (283 páginas),
-- acumuladas pelas atualizações da coleta entre duas passadas do autovacuum; toda busca lia a fila inteira.
-- Depois de esvaziar a fila: leitura do índice 280 ms -> 2,6 ms. Aqui a fila fica limitada a 512 KB (o banco esvazia
-- sozinho ao encher). Não muda dados nem reescreve o índice. Desfazer: alter index ... reset (gin_pending_list_limit).
alter index public.lugares_busca_trgm set (gin_pending_list_limit = 512);
alter index public.destinos_busca_trgm set (gin_pending_list_limit = 512);

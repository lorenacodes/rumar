-- 01/01/2027 (D-192): globo_cidades (globo da nova viagem e do início) levava 0,9 s a 2,8 s e passava do limite de
-- 3 s do anônimo com o banco frio (500 várias vezes na bateria). Ele escolhe uma capa por cidade entre 3.854 lugares
-- com foto, mas lia a tabela inteira (154 mil linhas). Índice parcial na ordem da escolha: 904 ms -> 118 ms.
-- Só acrescenta (680 KB); criado com concurrently, sem travar gravações. Desfazer: drop index lugares_capa_globo.
create index concurrently if not exists lugares_capa_globo on public.lugares (destino_id, fama desc nulls last, relevancia desc nulls last) include (foto)
  where foto is not null and foto_vetada is null and curioso is null and duplicado_de is null and coalesce(ativo, true)
    and categoria in ('atracoes','natureza','praias','cultura','historia');

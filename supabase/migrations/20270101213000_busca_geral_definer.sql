-- 01/01/2027 (D-191): a busca passava do limite de 3 s e o app dizia "Nada com esse nome ainda".
-- Causa medida: com RLS (papéis anon e authenticated), o operador de similaridade do pg_trgm (<%) não é
-- "leakproof" e não pode ir para o índice antes da regra de acesso; o banco lia as 153 mil linhas de lugares
-- (2,3 s para "gramado"; como dono, 24 ms com o índice).
-- A função passa a rodar como dona. Segurança: ela só lê; já filtra l.ativo (a mesma condição da regra
-- "lugares: todos leem") e destinos é leitura pública ("destinos: todos leem"). O resultado é o mesmo que o anon
-- já podia ver. search_path fixo (public, extensions). Desfazer: alter function ... security invoker.
alter function public.busca_geral(text, integer) security definer;

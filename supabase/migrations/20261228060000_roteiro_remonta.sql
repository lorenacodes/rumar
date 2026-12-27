-- 26/12 (fundadora): o roteiro remonta sozinho quando as regras mudam, sem mexer no que a pessoa fez.
-- automatico: parada posta pelo app (pode ser refeita). Vira false quando a pessoa mexe (move, troca, muda hora).
alter table public.trip_items add column if not exists automatico boolean not null default false;
-- Versão das regras com que o roteiro foi montado; diferente da atual = remontar.
alter table public.trips add column if not exists regras_roteiro text;
-- Lugares que a pessoa tirou: não voltam numa remontagem.
alter table public.trips add column if not exists roteiro_tirados text[] not null default '{}';
-- Roteiros já existentes: as paradas inseridas em lote (montagem automática, 3+ no mesmo instante) contam como automáticas,
-- exceto as já feitas.
update public.trip_items i set automatico = true
where i.feito = false and i.situacao = 'confirmado' and i.place_id is not null
  and (select count(*) from public.trip_items j where j.trip_id = i.trip_id and j.created_at = i.created_at) >= 3;

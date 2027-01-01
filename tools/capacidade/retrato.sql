-- Retrato do banco para a avaliação de capacidade (01/01/2027). Só leitura: pode rodar a qualquer hora.
-- Rodar antes, durante e depois de tools/capacidade/concorrencia.mjs (ferramenta SQL do Supabase ou psql).
-- Cada bloco é uma consulta independente.

-- 1. Coleta de lugares: quantas cidades do Brasil já passaram (a avaliação só vale com isto perto de 100%).
select (select count(distinct destino_id) from public.cobertura where categoria = 'praias' and destino_id like 'br-%') as cidades_coletadas,
       (select count(*) from public.destinos where pais = 'BR' and ibge is not null) as cidades_total;

-- 2. Conexões: em uso agora x limite (o Supabase reserva algumas para ele).
select current_setting('max_connections')::int as limite,
       count(*) as em_uso,
       count(*) filter (where state = 'active') as ativas,
       count(*) filter (where state = 'idle in transaction') as presas_em_transacao,
       count(*) filter (where wait_event_type = 'Lock') as esperando_trava
from pg_stat_activity;

-- 3. Quem usa as conexões (app pela API, coleta, painel...).
select coalesce(application_name, '?') as quem, usename, state, count(*)
from pg_stat_activity group by 1, 2, 3 order by 4 desc limit 15;

-- 4. Consultas que mais gastam processador (tempo total), com média e chamadas.
select round(total_exec_time) as ms_total, calls as chamadas, round(mean_exec_time::numeric, 1) as ms_media,
       round(max_exec_time) as ms_max, rows as linhas, left(regexp_replace(query, '\s+', ' ', 'g'), 160) as consulta
from pg_stat_statements
where query not ilike '%pg_stat%'
order by total_exec_time desc limit 20;

-- 5. Consultas mais lentas em média (só as chamadas pelo menos 20 vezes).
select round(mean_exec_time::numeric, 1) as ms_media, calls as chamadas, left(regexp_replace(query, '\s+', ' ', 'g'), 160) as consulta
from pg_stat_statements where calls >= 20 and query not ilike '%pg_stat%'
order by mean_exec_time desc limit 15;

-- 6. Consultas canceladas por tempo (timeout de 3 s sem conta e 8 s com conta): sobem quando o banco não aguenta.
select datname, xact_rollback, xact_commit, round(100.0 * xact_rollback / nullif(xact_commit + xact_rollback, 0), 2) as pct_rollback,
       blks_hit, blks_read, round(100.0 * blks_hit / nullif(blks_hit + blks_read, 0), 2) as pct_cache, deadlocks, temp_bytes
from pg_stat_database where datname = current_database();

-- 7. Tabelas lidas inteiras (seq scan) com muitas linhas: candidatas a índice.
select relname as tabela, seq_scan, seq_tup_read, idx_scan, n_live_tup as linhas
from pg_stat_user_tables where seq_tup_read > 1000000 order by seq_tup_read desc limit 10;

-- 8. Tamanho do banco e das maiores tabelas.
select pg_size_pretty(pg_database_size(current_database())) as banco;
select relname as tabela, pg_size_pretty(pg_total_relation_size(relid)) as tamanho, n_live_tup as linhas
from pg_stat_user_tables order by pg_total_relation_size(relid) desc limit 8;

-- 9. Tarefas agendadas recentes (pg_cron): duração e falhas.
select j.jobname, d.status, d.start_time, d.end_time - d.start_time as duracao
from cron.job j join cron.job_run_details d on d.jobid = j.jobid
where d.start_time > now() - interval '2 hours' order by d.start_time desc limit 15;

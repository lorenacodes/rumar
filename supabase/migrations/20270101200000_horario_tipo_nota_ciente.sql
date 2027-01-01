-- 01/01/2027 (auditoria de horários, D-187): aditiva, sem risco para os dados existentes.
-- horario_tipo: o que o horário descreve. 'visitacao' (ex.: visita guiada do teatro; espetáculos têm agenda à parte)
--   ou 'funcionamento' (portas abertas). Nulo = não sabemos (tratado como funcionamento).
-- horario_nota: frase curta que aparece no detalhe do horário (ex.: "Espetáculos à noite, com ingresso.").
-- trip_items.horario_ciente: a pessoa viu o aviso de horário daquela parada e escolheu manter. Volta a false quando
--   a parada muda de dia ou de hora (feito pelo app), para o aviso reaparecer se o contexto mudou.
alter table public.lugares
  add column if not exists horario_tipo text check (horario_tipo in ('visitacao', 'funcionamento')),
  add column if not exists horario_nota text check (char_length(horario_nota) <= 140);
alter table public.trip_items
  add column if not exists horario_ciente boolean not null default false;
comment on column public.lugares.horario_tipo is 'visitacao | funcionamento: o que o horário descreve (D-187).';
comment on column public.lugares.horario_nota is 'Nota curta sobre o horário, com a mesma fonte de horario_fonte (D-187).';
comment on column public.trip_items.horario_ciente is 'A pessoa escolheu manter a parada apesar do aviso de horário (D-187).';

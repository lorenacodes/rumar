-- 01/01/2027 (auditoria de horários): de onde veio o horário de funcionamento e quando foi conferido.
-- Só acréscimo: colunas opcionais, sem valor padrão (não reescreve a tabela). Vazias = horário do OpenStreetMap
-- (a data de `dados_de`). Preenchidas pela curadoria quando o horário vem do site oficial ou de fonte institucional.
alter table public.lugares
  add column if not exists horario_fonte text,
  add column if not exists horario_url text,
  add column if not exists horario_em date;
comment on column public.lugares.horario_fonte is 'Origem do horário (ex.: "Site oficial", "Prefeitura do Recife"). Vazio = OpenStreetMap.';
comment on column public.lugares.horario_url is 'Link da página onde o horário foi conferido.';
comment on column public.lugares.horario_em is 'Data em que o horário foi conferido na fonte.';

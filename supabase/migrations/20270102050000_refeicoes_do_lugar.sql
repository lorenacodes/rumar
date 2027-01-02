-- D-195 (fundadora, 02/01/2027): em que refeição o lugar se encaixa (café, almoço, lanche, jantar), pelo vídeo
-- (legenda, fala ou horário citado). Só acrescenta a coluna. Vazio: o roteiro segue a regra pela categoria.
alter table public.lugares
  add column if not exists refeicoes text[] check (refeicoes is null or refeicoes <@ array['cafe','almoco','lanche','jantar']::text[]);
comment on column public.lugares.refeicoes is 'Refeições em que o lugar se encaixa, vistas em vídeo: cafe, almoco, lanche, jantar.';

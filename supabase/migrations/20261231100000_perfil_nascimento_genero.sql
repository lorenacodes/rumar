-- 31/12 (fundadora): guardar a data de nascimento exata e o gênero (opcional) para adaptar as perguntas
-- e o app à pessoa. Ficam em profiles, que só o próprio dono lê (RLS "perfil: dono lê"); nenhuma função
-- pública devolve essas colunas.
alter table public.profiles add column if not exists birth_date date;
alter table public.profiles add column if not exists gender text;
alter table public.profiles drop constraint if exists profiles_gender_valores;
alter table public.profiles add constraint profiles_gender_valores check (gender is null or gender in ('mulher', 'homem', 'outro', 'nao_dizer'));
alter table public.profiles drop constraint if exists profiles_birth_date_valida;
alter table public.profiles add constraint profiles_birth_date_valida check (birth_date is null or birth_date > date '1900-01-01');

-- Respostas do "Seu jeito de viajar" (com quem viaja, viagem dos sonhos, gasto por dia...), cruas, para
-- entender o perfil. As que mudam o app também viram as colunas de sempre (estilo, ritmo, evitar...).
alter table public.travel_preferences add column if not exists respostas jsonb not null default '{}'::jsonb;

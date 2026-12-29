-- Onde a pessoa reservou a hospedagem (29/12, fundadora): ajuda quem vai depois. Sem link de afiliado.
alter table public.trip_lodging add column if not exists plataforma text
  check (plataforma is null or plataforma in ('booking', 'airbnb', 'direto', 'decolar', 'hoteis', 'outro'));

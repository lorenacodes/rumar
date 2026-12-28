alter table public.trips add column if not exists companhia text check (companhia in ('sozinho','casal','familia','amigos','trabalho'));

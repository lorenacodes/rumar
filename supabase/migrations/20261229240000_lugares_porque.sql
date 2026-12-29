-- "Por que vale a pena" de cada lugar (29/12, fundadora): trecho do artigo da Wikipédia/Wikivoyage em português
-- que explica a fama do lugar, com o link. Nada escrito pelo app; sem trecho, fica vazio.
alter table public.lugares add column if not exists porque text check (porque is null or char_length(porque) <= 160);
alter table public.lugares add column if not exists porque_url text check (porque_url is null or porque_url ~ '^https://pt\.(wikipedia|wikivoyage)\.org/');
alter table public.lugares add column if not exists porque_tentada_em timestamptz;
create index if not exists lugares_porque_pendentes on public.lugares (fama desc nulls last) where porque_tentada_em is null and wikidata is not null;

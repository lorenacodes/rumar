-- Fotos erradas que aparecem primeiro no Descobrir (26/12/2026): retrato da pessoa que dá nome à praça,
-- avião de outro país, torre em chamas, logotipo, prédio de outra cidade. A URL fica guardada em foto_vetada
-- (dá para desfazer) e a mesma foto não volta pela busca automática.
alter table public.lugares add column if not exists foto_vetada text;

create or replace function public.lugares_sem_foto_vetada() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.foto_vetada is not null and new.foto = new.foto_vetada then new.foto := null; new.foto_pagina := null; end if;
  return new;
end $$;
drop trigger if exists lugares_sem_foto_vetada on public.lugares;
create trigger lugares_sem_foto_vetada before insert or update of foto on public.lugares
  for each row execute function public.lugares_sem_foto_vetada();

update public.lugares set foto_vetada = foto, foto = null, foto_pagina = null
where foto is not null and id in (
  'osm-w963063030',   -- Praça Gustavo Barroso: retrato
  'osm-w164767494',   -- Praça Tsunessaburo Makiguti: retrato
  'osm-n4226867597',  -- Estátua de Tom Jobim: retrato
  'osm-w278033604',   -- 9/11 Memorial: torre em chamas
  'osm-n6913931156',  -- Avião Xavante (Boa Vista): avião na Austrália
  'osm-w185324868',   -- P-47D (Curitiba): avião nos EUA
  'osm-n5620416668',  -- Santos FC Business Center: time de 1955
  'osm-n13021460095', -- Museu do Cristal: logotipo
  'osm-r2639440',     -- Saint-Hilaire/Lange: deslizamento
  'osm-w1158002933',  -- Palacete Ramiro Castro: outro prédio
  'osm-n12844793039', -- Hospedagem Alto da Pedra: foto da igreja
  'osm-w94840210',    -- CCBB BH: foto do CCBB Rio
  'osm-r11318514',    -- Jerónimos: gravura
  'osm-n3855773357'   -- Feira de Caruaru: utensílios de plástico (1990)
);

-- 28/12 (fundadora): toda foto nova do álbum diz o lugar. Fotos antigas ficam como estão (not valid).
alter table public.viagem_fotos add constraint viagem_fotos_com_lugar check (place_id is not null) not valid;

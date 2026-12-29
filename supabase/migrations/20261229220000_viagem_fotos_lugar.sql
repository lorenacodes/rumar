-- 29/12/2026 (fundadora): foto da viagem só existe ligada a um lugar.
alter table public.viagem_fotos alter column place_id set not null;

-- 28/12 (fundadora): foto só pela avaliação, então até 10 fotos/vídeos por avaliação (era 3).
create or replace function privado.guarda_midia_avaliacao() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.avaliacao_id is not null then
    if not exists (select 1 from public.avaliacoes a where a.id = new.avaliacao_id and a.user_id = new.user_id and a.place_id = new.place_id) then
      raise exception 'Avaliação inválida.';
    end if;
    if (select count(*) from public.fotos_enviadas f where f.avaliacao_id = new.avaliacao_id and f.id <> new.id) >= 10 then
      raise exception 'Até 10 fotos ou vídeos por avaliação.';
    end if;
  end if;
  return new;
end $$;

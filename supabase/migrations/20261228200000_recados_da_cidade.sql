-- Página da cidade (D-165): recados de quem foi, juntando as avaliações com comentário dos lugares da cidade.
create or replace function public.recados_da_cidade(p_destino text)
returns table(id uuid, nota smallint, comentario text, usuario text, lugar text, place_id text, created_at timestamptz)
language sql stable security definer set search_path to ''
as $$
  select a.id, a.nota, a.comentario, pr.username, l.nome, a.place_id, a.created_at
  from public.avaliacoes a
  join public.lugares l on l.id = a.place_id
  left join public.profiles pr on pr.user_id = a.user_id
  where l.destino_id = p_destino and a.comentario is not null and length(trim(a.comentario)) > 0 and not a.escondida
  order by a.created_at desc limit 12;
$$;
grant execute on function public.recados_da_cidade(text) to anon, authenticated;

-- 02/01/2027 (fundadora): foto de quem avaliou ao lado do @.
-- Igual à v2, mais o user_id do autor. Só vai para quem tem conta: as fotos de perfil
-- já são visíveis só para contas ("perfil: quem tem conta ve as fotos"). Sem conta, user_id vem nulo.
create or replace function public.avaliacoes_do_lugar_v3(p text)
returns table(id uuid, nota smallint, comentario text, acessivel text, wifi text, gasto_centavos integer, gasto_moeda text,
              visitou_em date, usuario text, created_at timestamptz, minha boolean, user_id uuid)
language sql stable security definer set search_path to ''
as $$
  select a.id, a.nota, a.comentario, a.acessivel, a.wifi, a.gasto_centavos, a.gasto_moeda, a.visitou_em, pr.username,
         a.created_at, a.user_id = (select auth.uid()),
         case when (select auth.uid()) is not null then a.user_id end
  from public.avaliacoes a left join public.profiles pr on pr.user_id = a.user_id
  where a.place_id = p and (not a.escondida or a.user_id = (select auth.uid()))
  order by (a.user_id = (select auth.uid())) desc, a.created_at desc limit 100;
$$;
revoke all on function public.avaliacoes_do_lugar_v3(text) from public;
grant execute on function public.avaliacoes_do_lugar_v3(text) to anon, authenticated;

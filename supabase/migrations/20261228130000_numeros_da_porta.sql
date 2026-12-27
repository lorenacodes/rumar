-- Números reais para a tela de entrada (D-157): cidades com lugares com foto e lugares/experiências grátis.
create or replace function public.numeros_da_porta()
returns table (cidades bigint, gratis bigint, escondidos bigint)
language sql stable security definer set search_path = '' as $$
  select
    (select count(distinct destino_id) from public.lugares where ativo and foto is not null and foto_vetada is null),
    (select count(*) from public.lugares where ativo and gratuito and foto is not null and foto_vetada is null)
      + (select count(*) from public.experiencias where ativo and gratis),
    (select count(*) from public.experiencias where ativo and diferente and not gratis)
      + (select count(*) from public.lugares where ativo and foto is not null and foto_vetada is null and popularidade in ('regional', 'pouco_divulgado', 'descoberta_local'));
$$;
grant execute on function public.numeros_da_porta() to anon, authenticated;

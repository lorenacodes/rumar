-- Fundadora, 02/01/2027: "não quero que os valores sumam". Item antigo do cardápio continua na faixa do lugar
-- (o app mostra o mês em que o preço foi visto). Só muda o filtro de data; o resto é igual a 20270102100000.
create or replace function public.cardapio_faixa_do_lugar(p_lugar text) returns void
language plpgsql security definer set search_path = public as $$
declare v_min integer; v_max integer; v_em date;
begin
  select min(round(preco_centavos::numeric / coalesce(serve_pessoas, 1))),
         max(round(preco_centavos::numeric / coalesce(serve_pessoas, 1))), max(visto_em)
    into v_min, v_max, v_em
    from cardapio where lugar_id = p_lugar and secao <> 'bebida';
  if v_min is null then return; end if;
  update lugares set
    preco_min_centavos = least(v_min, coalesce(preco_min_centavos, v_min)),
    preco_max_centavos = case when preco_max_centavos is null and preco_min_centavos is not null and v_max <= preco_min_centavos then null
                              else greatest(v_max, coalesce(preco_max_centavos, preco_min_centavos, v_max)) end,
    preco_moeda = coalesce(preco_moeda, 'BRL'),
    preco_em = greatest(v_em, coalesce(preco_em, v_em)), atualizado_em = now()
  where id = p_lugar;
end $$;
revoke all on function public.cardapio_faixa_do_lugar(text) from public, anon, authenticated;

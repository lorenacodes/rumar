-- D-198 (fundadora, 02/01/2027: "incongruência entre o valor mínimo e o máximo"): com cardápio, a faixa de preço
-- do lugar sai dele. Por pessoa (prato que serve N é dividido por N) e sem bebidas. Recalcula a cada mudança.
create or replace function public.cardapio_faixa_do_lugar(p_lugar text) returns void
language plpgsql security definer set search_path = public as $$
declare v_min integer; v_max integer; v_em date;
begin
  select min(round(preco_centavos::numeric / coalesce(serve_pessoas, 1))),
         max(round(preco_centavos::numeric / coalesce(serve_pessoas, 1))), max(visto_em)
    into v_min, v_max, v_em
    from cardapio where lugar_id = p_lugar and secao <> 'bebida' and visto_em >= current_date - interval '12 months';
  if v_min is null then return; end if;
  update lugares set preco_min_centavos = v_min, preco_max_centavos = v_max, preco_moeda = coalesce(preco_moeda, 'BRL'),
    preco_em = v_em, atualizado_em = now() where id = p_lugar;
end $$;
revoke all on function public.cardapio_faixa_do_lugar(text) from public, anon, authenticated;

create or replace function public.cardapio_faixa_gatilho() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform cardapio_faixa_do_lugar(coalesce(new.lugar_id, old.lugar_id));
  return null;
end $$;
revoke all on function public.cardapio_faixa_gatilho() from public, anon, authenticated;

drop trigger if exists cardapio_faixa on public.cardapio;
create trigger cardapio_faixa after insert or update or delete on public.cardapio
  for each row execute function public.cardapio_faixa_gatilho();

-- Acerta os lugares que já têm cardápio.
select public.cardapio_faixa_do_lugar(l) from (select distinct lugar_id l from public.cardapio) x;

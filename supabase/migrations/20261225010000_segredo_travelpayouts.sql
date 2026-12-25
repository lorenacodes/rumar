-- D-106: token da Travelpayouts no Vault (criado à parte, nunca no repositório). Só a função "voos" (service_role) lê.
create or replace function public.segredo_travelpayouts()
returns text language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'travelpayouts_token' limit 1;
$$;
revoke all on function public.segredo_travelpayouts() from public, anon, authenticated;
grant execute on function public.segredo_travelpayouts() to service_role;

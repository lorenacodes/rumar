# Senha das contas de teste (e2e)

Autorizado pela fundadora em 10/12/2026 (checklist 0.2): sempre que `/root/.e2e_senha` não existir
(troca de ambiente), o agente gera uma senha nova. Regras:

- Só as 5 contas `e2e.*` (filtro por e-mail que começa com `e2e.`). Nenhuma outra conta.
- A senha é gerada no ambiente e fica só em `/root/.e2e_senha` (permissão 600). Nunca no chat, no repositório
  ou em log.
- Ao banco vai só o hash bcrypt (`$2a$`, custo 10), via `update auth.users set encrypted_password = ...
  where email like 'e2e.%'` (projeto "bo vair").
- Depois, conferir o login das 5 contas e rodar os e2e com `E2E_SENHA="$(cat /root/.e2e_senha)"`.

Passos:

```bash
python3 -c "import secrets,string;a=string.ascii_letters+string.digits;print(''.join(secrets.choice(a) for _ in range(28)),end='')" > /root/.e2e_senha && chmod 600 /root/.e2e_senha
pip install -q bcrypt && python3 -c "import bcrypt;print(bcrypt.hashpw(open('/root/.e2e_senha','rb').read(),bcrypt.gensalt(10,prefix=b'2a')).decode())"
```

O hash impresso vai no `update` acima (pela ferramenta de SQL do Supabase).

## Conta `e2e.teste` (teste de cadastro) — autorizada pela fundadora em 26/12/2026

O `tools/e2e/cadastro.mjs` precisa dela "não confirmada", com o código de teste 48213976 (só existe para esta conta;
nenhum e-mail é enviado). O código vence 1 hora depois de criado: recriar logo antes de rodar o teste. Cada rodada confirma a conta, então antes da próxima recriar com o SQL abaixo (ferramenta
de SQL do Supabase, projeto "bo vair"). A senha é a mesma das outras `e2e.*` (copia o hash de `e2e.tempo`).
Campos de texto do `auth.users` não podem ficar nulos, senão o Supabase dá erro 500 no código.

```sql
begin;
delete from auth.users where email = 'e2e.teste@bovair.com.br';
with novo as (
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, confirmation_token, confirmation_sent_at,
    email_change, email_change_token_new, email_change_token_current, recovery_token, reauthentication_token, phone_change, phone_change_token,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_anonymous)
  select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', 'e2e.teste@bovair.com.br',
    (select encrypted_password from auth.users where email = 'e2e.tempo@bovair.com.br'),
    encode(sha224(convert_to('e2e.teste@bovair.com.br48213976', 'UTF8')), 'hex'), now(), '', '', '', '', '', '', '',
    '{"provider":"email","providers":["email"]}', '{"display_name":"Teste E2E"}', now(), now(), false
  returning id
), ident as (
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
  select gen_random_uuid(), id, id::text, 'email', jsonb_build_object('sub', id::text, 'email', 'e2e.teste@bovair.com.br', 'email_verified', false), now(), now() from novo
  returning user_id
)
insert into auth.one_time_tokens (id, user_id, token_type, token_hash, relates_to, created_at, updated_at)
select gen_random_uuid(), user_id, 'confirmation_token', encode(sha224(convert_to('e2e.teste@bovair.com.br48213976', 'UTF8')), 'hex'),
  'e2e.teste@bovair.com.br', now(), now() from ident;
commit;
```

## Viagem fixa de teste (não apagar)

`1f81c398-653a-4195-b2cc-06fad82670b5`: Paris da `e2e.ana` com a `e2e.bia` como editora (ativa). Usada por
`divisao.mjs` e `convite-link.mjs`. Ao limpar viagens de teste da Bia ou da Ana, excluir este id. Se sumir,
recriar com o mesmo id (trips: destino "Paris", destino_id "fr-paris", 6 noites, 2 viajantes, EUR; trip_members:
Ana dono/ativo, Bia editor/ativo convidada pela Ana).

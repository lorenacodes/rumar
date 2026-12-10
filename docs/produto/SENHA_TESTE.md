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

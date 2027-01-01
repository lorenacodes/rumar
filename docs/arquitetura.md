# Arquitetura

> Atualizado em 05/11/2026 (Fase 0). Detalhes completos em `docs/ESPECIFICACAO.md`.

```
apps/app (React + Vite, CSS puro com tokens)
  ├─ src/styles/        tokens.css (cores do design), base.css, tela.css (primitivas)
  ├─ src/telas/sNN/     uma tela por arquivo, com o id do design (Tela1_1 = 1.1)
  ├─ src/telas/registro.ts   telas implementadas → rota /dev/telas/<id>
  ├─ src/dev/           moldura 390 × 844 para o teste visual (só em desenvolvimento)
  └─ android/           projeto nativo do Capacitor (Play Store)
packages/core           regras de negócio puras (base do calc.ts da Fase 1)
tools/visual/compare.mjs    design × app, pixel a pixel, limite 2%
```

- **Fidelidade:** cada tela é reconstruída com as medidas exatas do design; o teste
  visual roda no CI e falha acima de 2% de diferença.
- **Fontes embutidas** (@fontsource): o app funciona sem internet; o teste visual usa
  os mesmos arquivos no design.
- **Rotas:** hash router (funciona igual no Capacitor e no navegador). As rotas
  `/dev/telas/*` só existem nos modos `development` e `dev-telas`.
- **Backend:** Supabase, projeto "rumar" (`iunrivtuhwaytmwclmui`, São Paulo, plano Pro), separado da Buovai. Tabelas por migrações versionadas em `supabase/migrations/`. Ver `supabase/README.md`.

## Peças novas de 31/12/2026
- **`lib/guardado.ts`**: cópia no aparelho (localStorage, prefixo `voalar.guardado.`) com validade; mostra a cópia
  na hora e atualiza por trás; junta pedidos iguais em andamento; não guarda lista vazia. Usado em cidades em
  destaque (12 h), globo (12 h) e curiosidades (24 h). Cuidado: mudar o formato da resposta exige trocar a chave.
- **Busca geral (`busca_geral`, migração `20261231200000`)**: cidades e lugares juntos, sem acento e com erro de
  digitação (pg_trgm, índices `destinos_busca_trgm` e `lugares_busca_trgm` na coluna `busca`). ~20 ms.
  Componente `ui/buscaGeral.tsx` (Descobrir, "Onde você já foi?"); Postar e Cadastrar lugar chamam
  `buscaGeral()` direto. Termo com menos de 3 letras só acha cidade por começo do nome.
- **Duplicados de lugar**: `cadastrar_lugar` recusa o mesmo nome na mesma cidade; o cadastro mostra
  "Já está no app?" com parecidos da cidade; o Postar só oferece cadastrar depois que a busca respondeu.
- **`cidades_visitadas` (migração `20261231210000`)**: cidade marcada sem foto e sem data. RLS: cada um marca e tira
  o seu; ver segue `privado.ve_perfil`. `perfil_vitrine` conta essas cidades. Entra na exportação (LGPD).
  Tela `telas/destinos/JaFui.tsx` (`/bem-vindo/ja-fui` no cadastro, `/ja-fui` pelo perfil).
- **Mala do post**: só aparece com viagem para a cidade do post. `queroIrNaCidade()` (lib/mapinha) põe no roteiro
  os "Quero ir" da cidade quando a viagem é criada.

## Fotos de quem foi (01/01/2027)
- `lib/fotosEnviadas.ts`: `fotosAprovadas(ids)` (RPC `fotos_do_lugar`, agora com `user_id` do autor; partes de 200;
  falha de rede não marca "sem foto") e `fotosEnviadasDe(id)`, que junta os pedidos do mesmo instante em um só.
- `ui/foto.tsx`: `FotoLugar` usa a foto de quem foi quando não há a nossa; com `passando`, mostra a roda
  (`RodaDeFotos`: só baixa a da vez e a próxima; parada com "menos animação"). `QuemPublicou` = "@" com link.
  O card do roteiro é um `div` clicável (o nome abaixo é o botão acessível) para o "@" poder ser link.
- `lib/erros.ts`: erro que não é `Error` é gravado com tipo, mensagem e código (antes "[object Object]").

## "Quando dá para ir" (01/01/2027)
- `lib/quandoDaParaIr.ts`: escolhe a cidade (`candidatas`: favoritas sem viagem e não visitadas) e o
  voo (`ideiaComPassagem`: função `voos`, modo meses, 6 meses, 4 noites; até 3 cidades em paralelo; cache
  `guardado` 12 h por origem/cidade/mês). Usado em `telas/viagens/Planejar.tsx`. Teste: `quando-da.mjs`.

## Carga do banco (01/01/2027)
- Consultas canceladas por tempo (anon 3 s, logado 8 s) aparecem quando o banco fica sem CPU: nos horários da
  coleta "Lugares do interior" (4 buscas em paralelo, até 5 h, a cada 6 h; termina sozinha quando todas as cidades
  do Brasil tiverem coleta) e durante a bateria de testes. Fora disso: zero.
- Índice `lugares_vitrine_cat_fama` (Vitrine do Descobrir): 268 ms -> 0,3 ms.
- `importar-lugares` (ação gravar) passou a desativar só os lugares ainda ativos. **Publicar a função** para valer
  (a versão no ar ainda é a anterior; a mudança é de uma linha).

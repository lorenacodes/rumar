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
- `importar-lugares` (ação gravar) passou a desativar só os lugares ainda ativos (publicada, versão 27).

## Primeira abertura e banco lento (01/01/2027)
- **Leituras iguais viram uma** (`lib/supabase.ts`, `leituraDividida`): pedidos de leitura idênticos (endereço, corpo,
  conta) ao mesmo tempo dividem a resposta, que ainda vale 2 s. Usa a mesma invalidação de `lib/emVoo.ts`: qualquer
  escrita ou troca de conta zera. Não entram: quem usa `abortSignal`, login (`/auth`) e funções (`/functions`).
  Função nova do banco que só lê: pôr em `SO_LEITURA` (senão conta como escrita e zera tudo, o que é seguro, só mais lento).
- **Cidades em destaque**: a contagem (todos os lugares com foto) fica em `cidades_destaque_cache`, refeita a cada
  30 min pelo pg_cron (`cidades-destaque`). Tabela vazia: a função conta na hora. 4,1 s -> 0,2 s.
- **Capa das cidades**: `fotoDoDestino` junta os pedidos de 20 ms em `fotos_dos_destinos(ids)` (até 60 cidades) e guarda
  no aparelho por 7 dias. O Descobrir fazia uns 30 pedidos; agora 1 a 3.
- **Meu perfil** fica no aparelho (`voalar.minhaVitrine`, só o da própria pessoa; sai ao sair da conta): a próxima
  abertura desenha na hora e troca pelo atual quando chega.
- **Falha não vira vazio**: `perfilVitrine` lança erro (antes, banco lento = "Perfil não encontrado"); `listarViagensOuErro`
  tenta de novo em 0,8 s, depois usa a cópia do aparelho e, sem ela, lança erro. Perfil e Viagens mostram "Não deu..." com
  "Tentar de novo". As outras telas seguem com `listarViagens` (lista vazia em caso de erro, como antes).
- **Passagens do dia** (`buscarParaOndeDa`): a resposta fica no aparelho (chave com a data do dia); a próxima abertura
  mostra na hora e busca a nova por trás. Os preços já são "o menor visto" nos últimos dias, não ao vivo.
- Índice `lugares_gratis_fama` ("grátis com foto" do Descobrir): 1,6 s -> 1 ms.
- Publicar função: `.github/workflows/funcoes.yml` (Actions -> Run workflow, a partir do `main`). Confere os tipos
  (deno check), pede aprovação no ambiente `supabase-producao` do GitHub, publica com a ferramenta do Supabase em
  versão fixa (3.8.0) e confere que a função responde. A chave (`SUPABASE_ACCESS_TOKEN`, segredo do ambiente, nunca
  do repositório) só entra no passo de publicar. Configuração: CHECKLIST 5.5. Sem a chave, o roteiro para e avisa.
  Nada de colar código no painel. Para conferir o que está no ar: ferramenta `get_edge_function` (só leitura) e
  comparar com `git show <commit>:supabase/functions/<nome>/index.ts`.
  Estado em 01/01/2027: `importar-lugares` v27 = repositório em 617af5f (a diferença para o atual é só uma anotação
  de tipo, sem efeito ao rodar). Não precisa publicar de novo.
- Números que ainda não chegaram (amigos, "Complete seu perfil", ideia de viagem) aparecem como um bloco que pisca,
  nunca como "0" ou texto provisório. Teste: `tools/e2e/banco-lento.mjs` (simula 500/57014 e atraso de 4 s).
- **Perfil sem cópia no aparelho** (`Pessoa.tsx`, `.perfil-esqueleto`): barra de cima, cartão e menu aparecem na hora,
  com blocos que piscam no lugar de foto, nome e números. Nenhum dado até o banco responder.
- **"Sem foto" também fica guardado** (`fotoDoDestino`): `false` por 12 h (a coleta ainda traz fotos); foto por 7 dias.
  `guardado()` aceita validade por valor. Erro do banco não fica guardado.
- **"Hoje no voalar"**: lugares e fotos (sem preço) das cidades com passagem ficam 6 h no aparelho
  (`hoje-extras|<ids>`); se um dos 4 pedidos falha, nada é guardado. Preço sempre vem de `buscarParaOndeDa`.

## Avaliação de capacidade do Supabase (preparada em 01/01/2027; rodar só depois da coleta)
Já feito e medido (não repetir): leituras iguais viram uma; cidades em destaque em cache (pg_cron); capas em lote;
índice de "grátis com foto"; perfil, passagens, capas e "Hoje" no aparelho. Medições de 01/01 (ruidosas, coleta
rodando): Descobrir com conta 101 -> 56 pedidos; "Hoje" (segunda abertura) 4,8 s -> 0,4 s; perfil estrutura 0,16 s.
Estado em 01/01 03:40 UTC: coleta 3.339 de 5.571 cidades; 60 conexões de limite, 33 em uso; banco 116 MB, 100% das
leituras da memória; o que aperta é o processador (compartilhado no plano atual).

Quando a coleta terminar (consulta 1 de `tools/capacidade/retrato.sql` perto de 5.571):
1. `retrato.sql` inteiro, "antes" (guardar o resultado).
2. `node tools/capacidade/concorrencia.mjs --depois-da-coleta` (build local em `URL`, conta e2e.ana). Níveis 1, 5,
   10, 20, 40 pessoas abrindo o app sem parar, 45 s cada; para sozinho em 2% de erro ou 8 s de p95. Só leituras.
3. `retrato.sql` consultas 2, 4 e 6 durante o nível mais alto e de novo depois.
4. Painel do Supabase (Reports -> Database): processador e memória nos horários que o resultado anota.
5. Responder: até quantas pessoas ao mesmo tempo a abertura fica abaixo de 3 s sem erro; o que estoura primeiro
   (processador, conexões ou consulta lenta); quais consultas do item 4 cresceram. Mudar de plano só com o "pode" da
   fundadora e o custo em reais na frente.
Limites do teste: roda de um lugar só (não é a rede de um celular); não cobre gravações (fotos, avaliações) nem a
função `voos` (serviço externo). 40 pessoas ao mesmo tempo abrindo sem parar é bem mais que 40 usuários no dia.

## Da passagem vista à viagem (01/01/2027)
- `rotaCidadeComVoo(destinoId, voo)` (`lib/paraOndeDa.ts`): cartões com passagem (Vitrine, Hoje, "ficou mais barato")
  abrem `/cidade/<id>?ida=AAAA-MM-DD&noites=N`. Só data e noites; o preço não viaja (é "o menor visto").
- `Cidade.tsx` valida (`ida` >= hoje, 1-60 noites), mostra a linha da data e repassa a `/viagens/nova?d=&ida=&noites=`.
- `NovaViagem.tsx`: com `d` + `ida` válidos e sem rascunho, abre no resumo (passo 5). `doResumo` (ref) faz o
  "Alterar" do resumo voltar ao resumo (do passo 1 passa pelo 3, porque noites e pessoas mudam a passagem).
- Orçamento pré-marcado: `preferencias.orcamento` ou `localStorage['voalar.bolso']`, só enquanto a pessoa não
  escolhe (`faixaDaPessoa`). Se ela digita um valor total, o nível volta a seguir o valor (`faixaEf`, D-030);
  o rascunho guarda só a faixa escolhida por ela.
- Coração da cidade: `favorite_destinations` (mesma lista do Início/Descobrir), só com sessão e sem viagem.

## Destinos desejados e salvos no roteiro (01/01/2027)
- `lib/queroConhecer.ts`: cópia única em memória de `favorite_destinations` (via `meusFavoritos`/`favoritar`), com
  `useSyncExternalStore`. `useQueroConhecer(destino)` diz se está marcado; `alternarQueroConhecer` muda na hora e grava
  o último estado, um pedido por vez por destino (toques seguidos não duplicam; falha volta o coração). Acha o destino
  por `destino_id` ou pela chave `nome|país` das favoritas antigas. Logout limpa. Outras telas que gravam favoritos
  (Destinos, Início) chamam `recarregarQueroConhecer()`. `favoritar` agora devolve se gravou.
- `ui/coracaoDestino.tsx`: o coração (ui/CoracaoQueroIr) + barra "Crie uma conta" para quem não tem conta. Nos cartões,
  o coração é irmão do botão do cartão (`.cartao-com-coracao`), nunca botão dentro de botão.
- `lib/mapinha.ts`: `queroIrNaCidade` junta salvos do banco e do aparelho (vale sem conta) e traz a foto;
  `verPendentes` lê o "+" da cidade sem apagar.
- `telas/viagens/SalvosNaCidade.tsx`: lista com seleção (`role=checkbox`), usada no resumo da nova viagem e, como
  `SalvosForaDoRoteiro`, na aba Roteiro. Teste: `tools/e2e/salvos-no-roteiro.mjs` (limpa o que cria na conta e2e.ana).

## Cidade de saída sem conta (01/01/2027)
- `Vitrine.tsx` → `DeOndeSai`: aparece quando `saida === null` (nem `usePlano().origem` nem o perfil têm cidade).
  Usa `useCampoCidade` + `SugestoesCidade` e grava com `salvarCidadeDeSaida` (plano no aparelho; perfil se houver
  conta). Ao criar a conta, `finalizarCadastroUmaVez` leva `plano.origem` para `profiles.origin`.
- Pedidos que exigem conta ficam atrás de `supabase.auth.getSession()` no Descobrir: `eventos_destino` (grant só para
  `authenticated`) e `favorite_destinations` no "ficou mais barato".
- `Voltar` ganhou `reserva`: com histórico volta à tela anterior; sem histórico usa `reserva` (perfil de pessoa →
  `/perfil/amigos`).
- Teste: `criar-conta.mjs` (toque e arrasto no baralho) e `salvos-no-roteiro.mjs` (campo de saída sem conta e o coração
  nos cartões de passagem sem conta).

## Horário de funcionamento (01/01/2027, D-186)
- `lib/horario.ts`: lê o formato do OpenStreetMap (`opening_hours`): dias, várias faixas, intervalo de almoço, virada
  da meia-noite, regras por data (`Dec 24 off`, `Jan-Mar`), `PH` (feriado). Regra mais à direita vence, como no OSM.
  `fechadoDeVez` trata "closed", "off", "fechado permanentemente". `deTextoEmPortugues` traduz o texto da curadoria
  ou devolve null. O que não dá para ler (sunrise, `||`, `+`, "a partir das 18h") vira "não sabemos" (null).
  - `situacaoNaVisita` → `aberto | fechado | fecha_antes | sem_dado` (+ `feriadoSemRegra`).
  - `abreNoPeriodo` (página do lugar), `proximaAbertura` (texto do aviso).
- `lib/feriados.ts`: feriados nacionais (datas fixas + Sexta-feira da Paixão pela Páscoa). `feriadosDoDestino` só vale
  para destinos `br-`.
- `lib/agenda.ts` calcula a hora de cada parada e devolve `horario: SituacaoHorario`. Em `Viagem.tsx` (D-187):
  `marcaDoHorario` põe o estado sob a hora da parada ("fecha 17h", "feriado", "a confirmar", "fora do horário");
  só o fechado ganha `AvisoHorario` no cartão: motivo (toque abre horário, nota e fonte), a saída em um toque
  ("Ir no domingo, 14h", `moverParaOHorario`) e "Manter" (`manterApesarDoHorario`). O "Manter" fica em
  `trip_items.horario_ciente` (vale para todos da viagem); `moverItem` (mudou de dia) e `mudarHora` voltam a false.
  O menu "Mudar de dia", a lista "Trocar por" e "outra opção" usam o horário (`abreNaParada`).
- `encaixeNaViagem(horario, dataIda, noites, feriado, prefere, periodos)` (D-187): o dia e o período mais perto do
  preferido em que o lugar abre; `'nenhum'` quando o horário diz que não abre em nenhum dia; `null` sem dado. Usado por
  `colocarNaViagem` (salvos e mapinha: `semEncaixe` volta para quem chamou; `mesmoAssim` entra com horario_ciente;
  `porSemEncaixe` para escolha manual de um lugar), `Escolher.tsx` (baralho), a ficha do lugar (botão principal já é
  a alternativa; "mesmo assim" grava ciente) e `semDiaNaViagem` (salvos desmarcados, com o motivo).
- Três graus (`origemDoHorario(...).oficial` e `tipo`): com `horario_fonte` diz "Fechado"; só OSM diz "Provavelmente
  fechado"; `horario_tipo = 'visitacao'` diz "Sem visita"; sem dado nunca vira fechado.
- Colunas `lugares.horario_fonte / horario_url / horario_em` (migração `20270101170000`, aditiva, sem valor padrão) e
  `horario_tipo` (visitacao | funcionamento), `horario_nota` (até 140 caracteres), `trip_items.horario_ciente`
  (migração `20270101200000`, aditiva).
  `origemDoHorario` usa essas colunas; sem elas, "OpenStreetMap" com `dados_de`.
- Entrada no dia certo: `posicaoPeloPeriodo` + `ordemNoDia` (`lib/viagens.ts`), usados por `adicionarItem`,
  `adicionarDoBaralho`, `colocarNaViagem` e `moverParaDia`.
- O planejador automático, o plano de chuva, a troca e a reordenação passam a data (regras por data e feriado).
- Testes: `lib/horario.test.ts` (aberto a visita toda, fechado, fecha e reabre no mesmo dia, meia-noite, sem dado,
  feriado, regra por data, texto em português), `lib/posicaoNoDia.test.ts`, e2e `tools/e2e/horarios.mjs` (com e sem
  conta; cria e apaga a viagem de teste da e2e.ana).
- Cuidado: o horário do OSM tem a data de `dados_de` (17/11/2026). Horário mudou depois da viagem criada? O aviso é
  calculado na hora de abrir o roteiro, então acompanha o dado novo. O que ele não sabe é se o dado da base envelheceu.

## Cores e contraste (01/01/2027, D-188)
- Botão com texto branco: `var(--acao)`. Texto e link na cor da marca: `var(--azul)`. Cada tema define os dois
  (`marca.css`; `novaViagem.css` e `viagemNova.css` repetem para as telas com paleta própria). Não usar hex de
  terracota em regra nova com texto; decorativo pode.
- `tools/e2e/acessibilidade.mjs` roda axe nos dois temas e reprova com problema grave ou crítico.

## Leituras e banco frio (01/01/2027, D-189)
- `lib/supabase.ts`: o `fetch` do cliente repete uma vez a leitura que volta 500 com código 57014 (tempo do banco
  estourado). Gravação nunca é repetida. Outro erro 500 passa direto (não esconde defeito). Teste:
  `lib/novaTentativa.test.ts`.
- Busca (`busca_geral`, D-191): roda como dona porque o RLS impede o índice de similaridade (pg_trgm não é
  leakproof). Toda função nova que filtra por `%`, `<%` ou `similarity` em tabela com RLS tem o mesmo problema:
  medir como `anon` (`set local role anon; explain analyze ...`). Ela precisa filtrar sozinha o que a regra filtraria.
  Índices GIN de busca com `gin_pending_list_limit = 512`.
- Fotos: apagar sempre com `comMini(caminhos)` (`lib/miniatura.ts`), para levar a miniatura junto (D-190).
  Vale também para testes que limpam pela API: o app gera a miniatura quando a dona vê uma foto sem ela (D-193).
- Repetição só em leitura: `eEscrita` (`lib/emVoo.ts`). Função nova na lista `SO_LEITURA` precisa ser `stable` e não
  gravar nada, senão a nova tentativa repetiria a gravação.
- Consultas que rodam em toda abertura (globo, destaques, feed) devem ter índice para o filtro e a ordem usados:
  com o banco ocupado, 1 s vira mais de 3 s e o anônimo recebe 500 (D-192, `lugares_capa_globo`).
- Efeitos de lista (ex.: Descobrir) só dependem do que usam: dado do perfil que chega depois (salvos, preferências)
  refaz a busca inteira se estiver nas dependências (D-192).

## Evento na cidade (D-199)
- `lib/eventos.ts` `festaDaCidade(destino, hoje)`: pega em `eventos_destino` o evento que não acabou e começa em até 75
  dias; junta `evento_lugares` com `lugares` (só ativos). O primeiro evento que tiver lugares ganha a seção.
- Tela: `Festa` em `telas/cidade/Cidade.tsx`, estilo `.cidade-festa-*` em `styles/cidade.css` (texto branco sobre
  degradê escuro da foto: serve nos dois temas). Sem evento ou sem lugares, nada aparece.
- Manutenção: nova festa = linha em `eventos_destino` + linhas em `evento_lugares` (SQL). Nota curta; data ou preço
  só com `fonte_url`.

## "Você está aqui?" (D-200)
`telas/viagens/VoceEstaAqui.tsx`. Usa `lib/localizacao.ts` (posição só na memória, 5 min de cache) e
`marcarFeito`. Preferências só no aparelho: `bovair.aqui.ligado` ('1' ligado, '0' recusou o convite) e
`bovair.aqui.recusadas` (ids de parada com "Não", até 200). Raio 250 m; prefere paradas do dia de hoje.
Não pede permissão sozinho: só depois do "Ligar" ou se o navegador já tiver permissão.

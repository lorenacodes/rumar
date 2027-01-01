# Agente de produto: estado, plano e diário

> Registro permanente do trabalho autônomo (pedido da fundadora em 09/12/2026).
> Toda rodada diária lê este arquivo primeiro e escreve no "Diário" no fim. Pendências da fundadora ficam
> em `docs/CHECKLIST_FUNDADORA.md`; decisões de produto em `docs/produto/DECISOES.md`.

## 1. Onde estamos (auditoria de 09/12/2026)

**Técnico.** Compila sem erro; 117 testes automáticos passam; ~45 testes de jornada (`tools/e2e`), segurança
(`tools/seguranca`) e comparação visual com o design (`npm run visual`, limite 2%). APK Android sai pelo CI a
cada push na `main`; versão web em lorenacodes.github.io/rumar. Banco Supabase com RLS. Abertura leve
(mapa, cidades e telas do design só carregam quando usados). Nenhum erro do app registrado nas últimas 24 h.

**O que já existe (resumo):** conta e perfil; jeito de viajar; Descobrir com 57 mil lugares do Brasil
(OpenStreetMap), 2.510 restaurantes com CNPJ no Recife, experiências pesquisadas e "gasto de quem foi"
(avaliações reais); roteiro automático dia a dia; mapa com rota pelas ruas e atalho para o Google Maps;
hospedagem; custo total honesto (IOF 3,5% com fonte oficial, câmbio do Banco Central); plano de poupança;
etapas e documentos; grupo e divisão de gastos; álbum e fotos; perfil com viagens vividas; seguir roteiro de
outra pessoa; idiomas (5 línguas, 105 aulas); lugares curiosos; cadastro de restaurante pelo usuário;
site com página de apresentação; app no computador com menu lateral.

**Lacunas que pesam (não dependem de código):**
- Preços de passagem e hotel são anotados pela pessoa: faltam contas de afiliado grátis (Travelpayouts,
  LiteAPI). É também a primeira fonte de receita.
- Testes de jornada com conta parados: a senha das contas de teste ficava no ambiente antigo e se perdeu.
- Fotos: a busca gratuita acabou (2.939 lugares com foto). Daqui em diante, fotos de quem foi.

## 2. Mercado e concorrentes (pesquisa de 09/12/2026)

- **BeFly** (BeFly Travel, Vai Voando, Flytour): rede de franquias de agências com agente humano, tarifas
  negociadas e pacotes; ferramentas digitais são para o agente (Quê-bai, Fly Guru), não para o viajante.
  Fraquezas públicas (Reclame Aqui): cancelamento sem aviso, reembolso atrasado, dificuldade de contato.
  O viajante não tem um app para acompanhar a viagem, os prazos e o dinheiro.
- **Decolar, 123milhas, MaxMilhas:** vendem passagem/hotel; confiança abalada no setor (crise da 123milhas).
- **Wanderlog, TripIt, Mindtrip:** ótimos para roteiro e reservas, em inglês, sem reais, IOF, poupança,
  documentos brasileiros ou "quanto vou gastar de verdade".
- **Dor medida:** 52% dos brasileiros estouraram o orçamento na última viagem (pesquisa de jun/2026, Brasilturis
  24/11/2026). Perder documento e não ter a documentação certa estão entre os maiores medos (Booking, 2025).

**Por que alguém usaria o nosso app (resposta de produto):**
1. Saber quanto a viagem custa de verdade antes de ir (tudo somado, com IOF e câmbio oficiais) e quanto guardar
   por mês até lá: ninguém faz isso em reais para o brasileiro.
2. Não estourar o orçamento durante a viagem (gasto do dia contra o plano).
3. Não perder prazo nem documento (etapas com datas).
4. Roteiro com o que só existe naquela cidade, com gasto real de quem foi, não lista genérica.
5. Transparência total: tudo com fonte; nada inventado.

**Oportunidade estratégica (decisão da fundadora):** o viajante das agências (como as da BeFly) não tem app.
Um modo "agente monta, viajante acompanha" pode virar parceria B2B2C. Recomendo validar depois do lançamento.

## 3. Plano priorizado

| Nível | Item | Quem | Situação |
|---|---|---|---|
| Crítico | Nova viagem sem conta dava "erro de internet" e perdia tudo | agente | **feito 09/12** |
| Crítico | Voltar a testar jornadas com conta (senha das contas de teste) | fundadora autoriza | **feito 09/12** (36 de 39 de primeira) |
| Alto | Preço real de hotel e passagem (afiliados grátis) | fundadora cria contas | pendente |
| Alto | Auditoria da jornada completa com conta (cadastro → viagem → durante → depois) | agente | pendente (senha ok desde 09/12) |
| Alto | Durante a viagem: "quanto posso gastar hoje" (Dinheiro → Na viagem) | agente | **feito 09/12**: validado com conta, 390 e 1366 px |
| Médio | Função de foto do Google responde erro quando desligada (ruído no console) | agente | **feito 09/12** |
| Médio | Fotos de quem foi: convite no momento certo (depois da visita) | agente | a avaliar |
| Baixo | Ajustes visuais pontuais | agente | quando surgir |

## 3.1 O que falta (revisão contínua, com evidência)

Regra da fundadora (09/12): nada feito de qualquer jeito. Só entra como pronto o que foi visto funcionando.

| Nível | O que falta | Evidência | Situação |
|---|---|---|---|
| Alto | Senha de teste some quando o ambiente muda (GitHub bloqueia gravar segredos daqui) | `gh secret set` → 403 do proxy (09/12) | autorizado (10/12): redefinir só pelo hash quando /root/.e2e_senha faltar; receita em docs/produto/SENHA_TESTE.md |
| Alto | Avisos prometidos não existem: a tela 1.5 "Quer receber os avisos do seu plano?" (prazos, preço, resumo) só guarda a escolha; nenhum aviso é enviado | `telas/s01/Tela1_5.tsx`; nenhum plugin de notificação no app | a planejar: avisos locais do celular (grátis, sem servidor) para prazos de documentos e dias da viagem |
| Alto | Computador: parece celular esticado. Coluna estreita, botões gigantes, carrosséis cortados na borda, logo repetido no Início, Nova viagem sem menu e com o rodapé cobrindo o texto, listas de 1 por linha com caixas vazias | prints 1366 px (10/12), pedido da fundadora | **feito 10/12 e 13/12** (barra no topo, grades, Descobrir em mosaico, Viagem por dentro e Perfil público) |
| Alto | Fotos: só ~1% de restaurantes, cafés e bares têm foto (2 de 2.006 do CNPJ); atrações ~30%, museus ~54% | banco 10/12 | restaurantes, cafés e bares: foto ilustrativa (D-093, 11/12); atrações, parques e hotéis: depende de fotos de quem foi ou Google Places (checklist 5.3, pago) |
| Médio | Fotos dos lugares passam por 2 redirecionamentos (Special:FilePath): mais lento no celular | 7.817 de 7.859 | trocar pelo endereço direto do CDN; NÃO dá para ver daqui (a Wikimedia bloqueia o IP deste ambiente, erro 429 "robot policy"); validar no aparelho da fundadora |
| Alto | Preço real de passagem e hotel | contas de afiliado não criadas | depende da fundadora |
| Médio | Aba Hospedagem da viagem quase vazia: só "Já sei onde vou ficar", nada que dê vontade | print 1366 px (13/12) | **feito 24/12** (D-097: hospedagens reais perto do roteiro); bairros e preço dependem de dado que não temos |
| Médio | Auditoria completa da jornada com conta (cadastro → viagem → durante → depois) | — | senha ok; a fazer |

## 3b. Medir se é útil (D-111): rodar toda semana e anotar no Diário
```sql
with reais as (select id, created_at from auth.users where email not like 'e2e.%' and email not like '%bovair.com.br'),
atividade as (select user_id, created_at::date d from trips union all select user_id, created_at::date from trip_members
  union all select criado_por, created_at::date from trip_spend union all select criado_por, created_at::date from trip_tasks
  union all select user_id, created_at::date from saved_places)
select (select count(*) from reais) contas, (select count(*) from reais where created_at > now()-interval '7 days') novas_7d,
  (select count(distinct t.user_id) from trips t join reais r on r.id=t.user_id) com_viagem,
  (select count(*) from (select a.user_id from atividade a join reais r on r.id=a.user_id group by 1 having count(distinct d)>=2) x) voltaram;
```
26/12/2026: 5 contas, 3 com viagem, 2 voltaram em outro dia.
30/12/2026: 5 contas (1 nova na semana, sem confirmar o e-mail), 3 com viagem. Filtro corrigido para `%bovair.com.br`:
os testes criam contas em domínios falsos `...-bovair.com.br` que inflavam a contagem.

## 4. Diário

### 01/01/2027 (rotina diária, junto com a auditoria de horários)
- erros_app 24 h: só tempo esgotado no banco (57014) entre 01:00 e 05:24 UTC, do episódio de banco lento já
  registrado; nada novo nem reproduzível. Sem ação.
- Tarefa do dia: auditoria de horários (pedido dela, Teatro Santa Isabel às 23h40). Causa achada e corrigida (lugar
  salvo entrava no fim do dia); aviso de três estados no roteiro e na página do lugar; leitura de feriados, regras por
  data e horários em português; fonte e data do horário gravadas. Números e limites em D-186 e no relatório.
- Base: 21.014 lugares ativos com horário (14%). Lidos: 20.266 (antes 18.998); 39 fechados de vez; 709 ainda ilegíveis.
- Roteiros reais: 269 paradas em 14 viagens; 75 têm horário. Simuladas: 50 compatíveis, 21 em conflito (8 fechado,
  13 fecha antes) em 7 viagens, 4 sem leitura. Simulação pela hora gravada de cada parada (a agenda do app pode variar).
- Testes: vitest, tsc, e2e `horarios.mjs` com e sem conta, prints a 390 px.
- Segunda rodada (D-187, pedido dela): planejador não põe lugar fechado (encaixa no dia e período em que abre ou deixa
  nos salvos com o motivo); roteiro com indicador na hora e bloco só no conflito, com saída em um toque e "Manter"
  gravado na parada; ficha do lugar com "fechado" na própria escolha; troca e mudar de dia respeitam o horário.
  Bug extra: a ficha seguia a viagem anterior ao trocar de link. Pesquisa oficial: 1 de 12 confirmado (Aquário de SP);
  o resto ficou em H.1. e2e `horarios.mjs`: 24 itens, com e sem conta.

### 31/12/2026 (rotina diária, junto com a auditoria de estabilidade)
- Supabase certo; erros_app 24 h: 1 ("Failed to fetch dynamically imported module", #/viagens/nova, 01:22, logo após
  uma publicação; o app já recarrega sozinho nesse caso). Sem ação.
- Tarefa do dia: auditoria (pedido da fundadora). Bugs reais achados e corrigidos:
  - pedido de exclusão gravava, mas a tela dizia "Senha incorreta" (leitura em corrida, otimização de 30/12;
    `lib/supabase.ts` invalida também no fim da escrita);
  - prefs do cadastro falhavam com 400 desde 26/12 (`lib/comida.ts`);
  - servidor fora (fatura): baralho e Descobrir em branco para sempre; com conta, vazio falso ("Nenhuma viagem
    marcada"). Agora: faixa "Sem conexão agora" / "Conexão de volta. Atualizar", cópia do aparelho e mudanças
    guardadas (`lib/conexao.ts`, `ui/semInternet.tsx`, `lib/offline.ts`);
  - WebView antiga (Chrome < 92): `.at()` e `crypto.randomUUID` (`lib/compat.ts`); memória da foto liberada.
  - fotos antigas: o aparelho da dona gera a miniatura que falta (`lib/miniatura.ts`). Das 37 sem miniatura, só 10
    têm registro no banco; 27 são arquivos de álbum soltos (sem registro), ninguém vê. Não apaguei (irreversível).
- Erro meu, pego pela bateria e desfeito: trava de toque duplo no BotaoPrincipal engolia "Criar viagem" (a1a0b89).
- Testes novos: `servidor-fora.mjs`, `conta-perfil.mjs` (senha, nome, moderação), miniaturas no `ataque.mjs`.
- Depende da fundadora: U.2 (senha vazada), U.3 (Android real, `docs/TESTES_ANDROID.md`), U.4 (teste de aparência),
  apagar os 27 arquivos soltos, fechar a troca de foto aprovada (regra no banco).

### 30/12/2026 (rotina diária, junto com a etapa de desempenho)
- Supabase ficou pausado por fatura (U.1); paga e reativada no mesmo dia. Erros do app (24 h): nenhum; 7 dias: 3
  "Script error." sem detalhe (erro de script de outro domínio, ex. mapa embutido), sem ação.
- Achado: proteção contra senhas vazadas do Supabase desligada (aviso do painel; teste criar-conta falha). Não mudei:
  configuração sensível. Virou U.2 no checklist.
- Achado: um cadastro real pelo APK em 30/12 recusado por "senha fraca" e não repetido. A tela já diz o motivo; vale
  rever se o texto convence a tentar de novo (sem número suficiente para concluir).
- Fotos dos premiados (Openverse, amostra 87): 0 de 87, Openverse respondeu 429 (limite). Nada gravado; a rodada diária
  automática tenta de novo. A rodada das 17h de 30/12 falhou porque o banco estava pausado.
- Testes desatualizados corrigidos: seguir-roteiro (botão agora "Seguir o roteiro de ..."), perfil-vivido ("Onde
  reservou" na folha não é nota da cidade), pesquisa-lugares (dois "Fonte" na ficha; abrir um fecha o outro).

### 26/12/2026 (rotina das 13:17)
- Preparação ok: Supabase certo, senha de teste presente. Erros do app (24 h): nenhum.
- Plano do dia: a sugestão "Dá para ir em…" não aparecia saindo de Aracaju para Recife (print do dia 25). Pronto =
  aparece com o dinheiro da pessoa, sem encurtar a viagem sozinho, visto na tela e com teste.
- Causa: a busca por mês só aceitava voo com as noites da viagem ±1; na rota Aracaju → Recife só há voos de 3 noites
  (viagem de 5). A busca do dia já aceitava ±2. Feito: função `voos` (versão 13) aceita ±2 quando não há ±1.
- Achado no caminho: com ±2, o app escolhia sozinho um voo de 3 noites e encurtava a viagem de 5 para 3. Feito: só
  escolhe sozinho com ±1 (`podeEscolherSozinho`, lib/voos.ts); senão mostra "Ir em 06/02 · 3 noites" para a pessoa decidir.
- Visto na tela (390 px, sem conta): Aracaju → Recife mostra fev R$ 1.261, abr R$ 676, mai R$ 655, jun R$ 655.
  Testes: vitest 157 (2 novos); e2e quando-ir (com conta 1366 px), passagem-automatica, jornada, para-onde-da,
  rascunho, bolso, orçamento, palavras, computador; segurança; visual: todos passaram.
- Depende dela: nada novo.
- Próximo: Data API cobre pouco as rotas pequenas; quando a conta de afiliado tiver busca ao vivo, trocar.

### 25/12/2026 (rotina das 13:17, junto com o trabalho do dia pedido pela fundadora)
- Preparação ok: Supabase certo (iunrivtuhwaytmwclmui voltou a aparecer), senha de teste presente.
- Erros do app (24 h): só 1 "Script error." em #/site (erro de script de outro domínio, sem pilha, não reproduzível).
- Revisão e tarefa do dia: as telas de voos (pedido dela). Achados: campo com "0" e "Pesquisar voos" confusos,
  sem horário, sem total para grupo. Feito (D-110): horário de ida e volta, preço por pessoa e total, link do
  Aviasales com o número de passageiros, quadro antes do campo, campo com texto em vez de "0". Também D-108
  (fotos no Início e Descobrir, cidade de saída no Perfil) e D-109 (cantos 8/12px).
- Visto na tela (390 px, com conta), prints conferidos. Testes: vitest 135, visual sem falha, e2e das telas
  afetadas (bolso, jornada, rascunho-viagem, colaboracao, orcamento, palavras, computador, clima-mala, divisao,
  telas-pequenas, acessibilidade, inicio-logado) passando; 4 testes ajustados a textos novos. CI e Pages verdes.
- Não rodado: a bateria inteira depois das últimas mudanças (o ambiente reiniciou duas vezes).
- Depende dela: chave de produção da LiteAPI (hotéis); entrar em Aviasales e Booking na Travelpayouts (4.2a).
- Próximo: quadro de hotéis igual ao de voos, assim que a chave existir.

### 24/12/2026 (rotina; 9 disparos acumulados de 16 a 24/12 viraram uma só)
- URGENTE: o conector do Supabase daqui passou a mostrar outra conta (só o projeto "Buovai", xfdqukrmfrqqsbcctbhh,
  pausado). O banco do app (iunrivtuhwaytmwclmui) não aparece: não deu para olhar erros_app nem conferir dados.
  O app em si continua lendo o banco normalmente (o preview usa a chave pública, como no celular).
- Tarefa: aba Hospedagem quase vazia. Não há bairros nem preço de hospedagem no banco (conferido em 15/12:
  0 bairros, 0 preços; fotos em ~2% dos hotéis), então "bairros com foto e preço" inventaria dado. Feito o que é real:
  "Fique perto do seu roteiro", as hospedagens mais perto do meio dos lugares do roteiro (distância em linha reta),
  com "Vou ficar aqui". Pronto = visto com conta a 390 e 1366 px, sem erro, teste novo, bateria verde.
- Feito (D-097): `lib/hospedagemPerto.ts` (novo), `telas/viagens/Viagem.tsx` (PertoDoRoteiro), `styles/base.css`.
  Visto em Recife com conta a 390 e 1366 px: 6 hotéis reais, mais perto primeiro (550 m a 1,2 km), escolher grava.
  Testes: `lib/hospedagemPerto.test.ts` (4) e `tools/e2e/hospedagem-perto.mjs` (11, cria e apaga uma viagem de teste).
- Achado: o mapa tem duplicatas com grafia diferente ("Mangue Orange Hostel" e "Mangue Oranje hostel"); a lista só
  junta nomes iguais. Não é erro do app.
- 25/12: fundadora reconectou o Supabase; erros_app nos últimos 10 dias: nenhum.
- Bateria: tudo verde menos `cadastro` (precisa do usuário e2e.teste no banco) e `clima-mala`: o teste depende de uma
  viagem "acontecendo agora" da conta e2e.tempo, que acabou em 14/12. Próximo: o teste criar a própria viagem com a
  data de hoje e apagar no fim. Achado: a conta e2e.tempo acumula 10 viagens "Salvador" de testes que falharam no meio.

### 13/12/2026 (rotina das 10:17: "Suas viagens" no computador)
- Preparação ok (Supabase certo, senha de teste presente); erros do app nas últimas 48 h: nenhum.
- Revisão com conta a 1366 px (viagens, hospedagem, grupo, mapa, ajustes, amigos, nova viagem, curiosos, Descobrir):
  sem erro no console. Achados: (1) "Suas viagens" ainda é a coluna do celular, uma foto grande e linhas finas;
  (2) aba Hospedagem quase vazia ("Já sei onde vou ficar"), sem nada que dê vontade.
- Plano (escrito antes): no computador, "Suas viagens" vira grade de fotos (próxima viagem em destaque 2x2,
  as outras como cartões com foto), botões lado a lado no topo. Celular igual. Pronto = visto a 1366 e 390 px
  com conta, teste em `computador.mjs`, bateria verde.
- Feito (D-096): `telas/viagens/Viagens.tsx` (classes nos cartões e grupos; nada muda no celular) e `styles/base.css`.
  Visto a 1366 e 390 px com conta, sem erro no console. Teste: `computador.mjs` (grade de 3, destaque 2,1x, botões
  lado a lado; lista no celular).
- Próximo: aba Hospedagem sem nada que dê vontade (bairros com foto e faixa de preço com fonte).

### 13/12/2026 (rotina das 10:17, retomada após reinício: Viagem e Perfil no computador)
- O quê: página da viagem e perfil público a 1366 px ainda eram a coluna do celular (760 px) com capa pequena.
- Por quê: único item "Alto" do computador que faltava; quem tem conta passa a maior parte do tempo na viagem.
- Feito: capa da viagem larga (340 px, cantos) e resumo fixo à direita (quem vê e custo); aba à esquerda.
  Perfil com capa larga, viagens em 2 colunas e o convite "Mostre por onde você já passou" lado a lado.
  Celular sem mudança (o "lado" vira `display: contents`, mesma ordem).
- Como saber que está pronto: `computador.mjs` mede o lado à direita, a capa e as 2 colunas (com conta) e a coluna única a 390 px.
- Bateria: tudo verde, menos `cadastro.mjs`, que exige criar antes no banco o usuário `e2e.teste` com código conhecido (escrita em auth.users; não fiz sem pedir). Ajustados: `limite-do-dia` (coluna nova) e `curiosos` (foto de teste, a Wikimedia bloqueia este ambiente).

### 11/12/2026 (Descobrir estilo Pinterest)
- Pedido: "imagine meio que um Pinterest". Feito (D-094): mosaico de colunas (2/3/4) com alturas variadas,
  pin enxuto (foto, nome, coração, Na viagem), crédito na foto. Testes: `computador.mjs` (colunas e alturas) e `feed.mjs`.

### 11/12/2026 (fotos ilustrativas: favoritos e recomendações com imagem)
- Pedido: "quando a pessoa ir colocando favoritos é bom que tenha imagens; recomendações também".
- Feito (D-093): restaurantes, cafés e bares sem foto mostram foto do tipo de comida, marcada "Foto ilustrativa".
  45 fotos do Commons revisadas uma a uma (3 rodadas de recusa); vale em listas, "Quero ir", Descobrir, página do lugar e roteiro.
- Teste: `tools/e2e/fotos-ilustrativas.mjs` (com e sem conta) e `lib/ilustrativa.test.ts`.
- Falta: atrações, parques e hotéis sem foto continuam sem (foto genérica enganaria); caminho é foto de quem foi ou Google.

### 11/12/2026 (acabamento pedido: "dá pra melhorar tudo ainda mais")
- Coração dos favoritos foi para a barra do topo no computador (antes ficava sozinho numa linha).
- "bo vair" não aparece mais duas vezes nas telas 1.1, 1.3, 1.4 e 3.1 no computador.
- Descobrir: "Curioso · curioso" (372 lugares no banco) agora mostra só "Curioso".
- Teste: `computador.mjs` confere o coração na barra, o menu abrindo e o rótulo sem repetição.

### 10/12/2026 (noite: jogo de imagens no computador)
- Pedido: "não tem nenhum jogo de imagens", moderno, passar organização.
- Feito (só ≥1100 px; celular segue o design): faixa de boas-vindas com colagem de 3 fotos embutidas (Florianópolis, Barcelona, Foz);
  "Para onde você quer ir?" virou mosaico (1 grande 2×2 + 4 menores); fotos aproximam no mouse; Descobrir com 1 postal largo a cada 7, linhas alinhadas.
- Teste: `computador.mjs` 27/27 (mosaico, colagem, postal largo, colagem some no celular).
- 11/12: fundadora aprovou levar ao celular (D-092): colagem no alto, mosaico de 5, alturas alternadas no Descobrir.

### 10/12/2026 (noite: cidades do topo do Descobrir)
- Fundadora: "esse tanto de nome de cidade em Lugares para conhecer" sem relação com a pessoa só ocupa espaço.
- Feito: os botões de cidade do topo mostram só as cidades da pessoa (próximas viagens, favoritas e a última que
  abriu), no máximo 8. Sem nenhuma: só "Escolher cidade". O mural abaixo continua com lugares de várias cidades.
- Validado: prints 1366 (sem conta: só o botão; com conta: Salvador, Bonito, Lisboa) e 390. feed.mjs atualizado e
  com FOTO_TESTE=1 (foto de teste no lugar da Wikimedia bloqueada): tudo certo. cidades, computador, visual ok.

### 10/12/2026 (noite: layout próprio do computador)
- Pedido da fundadora: "no computador tá muito ruim" e "o menu lateral fica terrível". Autorizou o layout próprio.
- Feito (só a partir de 1100 px; celular igual): menu lateral virou barra no topo (marca à esquerda, 4 seções à
  direita); Início/Descobrir numa coluna de 1180 px, demais telas em 760 px; carrosséis viram grades (destaques 3,
  demais 4, sem cartão cortado); faixa "Sua viagem inteira" e "Seu roteiro fica pronto" com botão de tamanho normal;
  Descobrir em grade de 3 postais; cidades/categorias quebram linha; experiências em 2 colunas; telas sem abas
  (nova viagem, lugar) com a faixa da marca; logo repetido sumiu. Experiência sem foto não mostra mais ícone quebrado.
- Achado no caminho: a sombra sólida de 120 px da barra (feita para o Android) cobria o topo do conteúdo no
  computador; tirada só no computador.
- Validado: prints em 1100, 1366 e 1920 px, sem conta e com conta, e 390 px (igual a antes). Fotos trocadas por
  foto de teste nos prints porque a Wikimedia bloqueia este ambiente (429). Teste novo `tools/e2e/computador.mjs`
  21/21. tsc ok; npm test 123 + 49; visual 0 acima do limite; viagens-sem-conta, limite-do-dia, nomes-acentos,
  menu-fixo, telas-pequenas, inicio-logado, busca, fluxos, jornada, acessibilidade, palavras, criar-conta,
  rascunho-viagem, experiencias, perfil-vitrine ok. feed e curiosos falham aqui só pelas fotos bloqueadas
  (comparado: com foto de teste, 12 curiosos; sem, 0).
- Próximo: Viagem por dentro (abas Roteiro/Dinheiro) e Perfil público no computador.

### 10/12/2026 (rotina das 10:17)
- Preparo: projeto certo no Supabase; erros_app vazio em 24 h; senha de teste presente (não precisou refazer).
- Escolha: nomes do CNPJ sem acento ("Espaco Moe", "Refeicoes", "Praca"). Por quê: aparece em toda busca de comida
  no Recife e parece descuido. Avisos locais (Alto) ficaram para depois: não dá para ver um aviso chegar num celular
  de verdade daqui; vou planejar a parte que dá para validar (agenda dos avisos e a tela) antes de começar.
  Pronto quando: a busca mostrar "Espaço Moe" com e sem acento, sem conta e com conta, 390 e 1366 px.
- Feito: +120 palavras no mapa de acentos (`tools/dados/cnpj-regras.mjs`), tiradas da lista real dos 2.510 nomes.
  Tirei "chao" e "mao": a prévia mostrou "Iang Chao" (nome chinês) virando "Chão". Banco: 258 nomes corrigidos
  por UPDATE só em fonte='cnpj', campo nome (a coluna busca segue sem acento, então buscar "espaco" ainda acha).
- Testes: teste novo em cnpj-regras.test.mjs (16/16); e2e novo `tools/e2e/nomes-acentos.mjs` 18/18 (390 e 1366
  sem conta, 390 com conta, sem erro no console; prints conferidos). npm test 123 + 49; tsc ok; visual 0 acima do
  limite; busca, pesquisa-lugares, comida, cadastrar-lugar, palavras, inicio-favoritos ok. O código do app não mudou.
- Próximo: plano dos avisos locais (o que dá para validar aqui e o que só no celular).

### 09/12/2026
- Retomada: projeto atualizado, dependências reinstaladas no ambiente novo; Supabase religado ao projeto certo.
- Corrigidos acentos de 2.510 restaurantes e refeitos os bairros pelo mapa oficial; 4 lugares pesquisados
  enviados para localização.
- Pesquisa: BeFly, apps de roteiro, dores do viajante brasileiro (seção 2). IOF conferido: 3,5% está certo.
- Auditoria sem conta: nenhuma tela com erro; achado e corrigido o funil da Nova viagem sem conta
  (rascunho guardado, leva para criar a conta e volta preenchido). Teste `tools/e2e/rascunho-viagem.mjs` (6/6).
- Função foto-google publicada: sem chave responde "sem foto" (200); página do lugar sem erro no console.
- Rotina diária reconfigurada (trigger "Agente de produto (diário)", 10:17 de Brasília, nesta conversa).
- "Quanto posso gastar hoje" (Dinheiro → Na viagem): sobra do planejado para comida, passeios e transporte ÷ dias
  que faltam; avisa quando passa do limite e diz o de amanhã. `lib/limiteDoDia.ts` + 6 testes. Falta ver na tela com
  conta (depende da senha de teste).
- Fundadora pediu qualidade acima de quantidade: rotina reescrita com definição de pronto (ver no app, dois caminhos,
  duas larguras, casos de borda, teste novo) e proibição de publicar na main o que não foi visto funcionando.
- Achado: avisos prometidos na tela 1.5 não são enviados (entrou em "O que falta").
- Pendente: senha das contas de teste (para auditar a jornada com conta).

### 09/12/2026 (rotina das 10:17)
- Supabase certo (iunrivtuhwaytmwclmui); erros do app nas últimas 24 h: nenhum.
- Revisão sem conta, 11 telas em 390 e 1366 px, sem erro no console. Dois problemas:
  1. Computador: no Início e em Viagens, o rodapé "Criar conta / Entrar" ficava 64 px acima da borda (espaço das
     abas do celular) e cobria o texto dos cartões de destino.
  2. Viagens sem conta era uma tela vazia ("Planeje com a sua conta.") que não dava vontade de nada.
- Plano (escrito antes): corrigir o rodapé no computador e trocar a tela vazia por destinos com foto que abrem a
  Nova viagem (que já funciona sem conta). Pronto = visto nas duas larguras, clique leva à Nova viagem com o destino,
  rodapé encosta na borda, teste novo, visual dentro de 2%.
- Feito: `telas/viagens/Viagens.tsx` (ViagensSemConta: 12 destinos com foto, "Outro destino", fonte das fotos no
  ⓘ), `styles/tela.css` (grade 2 colunas no celular, 4 no computador), `styles/base.css` (rodapé com bottom 0 quando
  as abas viram menu lateral). Com conta: nada muda nesta tela.
- Testes: `tools/e2e/viagens-sem-conta.mjs` (novo, 14/14); vitest 123 + 49; node --test 15; visual todas abaixo de 2%;
  e2e sem conta: busca, criar-conta, experiencias, pesquisa-lugares, rascunho-viagem passam. `busca.mjs` estava
  desatualizado ("Paço" agora acha restaurantes do CNPJ "Espaco ..."); passou a buscar "Paço do Frevo".
  Não rodaram por falta da senha (item 0.1): palavras, segurança (ataque, concorrência, xss) e os e2e com conta.
- Achado e corrigido: o CI do GitHub estava vermelho desde 22/11 (telas 18.2 e 24.3 a 2,03%). Causa: tiramos a
  seta das telas, mas o comparador não a tirava do design. Agora tira (como já fazia com os outros símbolos, D-037) e
  a compensação manual da 25.2 saiu. Visual: todas as telas a 0% de diferença nesses grupos. Falha minha: não
  conferi o CI depois das publicações.
- Próximo: planejar os avisos locais (prazos e dias da viagem) com validação real no celular.

### 10/12/2026
- Fundadora respondeu "Sim" à 0.2: quando a senha de teste sumir na troca de ambiente, o agente gera outra
  (só o hash vai ao banco; só as 5 contas e2e.*). Receita: docs/produto/SENHA_TESTE.md.

### 09/12/2026 (noite: senha de teste autorizada)
- Fundadora autorizou (checklist 0.1). Nova senha gerada no ambiente; ao banco foi só o hash, nas 5 contas e2e.*;
  login conferido nas 5. O GitHub bloqueia gravar o segredo `E2E_SENHA` a partir daqui (403); pergunta 0.2 no checklist.
- "Quanto posso gastar hoje" VALIDADO com conta: viagem que começa hoje, limite R$ 429; gasto de R$ 858 mostra
  "Passou R$ 429" e "Amanhã o limite fica R$ 343" (confere: (2.574 − 858) ÷ 5). 390 e 1366 px, sem erro no console.
  Achado nos prints e corrigido: "Como calculamos" cinza ilegível no fundo escuro → `Info escuro` (ui/info.tsx).
  Teste novo `tools/e2e/limite-do-dia.mjs` (10/10, cria e apaga a viagem).
- Bateria com conta: 36 de 39 passam de primeira, incluindo segurança (ataque, concorrência, xss) e palavras.
  - offline: desatualizado (escolhia viagem já passada, que tem outras abas) → passa a preferir viagem futura; 5/5.
  - feed: instável (mural aleatório às vezes com 2 cidades); passou 2 de 2 depois. Baixa prioridade.
  - clima-mala: falha porque a rede deste ambiente bloqueia open-meteo (não é defeito do app).
  - cadastro: exige preparar no banco um usuário não confirmado com código fixo; não preparado hoje.

### 27/12/2026 (rotina diária)
- Tarefa do dia: pedido da fundadora no meio da rodada: story e link do roteiro sem cortar lugares e com as fotos que
  a pessoa tirou (D-145, D-146, D-147). Pronto quando: sem conta e com conta funcionando, print conferido, teste novo.
- Feito: `lib/roteiroPublico.ts`, `telas/viagens/RoteiroPublico.tsx`, `lib/storyViagem.ts` (modo roteiro, mosaico de
  fotos, quebra de linha), `ui/embarque.tsx` (link copiado, "Enviar só o link"), Viagens ("Roteiros salvos"),
  migração `20261228070000_roteiro_publico.sql` (tabela `roteiros_salvos`, funções públicas sem datas, fotos só da dona).
- Testes: `tools/e2e/roteiro-publico.mjs` novo (13/13), vitest 169, visual 159 ok, tsc ok; bateria anterior ok
  (privacidade, colaboracao, depois-da-viagem, computador, acessibilidade, telas-pequenas, menu-fixo, fluxos, amigos,
  palavras, ataque, concorrencia, xss).
- Base de teste: viagem pública da e2e.ana `4df68c01-…` (Salvador, 7 lugares, 3 fotos do repositório). Não apagar: o
  teste usa.
- Erros do app (erros_app 24 h): ver próxima rodada. Próximo passo: jornada de quem acabou de chegar ao destino.

### 28/12/2026 (rotina diária)
- Supabase certo; erros_app 24 h: nenhum. Wikimedia ainda em 429 (nova tentativa agendada para 29/12).
- Tarefa: testes de conta desatualizados (criar-conta, cadastro) com a porta nova (D-157) e a etapa "Seu jeito de viajar".
- Achado e corrigido (bug real): ao sair, a proteção de rotas guardava `/perfil/sair` como "voltar depois de entrar";
  quem entrava de novo caía no "Sair do Voalá?" e nunca via "Até a próxima". Agora navega antes de sair e a rota
  não é guardada (`lib/rascunhoViagem.ts`, `telas/s05/perfil.tsx`). Sem conta no celular, o app volta para a porta
  (`/comecar`), não para o site antigo que a fundadora reprovou ("Não tá nada bom") (`App.tsx`).
- Testes: `lib/rascunhoViagem.test.ts` novo (3/3); criar-conta 17/17; cadastro sem erros (passa pela etapa jeito e
  pelo Agora não, confere Até a próxima e o login de volta); tsc ok. Publicado 18303fc.
- Pendente: no computador o site (`/site`) continua sendo a entrada; a fundadora decide se troca também.

- Também em 28/12: "Escolher arrastando" (D-159), pedido da fundadora. Teste `tools/e2e/escolher-arrastando.mjs`
  18/18 (cria viagem para Salvador, arrasta, desfaz, pula, confere no banco, 1366 px, teclado, apaga); vitest 183.
  Achado: `destaque` quase vazio (Salvador 3/190 com foto); próximo conteúdo a pesquisar por cidade, com fonte.

## Selos de premiados: como continuar (27/12/2026, pedido da fundadora: "todas as cidades, sem parar")
- Andamento é sempre pelo banco: `select count(distinct destino_id), count(*) from lugares where selo is not null`.
  Em 27/12: 86 selos em 21 de 208 cidades.
- Próximas cidades: as da base sem selo, pela ordem de número de restaurantes (consulta em D-152/D-153).
- Fontes que rendem: prêmios estaduais Bom Gourmet (PR, SC, RS, com lista dos 30/35 melhores), Prazeres da Mesa
  (vencedor por região), Exame Casual 100, Michelin (SP e Rio), prêmios locais (Encontro Gastrô DF, Curta Mais GO,
  Melhores da Gastronomia Salvador), Comida di Buteco (campeão por cidade). Ranking de avaliação (Tripadvisor etc.)
  não é prêmio: não vira selo.
- Regras: só edição do ano com fonte https; texto do selo curto; lugar que já existe ganha `selo` por UPDATE;
  premiado fora do mapa entra como `cur-<cidade>-<nome>` com o endereço da fonte e ponto aproximado (mesma rua com
  número até 500 de diferença, senão centro do bairro). Se nenhum dos dois existir ou ficar a km de distância
  (ex.: restaurante de estrada), não cadastrar: anotar como pendente.
- Pendentes conhecidos: Ostradamus (Ribeirão da Ilha, sem ponto perto na base), Kanoe e Nelita (endereço divergente),
  Restaurante Y (Foz), Wunderwald (estrada, 6 km do centro), Joinville, Maringá e Londrina (cidades fora da base).

### 28/12/2026 (tarde) — cartões e cidades vizinhas
- Publicado: foto viva, várias fotos, detalhes, Concluir; depois só arrastar, dica, capa para comida sem foto e
  cidades vizinhas até 30 km (D-160). Testes: escolher-arrastando 26/26; cidades-vizinhas ok (Aracaju: São
  Cristóvão, Laranjeiras, Barra dos Coqueiros; La Taipa aparece); vitest 189.
- Dado: 83 lugares movidos de Aracaju para Barra dos Coqueiros; 15 de Maceió para Coqueiro Seco/Marechal Deodoro.
  Pendente: atribuir cidade pelo limite do município (IBGE), não por raio, em toda a base.
- Curadoria de comida e noite: 21 de 5.592 cidades com algum bar/restaurante curado. La Taipa ganhou destaque
  (indicação da fundadora, sem selo: não há prêmio público). Próximo lote: Aracaju, João Pessoa, Maceió, São Luís,
  Teresina (todas com 0), por listas públicas de premiação.

## Regra fixa da curadoria (fundadora, 28/12/2026)
- Toda pesquisa de hotel, restaurante, bar ou passeio pago registra também a faixa de preço, com fonte
  (`preco_min_centavos`, `preco_max_centavos`, `preco_fonte`). Assim o roteiro recomenda pelo orçamento
  (Baixo, Médio, Alto). Sem fonte, deixar vazio; nunca estimar.
- Textos que dão vontade de ir: frase curta (até ~12 palavras) com fato real e fonte (Wikipédia, site oficial,
  notícia). Hoje 6.385 de 6.388 lugares famosos estão sem texto, em 127 cidades. A Wikimedia bloqueou esta
  máquina por excesso de pedidos (429). A nova tentativa está marcada para 29/12 e já inclui a escrita dos textos.

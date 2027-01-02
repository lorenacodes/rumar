# Registro de Decisões

Decisões de produto e negócio aprovadas pela fundadora. Cada decisão tem data,
contexto e o que muda. Decisões técnicas detalhadas vão para ADRs
(`02-arquitetura/adr/`, quando existir).

## D-001 — Direção estratégica: Conceito B "Da Vontade ao Embarque"
- **Data:** 04/11/2026
- **Status:** ✅ Aprovada
- **Decisão:** a startup segue o Conceito B: acompanhar a pessoa desde "um dia quero
  conhecer outro país" até o embarque, com Meta de Viagem (sem custódia de dinheiro),
  Radar ligado à meta, Custo Porta a Porta e Índice de Prontidão como núcleo.
- **Alternativas consideradas:** A — Planejador Completo (nota 50/95);
  C — Primeira Viagem Acompanhada (66/95). Ver `CONCEITOS_STARTUP.md`.
- **Plano de contingência:** se a validação mostrar baixa retenção da meta, girar
  para "A com foco em custo total + prontidão".
- **Consequências:** o MVP passa a ser o da seção 3.3 de `ESTRATEGIA_PRODUTO.md`.
  As atualizações do doc 01 listadas na seção 5 daquele documento **continuam
  pendentes** até aprovação específica (D-005).

## D-002 — Partir direto para o desenvolvimento, validando em paralelo
- **Data:** 04/11/2026
- **Status:** ✅ Aprovada
- **Decisão:** não haverá fase de validação antes do código. O MVP enxuto
  (3 perguntas, calendário de viabilidade, meta, "Minha Viagem" com prontidão,
  lembretes) é construído já e serve como ferramenta de validação, com métricas de
  retenção da meta desde o primeiro dia. Entrevistas (10–15) correm em paralelo.
- **Risco aceito:** construir partes que a validação depois mostre desnecessárias.

## D-006 — Repositório próprio e nome provisório "Rumar"
- **Data:** 04/11/2026
- **Status:** ✅ Aprovada (nome provisório)
- **Decisão:** o app terá repositório próprio no GitHub, separado do site da Buovai.
  Nome provisório: **Rumar**.
- **Pendências:** checar disponibilidade de domínio, registro no INPI e conflitos
  na Google Play antes de adotar como nome definitivo. Uma busca rápida na web
  em 04/11/2026 não encontrou app de viagem com esse nome no Brasil (não substitui a
  verificação formal).

## D-008 — Stack: React Native + Expo + TypeScript + Supabase (substituída pela D-012)
- **Data:** 04/11/2026
- **Status:** ✅ Aprovada
- **Decisão:** conforme seções 9.2 e 9.3 do doc 01. Projeto Supabase próprio,
  separado do projeto do site, com ambientes de desenvolvimento e produção.

## D-009 — Banco de dados depois, em projeto próprio
- **Data:** 04/11/2026
- **Status:** ✅ Aprovada
- **Decisão:** o MVP começa sem banco de dados: o estado fica salvo só no aparelho
  (AsyncStorage), atrás da interface `StateRepository`. O banco será criado depois,
  em um **projeto Supabase próprio, separado do banco da Buovai**.
- **Consequência:** enquanto não houver banco nem curadoria, o catálogo de
  destinos, preços e regras é **simulado** e o app mostra isso de forma explícita.

## D-010 — Identidade visual: base da Buovai, preto + laranja, tom humano (substituída pela D-012)
- **Data:** 04/11/2026 (revisada no mesmo dia, v3)
- **Status:** ✅ Aprovada (pedido da fundadora; detalhes podem evoluir)
- **Decisão:** o Rumar herda da Buovai o papel creme (#FFFCEB), a tinta quase preta
  (#0E0F0B), os cantos retos e a tipografia Lexend Exa (títulos) + Open Sans (texto).
  A cor de personalidade é o **laranja de pôr do sol** (#FF5A1F; #B8400C para texto),
  com amarelo-sol e areia só como apoio. **O verde e o lima da Buovai saíram**
  (ficavam soltos no contexto de viagem).
- **Tom:** humano e editorial, não tecnológico: rótulos em frase normal, sem "//01",
  sem texto todo em maiúsculas espaçadas, barras de progresso contínuas.
- **Elementos de viagem:** quadro de partidas (preto + laranja), cartão de embarque,
  cartões-postais com gradiente quente por destino, custo em formato de recibo.
- **Pendência:** fotos reais dos destinos (exigem licença de uso) e ícone/logo próprios.

## D-011 — Roteiro pelo jeito de viajar, sem perguntar identidade
- **Data:** 04/11/2026
- **Status:** ✅ Aprovada
- **Decisão:** o roteiro é montado a partir de **interesses, ritmo e necessidades**
  escolhidos pela pessoa (ex.: vida noturna, conhecer gente, cena LGBTQIA+, ritmo
  tranquilo, pouca caminhada). O app **não pergunta** idade, gênero ou orientação
  sexual e não deduz interesses a partir disso.
- **Motivo:** evitar estereótipos ("idoso quer sossego") e tratar com cuidado dado
  pessoal sensível (LGPD, art. 5º, II e art. 11): o interesse pela cena LGBTQIA+ pode
  revelar orientação sexual.
- **Regras:** o perfil de viagem fica **só no aparelho**; qualquer envio a servidor
  exigirá consentimento específico e destacado. O algoritmo é determinístico,
  explica cada sugestão e nunca inventa lugares (sem opção → "tempo livre").
- **Pendência importante:** para quem marcar a cena LGBTQIA+, o app deve mostrar
  informações de **segurança e legislação local** do destino, a partir de fontes
  confiáveis e com data (curadoria).

## D-012 — Design "Fluxo Unificado" e app nativo com Capacitor
- **Data:** 05/11/2026
- **Status:** ✅ Aprovada
- **Decisão:** o design `design/Rumar Fluxo Unificado.dc.html` (35 seções, ~185 telas)
  e a especificação `docs/ESPECIFICACAO.md` passam a ser a fonte da verdade. O
  visual e os textos seguem o design **exatamente** (marinho, azul e amarelo; Lexend
  Exa + Open Sans; cantos retos). **Substitui a identidade preto + laranja da D-010.**
- **Tecnologia:** React + TypeScript + Vite com CSS puro, empacotado como **app
  nativo com Capacitor desde o início** (Play Store; iPhone depois). Não haverá
  versão web pública. O app em React Native/Expo foi removido (D-008 substituída).
  O teste visual compara cada tela com o design (limite 2%).
- **Motivo:** fidelidade ao design (HTML/CSS) e um código só para Android e iPhone,
  com custo baixo.

## D-013 — Nome do produto: "Bo Vair" (substitui "Rumar")
- **Data:** 16/11/2026
- **Status:** ✅ Aprovada pela fundadora
- **Motivo:** no INPI, "RUMAR" tem registro em vigor da RUMAR VIAGENS LTDA na classe 39
  (viagens) e pedidos de terceiros nas classes 9 e 42 (aplicativos e software). O domínio
  `rumar.com.br` também tem dono. Usar o nome traria risco de ser obrigada a trocar depois.
- **Verificação:** buscas no INPI por `bo vair`, `bovair`, `bovai` e `buovai` sem resultados
  (15/11/2026, segundo a fundadora). A busca não garante o registro; o exame é do INPI.
  Domínio `bovair.com.br` disponível em 15/11/2026 (compra prevista após o dia 30).
- **Como escrever:** marca "Bo Vair" (separado); tudo junto em domínio, redes e código:
  `bovair.com.br`, `@bovair`, identificador Android `com.bovair.app`, link `com.bovair.app://auth`.
- **Ainda com o nome antigo (interno, invisível ao usuário):** repositório `lorenacodes/rumar`,
  pacotes `@rumar/*`, organização e projeto "rumar" no Supabase.
- **Design:** o arquivo do design continua com "rumar" na marca; nas telas do app a palavra
  vira "bo vair". O teste visual aceita essa diferença (dentro do limite de 2%).

## Decisões pendentes
| ID | Decisão | Recomendação |
|---|---|---|
| D-003 | Princípio: nunca custodiar dinheiro nem pré-vender viagem | Sim |
| D-004 | Público: S1 como foco de marca; S3 e S4 como foco de receita inicial | Sim |
| D-005 | Aplicar as atualizações propostas ao doc 01 | Sim |
| D-007 | Orçamento para testes de aquisição; liberar `tripnarrative.in` na rede | A definir |

## D-014 — Ações da foto perto do polegar (5.14)
- **Data:** 16/11/2026
- **Status:** ✅ Aprovada pela fundadora
- **Decisão:** "Trocar foto" e "Remover foto" saem do alto da tela 5.14 e viram dois botões
  de 48 px logo acima de "Salvar", na área do polegar. Única diferença visual em relação ao design.
- **Junto:** links e botões de texto ganham área de toque invisível de 44 px (sem mudar o visual).

## D-015 — "Onde moro" é escolhido de uma lista, não texto livre (1.3)
- **Data:** 16/11/2026
- **Status:** ✅ Pedido da fundadora
- **Decisão:** a cidade só vale se escolhida na lista de sugestões que aparece ao digitar.
  A lista cobre todos os municípios do Brasil (IBGE) e as cidades do mundo com voo regular
  (OurAirports), cada uma com os 2 aeroportos comerciais mais próximos e a distância.
  É daí que saem os custos de passagem. A busca roda no aparelho (rápida, sem internet, sem custo,
  sem mandar o que a pessoa digita para fora). Dados: `tools/dados/cidades.mjs`.
- **Visual:** a tela 1.3 continua igual ao design; a lista de sugestões só aparece ao digitar.
- **Pendente:** usar a mesma lista em "Cidade de onde saio" (5.14) e na busca de destino (2.4).

## D-016 — Aba "Passaporte" passa a se chamar "Perfil"
- **Data:** 16/11/2026
- **Status:** ✅ Aprovada pela fundadora
- **Motivo:** "Passaporte" confundia com o documento (tela 18.1 "Tirar o passaporte"). A navegação
  precisa ser clara até para uma criança.
- **O que muda:** só o nome da aba e as trilhas ("Perfil · Sobre"). O documento continua "Passaporte".
  O teste visual compara com o design já com o nome novo.

## D-017 — Uma tela só para "Minha viagem"
- **Data:** 16/11/2026
- **Status:** ✅ Aprovada pela fundadora
- **Motivo:** 15.1 e 16.1 repetiam o mesmo cartão (AJU ✈ CDG, dias, % pronta).
- **O que muda:** a aba "Minha viagem" abre a 16.1 com a lista "Seu plano até o embarque" da 15.1
  logo abaixo do cartão (`telas/s16/MinhaViagem.tsx`, rota `/minha-viagem`). Todos os links para a
  15.1 ou a 16.1 levam a ela. As telas originais seguem no teste visual como referência do design.

## D-018 — Código de confirmação com 8 números (como o Supabase gera)
- **Data:** 17/11/2026
- **Status:** ✅ Corrigido (problema que impedia novas contas)
- **Causa:** o projeto no Supabase gera códigos de **8** números ("Email OTP Length"); o app só
  aceitava 6. Conferido pelo resumo do código guardado no banco (sem ver o código).
- **Decisão:** o app usa `CODIGO_DIGITOS` (config.ts, hoje 8), igual ao painel. O design mostra 6
  caixas; no app aparecem tantas caixas quantos números o servidor gera.
- **Se mudar no painel para 6:** trocar `CODIGO_DIGITOS` para 6 (as duas coisas precisam bater).
- **Junto:** mensagens separadas para código incorreto, vencido (vale 60 min) e muitas tentativas;
  bloqueio após 5 erros até pedir código novo; espera do reenvio vinda do servidor; cadastro em
  andamento salvo no aparelho (o Android pode fechar o app enquanto a pessoa abre o e-mail).

## D-019 — Sem dados de exemplo no caminho da conta
- **Data:** 17/11/2026
- **Status:** ✅ Pedido da fundadora
- **Causa da "Ana" no perfil:** a aba Perfil abria a tela 25.2 gerada do design (dados de exemplo).
- **Decisão:** aba Perfil → 5.13 (dados do banco); Início → tela própria com o plano e o nome da
  conta e o passo a passo do cadastro; aba Minha viagem → 28.5 "Ainda sem viagem" até existir viagem
  guardada. Ao entrar, perfil e plano vêm do banco; ao sair, somem do aparelho.
- As demais telas geradas continuam com a faixa "△ Exemplo" até ganharem dados reais.

## D-020 — Fotos guardadas, não buscadas a cada uso
- **Data:** 17/11/2026
- **Status:** ✅ Corrigido
- **Causa:** o app pedia a foto à API da Wikipédia em cada celular; a Wikimedia limita esses pedidos
  (erro 429) e as fotos não apareciam.
- **Decisão:** a automação "Fotos dos lugares" (GitHub Actions) resolve as fotos com autor e licença e
  grava em `dados/fotos.json` (embutido) e na tabela `fotos_lugares` (Supabase, leitura pública). O app
  só carrega a imagem do CDN da Wikimedia e mostra o crédito; sem foto, fica o fundo do design.

## D-021 — Planejador de viagem personalizado
- **Data:** 17/11/2026
- **Status:** ✅ Pedido da fundadora
- **Perfil de viajante:** descoberta em 6 etapas curtas (viagem; estilo; gostos; ritmo e dia/noite;
  o que evitar; orçamento, grátis, menos turístico e deslocamento). Salvo no aparelho e na tabela
  `travel_preferences` (RLS por usuário); muda em Perfil → Meu jeito de viajar.
- **Roteiro:** `lib/planejador.ts` (testado). "Evitar" e orçamento tiram lugares; estilo e gostos dão
  pontos; cada dia agrupa por bairro e distância real (coordenadas do OpenStreetMap); o ritmo define as
  paradas; cada parada diz por que foi escolhida. Distância em linha reta; tempo de trajeto só pelo link
  de rota do mapa (nunca estimado por chute).
- **Lugares:** catálogo curado (`dados/catalogo.json`, 31 lugares de Paris em 9 categorias). Endereço e
  horário vêm do OpenStreetMap; fotos do Wikimedia Commons (artigo ou imagem oficial do lugar no
  Wikidata), baixadas para dentro do app; sem foto conferida, aviso discreto.
- **Telas reais no caminho do usuário:** Início, Descobrir (busca, categorias, para você, populares,
  menos turísticos, salvos), Lugar, Minha viagem, Roteiro e Perfil. As telas de exemplo do design deixam
  de ser alcançadas por esses caminhos.
- **Limite atual (sincero):** só Paris tem roteiro; outras cidades precisam de curadoria.

## D-022 — Planejador completo: navegação, viagem colaborativa, mapa, hospedagem e orçamento
- **Data:** 17/11/2026
- **Status:** ✅ Pedido da fundadora (reestruturação)
- **Navegação (5 abas):** Início (próxima viagem, favoritos, sugestões) · Descobrir (lugares, preço,
  categorias, mapa) · Viagens (minhas, convites, de amigos, nova) · Social (pessoas, pedidos, amigos) ·
  Perfil. A comparação com o design segue com as 4 abas originais.
- **Viagem:** destino, datas, viajantes, orçamento; painel com Roteiro (editável: tirar, trocar,
  subir/descer, mudar de dia, adicionar), Mapa (MapLibre + OpenFreeMap), Hospedagem (LiteAPI via função
  `hoteis` no Supabase, filtros de diária, comparação, escolha com preço e data guardados), Orçamento e
  Grupo. Tudo no banco (`trips`, `trip_items`, `trip_lodging`, `trip_expenses`, `trip_events`).
- **Colaboração:** convite só para amigos; papéis dono / editor / leitor; regras de acesso no banco
  (funções no esquema `privado`); histórico de quem mudou o quê; atualização ao vivo (Realtime) e a cada
  15 s; roteiro do grupo junta as preferências (gostos somam, "evitar" vale para todos, orçamento o mais
  apertado) e diz para quem cada parada foi pensada.
- **Orçamento:** hospedagem cotada; ingressos com preço oficial para quem é de fora da Europa (fonte e
  data); refeições pelos restaurantes do roteiro e média dos restaurantes conferidos; metrô por trecho
  longo e trem do aeroporto (RATP 2026); gastos informados; câmbio PTAX do Banco Central (atualizado
  todo dia útil). Sem preço confirmado = "sem preço", fora da soma. Alerta de orçamento com trocas
  sugeridas (mesma categoria, perto, mais barato) que se aplicam com um toque.
- **Favoritos:** destinos que a pessoa quer conhecer (logo após o cadastro e no perfil); sugestões de
  destinos parecidos por características em comum.

## D-023 — Moedas, linha do tempo da viagem e dinheiro (seções 13–16)
- **Data:** 17/11/2026
- **Status:** ✅ Pedido da fundadora. Telas novas, fora do design original (não alteram as telas comparadas).
- **Perfil → País e moeda:** país onde mora, moeda de referência e país do passaporte, escolhidos pela
  pessoa (não deduzidos da nacionalidade). Moedas de referência: só as com cotação oficial no app.
- **Viagem:** abas Etapas · Roteiro · Mapa · Hospedagem · Dinheiro · Grupo. "Orçamento" virou parte de
  Dinheiro (Custos · Economia · Como levar · Na viagem). A viagem abre em Etapas.
- **Moeda de planejamento:** cada viagem guarda a moeda em que é planejada (a de referência de quem
  cria). Orçamento, meta e depósitos do grupo ficam nela.
- **Três valores de câmbio, nunca misturados:** referência (PTAX do Banco Central, com data), estimativa
  (referência + IOF de 3,5%, Decreto 12.499/2025; spread não incluído e avisado) e custo efetivo (VET que a
  instituição informou, digitado pela pessoa). Moeda sem PTAX (peso argentino, chileno…) não é convertida:
  a pessoa informa a taxa.
- **Linha do tempo:** tarefas do sistema calculadas a partir da viagem (data, destino, diagnóstico,
  orçamento, depósitos); no banco fica só o que foi marcado e as tarefas pessoais (reordenáveis). Mudar a
  data, o destino ou o orçamento recalcula prazos, metas e valor por mês na hora.
- **Prazos:** cada um diz o tipo — regra oficial, pela data da viagem, sugestão do Bo Vair (dita como
  sugestão) ou "a confirmar". Nenhum prazo de órgão ou empresa foi inventado.
- **Regras com fonte e data (conferidas em 17/11/2026):** passaporte (PF, taxa R$ 257,25; prazo de entrega
  informado no atendimento), Schengen para passaporte brasileiro (sem visto até 90 dias em 180; passaporte
  válido 3 meses após a saída), ETIAS (ainda não funciona), EES, seguro (orientação de 30 mil euros), saúde
  do viajante, cota da Receita (US$ 1.000 por via aérea, individual, excedente 50%). Para outros passaportes
  e destinos, o app manda confirmar no Portal Consular em vez de afirmar.
- **Limites sinceros:** não há notificação no celular ainda ("lembretes" = prazos na tela); só Paris tem
  roteiro; a passagem não é estimada (sem fonte confiável) e precisa ser informada.

## D-024 — Qualquer destino: base de destinos, base de lugares e cobertura transparente (seção 12)
- **Data:** 17/11/2026
- **Status:** ✅ Pedido da fundadora. Paris deixa de ser o centro; continua com a curadoria (preços conferidos).
- **Destinos:** tabela `destinos` com os 5.570 municípios do IBGE (com coordenadas) + destinos no exterior
  (Lisboa, Porto, Cascais, Madri, Barcelona, Roma, Londres, Nova York, Buenos Aires, Santiago, Montevidéu,
  Paris). Tipos (praia, histórica, natureza, gastronomia, cultural, rural, aventura, diversão) para 181
  destinos turísticos, por curadoria (não é lista oficial; próximo passo: Mapa do Turismo Brasileiro).
  Nova cidade no exterior = uma linha em `tools/dados/destinos-turisticos.json`.
  Sobre a fonte oficial: o Mapa do Turismo Brasileiro (MTur) mudou em 2025 para três categorias
  (municípios turísticos, de oferta complementar e de apoio), que medem o nível de turismo, não o tema
  (praia, histórica…). Não achei download aberto da lista. Quando houver, serve para marcar quais
  municípios são oficialmente turísticos; os temas continuam sendo curadoria.
- **Lugares:** tabela `lugares` (15 categorias: restaurantes, bares, cafés, hospedagem, museus, parques,
  praias, pontos turísticos, histórico, cultura, compras, mercados, vida noturna, lazer, transporte), com
  fonte, id na fonte, data da base, "verificado" (curadoria) ou não, ativo/inativo (o que some da fonte
  fica inativo, não apagado), duplicados removidos (mesmo nome a menos de ~80 m) e relevância (redes e
  fast-food descem).
- **Fonte e coleta:** OpenStreetMap (gratuito, ODbL, com atribuição) via Overpass, no GitHub Actions:
  uma consulta por cidade, área em volta do centro (raio por destino), limite por categoria, pausas.
  Fotos: Wikimedia Commons (etiqueta do OSM ou imagem do Wikidata). Gravação pela função
  `importar-lugares`, que aceita só o token OIDC do GitHub deste repositório (nenhuma chave guardada).
  Os servidores públicos do Overpass recusam o Supabase, por isso a coleta não roda no servidor do app.
- **Fila:** cidade sem lugares → botão "Pedir" no app → coleta a cada 3 horas (até 5 cidades por vez).
- **Transparência:** tabela `cobertura` por cidade e categoria (quantidade, parcial quando bate no limite,
  área, data). O app mostra "cobertura parcial" sempre e lista o que não tem fonte (experiências locais,
  avaliações). Preço só com fonte; o filtro de preço explica quem fica de fora.
- **Limites sinceros:** o OpenStreetMap não tem avaliações e quase nunca tem preço ou foto de restaurante,
  bar, balada e hotel comum. Isso só se resolve com serviço pago ou parceiro (ver checklist).

## D-025 — Fotos de destaque dos destinos
- **Data:** 17/11/2026
- **Status:** ✅ Pedido da fundadora ("gerar desejo").
- Escolha automática no Wikimedia Commons, nesta ordem: "Featured pictures" (eleitas pela comunidade) >
  "Quality images" > alta resolução. Só foto horizontal, ≥ 1.600 px, tirada perto do destino (coordenadas
  do arquivo) e sem títulos de interior, aeroporto, shopping, pintura, mural, carro etc. Cenas pensadas
  para encantar (ex.: Paris → Torre Eiffel à noite). Destino sem foto aprovada fica sem foto: melhor do que
  foto errada. Crédito do autor e licença sempre visíveis.
- Realce leve na exibição (saturação +15%, contraste +5%), sem alterar o arquivo.

## D-026 — Aulas de idioma específicas (não busca genérica)
- **Data:** 17/11/2026
- **Status:** ✅ Pedido da fundadora. A tela 15.x do design continua como exemplo; a tela real é /viagem/:id/idioma.
- Idioma pelo país do destino; quem já fala (perfil) recebe "revisar". Tarefa na linha do tempo
  (Antes de partir) e plano até a data da viagem (temas por semana; 15 min/dia é sugestão).
- 8 temas de viagem com até 3 vídeos cada, escolhidos pela API oficial do YouTube na função `aulas`:
  aula em português, 3 a 25 minutos, idioma no título, busca segura, relevância + visualizações.
  Cache de 14 dias no banco (`aulas_video`). Chave só no Supabase (`YOUTUBE_API_KEY`).
- Sem a chave, a tela diz isso e oferece a busca por tema, sem fingir que é sugestão específica.

## D-027 — Nome de usuário (@) único, no estilo Instagram
- **Data:** 17/11/2026
- **Status:** ✅ Pedido da fundadora. Migração `20261117080000_nome_de_usuario.sql` aplicada em 17/11/2026
  (reescrita sem drop/revoke; quem não está logado é recusado dentro das funções).
- Único sem diferenciar maiúsculas (índice em lower(username)); 3–24 caracteres, letras sem acento,
  números, ponto e sublinhado; pelo menos uma letra; sem ponto no começo/fim nem dois seguidos.
- Nomes reservados (admin, suporte, bovair, oficial…) bloqueados; troca no máximo 1 vez a cada 14 dias
  (evita "pegar e soltar" nomes). Regras valem no banco, por qualquer caminho.
- Escolha logo depois de criar a conta (com "Agora não"), troca no Perfil, lembrete no Social.
  Disponibilidade ao vivo sem revelar quem usa o nome; sugestões livres quando está em uso.
- Busca de pessoas aceita "@nome": nome exato primeiro, depois começo do @, depois nome.

## D-028 — Revisão de experiência: o que não funciona sai, Início vende viagem, LGPD de verdade
- **Data:** 17/11/2026
- **Status:** ✅ Aprovado pela fundadora ("Sim" à análise de UX). Telas do design alteradas mantêm o
  original no modo de comparação (teste visual 159/159).
- **Saem do app (até existirem de verdade):** "Continuar com Google" e "com o celular" (5.1 e nota da
  5.4); Perfil: duas etapas, aparelhos conectados, idioma e avisos; tela de avisos no começo (prometia
  notificações que não existem); tarefa "roteiro sem internet" (vira "Salvar o essencial fora do app").
- **"Em breve" sem jargão:** nunca mais "tela 30.3 do design" na frente de quem usa.
- **5.7 (plano deste aparelho):** depois de entrar, o plano do aparelho vai para a conta sem perguntar
  quando a conta não tem plano (não há o que perder). Texto da 5.7 corrigido ("Que bom ver você de novo";
  "ainda não tem um plano de economia").
- **Onboarding:** idade → Início. Cidade, dinheiro e sonho são perguntados quando fazem diferença
  (nova viagem, Descobrir), não antes de a pessoa ver qualquer viagem.
- **Início:** carrossel de fotos de destinos (ordem pelos favoritos), "No Brasil" e "Lá fora", próxima
  viagem com foto e contagem de dias, convite discreto para criar conta, aviso de exclusão pendente.
- **LGPD:** Privacidade (baixar meus dados em JSON; excluir conta com senha e 14 dias para desistir;
  remoção diária pela função `remover-contas` + workflow "Remover contas"); Aviso de privacidade; Ajuda;
  Sobre. Contato de privacidade por configuração (`VITE_CONTATO_PRIVACIDADE`), nunca no código.
- **Viagem:** sem "meta atingida" com R$ 0; sem R$ 0 e câmbio do euro onde não há preço; ações da parada
  num "Editar"; Nova viagem com opcionais recolhidos; Hospedagem avisa antes quando a busca não está ligada;
  Viagens com "Faltam N dias / Acontecendo agora / Viagem feita". Descobrir: "Planejar viagem para X",
  filtro de preço recolhido.

## D-029 — Termos de uso, aviso sem internet e contraste no tema escuro
- **Data:** 17/11/2026
- **Status:** ✅ Consequência das decisões aprovadas (D-028); sem mudança de produto.
- **Termos de uso** (/termos) em linguagem simples: o cadastro pedia "Li e concordo com os Termos" sem
  existir texto. A 5.3 ganha "Ler os Termos ›" e "Ler a Política ›" e, no app, título "Crie sua conta."
  (a pessoa não montou um "plano" no onboarding curto). Comparação com o design mantém a 5.3 original.
- **Sem internet:** aviso fixo no topo quando a conexão cai, e "Internet de volta" quando volta.
- **Contraste:** texto secundário sobre fundo escuro ganha a cor `--sobre-escuro-sec` (igual ao design no
  tema claro; mais clara no escuro, de 3,5:1 para 5,5:1). Auditoria automática (axe-core) sem violações
  nas 12 telas principais.
- **Loja:** rascunho da ficha da Google Play e respostas de "Segurança dos dados" em
  `docs/LOJA_GOOGLE_PLAY.md`; páginas públicas de privacidade e exclusão de conta em `docs/web/`.

## D-030 — O orçamento da viagem define o nível do roteiro
- **Data:** 18/11/2026
- **Status:** ✅ Pedido da fundadora ("a viagem tem que se adaptar ao perfil e ao orçamento").
- **Problema:** o orçamento em reais só gerava aviso; o roteiro usava apenas o "jeito de viajar". Com
  R$ 15.000 o roteiro continuava igual ao de quem tem pouco.
- **Regra:** valor por pessoa por dia = orçamento ÷ pessoas ÷ (noites + 1). Faixas (regra de produto,
  não preço de mercado; `apps/app/src/lib/nivel.ts`): nacional — Econômico abaixo de R$ 450,
  Intermediário até R$ 1.100, Conforto a partir disso; internacional — R$ 800 e R$ 2.000 (a passagem
  pesa mais). Com orçamento, ele manda; sem orçamento, vale o jeito de viajar. A pessoa pode escolher
  outro nível na viagem (coluna `trips.nivel`) e voltar a seguir o orçamento.
- **Sem inventar preço:** o OpenStreetMap quase nunca traz preço (0 de ~104 mil lugares). O nível usa
  o tipo e a cozinha: parque temático, aquário, zoológico, marina, restaurante de cozinha especial com
  site/destaque e hotel 4–5★ contam como nível alto; sorveteria, doceria, lanchonete, hambúrguer e pizza
  como simples. Isso só ordena; nunca aparece como preço. A tela explica o critério.
- **Junto:** estátuas, bustos, chafarizes e placas perdem força no roteiro (ficam no Descobrir); o campo
  de orçamento saiu do "Mais detalhes" na Nova viagem e mostra o nível antes de criar; o cartão do topo
  não diz mais "Dentro do orçamento" quando ainda não há preço com fonte.

## D-031 — Feed de lugares no Descobrir e nada parecendo calculado sem estar
- **Data:** 18/11/2026
- **Status:** ✅ Pedido da fundadora ("lugares mostrados tipo um feed do Instagram" e "muitas coisas
  aparecem como se estivesse tudo calculado").
- **Feed:** o Descobrir abre num feed (o design original não tem feed; desvio pedido por ela). Topo com
  destaques redondos por categoria (foto do lugar mais conhecido de cada uma); posts com foto grande
  4:5, nome, tipo e bairro; dois toques na foto salvam (coração animado); ♡, "+ Viagem" (ou "No roteiro"
  para quem já tem viagem na cidade), Mapa e "Ver mais"; legenda "Por que você vai gostar" (jeito de
  viajar) e fatos com fonte (cozinha, grátis, horário do mapa em português); rolagem sem fim.
  "Lista e filtros", "Mapa" e "Salvos" continuam a um toque.
- **Honestidade nas fotos:** só fotos livres do próprio lugar (Wikimedia Commons, com crédito). Hoje 6%
  dos lugares têm foto: eles vêm primeiro; o resto aparece como cartão de texto colorido com "Ainda sem
  foto livre deste lugar". Nunca foto de outro lugar, nunca curtidas ou notas inventadas.
- **Custos:** "Total R$ 0", "Planejado R$ 0" e "Dentro do orçamento (sobram R$ 15.000)" apareciam numa
  viagem sem nenhum preço. Agora: "—" quando não há valor; "Somado até agora … (parcial)" e "Falta preço
  de passagem, hospedagem, alimentação e N passeios" quando falta algo; "Dentro do orçamento" só quando
  passagem, hospedagem e alimentação têm valor e nenhum passeio está sem preço.
- **Outros:** tipos sem tradução apareciam em inglês ("LIBRARY", "YES"); agora em português, e tipo
  desconhecido vira "Lugar". Escolas, hospitais, estacionamentos etc. (vieram na coleta) saíram do app.
  Lugar repetido com o mesmo nome aparece uma vez. "Sem ingresso (gastos à parte)" virou "Preço do
  consumo não informado".

## D-032 — Menu com 4 abas (amigos no Perfil) e mural de cartões-postais
- **Data:** 18/11/2026
- **Status:** ✅ Pedido da fundadora ("não tem necessidade de uma aba só para procurar amigos"; "não quero
  um feed com a cara do Instagram, só a mesma pegada; focado em viagem; original").
- **Menu:** Início, Descobrir, Viagens e Perfil (volta às 4 abas do design; desfaz a aba Social da D-022).
  Amigos ficam em Perfil → Amigos (`/perfil/amigos`), com a contagem de pedidos esperando resposta na
  própria linha; o endereço antigo `/social` redireciona. O aviso do Início e o convite da viagem levam
  para lá.
- **Mural de cartões-postais (substitui o visual do feed da D-031):** categorias viram selos com borda
  picotada; cada lugar é um postal com moldura de papel (frente: foto 4:3, cidade e tipo, nome, selo da
  categoria no canto; verso: "Por que você vai gostar", fatos com fonte e as linhas de endereço).
  "Quero ir" substitui curtir/salvar em todo o app: marcar (ou dois toques na frente) carimba o postal
  com "Quero ir · cidade · data". Lugar sem foto livre aparece como o verso do postal, com o espaço do
  selo vazio "sem foto livre ainda". Sem curtidas, sem círculos de stories, sem coração.
- **Tokens novos:** `--papel` e `--carimbo` (claro e escuro).

## D-033 — Revisão de fluxos (18/11/2026)
- "Na viagem" no postal levava a uma página sem ação para quem não tem conta ou não tem viagem na
  cidade. Agora: sem conta → "Montar uma viagem com este lugar" (criar conta / entrar); com conta e sem
  viagem na cidade → "Planejar viagem para <cidade>". A lista de viagens só mostra viagens da cidade do
  lugar (antes deixava pôr um lugar do Rio numa viagem para Paris) e que ainda não terminaram.
- Abrir o link de uma viagem sem conta disparava 9 pedidos recusados; agora não busca nada.
- Telefone com vários números aparecia como texto cru ("…;…"); agora até dois números, cada um clicável.
- Fotos de restaurantes: copiar do iFood ou de outros apps está fora (fotos têm direito autoral do
  restaurante/fotógrafo, Lei 9.610/98). Wikimedia Commons quase não tem restaurante (teste no Rio:
  0 de 16). Caminhos legais em decisão da fundadora: fotos enviadas por quem foi e pelos restaurantes
  (grátis, precisa moderação) ou API paga (Google Places Photos: 1.000 grátis/mês, depois US$ 7 por mil).

## D-034 — Fotos de quem foi + Google Places com teto
- **Data:** 18/11/2026
- **Status:** ✅ Fundadora escolheu "os dois". Copiar do iFood foi descartado (direito autoral das fotos).
- **Fotos de quem foi:** na página de cada lugar, "Mandar uma foto" (restaurantes, bares, cafés, mercados e
  baladas: "do lugar ou do prato"). Só com conta; declaração obrigatória (foto própria, tirada lá, sem
  pessoas reconhecíveis sem autorização, licença para mostrar com o @). A imagem é reduzida no aparelho
  (até 1600 px, JPEG, sem metadados de localização) e vai para armazenamento privado; aparece para todos só
  depois de aprovada (Perfil → Moderação de fotos, só para moderadores cadastrados direto no banco).
  Crédito público: só o @. Limite de 20 envios por dia. A pessoa vê as suas pendentes e recusadas e pode
  apagar. Entram no "Baixar meus dados" e saem na exclusão da conta. Termos e Aviso de privacidade
  atualizados. Capa da página e mural usam a foto aprovada quando não há foto do Commons.
- **Google Places (opcional):** função `foto-google`, só na página do lugar, só com o segredo
  `GOOGLE_PLACES_KEY`. Busca "só IDs" (sem cobrança na tabela do Google) e guarda o id; lista de fotos e
  imagem cobradas, cada uma com teto mensal (900) dentro das cotas grátis. A foto não é guardada (termos do
  Google) e mostra o autor + "Google". Sem chave: nada muda no app.
- **Limitação:** no mural, lugares com foto enviada ainda entram na ordem dos "sem foto" (a ordem vem do banco).

## D-035 — Menos texto em todo o app
- **Data:** 18/11/2026
- **Status:** ✅ Pedido da fundadora ("usuários não gostam de ler muito texto; direto e acessível").
- **Regra:** uma frase curta por bloco, ação primeiro. Fonte, licença e "como calculamos" ficam atrás de
  "ⓘ" (`ui/info.tsx`), abertos só se a pessoa quiser — a informação continua disponível, só sai da frente.
  Não mostrar linhas vazias do que não temos (Avaliações, "Preço não informado", "Horário não informado").
- **Medição** (`tools/e2e/palavras.mjs`, blocos com 14+ palavras): antes 96 (Privacidade), 62 (Roteiro), 61
  (Custos), 50 (Hospedagem), 41 (Etapas), 35 (Nova viagem e Lugar), 34 (Grupo)…; depois só 2 blocos
  (exclusão de conta e hospedagem sem busca), mantidos de propósito por serem avisos importantes.
- Motivos do roteiro e do mural viraram "♥ seu estilo cultural · museus e história"; descrições das tarefas
  da linha do tempo encurtadas.
- As telas do design original (comparação visual) não mudaram: 159/159.

## D-036 — Orçamento alto sem enxurrada de grátis; fama dos lugares; Descobrir sem escolher cidade
- **Data:** 18/11/2026
- **Status:** ✅ Pedido da fundadora.
- **Orçamento alto:** no nível Conforto, lugar grátis e pouco conhecido perde 3 pontos e o "grátis"
  deixa de contar (antes ainda somava). No Econômico, grátis continua valendo.
- **"Bem avaliados" — o que é possível hoje, sem pagar:** não existe fonte aberta de notas de clientes.
  Usamos dois sinais honestos, nunca chamados de "avaliação":
  1. **Fama** = em quantas Wikipédias o lugar tem artigo (Wikidata). Coleta contínua: workflow "Fama",
     todo dia, até 4.000 lugares; cada um revisto a cada 30 dias. ~9.900 lugares têm Wikidata (só ~400
     são restaurantes/bares/cafés). Fama ≥ 3 = destaque; sobe no roteiro e no mural; "muito conhecido"
     com 15+.
  2. **Queridos pelos viajantes** (`queridos(destino)`): quantas pessoas marcaram "Quero ir" ou puseram
     no roteiro, só a partir de 3 pessoas (anônimo). Começa vazio; cresce com o uso.
  Notas de verdade (estrelas) exigem fonte paga (Google: campo de nota é cobrado à parte, preço a
  confirmar) — decisão da fundadora.
- **Descobrir:** abre num mural de várias cidades, sem escolher nada (favoritas e próximas viagens
  primeiro, depois as cidades com mais lugares fotografados), intercaladas e com os mais conhecidos
  primeiro. "🔎 Escolher cidade" e chips de cidade são opcionais; "← Todas as cidades" volta.
- Postal com foto que falha ao carregar vira a versão sem foto (antes aparecia imagem quebrada).

## D-037 — Nenhum emoji no app
- **Data:** 18/11/2026
- **Status:** ✅ Pedido da fundadora ("não quero que tenha emojis em nenhuma parte do aplicativo").
- Saíram os pictogramas (selos do mural, horário, cozinha, foto, busca) e os símbolos que o Android
  desenha como emoji: ♥ ★ ✓ ✈ ♡ ✕ ⌕ ☕ ⓘ ✎. Substituições: marca de "feito" desenhada em CSS
  (`ui/check.tsx`, só onde a marca é a informação: caixa marcada, item feito, aula vista); em botões de
  escolha o fundo escuro já indica a escolha; regras de senha ficam verdes (com aviso para leitor de
  tela); "Salvar ✓" virou "Salvar"; avião virou "→"; estrelas de hotel viraram "4 estrelas"; nota do
  planejamento virou 1 a 5; selo "Para você" virou "Bo".
- Também nas telas do design (desvio aprovado por este pedido). O teste visual aplica a mesma regra ao
  design antes de comparar: o limite de 2% continua igual (159/159).
- Guarda automática: `src/lib/semEmoji.test.ts` reprova qualquer emoji ou símbolo-emoji no código.
  Setas, pontos (· ● ○) e ▾ ▴ continuam (tipografia).

## D-038 — Lugares curiosos
- **Data:** 18/11/2026
- **Status:** ✅ Ideia da fundadora ("coisas curiosas, tipo as catacumbas de Paris").
- **Onde aparece:** selo "Curiosos" no Descobrir (mural geral e de cada cidade) e faixa "Lugares
  curiosos" no Início. O postal mostra "Curioso · catacumba" (ou cripta, ruínas, gruta…).
- **Como encontramos (sem inventar):** (1) tipo e nome no OpenStreetMap — ruínas, sítio arqueológico,
  entrada de gruta, túmulo, e nomes com catacumba, cripta, ossuário, mausoléu, gruta, túnel, cemitério,
  subterrâneo… — só em categorias de passeio (nunca restaurante, bar ou hotel); (2) pela coleta diária
  "Fama", no Wikidata: classe do lugar com nome curioso, ou identificador do Atlas Obscura (o script
  confere pelo nome que a propriedade é mesmo a do Atlas Obscura antes de usar; se não for, ignora).
- Exemplos já aparecendo: Catacumbas de Paris, Père-Lachaise, cripta de Notre-Dame, catacumbas de Roma,
  Memorial dos Pretos Novos (Rio).

## D-039 — Curiosidades do mundo
- **Data:** 18/11/2026
- **Status:** ✅ Pedido da fundadora ("muita gente entra em rede social só para essas coisas; queria que o
  nosso app entregasse isso").
- **O que é:** tela própria (`/curiosos`), uma ficha por tela, deslizando para cima, com visual de
  etiqueta de gabinete de curiosidades (número de catálogo, país, nome, "Você sabia?"). Ações: Quero ir,
  Compartilhar (texto pronto com "Vi no Bo Vair" — traz gente nova) e Onde fica. A ordem muda todo dia.
- **Entradas:** faixa "Lugares curiosos" no Início (com "Ver todos"), convite com foto no topo do
  Descobrir e o selo "Curiosos" do mural geral.
- **Conteúdo (sem inventar e sem copiar):** coleta semanal (workflow "Curiosidades") no Wikidata: lugares
  com identificador do Atlas Obscura (propriedade conferida pelo nome a cada rodada), foto e coordenadas
  — 5.000 no mundo todo. "Você sabia?" = 1ª frase do artigo da Wikipédia em português, com link (CC BY-SA).
  Nenhum texto do Atlas Obscura é copiado. Ordem: com resumo em português primeiro, depois o que tem cara de
  curioso (catacumba, abandonado, assombrado, "mais perigoso"…); cidades e vilas comuns ficam de fora.
- **Correção:** a coleta de fama marcava estações de metrô como "subterrâneo" (463); limpo e a regra agora
  ignora transporte.
- **Limite honesto:** ~2.500 das 5.000 têm artigo em português; as outras aparecem com nome (às vezes em
  inglês) e sem "Você sabia?", depois das primeiras.

## D-040 — Visual novo: sem contornos, fotos até a beira
- **Data:** 18/11/2026
- **Status:** ✅ Pedido da fundadora ("tire todas as bordas laterais; design antigo com cara de IA, não
  fica moderno") — escolheu "os dois": contornos das caixas e margens das fotos/cartões.
- **O que mudou (no app):** botões, opções, abas e caixas perderam as linhas em volta; ganharam fundo
  suave (azul-claro) e cantos arredondados (10–14 px). O que antes era destacado pelo contorno escuro
  (opção escolhida) agora fica com fundo escuro e texto claro. Botão principal amarelo arredondado.
  Postais do mural e convite de curiosidades vão de ponta a ponta da tela; o texto mantém a margem para
  ler bem. Fotos não arredondam.
- **Como:** um arquivo só, `styles/visual.css`, por cima do desenho (sem mexer em cada tela). O modo de
  comparação com o design (`/dev/telas`, classe `modo-design`) continua igual ao original, para o teste
  visual (159/159) seguir pegando mudanças sem querer. Acessibilidade: sem problemas (axe).
- **Próximo passo sugerido:** atualizar o arquivo do design para este visual, para a referência voltar a
  ser o próprio design.

## D-041 — Comida no jeito de viajar
- **Data:** 18/11/2026
- **Status:** ✅ Pedido da fundadora (vegetariano, pescetariano, cozinhas favoritas, o que não gosta,
  provar coisas novas).
- **Etapa nova "E na comida?"** no jeito de viajar: dieta (como de tudo, vegetariana, vegana,
  pescetariana), "Adoro" e "Não quero no roteiro" entre 17 cozinhas (japonesa e sushi, chinesa,
  italiana, pizza, brasileira, peixes, carnes, árabe, mexicana…) e "Quero provar a comida típica do lugar".
- **No roteiro e no "Para você":** o que a pessoa não come ou não quer sai (ex.: churrascaria para
  vegetariano; carne para pescetariano); cozinhas favoritas e as da dieta sobem e trazem o motivo
  ("você adora comida japonesa", "opção vegetariana", "comida típica do lugar"); a busca de candidatos
  traz restaurantes dessas cozinhas mesmo fora dos mais conhecidos; a mesma cozinha repetida na viagem
  pesa (variedade). Em grupo: a dieta mais restrita vale para todos, o que alguém não come sai.
- **Correção junto:** a busca de restaurantes do nível Conforto usava termos em inglês, mas a base guarda
  a cozinha em português — quase nunca achava.
- **Limite honesto:** usamos o tipo de cozinha informado no mapa; muitos restaurantes não dizem se têm
  opção vegetariana (dito no app, atrás do "Sobre os restaurantes").

## D-042 — Opções sem carne em restaurantes comuns
- **Data:** 18/11/2026
- **Status:** ✅ Pedido da fundadora ("às vezes o restaurante não é vegetariano mas tem opções, como massas
  com queijo").
- **Dois sinais:** (1) o lugar informa no mapa (diet:vegetarian / diet:vegan / diet:gluten_free = yes/only)
  — nova coluna `dieta_opcoes`, guardada na coleta e buscada nas cidades já coletadas (workflow "Lugares",
  modo "dietas", consulta leve); (2) cozinhas que costumam ter pratos sem carne: italiana, pizza, indiana,
  árabe, mexicana, asiáticas, francesa, peruana, doces (para veganos: indiana, árabe, asiáticas, mexicana).
- **No roteiro:** restaurante que informa opção vegetariana não é descartado (mesmo churrascaria) e mostra
  "tem opção vegetariana"; as cozinhas acima ganham um pouco de prioridade com "costuma ter pratos sem
  carne". Para veganos, opção só vegetariana não basta. A página do lugar mostra "Opções: vegetariana ·
  vegana · sem glúten" quando informado.

## D-043 — "Por que visitam" nas curiosidades
- **Data:** 18/11/2026
- **Status:** ✅ Pedido da fundadora ("numa frase mais curta, dizer por que as pessoas visitam").
- Cada ficha ganha, em destaque abaixo do nome, a linha "Por que visitam" (até ~125 letras). Ela é tirada
  do próprio artigo da Wikipédia em português: o trecho que explica a fama ("conhecido por…", "um dos mais
  visitados…", "guardam os restos de…", "patrimônio mundial…"), cortado numa ideia só. Ex.: Catacumbas de
  Paris → "Guardam os restos de mais de seis milhões de pessoas." Sem custo e sem inventar.
- Quando o artigo não diz, a linha não aparece. O "Você sabia?" fica menor (2 linhas). Fichas com
  "por que visitam" vêm primeiro. O compartilhar usa essa frase.
- Possível melhoria paga (não feita): resumir com IA para cobrir as fichas sem esse trecho — mostrar custo antes.

## D-044 — Curiosidades: só lugares abertos à visitação; "por que visitam" pelo guia de viagem
- **Data:** 18/11/2026
- **Status:** ✅ Pedido da fundadora ("tem que ser lugares disponíveis para visitação"; a frase deve dizer
  por que as pessoas vão, a experiência).
- **Visitação:** a coleta lê no Wikidata data de demolição (P576), de fechamento oficial (P3999) e estado de
  uso (P5817: fechado, destruído, abandonado, desativado…) — cada propriedade conferida pelo nome antes de
  usar. Esses lugares ficam com `visitavel = false` e saem das fichas. Ruínas continuam (costumam ser
  visitáveis). Lê também visitantes por ano (P1174).
- **"Por que visitam":** 1º o guia de viagem Wikivoyage em português (texto de viagem, fala da experiência),
  2º o trecho da Wikipédia que explica a fama, 3º "Recebe cerca de X visitantes por ano". Nada inventado.
- **Não feito:** afirmar que se dança jazz nas Catacumbas de Paris — não há fonte e as festas acontecem em
  túneis fechados, ilegais; o app não recomenda.
- **Limite:** o Wikivoyage em português cobre poucos lugares (mais cidades que atrações); os lugares curiosos
  das cidades (OpenStreetMap) ainda não são conferidos quanto à visitação.

## D-045 — Curiosidades sem susto: lugares sombrios por escolha
- **Data:** 18/11/2026
- **Status:** ✅ Pedido da fundadora ("'guardam os restos de seis milhões de pessoas' pode soar macabro para
  quem não se interessa").
- **Frase:** o "por que visitam" pula trechos sobre mortos, ossos, restos e túmulos e usa o próximo trecho
  da mesma fonte (Catacumbas de Paris → "Uma das atrações turísticas mais visitadas da cidade.") ou o
  número de visitantes.
- **Lugares sombrios** (catacumba, ossuário, cripta, cemitério, múmia, túmulo, campo de concentração…)
  ficam marcados (`sombrio`): não aparecem na faixa do Início nem no convite do Descobrir (1ª impressão);
  na tela "Curiosidades do mundo", o botão "Sem lugares sombrios" deixa cada pessoa escolher (guardado
  no aparelho). A ordem também deixou de puxar esses lugares para a frente.

### D-045 (revisão, mesmo dia)
- A fundadora achou pouco profissional o botão "Sem lugares sombrios": saiu, e esses lugares voltaram à faixa
  do Início e ao convite do Descobrir. Fica só a melhoria da descrição (o "por que visitam" evita o lado
  mórbido) e a ordem que não puxa esses lugares para a frente.

## D-046 — Trabalho e networking
- **Data:** 18/11/2026
- **Status:** ✅ Pedido da fundadora (pessoas de tecnologia, engenharia etc. viajam também para networking).
- **Pesquisa (sinceridade):** networking acontece em eventos, e eventos não têm fonte aberta: a API da Meetup
  só com assinatura paga (Pro) e a busca pública da Eventbrite foi desligada em 2019/2020. Raspar os sites
  está fora (termos de uso). Lugares, sim, têm fonte aberta (OpenStreetMap).
- **Onde encontrar os lugares:** nova categoria `trabalho` na coleta — coworkings (amenity=coworking_space,
  office=coworking), hackerspaces/makerspaces, universidades e, pelo nome, hubs de inovação, parques/polos
  tecnológicos, incubadoras, aceleradoras e fab labs (só se marcados como escritório, prédio ou instituição,
  para não pegar "Coworking Lanches"). Coleta só dessa categoria nas cidades já coletadas: workflow
  "Lugares", modo "trabalho".
- **No app:** etapa "Também vai trabalhar ou fazer networking?" no jeito de viajar, com a área (tecnologia,
  engenharia, design, negócios e startups, marketing, saúde, ciência, educação, direito, arte). Para quem
  marca "Sim": bloco "Trabalho e networking" no roteiro (dia 1) e no Descobrir da cidade, com os lugares
  (para tecnologia/engenharia/ciência, hackerspaces e hubs antes) e atalhos que abrem a busca de eventos da
  área na cidade (Meetup, Eventbrite e, no Brasil, Sympla). Selo "Trabalho" no mural só para essas pessoas;
  esses lugares não entram no "Para você" de quem viaja a lazer.

## D-047 — Avaliações, vídeos e "Como foi?"
- **Data:** 19/11/2026
- **Status:** ✅ Pedido da fundadora (viajou para o REC'n'Play em Recife e queria postar fotos e vídeos e
  avaliar os lugares com estrelas, comentário, se é acessível e quanto custou).
- **Avaliações** (`avaliacoes`): nota 1–5 (estrelas desenhadas em SVG, sem emoji), comentário (até 600),
  acessível sim/em parte/não, quanto gastou por pessoa. Uma por pessoa por lugar (editar e apagar). Publica
  na hora; "Denunciar" em cada uma; a moderação vê as denunciadas e esconde. Crédito: só o @. A página do
  lugar mostra média, quantidade, acessibilidade (o que a maioria disse) e gasto típico (mediana).
- **Vídeos curtos:** junto com as fotos de quem foi, até 20 s e 25 MB, com a mesma moderação.
  **Custo:** a fundadora já paga o Supabase Pro (100 GB de arquivos incluídos); vídeo curto não é custo
  novo. Acompanhar o uso só se passar de 100 GB.
- **"Como foi?":** quando a viagem começa, o roteiro mostra os lugares (os marcados como feitos primeiro)
  com "Avaliar" e o atalho "Avaliar outro lugar de <cidade>".

## D-048 — Início que diz o que o app faz
- Para quem não tem conta ou não tem viagem: bloco "Como uma agência, no seu bolso — Sua viagem inteira num
  lugar só" (Roteiro, Dinheiro, Hospedagem e prazos, Com amigos) e "Planejar uma viagem", antes dos destinos.

## D-049 — Roteiro em linha do tempo
- **Data:** 19/11/2026 · **Status:** ✅ Pedido da fundadora ("não entendo nada do que está acontecendo").
- Cada dia mostra data por extenso e resumo ("6 paradas · 2,9 km entre elas"). Paradas numa linha do tempo:
  horário à esquerda, cartão com foto, nome, tipo e bairro; preço só quando conhecido; "Por que" numa linha.
  Entre paradas, distância e minutos a pé (80 m/min, em linha reta) com link de rota. Ações: Como chegar,
  Feito, Mais (horário, subir, descer, mudar de dia, trocar, tirar). O nível da viagem foi para o fim.

## D-050 — Menos espaço entre palavras
- A Lexend Exa é larga; no visual novo, títulos usam `word-spacing: -0.1em` (a fonte não mudou).

## D-051 — WhatsApp de estabelecimentos
- Ícone (SVG) ao lado de celular brasileiro (DDD + 9 + 8 dígitos), abrindo `wa.me/55…`. Fixo não ganha ícone:
  não dá para saber se tem WhatsApp, e o app não promete o que não sabe. Não precisa de configuração.

## D-052 — Perfil do amigo
- Viagens agrupadas em "Viajando agora", "Próximas" e "Já foi", com foto, período e número de paradas; abre o
  roteiro só para ver (com "+ Quero ir"). Mostra também as viagens que vocês fazem juntos. Quando os amigos não
  veem as suas, um atalho "Mostrar para amigos" (com confirmação). O padrão continua privado (LGPD).

## D-053 — O dia tem ritmo, refeições e estilo "Praia e descanso"
- **Por quê:** dias com 1 ou 2 lugares; muito roteiro cultural para quem não quer. Pesquisa: no Brasil, sol e
  praia são 44,6% das viagens de lazer e cultura/gastronomia 24,4% (PNAD Contínua Turismo 2024, IBGE/MTur);
  estudos de segmentação apontam "fugir e descansar" como um dos grupos principais.
- **Dia:** passeios intercalados com almoço (12h30) e jantar (19h30). Tranquilo: 2 passeios; equilibrado: 4;
  intenso: 4 e a noite. Chegada: fim de tarde e jantar; partida: manhã. Refeição não precisa "combinar com o
  estilo" (todo mundo come), só respeita dieta e o que a pessoa evita. Horários vão para o item (editáveis).
- **Estilo novo "Praia e descanso"** (praia sobe muito); relaxante e equilibrado também favorecem praia.
- **Evitar "Museus e programas culturais"** tira cultura do roteiro.
- **Fama só ajuda o que combina:** museu famoso não entra no roteiro de quem quer praia.

## D-054 — Hotel e café da manhã
- "Já sei onde vou ficar": acha a hospedagem na base da cidade (OpenStreetMap) e guarda a localização, sem
  preço (não soma no custo; o custo pede o valor em Dinheiro). Com hotel, o roteiro começa cada dia perto dele.
- "Café da manhã incluso? Sim/Não". Quando não for "sim", o roteiro sugere até 2 cafés a até 1,5 km do hotel
  (sem hotel, da primeira parada), com "Pôr às 8h30".

## D-055 — Quem vê a viagem
- No topo da viagem: "Só o grupo", "Amigos" ou "Todos". "Todos" = qualquer pessoa com conta vê a viagem e o
  roteiro; hospedagem, gastos, histórico e participantes continuam só para o grupo e amigos (onde a pessoa dorme
  não fica público). Viagens públicas de quem não é amigo aparecem só no perfil da pessoa.

## D-056 — iPhone pela web (PWA)
- App nativo de iPhone exige Mac com Xcode e conta Apple Developer (US$ 99/ano, ~R$ 575): passa do orçamento
  de R$ 500. Caminho grátis: a versão web no GitHub Pages (workflow "Web (iPhone)"), que no Safari vira app em
  "Compartilhar → Adicionar à Tela de Início" (manifesto, ícone e tela cheia). Limites: sem App Store, e
  notificações só em iOS 16.4+ depois de instalado. GitHub Pages grátis só com repositório público.

## D-057 — Fotos por localização (Wikimedia Commons)
- **Por quê:** só ~6% dos lugares tinham foto (Recife 21 de 926; Ipojuca 0 de 78).
- **Como:** para cada lugar sem foto, procura no Commons imagens tiradas perto das coordenadas. Pontos
  turísticos, praias, parques e museus aceitam foto que cite o nome do lugar ou uma bem perto (praia até
  250 m, parque 120 m, demais 40 m). Restaurantes, bares, cafés e hotéis só com o nome do lugar no arquivo.
  Nunca mapa, logo, bandeira ou placa. Só CC0, CC BY, CC BY-SA e domínio público; crédito pelo link da página.
- **Proteção:** a coleta do OpenStreetMap não apaga a foto achada (gatilho no banco); se o OSM trouxer foto
  própria, ela passa a valer.
- **Limite honesto:** restaurantes e lojas quase nunca têm foto livre; para eles, fotos de quem foi ou Google
  (pago, com teto mensal) quando a fundadora decidir.
- Workflow "Fotos por localização" (fotos-commons.yml): todo dia até 1.000 fotos novas, região por região (Nordeste primeiro, depois Sudeste, Sul, Centro-Oeste e Norte), turísticos mais conhecidos antes do resto; à mão por cidade. Começou por Pernambuco. Uma tarefa diária do agente confere a qualidade, cobre os estados atrasados e para quando a meta for atingida.
- **Revisão (19/11):** na 1ª rodada, só ~1/3 das fotos "tiradas perto" eram do lugar certo (ex.: roedor na
  "Praia do Bode"). Agora toda foto precisa citar o nome do lugar no arquivo; as que não citam foram apagadas
  e esses lugares voltam para a busca com a regra nova.

## D-058 — Polos turísticos como destinos próprios
- **Por quê:** a coleta busca num raio a partir do centro do município. Porto de Galinhas fica a ~12 km do
  centro de Ipojuca, Praia do Forte a ~30 km do de Mata de São João: esses lugares quase não tinham
  restaurantes, praias e pousadas. E as pessoas procuram "Porto de Galinhas", não "Ipojuca".
- **Como:** lista "polos" em `tools/dados/destinos-turisticos.json` (nome, município, UF, coordenada, raio,
  tipos, artigo da Wikipédia). Viram destinos `br-<ibge do município>-<nome>`, com a coordenada conferida pela
  Wikipédia na carga. Começou com 21 polos do Nordeste (Porto de Galinhas, Carneiros, Francês, Praia do Forte,
  Imbassaí, Morro de São Paulo, Boipeba, Barra Grande, Arraial d'Ajuda, Trancoso, Caraíva, Vale do Capão,
  Canoa Quebrada, Cumbuco, Morro Branco, Porto das Dunas, Pipa, Genipabu, Jacumã, Atins, Barra Grande do Piauí).
- Modo "novos" no workflow Lugares: carrega os destinos e coleta as cidades pedidas numa só execução.

## D-059 — Fotos da viagem (álbum do grupo)
- **Por quê:** a fundadora não conseguia postar fotos de uma viagem já feita (só havia o envio escondido na
  página de cada lugar).
- **Como:** "Fotos da viagem" no topo da viagem, quando ela começa: participantes postam várias fotos e vídeos
  de uma vez (até 20 por vez, 60 por dia; vídeo até 20 s), com lugar e legenda opcionais. Quem vê: grupo e
  amigos que podem ver a viagem; **não fica público** nem em viagem pública (rostos e onde a pessoa esteve).
  Sem moderação. Opção "mostrar também na página do lugar": aí vai para a moderação, com a declaração de que a
  foto é da pessoa e não mostra rostos de outros.
- Arquivos em balde privado `fotos-viagem` (<user>/<viagem>_<id>); a exclusão da conta apaga; a exportação
  de dados inclui o álbum. O dono da viagem pode tirar uma foto do álbum.

## D-060 — Registrar viagem que já fiz
- **Por quê:** a fundadora quer postar fotos de viagens feitas antes do app (sem roteiro planejado nele).
- **Como:** em Viagens, "Registrar viagem que já fiz": destino, mês, ano, noites e pessoas. Cria a viagem já
  encerrada, sem roteiro nem custos, e abre direto nas Fotos da viagem. Nela, só as abas Lugares (os lugares
  visitados, que a pessoa pode acrescentar e avaliar), Mapa e Quem foi. Aparece no perfil em "Já foi" para os
  amigos, se ela escolher mostrar.

## D-061 — Registrar onde fui (restaurantes, passeios, hotéis)
- Na viagem que já começou ou foi registrada: "Onde você foi?" busca pelo nome qualquer lugar da cidade
  (restaurante, ponto turístico, hotel...). "Fui aqui" põe o lugar na viagem como feito (hotel vira a
  hospedagem, sem preço) e abre a avaliação: estrelas, comentário, acessibilidade e quanto gastou.
- O hotel aparece no "Como foi?" com "Avaliar". Perfil ganhou "Minhas avaliações", por cidade.
- Limite honesto: só acha lugares que estão na base (OpenStreetMap). Lugar que falta ainda não pode ser criado
  pela pessoa.

## D-062 — Navegação mais clara (voltar e botões de ir)
- **Por quê:** a fundadora achou botões de voltar mal formatados e botões de "ir" pouco claros.
- **Voltar:** era só uma seta "←" (sem texto, num quadrado branco sobre a foto, sumindo em Curiosidades, e
  em Descobrir virava um link pequeno no canto direito). Agora é uma pílula com ícone e o nome da tela de
  destino ("Perfil", "Viagens", "Todas as cidades"); sobre foto, escura e translúcida. No modo de comparação
  com o design continua a seta (o teste visual não muda).
- **"↗"** ficou só em links que saem do app (Google Maps, site, eventos). Botões internos ("Nova viagem",
  "Planejar viagem", "Criar conta", "Continuar") sem a seta, que dava a ideia de sair do app. Desvio consciente
  do design (lá a seta enfeita botões principais).
- **Página do lugar:** "Ver no mapa" virou "Como chegar" (abre a rota no Google Maps); "+ Quero ir" virou
  "+ Salvar"/"Salvo" (a lista continua se chamando "Quero ir").

## D-063 — "Onde seus amigos estiveram" e fotos de perfil visíveis
- **Fotos de perfil:** estavam num balde privado em que cada um só lia a própria; as outras pessoas viam só a
  inicial. Agora quem tem conta vê a foto dos outros (para reconhecer amigos na busca, nas listas, no perfil e
  nos cartões). Sem conta, ninguém vê. Componente `ui/avatar.tsx`.
- **Início, para quem tem conta:** faixa "Onde seus amigos estiveram", só com o que tem foto: fotos do álbum de
  viagens dos amigos que a pessoa pode ver e fotos aprovadas que os amigos mandaram para a página de um lugar
  (com as estrelas da avaliação deles, se houver). Toque abre a viagem (só para ver) ou o lugar. Sem fotos de
  amigos, a faixa não aparece.
- **Para a faixa não nascer vazia:** "Registrar viagem que já fiz" pergunta "Quem vê as fotos" já em "Meus
  amigos" (dá para trocar para "Só eu"); no álbum de viagem privada aparece "Seus amigos não veem esta viagem ·
  Mostrar para amigos".

## D-064 — Aulas de idioma: sem link para a busca do YouTube
- O app já tem a escolha automática de aulas específicas (função `aulas`, YouTube Data API v3, cache de 14 dias),
  mas ela depende do segredo `YOUTUBE_API_KEY`, que nunca foi configurado. Sem ele, o app mandava para a barra de
  pesquisa do YouTube, o que a fundadora reprovou. Agora, sem chave, a tela mostra o plano por temas e "Elas
  aparecem aqui em breve"; com a chave, aparecem os vídeos escolhidos, com miniatura, duração e canal.
- Custo da chave: zero dentro da cota gratuita (10.000 unidades/dia; cada busca gasta 100; 5 idiomas × 8 temas a
  cada 14 dias).

## D-065 — Dividir os gastos do grupo
- **Por quê:** pesquisa de concorrentes: o TripIt é visto como app para viajar sozinho e "dividir gastos do
  grupo" aparece como desejo recorrente; o Bo Vair já tem viagem em grupo e anotação de gastos.
- **Como:** em Dinheiro → Na viagem, com 2+ participantes: "Quem pagou" (padrão: eu) e "Dividir entre" (padrão:
  todos). Bloco "Quem deve a quem" com o mínimo de transferências, na moeda de referência da viagem (gasto em
  outra moeda entra pelo valor convertido; sem conversão, fica fora e o app avisa). Centavos inteiros; o centavo
  que sobra vai, em ordem fixa, para os primeiros. `lib/divisao.ts` com testes.

## D-066 — Amigos veem o roteiro, não o dinheiro nem o hotel
- Em viagem compartilhada com amigos (ou pública), amigos veem roteiro, mapa e álbum. Gastos, orçamento
  informado, economias, hospedagem (onde a pessoa dorme), tarefas e histórico: só participantes (políticas
  restritivas no banco). Na tela, quem só olha não vê o quadro de custo nem as abas Etapas/Hospedagem/Dinheiro.
- Orçamento, valor guardado e situação do passaporte também protegidos: amigos leem só um resumo (destino, datas,
  pessoas) pela função `viagens_visiveis`.

## D-067 — Viagem sem internet
- **Por quê:** no exterior muita gente fica sem dados móveis; antes, sem conexão a lista de viagens ficava
  vazia e a viagem não abria.
- **Como:** a última versão de cada viagem de que a pessoa participa (com os lugares do roteiro) fica guardada
  no aparelho (até 5). Sem internet, "Suas viagens" mostra as guardadas e a viagem abre com o aviso "Sem
  internet. Você está vendo a versão salva <data>. Mudanças só com conexão." Viagens de amigos que a pessoa só
  olha não são guardadas. Ao sair da conta, as cópias são apagadas (dados pessoais no aparelho).
- **Limite:** vale para o app instalado (APK). A versão web para iPhone ainda precisa de internet para abrir o
  app; a viagem guardada aparece depois que ele abre.

## D-068 — App mais leve na abertura
- Telas grandes ou de uso ocasional (viagem, descobrir, lugar, curiosidades, montar, idioma, amigos, as telas
  geradas do design e as de desenvolvimento) carregam sob demanda (`React.lazy`). Arquivo principal: de
  1,5 MB / 334 KB compactado para 481 KB / 144 KB (−57%). Início, Viagens e as telas de entrada continuam no
  arquivo principal para abrir na hora.

## D-069 — Pedir foto logo depois da avaliação
- Fotos são o que mais falta (lugares sem foto, faixa "Onde seus amigos estiveram" depende delas). Ao publicar
  uma avaliação aparece "Tem uma foto daqui? Mandar foto", que abre o envio (com as mesmas regras e moderação).

## D-070 — Viagem que já fiz: motivo, "Todos", lugar livre, bairros e apagar viagem
- Pedido da fundadora: dizer que foi para um evento (REC'n'Play), mostrar para qualquer pessoa e registrar o
  Bairro do Recife, que não aparecia.
- "Por que foi?" (Passeio, Evento, Trabalho, Família, Estudo, Outro) e "Qual evento?". Aparece no topo da viagem
  e no perfil ("Evento: REC'n'Play"). Passeio é o padrão e não aparece.
- "Quem vê" ganhou "Todos": quem tem conta vê roteiro e fotos (álbum também). Hotel e gastos continuam só do grupo.
- Lugar que não está na base: "Registrar \"nome\"" guarda um item livre (`trip_items.nome_livre`, até 80 letras).
- Busca também pelo bairro do lugar. A coleta passa a trazer bairros com verbete na Wikidata (tipo "bairro"):
  aparecem na busca e no Descobrir, mas ficam fora do roteiro automático.
- Não havia como apagar uma viagem. O dono agora vê "Apagar viagem" (com confirmação) na aba Grupo ou em Lugares.
  Os arquivos de fotos do dono são apagados; os de outras pessoas ficam na pasta delas, invisíveis, e saem quando
  elas excluem a conta.

## D-071 — Feed "Viagens da galera"
- Pedido da fundadora: um feed de viagens das pessoas. Fora do design original (tela nova, `/viagens/galera`).
- Entra: viagens de amigos (Amigos ou Todos) e de qualquer pessoa que marcou Todos. Ficam fora as minhas e as
  viagens em que participo. Ordem: atividade mais recente (última foto do álbum ou criação).
- Sempre com foto: a mais recente do álbum; sem álbum, a foto de um lugar do roteiro. Sem foto, não entra.
- Cartão: pessoa (abre o perfil), período, destino, motivo/evento, fotos e lugares. Toque abre roteiro e álbum,
  sem hotel nem gastos.
- Início ganhou a faixa "Viagens da galera" (8 cartões e "Ver todas"), só para quem tem conta.
- Segurança: "Denunciar foto" no cartão; foto com 2 denúncias sai da capa automaticamente. Ainda falta mostrar
  essas denúncias na tela de Moderação (hoje ela trata fotos de lugares e avaliações).
- Sem conta: não vê o feed (pede para entrar). Página aberta na internet fica para depois.

## D-072 — Avaliações, fotos de quem foi e viagem registrada (pedidos de 19/11)
- Foto de lugar enviada por usuário aparece na hora. Com 2 denúncias sai do ar e volta para a Moderação.
  (Antes toda foto esperava aprovação.) Risco aceito: uma foto ruim fica no ar até ser denunciada.
- Avaliação: pergunta "Tem Wi-Fi livre?" (Sim/Não), campo de comentário cresce com o texto e aceita até
  3 fotos ou vídeos, com a declaração de que são da pessoa e podem aparecer na página do lugar. Apagar a
  avaliação apaga as mídias. Visual refeito: resumo em cartão, fatos em pílulas, cada avaliação em cartão.
- Viagem: "Como foi?" mostra a nota e "Editar" nos lugares já avaliados, não pede de novo.
- Viagem registrada: mapa sem dias, com todos os lugares onde a pessoa esteve; aba "Quem foi" só aparece
  se foi mais de uma pessoa.
- Voltar para a viagem abre na hora com a cópia do aparelho e atualiza em seguida (antes: "Carregando...").
- Fotos automáticas: a busca diária começa pelos lugares onde alguém disse que foi (roteiro, viagem
  registrada, avaliação), tenta de novo a cada 7 dias e também procura pelo nome do lugar no Commons
  (só vale arquivo com coordenada a até 2 km e nome que cite o lugar).

## D-073 — "Denunciar" em toda foto de usuário
- Revisão do D-072: com foto publicada na hora, faltava como denunciar. Agora há "Denunciar" nas fotos da
  página do lugar, nas fotos das avaliações, no álbum da viagem e no feed.
- Foto de lugar com 2 denúncias sai do ar e volta para a Moderação (Aprovar/Recusar).
- Foto de álbum com 2 denúncias some para todos, menos para quem postou; a Moderação decide Apagar ou Manter.
- Ainda não: perguntar Wi-Fi em lugar registrado só pelo nome (sem ficha na base).

## D-074 — Fotos maiores no Início
- Pedido da fundadora. Destaques: 88% da tela (até 400 px). Cartões de "No Brasil", "Lá fora" e "Lugares
  curiosos": 200 px, formato retrato (4:5). Faixas de amigos e "Viagens da galera": 260 px. Cartão do
  Descobrir: 200 px de altura. Cartões alinhados pelo topo.

## D-075 — Fotos do Início de ponta a ponta
- Pedido da fundadora ("o principal para gerar desejo"). Todas as faixas de foto do Início ocupam a largura
  total da tela, uma foto por vez, deslizando para o lado. Nome e detalhes ficam sobre a foto, com sombra.
- Contador "1/10" no canto mostra que há mais fotos (sem a ponta do próximo cartão aparecendo).
- Destaques 4:5; demais faixas 1:1; cartão do Descobrir 260 px de altura, também de ponta a ponta.
- A faixa de destaques reinicia no primeiro quando os favoritos carregam (antes parava no meio).

## D-076 — Visual moderno no padrão Material 3 (Google), com a cara do Bo Vair
- Pedido da fundadora: "como se uma empresa do Google tivesse feito, simples para qualquer pessoa", mantendo a
  autenticidade. Mantidos: cores (marinho, azul, amarelo, papel), fontes (Lexend Exa e Open Sans), títulos com
  ponto final, postais e selos do Descobrir.
- Mudou (só no app; a comparação com o design original segue igual):
  - Barra de abas com ícone e nome, e pílula amarela na aba ativa (antes: só texto e um traço).
  - Botões com fundo em formato pílula; cartões e painéis com 16 px de canto.
  - Campos preenchidos (fundo suave, cantos de 12 px, contorno azul no foco), no lugar de linha embaixo e caixas
    com borda preta.
  - Resposta ao toque em todo botão (escurece e encolhe 2%).
  - Perfil: foto redonda, linhas de lista com 56 px e seta maior.
  - Descobrir: lugar sem foto vira cartão compacto (antes: papel pautado grande e vazio, parecia quebrado);
    selo com imagem quebrada mostra a letra.
- Acessibilidade conferida (0 problemas no teste automático).

## D-077 — O bolso no centro: quanto custa, quando dá para ir e "Guardei dinheiro"
- Crítica da fundadora: o app pedia "quanto quer gastar" sem dizer quanto custa, não mostrava em quanto tempo
  dá para viajar e não pedia para registrar o que foi guardado. A proposta (viajar pelo bolso) não aparecia.
- Nova viagem, em 3 blocos: destino e datas → "Quanto custa?" → "Quando você consegue ir?".
  - Custo por partes, com atalho para pesquisar o preço: passagem por pessoa ("Pesquisar voos"), hospedagem por
    noite ("Pesquisar hotéis") e dia a dia por pessoa. O app soma e mostra "Para viajar com tranquilidade" =
    soma + 10% para imprevistos (a mesma reserva da meta da viagem). "Já sei o valor total" continua possível.
  - Não inventamos um "valor mínimo": para o Brasil ainda não há fonte de preço de passagem e hotel. Quando as
    chaves de Travelpayouts e LiteAPI existirem (checklist 4.2/5.2), o app preenche sozinho.
  - "Já guardei" e "Consigo guardar por mês" saíram do "Mais detalhes" e geram na hora a previsão: frase curta
    ("Você junta tudo em abr de 2027") + gráfico (linha do que terá guardado, meta tracejada, data da viagem;
    tocar mostra o valor do mês). Se não fecha, diz quanto guardar por mês e oferece "Viajar em <mês>".
  - As partes informadas viram gastos da viagem (selo "informado por você").
- Viagem (Etapas): no topo, o bolso com a mesma previsão, botão "Guardei dinheiro" à vista e lembrete
  "Guardou algo para a viagem este mês?" quando passa 30 dias sem registro. O gráfico também está em Dinheiro.
- "Registrar viagem que já fiz" virou botão de verdade (52 px, com ícone), não um link azul solto.
- Previsão sem juros nem inflação, dito na tela.

## D-078 — "Especial" só o que é de fato diferente; opção "fugir do comum"
- Teste da fundadora (orçamento ilimitado): o nível Conforto destacava em Recife massa expressa, Outback, loja de
  peixes ("aquário") e clube de sócios ("parque aquático"). O mapa não tem preço nem qualidade; o app adivinhava
  pelo tipo e pela cozinha.
- Nova regra do sinal "especial": hotel 4+ estrelas, lugar curioso, ou programa/restaurante reconhecido (verbete
  na Wikipédia). Só o tipo não basta. Redes e franquias (lista pelo nome) e "expresso/lanchonete" contam como
  comuns.
- Nova preferência no "Meu jeito de viajar": "Quero experiências diferentes, fora do comum". Com ela (e, mais
  fraco, no nível Conforto) o curioso e o muito reconhecido sobem, o comum cai, e os curiosos da cidade entram
  na lista de candidatos. Motivo mostrado: "experiência diferente".
- Limite real: em Recife a base ainda não tem curiosos, restaurantes reconhecidos nem hotéis com estrelas, e 690
  lugares do Brasil (Paço do Frevo, Cais do Sertão…) estavam sem fama calculada. Busca de fama disparada; o
  roteiro "diferente" melhora conforme os dados chegam.

## D-079 — Fugir do comum em escala: orçamento + perfil
- Pedido da fundadora: quanto menos econômico, mais o roteiro foge do comum e do barato; e não só pelo
  orçamento, também pelo perfil do viajante.
- Intensidade de 0 a 5 = nível (Econômico 0, Intermediário 1, Conforto 2) + "experiências diferentes" (+2) +
  "menos turísticos" (+1) − "gosto de programas grátis" (−1).
- Com intensidade maior: especial sobe (×1,2 por ponto), curioso sobe, reconhecido sobe (exceto para quem quer
  menos turístico), comum cai (×1,5 por ponto) e grátis pouco conhecido cai (×0,8 por ponto).
- O perfil direciona: o que combina com o estilo e os gostos da pessoa recebe o peso inteiro (×1,5); o resto,
  menos (×0,6). Ex.: gastronômico no Conforto ganha restaurantes especiais; cultural ganha museus e curiosos.
- Intermediário também passa a buscar os curiosos da cidade. Textos das opções de orçamento atualizados.

## D-080 — Experiências pesquisadas pelo Bo Vair (e o princípio "difícil de copiar")
- **Princípio de produto (pedido da fundadora):** tudo o que exige pesquisa e é difícil de copiar deve estar no
  app. É o que faz alguém preferir o Bo Vair a pesquisar no Google.
- Nova camada "Experiências": coisas para fazer, não só lugares (catamarã pelos rios, jangada às piscinas
  naturais, ateliê Brennand). Cada uma com site oficial quando existe e preço só com fonte, link e data
  ("De onde vem o preço"); sem fonte, "Preço: confirme no local".
- Onde aparece: Descobrir da cidade e roteiro da viagem ("Experiências para esta viagem"), incluindo bate-voltas
  até 80 km. Ordem pelo jeito de viajar e pelo orçamento (econômico vê o grátis primeiro; conforto e quem quer
  fugir do comum veem primeiro o diferente que combina com o estilo). No roteiro automático, o lugar de uma
  experiência ganha preferência ("experiência recomendada").
- O conteúdo fica só no banco (tabela `experiencias`), nunca no repositório público. Começo: 12 em Pernambuco
  (Recife, Olinda, Porto de Galinhas, Carneiros). A tarefa diária pesquisa 6 a 10 por dia, polo a polo do Nordeste,
  e revisa 3 antigas por dia.

## D-081 — Início: fotos grandes, mas com a ponta da próxima à vista (desfaz D-075)
- A fundadora viu no celular e reprovou as fotos de ponta a ponta: uma foto por tela obriga a rolar muito e
  esconde o que existe. Volta o carrossel com a ponta do próximo cartão (sem contador).
- Tamanhos: destaques 80% da largura (até 360 px), quadrados; demais faixas 58% (até 260 px), retrato 3:4;
  cantos de 16 px; nome sobre a foto. Ainda maiores que o original (148 px).
- Corrigido: no Android, o conteúdo aparecia por baixo da barra de abas, na faixa dos botões do sistema
  (o selo "Seu favorito"). A barra agora pinta o fundo abaixo dela.

## D-082 — Fotos no perfil, "Minhas fotos" e carrossel no feed
- Perfil de outra pessoa: seção "Fotos" (grade 3 por linha, 9 e "Ver todas") com as fotos dos álbuns das viagens
  que eu posso ver e as fotos de lugares publicadas. Respeita o "Quem vê" de cada viagem; foto com 2+ denúncias
  não aparece para os outros. Tocar abre a foto com "Ver a viagem" ou "Ver o lugar".
- Perfil → "Minhas fotos": tudo o que eu postei, num lugar só.
- Feed "Viagens da galera": até 5 fotos do álbum deslizam no próprio cartão, com pontinhos.
- Funções no banco: fotos_da_pessoa e fotos_das_viagens (security definer, mesmas regras de visibilidade).

## D-083 — Verificação minuciosa (19/11): comida típica e vegetariano
- Achado no teste "comida": para quem é vegetariano e adora japonesa, o jantar virou um lugar de "comida típica"
  sem opção sem carne (efeito colateral do D-078). Regra: "comida típica do lugar" só soma para vegetariano/vegano
  se o lugar indicar opção sem carne ou for de cozinha que a dieta favorece. Teste unitário novo.
- Teste de ataque ampliado com 16 tentativas contra o que foi criado hoje (feed, fotos no perfil, fotos por
  viagem, experiências, mídia de avaliação, moderação): todas bloqueadas.

## D-084 — Busca e filtros de verdade (lugares e cidades)
- Pedido da fundadora: faltava pesquisar e filtrar (tipos de restaurante, cidades, estados). Já existia busca por
  nome e filtro por categoria e preço, mas escondidos atrás do link "Lista e filtros".
- Descobrir da cidade: barra de busca grande com lupa ("Restaurante, praia, museu em…"), botão "Filtros" com
  contador e categorias sempre à vista. Painel de filtros: Faixa (Especial, Em conta, Grátis, Nota 4 ou mais),
  Cozinha (17 tipos), Dieta (vegetariano, vegano, sem glúten, pelo que o lugar informa no mapa) e Preço.
  Sem resultado: "Buscar em tudo" ou "Limpar filtros".
- Faixa dos restaurantes, sem inventar preço: Especial = reconhecido/curioso/4+ estrelas ou nota média 4,5+ com 3+
  avaliações. Em conta = preço informado até R$ 50, lanchonete/café/padaria/sorveteria, comida do dia a dia
  (regional, prato feito, self-service, pastel, tapioca, açaí…) ou rede de lanche barata. Redes de preço médio/alto
  (Outback, Madero, Coco Bambu…) não são "em conta". Sem dados suficientes: sem selo. O selo aparece na lista.
- Descobrir sem cidade: "Explorar cidades" por nome, estado (27 UFs; digitar "Bahia" filtra o estado) e tipo
  (Praia, Natureza, Histórica, Cultural, Gastronomia, Aventura, Campo, Diversão).
- Verificação: "Minhas fotos" ganhou "Apagar" (LGPD); o teste de fotos agora apaga o que posta (duas fotos de
  teste tinham ficado públicas e foram retiradas). Fundo provisório dos destaques do Início em azul-marinho
  (texto branco legível enquanto a foto carrega).

## D-085 — Análise completa (parte técnica): fuso horário, concorrência, monitoria de erros
- Fuso: 13 lugares calculavam "hoje" em UTC; no Brasil, das 21h à meia-noite o app achava que já era amanhã
  ("Faltam X dias" errado, viagem "começando" um dia antes, registro de viagem recusando data válida). Agora tudo
  usa hojeLocal() (lib/datas.ts), com teste.
- Concorrência (tools/seguranca/concorrencia.mjs, requisições simultâneas reais, contas de teste): 20 depósitos
  simultâneos sem perda; edição simultânea da mesma viagem consistente (última gravação vale); 12 itens em
  paralelo; 8 avaliações simultâneas = 1; convites repetidos = 1 linha; limite diário de fotos respeitado com
  30 envios ao mesmo tempo; carga leve (150 req., 25 simultâneas): p50 ~200 ms, p95 ~470 ms, 0 erros.
- Amizade: pedido cruzado (A→B e B→A) podia gerar duas linhas. Índice único por par e o app aceita o pedido
  que já existe.
- Monitoria de erros sem serviço externo: tabela erros_app (sem dados pessoais; e-mail, números e links trocados
  por marcadores; até 5 por sessão; teto de 2.000/hora), captura de erros não tratados e tela "Algo deu errado"
  com "Tentar de novo" (antes, erro na tela = tela branca). A rotina diária passa a conferir os erros.
- Limpeza: arquivos de teste que tinham ido para o repositório (offline.png, undefined/) removidos.

## D-086 — Análise completa (parte de produto, mercado e custos)
- Documento: `docs/ANALISE_COMPLETA_2026-11.md` (mercado com fontes, serviços grátis conferidos, segurança,
  concorrência, Brasil e exterior, o que depende de quem).
- Ajuda reescrita com as 12 perguntas atuais. O app citava um Instagram "@bovair.app" como contato sem
  confirmação de que é da empresa: retirado até a fundadora confirmar (checklist 1.5). O aviso de privacidade
  diz que o contato será publicado antes do lançamento.
- Rotina diária passa a conferir a tabela de erros do app.
- Índice para o feed de viagens (só viagens visíveis).
- Nenhum serviço externo novo: o registro de erros próprio cobre a fase de teste sem custo e sem fornecedor.

## D-087 — Compartilhar o roteiro
- Botão "Compartilhar" no roteiro: manda o roteiro inteiro em texto (dias, horários e lugares) pelo WhatsApp ou
  outro app; no navegador, copia. Sem hotel nem gastos. Nos concorrentes, exportar costuma ser pago (PDF no
  Wanderlog Pro).

## D-088 — Fotos pelo nome (a busca por localização esgotou)
- A busca por localização no Commons já tentou todos os turísticos (19 a 21/11) e parou de achar fotos novas.
- Nova busca "Fotos livres": primeiro pelo nome do lugar na Commons (arquivo a até 3 km e que cite o lugar); depois
  no Openverse (inclui Flickr), exigindo o lugar no título e a cidade no título ou nas etiquetas. Só licença livre;
  autor e licença aparecem na foto (`foto_credito`).
- Pracinhas e parquinhos de bairro (tipo "park" sem fama) saem da conta: eram 7.760 dos 13.875 "turísticos".
- O Openverse é instável (erros 500/504): ao falhar muito, a rodada segue só com a Commons.

## D-089 — Quem foi pode cadastrar o restaurante
- No Descobrir (restaurantes, bares, cafés ou busca): "Não achou onde comeu? Cadastre aqui". Nome, tipo e ponto no
  mapa; depois abre a ficha com a avaliação. Só restaurante, bar e café; o ponto precisa estar na cidade.
- Mesmo nome a até ~150 m devolve o lugar existente. Limite de 10 por pessoa por dia. Desfazer em 24 h se ninguém
  avaliou nem pôs no roteiro. Quem cadastrou fica numa tabela privada (não aparece para outros).
- Base de todos os restaurantes: dados abertos do CNPJ (sem MEI, LGPD), já programado; falta o HF_TOKEN (5.4).

## D-090 — Rota pelas ruas no mapa do dia
- O mapa do dia desenha a rota pelas ruas (serviço gratuito de rotas do OpenStreetMap, sem chave): a pé até ~4 km
  em linha reta, de carro acima disso; mostra km e tempo. Se o serviço falhar, volta à linha tracejada.
- Botão "Abrir a rota no Google Maps" com as paradas do dia (até 10), para navegar de verdade. Sem custo.
- Lugares curiosos: eventos trágicos (atentados, desastres, massacres, batalhas) saem; memoriais ficam. A coleta
  aplica a mesma regra. O texto da ficha rola e os botões ficam sempre à vista. Vídeo da aula de idioma no topo.

## D-091 — Site e telas grandes
- Navegador sem conta: página de apresentação (#/site) com Entrar e Criar conta no topo; quem tem conta vai ao app.
- Computador (1100 px ou mais): abas viram menu lateral e o conteúdo fica numa coluna de até 820 px.
  Entre 700 e 1099 px (tablet): coluna de celular centralizada. Telas de conta ganham painel com foto ao lado.

## D-092 — Computador com barra no topo e "jogo de imagens" (10–11/12, pedido da fundadora)
- Computador (1100 px ou mais): o menu lateral do D-091 virou barra no topo; Início e Descobrir numa coluna de 1180 px.
- Início: faixa de boas-vindas com colagem de 3 fotos embutidas; "Para onde você quer ir?" em mosaico
  (1 destino grande e 4 menores). Fotos aproximam no mouse (computador) e o cartão afunda ao tocar (celular).
- Descobrir: no computador, um postal largo a cada 7; no celular, alturas alternadas (normal, alta, panorâmica).
- Celular: a fundadora aprovou em 11/12 sair do arquivo de design nesses pontos. O teste visual continua
  comparando o modo design (sem essas mudanças); `tools/e2e/computador.mjs` confere o mosaico e a colagem.

## D-093 — Foto ilustrativa para restaurantes, cafés e bares sem foto (11/12, pedido da fundadora)
- Só 0,6% dos restaurantes e ~1% de cafés e bares tinham foto; a lista era um quadrado com letra.
- Sem foto conferida, o lugar mostra a foto do tipo de comida ou bebida (pizza, sushi, café, moqueca…),
  escolhida pela cozinha; o tipo da loja vence (sorveteria, chocolateria, padaria, pub). Tipos comuns têm 2 fotos.
- Marcada "Foto ilustrativa" na foto grande (página do lugar e Descobrir); na miniatura, no texto alternativo.
- Nunca para praia, museu, hotel, parque ou atração: foto genérica ali enganaria.
- Fotos: Wikimedia Commons (Featured/Quality images, licença livre), escolhidas por `tools/dados/ilustrativas.mjs`
  (workflow "Fotos ilustrativas") e revisadas uma a uma; 45 fotos, 2,6 MB. Ordem da capa: foto livre do lugar,
  foto de quem foi, Google (se ligado), ilustrativa.

## D-094 — Descobrir em mosaico estilo Pinterest (11/12, pedido da fundadora)
- "Lugares para conhecer" (geral e por cidade) vira colunas de fotos com alturas diferentes:
  2 no celular, 3 no tablet, 4 no computador. Cada item vai para a coluna i % n (carregar mais não reembaralha).
- O postal vira "pin": foto com nome, crédito em etiqueta no canto, coração e "Na viagem"; "Combina" quando houver.
  Horário, Mapa e "Ver" saem do cartão (tocar na foto abre o lugar, onde está tudo). Dois toques ainda carimbam "Quero ir".
- Substitui a grade de 3 com postal largo (computador) e as alturas alternadas (celular) do D-092.

## D-095 — Viagem por dentro e perfil público no computador (13/12)
- A partir de 1100 px: capa da viagem larga (340 px, cantos arredondados), aba à esquerda e um resumo fixo
  à direita (quem vê e custo estimado). Perfil: capa larga, viagens em 2 colunas, convite lado a lado.
- Celular e o teste visual (modo-design) não mudam: o resumo volta para o lugar de sempre na mesma ordem.
- Completa o D-092 (ficavam de fora a viagem e o perfil).

## D-096 — "Suas viagens" em grade de fotos no computador (13/12)
- A partir de 1100 px: a próxima viagem (ou a que está acontecendo) ocupa 2x2 com foto grande; as outras viram
  cartões com foto 4:3 numa grade de 3. "Nova viagem" e "Registrar viagem que já fiz" lado a lado.
- Celular e teste visual sem mudança (lista de sempre).

## D-097 — "Fique perto do seu roteiro" na aba Hospedagem (24/12)
- Sem hospedagem escolhida, a aba mostra até 6 hospedagens da base da cidade (OpenStreetMap) mais perto do meio
  dos lugares do roteiro (sem roteiro: do centro), com tipo, estrelas oficiais quando houver e distância em linha reta.
- "Vou ficar aqui" grava como "informado por você" (mesmo caminho do "Já sei onde vou ficar").
- Sem preço (a base não tem) e sem motel/camping. Foto só quando o lugar tem; sem foto, a inicial.
- Não fiz "bairros com foto e faixa de preço": o banco não tem bairros nem preço de hospedagem, seria inventar.

## D-098 — Branco como cor principal, foto certa na avaliação e telas que entram suaves (25/12)
- Pedido da fundadora: fundo branco em todo o app (sai o bege), cartões em cinza quase branco (saem as caixas azuladas).
  Feito por variáveis fora do modo-design: o teste visual contra o design continua igual. Tema escuro sem mudança.
- Avaliação: logo depois das estrelas vem a foto, com o nome certo: "foto do prato" (restaurante, café, bar),
  "foto do hotel" (hospedagem), "foto do lugar" (resto). Foto de restaurante grava como tipo "prato".
  Depois vem o comentário; o gasto vem em seguida. Continua: até 3 fotos ou vídeos, confirmação de autoria e moderação.
- Hotel escolhido na viagem (informado por você) ganha "Avaliar e mandar foto do hotel", que abre a página do lugar
  já com a avaliação aberta (#/lugar/ID?avaliar=1).
- Cada tela entra com um esmaecer de 220 ms (só opacidade, para não soltar as barras fixas); respeita "reduzir movimento".
- Próximo passo proposto: fonte Inter e botões azuis no app (como no Figma "Bo Vair — Telas do app"), tela por tela.

## D-099 — Visual limpo: uma fonte, azul só na ação, fotos na frente (25/12)
- Fonte única Inter no app (Lexend Exa e Open Sans ficam só no modo-design, para o teste visual). Texto quase preto.
- Botão principal azul com texto branco (era amarelo). Etiquetas amarelas viram cinza; texto amarelo sobre foto vira branco.
  Menu de baixo: aba ativa em azul, sem pílula colorida. Sai o rótulo azul que repetia o nome da aba sobre o título.
- Início com conta: título "Para onde agora?"; um aviso só, numa linha sem caixa (o mais importante: convite, pedido de
  amizade, jeito de viajar, @). Próxima viagem e "Como foi...?" viram cartões de foto grande com texto embaixo.
  O carrossel de destinos anda sozinho a cada 5 s e para 12 s quando a pessoa mexe. Fotos com zoom lento.
  Tudo respeita "reduzir movimento".
- Falta: Descobrir (selos coloridos e cartões sem foto) e telas internas da viagem.

## D-100 — Sem pensar para apertar: uma ação clara por tela (25/12)
Pedido da fundadora: "o app deve dispensar a necessidade da pessoa de pensar muito pra apertar nos botões";
"olha quantos botões tem nessa tela... eu nem sei pra onde olhar".
- Descobrir: título, uma busca só ("Para onde você vai?") e as fotos. Saíram a fileira de cidades, o campo de estado,
  os tipos de cidade e os selos do mural geral; os filtros aparecem só depois de tocar na busca.
  No mural geral entra só lugar com foto. Embaixo de cada foto, só o coração (tocar na foto abre o lugar);
  "No roteiro" aparece só quando a pessoa veio da viagem escolher lugares. Sem verso do postal, carimbo de selo, Mapa e "Ver".
- Lugar: dois botões lado a lado, Avaliar (azul, foco do app) e Salvar; "Como chegar" vira link. Sai "Ninguém informou
  o gasto" (sem dado não mostra nada) e a caixa com borda de planejar. Planejar fica cinza, salvo quando a pessoa veio da viagem.
- Viagens: cada viagem é uma foto com nome, data e contagem. Saíram "Inclui...", "experiências que só existem lá",
  a etiqueta de próximo passo e a barra; tudo isso continua dentro da viagem. "Registrar viagem que já fiz" vira link.
- Regra: um botão azul por tela; o resto em cinza ou link.
- Restante (mesmo dia): Viagem sem caixas escuras (custo numa linha clara; "Faltam X dias" sem caixa; "Só o grupo vê"
  em cinza). Cidade: sem rótulo repetido e sem caixa escura, botão azul "Montar meu roteiro"; categorias sem contagem e
  só as que têm lugar, numa fileira que desliza também no computador. Perfil: some a descrição fixa de cada item
  (fica só o que muda). Experiências sem a frase "Pesquisadas por nós".

## D-101 — Site: fotos que trocam no topo e vídeo real no convite final (25/12/2026)
- Topo: três fotos que trocam sozinhas entre os destinos com foto guardada no app, sem repetir.
- Recursos com foto grande e blocos que aparecem ao rolar.
- "Para onde você quer ir?": vídeo real de peixes e anta em rio de água cristalina (Pexels, licença grátis para uso
  comercial; escolhido pela fundadora). 1280×960, 60 quadros/s, 8,5 s em repetição com emenda suave, sem som, carrega só quando aparece na tela,
  foto parada com "reduzir movimento". Não dizemos o nome do lugar, porque a página do vídeo não confirma onde foi filmado.

## D-102 — Ícone do app: azul com "bo" em branco (25/12/2026)
- Fundo azul da marca (#1F4FD8), "bo" em branco (Inter Display Bold). Aprovado pela fundadora.
- Vale para a tela de início do iPhone (apple-touch-icon), o Android (ícone adaptativo) e a aba do navegador.
- Descartadas: fundo branco com "bo vair" (ilegível pequeno) e foto do Rio (licença exige crédito; não serve como marca).

## D-103 — Criar conta limpa, como Instagram (26/12/2026)
- No app: só os campos (nome, e-mail, senha, data de nascimento), com o nome dentro de cada campo. "Mostrar" fica
  dentro do campo da senha e só aparece depois de digitar. Sem o selo "Conta grátis" e sem a frase do dinheiro.
- Aceite: em vez da caixinha, uma linha sob o botão ("Ao criar a conta, você aceita os Termos e a Política de
  Privacidade", com os dois links). Continuamos gravando os dois registros (termos e privacidade) com versão e data.
  É a prática comum (Instagram, Airbnb); a revisão do advogado antes do lançamento deve confirmar.
- "Novidades por e-mail" saiu do cadastro (consentimento grava "não"). Próximo passo: chave para ligar e desligar no
  Perfil, que a especificação já pede ("retirar tão fácil quanto dar").
- A tela 5.3 do design (modo de comparação) não mudou.

## D-104 — Novidades por e-mail: pergunta depois do cadastro e chave no Perfil (26/12/2026)
- O formulário de criar conta ficou limpo (D-103). A pergunta "Quer receber novidades por e-mail?" (Sim / Agora não)
  aparece uma vez no Início, depois do que é da viagem; some depois da resposta.
- Perfil → Privacidade ganhou a chave "Novidades por e-mail" para ligar e desligar quando quiser (LGPD: retirar tão
  fácil quanto dar). Cada mudança grava um registro novo em `consents` (finalidade, versão, data); vale o último.
- Nada é pré-marcado e o cadastro não grava mais um "não" que a pessoa não deu.

## D-105 — "Quem foi gastou": preço que os próprios viajantes alimentam (26/12/2026)
- Motivo: a pesquisa de concorrentes mostrou que o diferencial é dizer quanto a viagem custa de verdade; o banco não
  tinha nenhum preço de comida ou hotel. Os gastos anotados durante viagens reais viram a referência.
- Função `custo_de_quem_foi(destino)`: comida + transporte + passeios por pessoa por dia, em reais; devolve a faixa
  do meio (25% a 75%) e a mediana. Só aparece com 5 ou mais pessoas diferentes, últimos 12 meses, viagens com 2+ dias
  anotados; contas de teste fora. Nunca devolve gasto individual.
- Nova viagem: sob "Comida, passeios e transporte por dia" aparece "Quem foi a X gastou de R$ A a R$ B por dia",
  botão "Usar" (põe a mediana) e "Como calculamos" (Info). Sem dados, nada aparece.
- A avaliação de lugar já pergunta "Quanto gastou por pessoa?" e mostra o gasto típico do lugar.
- Passagem e hotel NÃO vêm dos usuários (preço muda todo dia): continuam dependendo de Travelpayouts e LiteAPI.
- Aviso de privacidade: nova linha (base legal: legítimo interesse — advogado confirma) e linha das novidades (D-104).

## D-106 — Preço de passagem real, com data, e link de comissão (25/12/2026)
- Fonte: Aviasales Data API (Travelpayouts), preços que outras pessoas buscaram nos últimos 2 a 7 dias. Grátis.
- Função de borda `voos`: recebe aeroporto de saída, destino (lat/lon), mês e noites; devolve o menor ida e volta
  (preferindo a duração da viagem, ±2 dias), a data em que foi visto e o link com o marcador 829396.
  Sem preço visto, nada aparece (nunca inventamos). Token no Vault; só a função lê (`segredo_travelpayouts`).
- Nova viagem: sob "Passagem" aparece "Visto por R$ X ida e volta em DD/MM", "Usar", "Ver voo" e ⓘ "De onde vem"
  (avisa que pode ter mudado e que o Bo Vair ganha comissão). Sem cidade de saída, um campo pede a cidade ali mesmo
  e a guarda no aparelho.
- Comprar dentro do Bo Vair: NÃO agora. Vender passagem exige receber o dinheiro do cliente, CNPJ, cadastro como
  agência e responder por cancelamentos (caso 123milhas/Hurb). O link para a agência mantém o risco com ela.

## D-107 — Voos para as datas da viagem e outras opções (25/12/2026)
- Pedido da fundadora: "se você quer sair tal dia, tem esse voo" e mostrar outras opções mais baratas.
- A função `voos` junta as duas listas grátis da Travelpayouts (v3 por mês e v2 últimos preços) e busca pela cidade
  (GRU/CGH/VCP viram SAO, mais opções). Devolve: o voo do dia exato (ida no dia, volta depois das noites), até 4
  opções saindo até 3 dias antes/depois (±1 noite) e, sem nada perto, o mais barato do mês.
- Tela: quadro "No seu dia" / "Perto do seu dia" / "Em fevereiro, a partir de", com Usar e Ver em cada voo,
  "Saindo DD/MM fica R$ X mais barato" quando a economia é de R$ 50 ou mais, e "Ver outras opções".
- Limite: são preços que outras pessoas buscaram nos últimos 2 a 7 dias, não busca ao vivo. Rotas pouco buscadas
  ficam vazias. Busca ao vivo exige 50 mil usuários por mês na Travelpayouts.

## D-108 — Mais foto, menos lista (25/12/2026)
- Início: o cartão escuro "Você está viajando" virou foto da cidade com "Dia X de Y", "Hoje em ..." e as paradas.
- Descobrir: a página da cidade abre com foto (fotos que passam) e o título por cima; busca: "Buscar lugar".
- Viagens: texto sobre a foto com mais contraste.
- Perfil (Ajustes): linha "Cidade de onde saio", porque ela define o preço da passagem (D-106). Não pedimos
  endereço: a cidade basta, e endereço é dado pessoal sem uso (LGPD, minimização).

## D-109 — Cantos: só dois tamanhos (25/12/2026)
- Pedido da fundadora: cantos muito arredondados e misturados parecem amadores.
- Regra: 8px em botões, campos, chips e cartões pequenos; 12px em fotos e cartões grandes; círculo só em foto de
  perfil e pontinhos. Nada de botão em pílula. Vale no app real (fora do modo-design, que segue o arquivo de design).

## D-110 — Voos: horário, mais de uma pessoa e campo sem "0" (25/12/2026)
- Cada voo mostra ida e volta com horário quando a fonte informa (dá preferência ao voo com horário e companhia).
- Mais de uma pessoa: preço por pessoa e o total ("R$ 1.346 para 2"); o link abre o Aviasales já com o número de
  passageiros. O total é a multiplicação; o ⓘ avisa que com mais gente o preço pode subir.
- Com voos vistos, o quadro vem primeiro e o campo vira "Ou digite o valor que você achou"; o botão do Google some.
  Sem voos, continua o campo com "Pesquisar voos". Os campos de valor não mostram mais "0", e sim o que digitar.

## D-111 — Foco: ser útil antes de crescer (26/12/2026)
- Diagnóstico sincero: muitas funções e nenhum usuário validando (5 contas reais). A promessa "saiba quanto custa"
  pedia que a pessoa pesquisasse e digitasse os preços.
- Regra até ter 20+ pessoas usando: nada de função nova; só o caminho principal (destino → quanto tenho → quando
  dá → quanto custa) e correções.
- A passagem do dia escolhido entra sozinha na conta (preço real do Aviasales). O que a pessoa digita nunca é trocado.
- Medir: contas reais, quem criou viagem e quem voltou em outro dia, só contagem (consulta no AGENTE.md).

## D-112 — Dinheiro primeiro: o app sugere quando dá para ir (26/12/2026, pedido da fundadora)
- Sai a pergunta "a data já está fechada?". Data digitada = fechada; escolhida pela sugestão = previsão.
- Nova ordem: destino, noites, pessoas → quanto já guardou e guarda por mês → "Dá para ir em abril" com a passagem
  mais barata de cada mês (8 meses) → data → custo.
- Limite honesto: só a passagem tem preço real. Hospedagem e dia a dia entram quando a pessoa anota (ou com a
  chave da LiteAPI); até lá a tela diz "Só com a passagem".

## D-113 — "Para onde dá?": começa pelo dinheiro (26/12/2026)
- O Início pergunta "Quanto você tem para viajar?" e mostra destinos com passagem real que cabe, com quanto sobra
  por dia. Tocar abre a Nova viagem com data do voo, noites, pessoas e o valor já preenchidos.
- Quem tem conta e viagem vê o atalho "Para onde mais dá?" (abaixo da viagem, sem passar na frente).
- Fontes: Travelpayouts Data API (v3 por mês, 6 meses; v1 cheap; v2 latest), cache de buscas, não ao vivo.
- Cidade pequena tem poucas passagens vistas (Aracaju: 8 destinos; Maceió: 7). Quando tem menos de 15 e há um
  aeroporto grande a até 450 km, oferecemos "Ver saindo de Salvador" (36+ destinos), avisando que a ida até lá
  não está na conta. Porto Velho fica sem alternativa (nenhum aeroporto grande perto).
- Destino sem foto vira cartão compacto (sem bloco vazio). Hotel e comida ainda não entram (sem LiteAPI).

## D-114 — Hospedagem: "quem foi pagou por noite" (27/12/2026)
- Revê o D-105 só na hospedagem: sem LiteAPI (exige CNPJ), o preço real que temos é o que os viajantes anotaram.
  É referência de faixa, não cotação; o "Pesquisar hotéis" continua para o preço do dia.
- Função `hospedagem_de_quem_foi(destino)`: valor por noite do quarto todo, de viagens que já começaram (últimos
  12 meses). Usa o gasto anotado na viagem; se não houver, o valor de hospedagem informado. 5+ pessoas, contas de
  teste fora, nunca valor individual.
- Nova viagem: sob "Hospedagem por noite" aparece "Quem foi a X pagou de R$ A a R$ B por noite" + "Usar". Hoje
  não aparece em nenhum destino (ainda não há 5 pessoas em nenhum).
- Fotos de hotel: só 569 de 13.159 hospedagens da base têm foto. Não montamos lista de hotéis no app; para
  escolher hotel, o link de busca (com fotos e avaliações do site) faz melhor.

## D-115 — Criar viagem em 4 passos (27/12/2026)
- Pedido da fundadora: a tela era "um emaranhado". Agora é um passo a passo, um assunto por tela, com barra de
  progresso e "Voltar" para o passo anterior:
  1. Para onde: foto do destino (praia, parque e atração primeiro), noites e pessoas, "Saindo de X · Trocar".
  2. Quando e qual passagem: data, clima e o que levar (D-116), faixa com a passagem mais barata de cada mês
     (tocar troca a data) e o voo com **companhia em destaque** ("Azul · direto"), horários, "Usar" e "Ver".
     Sem data escolhida pela pessoa, a viagem já começa no voo mais barato visto.
  3. Hotel e dia a dia: valor da noite e do dia, "quem foi pagou" quando houver. Pode pular.
  4. Sua viagem: resumo com "Alterar" em cada parte (ou "Falta anotar"), "Quanto você tem?", total e quando dá.
     Quem cria a conta no meio volta direto aqui.
- Companhia: a fonte "últimos preços" (v2) não informa companhia. Na lista, voos com companhia vêm primeiro; em
  "Para onde dá" o voo sem companhia só fica se for 15% mais barato. Os cartões de "Para onde dá" mostram a companhia.
- Sem repetição: o cartão "a partir de" do mês saiu (a faixa de meses já mostra); a conta "passagem + hospedagem"
  saiu do total (o resumo já mostra).

## D-116 — Clima na data e o que levar (27/12/2026)
- No passo da passagem: "Nessas datas: 24° a 32°. Chuva em 1 de 4 dias. Leve protetor solar, óculos de sol..."
- Até 15 dias: previsão. Mais longe: como foi nas mesmas datas no ano passado (Open-Meteo, grátis). O ⓘ explica.
- O que levar vem da mesma regra da lista de mala (lib/mala.ts), para as duas nunca se contradizerem.

## D-117 — Tema escuro (27/12/2026)
- Pedido da fundadora. Segue o celular por padrão; no Perfil, "Aparência": Automático, Claro ou Escuro (fica neste
  aparelho, `lib/tema.ts`).
- É a versão escura do visual limpo (D-099), não a paleta marinho do design antigo (telas 31.2 a 31.4), que o app
  já não usa no claro: fundo quase preto #0e1117, cartões #1b2029, texto #eef0f4, links #8fb0ff, botões #3b6cf0
  com texto branco. O modo-design (comparação com o design) não muda.
- Cores fixas de fundo em CSS e telas viraram variáveis (`--superficie`, `--cartao-1/2`, `--destaque-claro`, `--acao`).
- O botão principal por classe (tela da idade) estava amarelo com texto branco no claro: virou azul como os outros.
- O mapa continua claro (as imagens do mapa vêm prontas do provedor).
- Teste: `tools/e2e/tema-escuro.mjs` (abre escuro com o celular escuro, a escolha no Perfil fica, e a auditoria de
  acessibilidade com contraste passa no escuro).

## D-118 — Movimento discreto (27/12/2026)
- Pedido da fundadora: o app parecia estático. Animações curtas (até ~300 ms), sem pulo nem exagero:
  cartões e fotos entram suaves ao aparecer na tela, um depois do outro (`lib/movimento.ts`); botões afundam um
  pouco ao tocar; no computador, cartões com foto sobem de leve com o mouse; o ícone da aba escolhida dá um pulo
  curto; em "Criar viagem" o passo desliza para o lado em que a pessoa foi e a barra enche aos poucos; o que abre
  (detalhes) aparece suave.
- Quem pediu menos movimento no celular não vê nenhuma animação. Nada começa escondido sem o observador, então se
  algo falhar o conteúdo aparece normal. O modo-design (comparação com o design) não muda.
- Não fizemos números "contando" até o valor: atrapalharia quem lê o valor logo e os testes.

## D-119 — Perfil e feed no jeito de rede social (27/12/2026)
- Pedido da fundadora: perfil e feed confusos, com informação demais; referência é o Instagram.
- Perfil: barra com @, foto + números numa linha (viagens, cidades, amigos), nome, bio e gostos numa linha,
  botões lado a lado. Depois, o que importa agora: pedidos de amizade com "Aceitar" e a viagem em andamento ou a
  próxima (com quantos dias faltam), também no perfil dos outros (é o que pode virar "vamos juntos"). Embaixo, as
  viagens feitas em grade de fotos 3x3; tocar abre a cidade com nota, fotos, roteiro e "Seguir este roteiro".
- Saíram: capa grande, aviso amarelo da bio, carimbos, cartões grandes e "Desfazer amizade" em vermelho (agora
  dentro do botão "Amigos").
- Feed: quem e onde em cima, foto de ponta a ponta, uma linha (datas, motivo, lugares) e quando. "Denunciar foto"
  vai no botão de três pontos. Passeios para inspirar só aparecem quando ainda não há viagens no feed.
- Capa no perfil: decidido deixar sem por enquanto (27/12/2026). Se os testadores pedirem, fazer capa opcional, baixa,
  escolhida pela pessoa entre as fotos das próprias viagens.

## D-120 — Mapa de onde já esteve e convite para foto de perfil (27/12/2026)
- No perfil (meu e dos outros), entre a próxima viagem e a grade: mapa com uma foto redonda em cada cidade
  visitada (foto da viagem ou, sem ela, a da cidade) e "N cidades · N países". O mapa não arrasta (não briga com
  a rolagem); tocar numa foto abre a cidade. Mapa do OpenFreeMap (OpenStreetMap), gratuito e sem chave.
- Meu perfil sem foto: um "+" na bolinha do avatar leva para pôr a foto.

## D-121 — Dinheiro antes da data, roteiro por região e refeições (26/12/2026)
- Criar viagem: passo 2 "Quanto você tem?" (pode pular). A data só é sugerida depois que a pessoa diz o dinheiro; sem dinheiro, o app não escolhe data sozinho.
- "Pesquisar hotéis" abre o Booking já com cidade, datas e número de pessoas (link externo, sem venda no app — D-106).
- Roteiro: cada dia cheio fica numa região da cidade (lugares agrupados por distância); café e doceria só no lanche da tarde; lugar de vida noturna só à noite; clube de sócios (iate, tênis, campo) fora; motivo "praia" em vez de "parques e natureza".
- Perfil de viagem pergunta quais refeições a pessoa faz fora (café, almoço, lanche, jantar). Sem resposta: almoço e jantar. Em grupo vale a refeição que alguém faz fora.
- Café da manhã aparece todo dia (a partir do 2º), salvo se o hotel inclui ou a pessoa não toma café fora; sem café a 1,5 km, procura até 3 km; sem nenhum, botão "Ver cafés no mapa".
- Topo da viagem: fotos dos lugares do roteiro, na ordem dos dias; tocar passa para a próxima. Sem roteiro com foto, fotos da cidade.

## D-122 — Sem hotel anotado, o app não diz "dá para ir" (26/12/2026)
- Pedido da fundadora: dizer "dá para ir" olhando só a passagem engana (hotel, comida e passeios ainda não entraram).
- Sem hospedagem e dia a dia anotados (pedido: "ser estratégico em como organizar os valores"): título "Em <mês>, sobram
  R$ Y por dia."; barra que divide o que a pessoa terá na data entre passagem e sobra; "Você terá R$ X em <mês>"; aviso em
  vermelho se a passagem leva mais da metade. Cada mês da faixa mostra passagem e quanto sobra por dia (o de mais folga em
  verde; mês que não dá mostra "falta R$ X"). Sem botão "Ir em": os meses lado a lado são a escolha.
- Logo da companhia aérea no voo (pics.avs.io, da Travelpayouts, a mesma fonte dos preços); sem logo, fica o nome.
- Com hospedagem e dia a dia anotados, volta "Dá para ir em <mês>" (soma tudo + 10% de reserva).
- Não estimamos hotel e comida sem fonte: o "quanto gasta quem foi" só aparece com 5 ou mais viajantes na cidade.

## D-123 — Cara de app, não de sistema (26/12/2026)
Pedido da fundadora: "muita cara de sistema". Começamos pela tela da viagem, onde a pessoa passa mais tempo.
- **Viagens:** convite compacto com quem chamou ("Bia te chamou para planejar junto"), botões Entrar/Recusar alinhados.
- **Fotos sem repetir:** Viagens escolhe uma foto diferente por viagem (lugar do roteiro); Início tira das fileiras o que já está nos destaques; Descobrir não repete a mesma foto (lugar duplicado na base).
- **Aba Etapas:** anel de progresso; "Próximo passo" em cartão; tarefas fechadas mostram só título, selo "Urgente" e prazo; descrição e fonte ao tocar (fonte no "Fonte", D-035); linha do tempo vira trilha com bolinhas; ações no fim em lista com seta. O aviso vermelho "Documentos pendentes" saiu (vira o selo Urgente na tarefa: um aviso por item).
- **Dinheiro na aba Etapas:** sem valor mensal informado, barra do que já tem em vez de gráfico vazio.
- **Grupo:** pessoas com inicial; a lista "Últimas alterações" saiu da tela (cara de sistema, pedido da fundadora). O histórico continua salvo.
- **Visual geral:** cartões brancos com sombra leve (tema claro); voltar só com ícone; barra de baixo translúcida. Cantos seguem a regra de 25/12 (8 px e 12 px, sem pílula); redondos só marcas de feito, pontos da trilha e iniciais.
- Próximo: aba Dinheiro (hoje parece planilha), depois o passo a passo de nova viagem.

## D-124 — Campo de dinheiro de app de banco (26/12/2026)
Pedido da fundadora: campo sem "R$" e sem centavos parecia amador.
- Componente único `ui/CampoDinheiro.tsx` em todos os campos de valor (nova viagem, Etapas, Dinheiro, hospedagem, Início, Para onde dá, avaliações, filtros de preço).
- Símbolo da moeda fixo dentro do campo; valor sempre com centavos ("4.000,00").
- Digitando, os números entram pelos centavos (5 → 0,05 → 0,50 → 5,00), como nos apps de banco. Colar "4000" vale R$ 4.000,00.
- Entre telas (link), o valor vai como número simples (`?v=2500`).

## D-125 — Aba Dinheiro com cara de app (26/12/2026)
Custos virou um cartão (total, por pessoa, barra do orçamento, o que falta somar) e uma lista por categoria com o
valor em reais e na moeda de lá. Saíram a tabela "em duas moedas" e o total repetido. Faixa, câmbio e divisão vão no
"Como calculamos". Anotar gasto abre só quando a pessoa toca. O cartão "Somado até agora" some dentro da própria aba.

## D-126 — Ônibus contado por quem já foi (26/12/2026)
Sem fonte oficial de preço de ônibus no Brasil, quem já fez o trecho conta quanto pagou só a ida, por pessoa, e onde
comprou (lista fechada: Rodoviária, ClickBus, Buser, Quero Passagem, Site da empresa, Outro lugar; sem texto livre,
para ninguém escrever nome ou telefone). Aparece no passo da passagem quando não há voo e as cidades estão a até
700 km. O app mostra o menor valor de cada lugar e quantas pessoas contaram, nunca quem. "Usar" põe ida e volta (o
dobro). Uma linha por pessoa e trecho, últimos 12 meses; contas de teste só aparecem para elas. Tabela
`preco_onibus` (RLS: cada um mexe no seu) e função `onibus_de_quem_foi`.

## D-127 — Convite por link e Sair da viagem (26/12/2026)
Testando como usuária nova: "Convidar amigos" só listava amigos do app; quem ainda não tem o app não tinha como entrar.
Agora a dona da viagem toca em "Chamar por link" (Grupo) e manda pelo WhatsApp ou copia. O link vale 30 dias, é um
código aleatório e só a dona gera. Quem abre vê foto do destino, quem chamou e as datas, cria conta ou entra e cai direto
na viagem (planeja junto). Máximo de 20 pessoas por viagem. Quem não é dono ganhou "Sair da viagem" no Grupo.
Tabela `convite_link` sem acesso direto; funções `criar_convite_link`, `ver_convite`, `entrar_por_convite`.
No app instalado o link aponta para o site público (lorenacodes.github.io/rumar); trocar quando houver domínio.
Também: "Urgente" nas etapas só aparece com prazo em até 14 dias (antes marcava tudo de prioridade alta, mesmo a 2 meses).

## D-128 — O app só abre com conta (26/12/2026)
Pedido da fundadora: no app instalado e no site, a primeira tela pede para entrar ou criar conta; não dá para usar sem conta.
Abrem sem conta só: a entrada (/site), as telas de conta, a idade, o convite por link (prévia), privacidade e termos.
Quem abre um link (ex.: um lugar) entra e volta direto para ele. "Explorar sem conta" virou "Já tenho conta".
Custo conhecido: menos gente experimenta (parte desiste no cadastro) e a Apple pode questionar login obrigatório
(regra 5.1.1) quando o app for para a App Store; o argumento é que viagem, grupo e gastos são da conta da pessoa.

## D-129 — Alerta de passagem barata (26/12/2026)
Pedido da fundadora: avisar quando a passagem de uma viagem planejada estiver muito abaixo do valor, procurando o tempo todo.
- De hora em hora (pg_cron → função `alerta-passagens`), para cada pessoa de cada viagem futura (saindo do aeroporto do
  perfil dela): o voo mais barato para a viagem (dia marcado ±3 dias; sem data, o mês) e o preço comum da rota no mês
  (mediana dos ida e volta vistos no Aviasales/Travelpayouts, noites ±2).
- Avisa se estiver 20% ou mais abaixo do comum, com 8+ preços vistos. Só avisa de novo se cair mais 5%. "Já comprei" desliga.
- Onde aparece: cartão com foto no topo do Início ("42% abaixo do comum"), com "Ver passagem" e "Já comprei";
  o ⓘ explica o cálculo. Notificação no celular depende do Firebase (checklist da fundadora).
- Limite honesto: a fonte é o cache do Aviasales (preços vistos nas últimas horas/dias), não busca ao vivo;
  buscar mais vezes que de hora em hora não traz preço novo. Custo: R$ 0 (Travelpayouts grátis, pg_cron e funções no plano grátis).
- **Correção no mesmo dia (pedido da fundadora: "tudo que é novo vai para o Início, fica poluído"):** o aviso fica dentro da
  viagem (aba Etapas, no topo). No Início, só a etiqueta "Passagem 42% abaixo do comum" no cartão da próxima viagem.
  Também saíram do Início: "Para onde mais dá?" (agora em Viagens) e a pergunta de novidades por e-mail (já é feita no
  cadastro e fica no Perfil). Regra: novidade vai para a tela da tarefa, não para o Início.

## D-130 — Grandes eventos no destino nas datas da viagem (26/12/2026)
Pedido da fundadora: mostrar eventos que acontecem na cidade nas datas da viagem. Não há fonte aberta e grátis de eventos
no Brasil (Eventbrite desligou a busca; Sympla e Meetup sem busca aberta), então começamos por uma lista curada dos grandes
eventos (34 em 2027: Carnaval em 8 cidades, Galo da Madrugada, Lavagem do Bonfim, Iemanjá, São João, Parintins, Natal Luz,
Oktoberfest, Círio, Semana Farroupilha, Festa da Música, Santo António, Notting Hill, Ação de Graças em NY e outros).
- Tabela `eventos_destino` (conteúdo por SQL, não no repositório). Data fixa ou regra do calendário = "exata";
  o resto mostra só o período com "datas a confirmar". Fonte: Wikipédia, no ⓘ, com "confira a programação oficial".
- Onde aparece: bloco "Na cidade nessas datas" no topo do Roteiro da viagem, só quando há evento. Nada no Início.
- Próximo passo possível: Ticketmaster (chave grátis) para shows fora do Brasil; depende da fundadora criar a conta.
- Manutenção: a cada ano, inserir as datas do ano seguinte (as de regra se calculam; as "a confirmar" ganham data oficial).
- Testes: `rascunho-viagem` e `viagens-sem-conta` saíram (testavam o uso sem conta, que deixou de existir com o D-128).
  Os outros entram com contas e2e.* pela API (`tools/e2e/lib/conta.mjs`); `semCidade()` limpa a cidade do perfil antes.
- D-121 (ajuste 26/12, pedido da fundadora): sem dinheiro informado, a data de ida começa no mês de passagem mais barata.
  Se o voo tem as noites pedidas (±1), já fica escolhido; senão só a data muda e as noites ficam as dela.
- D-131 (26/12, fundadora): roteiro com o que faz a pessoa viajar. Noite (bar, show, balada) também no ritmo
  equilibrado; no máximo 1 museu e 2 de cultura por dia; sem lanchonete nas refeições (salvo econômico); cartão-postal
  (fama ≥ 5) e experiências pesquisadas sobem para todos; lugar sem fama só entra sem alternativa; o mesmo lugar
  (id ou nome) não repete no roteiro automático — a pessoa pode repetir à mão. Fotos ilustrativas (D-093) desligadas.
- D-132 (26/12, fundadora): em cidade de praia, a praia entra no roteiro de todos os perfis (no máximo 1 por dia,
  salvo quem escolheu praia), com o motivo "praia da cidade" e o aviso "Vá de roupa de banho e leve toalha.".
  Experiências pesquisadas de noite (largo boêmio, roda de samba) só entram no horário da noite. Curadoria do que
  faz viajar começou por 13 cidades (Salvador, Recife, Rio, SP, Florianópolis, BH, Curitiba, Brasília, Buenos Aires,
  Lisboa, Santiago, Paris, Montevidéu), via SQL.
- D-133 (26/12, fundadora): vida noturna = bar, samba, balada, casa de show (categoria bares). Zoológico e parque
  temático (entretenimento) deixam de contar para o estilo "vida noturna" e para o gosto "sair à noite".
  Salvador ganhou Igreja do Bonfim, Rosário dos Pretos e Lagoa do Abaeté (coordenadas do OpenStreetMap via
  OpenFreeMap; Wikipédia bloqueou por limite de pedidos).
- D-134 (26/12, fundadora): roteiro remonta sozinho quando as regras mudam (`REGRAS_ROTEIRO` em lib/planejador).
  Só viagens que ainda não começaram, ao abrir (dono ou editor). Fica tudo o que a pessoa fez: parada adicionada,
  movida, trocada, com hora mudada, feita ou sugestão. O que ela tirou não volta (`trips.roteiro_tirados`).
  O "Refazer roteiro" manual continua substituindo tudo, com aviso.
- D-135 (26/12, fundadora): botão "Outra opção" (ícone de setas, ao lado do nome de cada parada) troca o lugar por
  outro da mesma categoria e horário. Procura perto de onde a pessoa está, se ela deixar a localização e já estiver
  na cidade (até 30 km); senão, perto da parada. A localização é pedida só no toque e não é guardada (LGPD).
  O lugar recusado não volta (`roteiro_tirados`). Android: permissões de localização aproximada e precisa.
- D-136 (27/12, fundadora: "atenção a detalhes de UX e design"): navegação como usuário comum.
  Início não repete o destino da próxima viagem nos destaques. Custo da viagem com um nome só ("Custo provável"),
  só na aba Etapas e só com valor (zerado, a Etapas já tem "Quanto custa essa viagem?"). Resumo da nova viagem:
  o que falta aparece neutro ("Depois" / "Anotar"), não em alerta. Hospedagens perto: sem quadrado com letra quando
  não há foto e botão "Vou ficar aqui" discreto (eram seis botões fortes iguais). Café da manhã: "Incluir".
  Nomes da base com preposição maiúscula ("Praia Da Pajuçara") aparecem certos ("Praia da Pajuçara").
- D-137 (27/12, fundadora: "muitos botões juntos, sem hierarquia; quero algo que se destaque"):
  Próxima viagem no Início vira cartão de embarque (foto, picote, De/Para, ida, noites e "Faltam N dias" no amarelo
  da marca): é o elemento assinatura do app. Hierarquia: ações secundárias viram link azul (Compartilhar do dia,
  "Quanto guardo por mês?"); "Para onde dá?" ganhou título azul e seta (parecia texto desativado).
- D-138 (27/12, fundadora: "pode fazer o que achar melhor"; revê a D-100): na ficha do lugar a ação principal (azul) é
  ir: "Planejar viagem para <cidade>" (ou pôr na viagem). "Quero ir" é a secundária e "Como chegar" é link. Avaliar sai do
  topo e fica só na seção Avaliações (antes aparecia duas vezes). Perfil 5.13: a linha "Cidade de onde saio" volta só no
  modo de comparação com o design (no app ela fica na seção de cima).
- D-139 (27/12, análise de design): o app tinha 32 estilos de texto e títulos de tela de 16 a 30 px. Escala única de
  títulos no app: capa sobre foto 32/700 (com sombra leve), título da tela 28/700, seção 20/700, bloco 17/600; título de
  seção do Perfil 17/600 (não maior que o nome). Números do Perfil alinhados. Comparação com o design não muda.
  Próximo passo: textos menores (11, 12 e 13 px convivem) e a página da cidade (5 camadas de controles).
- D-140 (27/12, análise de design): página da cidade com 3 camadas em vez de 5. Capa maior (260 px) com o que a cidade
  tem dentro da foto ("2.565 lugares · 23 experiências únicas"); um botão azul; busca com Filtros e Mapa como ícones ao
  lado; chips com o jeito de ver (fotos ou lista) como ícone no fim da fileira. A faixa "O que já temos em..." e a fonte
  (OpenStreetMap, ODbL) foram para "O que temos aqui" (informação que abre ao tocar).
- D-141 (27/12, análise de design): escala de texto pequeno. 13 px é o mínimo para conteúdo (horário, motivos, preços,
  datas, explicações); 12 px só para crédito de foto, fonte, contador e o botão de informação. 11 px saiu do app.
  Perfil: número zero não aparece (viagens e cidades só quando existem; amigos fica, porque abre a lista).
- D-142 (27/12): a viagem em destaque na lista de Viagens (a mais próxima ou a que está acontecendo) usa o mesmo cartão
  de embarque do Início (componente único `ui/embarque.tsx`). Durante a viagem o selo mostra "Dia X de Y"; quando a
  pessoa não é dona, o topo da foto diz o papel ("Você planeja junto"). As outras viagens seguem como foto simples.
- D-143 (27/12, fundadora: "algo que as pessoas usariam pra tirar print e postar no Instagram, tipo o Spotify; nada
  gritando, um símbolo de compartilhar; algo estético e marcante"): botão discreto de compartilhar (ícone, sem texto)
  sobre a foto do cartão de embarque, no Início e em Viagens. Abre a prévia de um story 1080 x 1920 feito no próprio
  aparelho: foto do destino, canhoto picotado com De/Para, ida e noites, contagem grande com selo amarelo e um código de
  barras único de cada viagem (assinatura visual do bo vair). "Compartilhar" abre a lista do celular (o Instagram
  aparece lá) e "Salvar imagem". Crédito da foto sempre na imagem (licença do Wikimedia). Fotos do Commons são pedidas
  ao upload.wikimedia.org (Special:FilePath não permite desenhar a imagem). Durante a viagem: "Dia 3 de 7 em Paris".
  Botão direto "Instagram Stories" (sem passar pela lista) exige registro do app na Meta: ficou como ideia, não feito.
- D-144 (27/12): story de fim de viagem. Viagem terminada ganha o mesmo botão discreto na capa. O story usa o mesmo
  canhoto, com "VIAGEM FEITA", um carimbo de passaporte amarelo ("VISITADO", cidade, mês e ano) e até 4 números reais:
  dias, lugares visitados (o que foi marcado como feito; sem nada marcado, "paradas no roteiro"), km entre as paradas e
  o que mais fez. Número zero não entra. Sem foto, a cidade aparece grande com a rota pontilhada.
- D-145 (27/12): roteiro por link, para influenciadores. A dona toca em "Compartilhar" no roteiro e recebe um link
  (`#/r/<id>`); se a viagem não estiver aberta, o app pede para abrir. O link abre SEM conta (exceção pedida pela
  fundadora à D-128) e mostra só o roteiro: destino, dias, lugares com foto e horário. Datas, grupo, gastos e hotel nunca
  aparecem (segurança: não avisar quando a casa fica vazia). Conta só é pedida para "Salvar roteiro" ou "Usar nas minhas
  datas"; depois da conta, volta e salva sozinho. Salvos ficam em Viagens, "Roteiros salvos". Contador "salvo por N
  pessoas" só aparece com N > 0. Leitura sem conta via funções `roteiro_publico` e `roteiro_publico_itens`.
- D-146 (27/12): story do roteiro. O ícone de compartilhar da página do link (e o "Compartilhar" do roteiro, para a
  dona) abre o story: o mesmo canhoto, "ROTEIRO DE <nome>", "N dias em <cidade>", selo amarelo com o total de lugares
  e os lugares de cada dia (até 3 dias, depois "+ N dias"). Sem nenhuma data. Ao compartilhar, o link vai copiado para
  a pessoa colar no adesivo de link do Instagram; "Enviar só o link" para WhatsApp.
- D-147 (27/12): no story e na página do link, as fotos que a dona tirou nos lugares do roteiro vêm primeiro (até 3,
  em mosaico, crédito "Fotos: <nome>"). Só as dela, só ligadas a um lugar, só com o roteiro aberto; fotos de outras
  pessoas do grupo continuam fechadas. O envio já redesenha a foto (sem GPS). Os lugares do story quebram linha em vez
  de cortar; o cartão cresce para cima e, se não couber, mostra "+ N dias no link".
- D-148 (27/12): quem já chegou ao destino. (1) A viagem em andamento abre no Roteiro do dia, não em Etapas.
  (2) No Início, durante a viagem, sai o carrossel de outros destinos e entra "Perto de você" (ou "Perto da próxima
  parada", se a pessoa não deu a localização): lugares com foto em até ~2,5 km, fora do roteiro, ordenados por fama
  descontada a distância, no máximo 2 por tipo, com "X m · Y min a pé". Localização só se ela deixar, só no aparelho.
  (3) "Como chegar" abre o Google Maps já no modo navegação (`dir_action=navigate`).
- D-149 (27/12): mapa do Google dentro do app, pelo endereço de incorporação sem chave (`maps.google.com/maps?...
  &output=embed`), pedido da fundadora. Página do lugar: mapa com o marcador + "Ir com o Google Maps" (abre já
  navegando). Aba Mapa da viagem, no "Só o dia": rota a pé na ordem do dia, no mapa do Google; "Explorar a cidade"
  segue no nosso mapa. Não é o caminho oficial (que pede chave e cartão): se o Google mudar, volta o nosso mapa
  (sem internet já volta). Limite conhecido: se o Google responder com erro, o quadro fica cinza (não dá para ler o
  conteúdo do quadro do Google). Navegação com voz só no app do Google Maps. LGPD: o Google recebe o acesso de quem
  abre o mapa (citar na política de privacidade).
  Vista: satélite com nomes de ruas (`t=h`), pedido da fundadora.
- D-150 (27/12): Descobrir de quem está viajando vira "revista". Com viagem em andamento, o Descobrir abre na cidade
  dela e, no lugar do convite para roteiro, mostra seções com foto do que ainda não está no roteiro: "Não pode perder"
  (mais famosos, até 2 por tipo), "Esta noite" (bares, shows e baladas até 4 km), "Grátis por perto" e "Para comer
  perto do hotel" (ou da próxima parada). Seção com menos de 3 lugares não aparece. Hoje "Para comer" quase nunca
  aparece: perto do hotel de teste na Barra há 195 restaurantes na base, 1 com foto e nenhum com nota. Mostrar
  restaurante qualquer iria contra "só o melhor"; falta fonte de qualidade (ver CHECKLIST_FUNDADORA).
  Sem parada no roteiro, "Perto de você" usa o centro da cidade ("Para conhecer em <cidade>"): o Início de quem viaja nunca fica sem o que descobrir.
- D-151 (27/12): Os dados de qualidade são nossos. A fundadora não pode gastar mais: sem Google Places nem outra API
  paga, e sem copiar nada do Google Maps. O "só o melhor" vem de: (1) curadoria do Bo Vair, com fonte pública citada
  (prêmios, guias e imprensa), gravada via SQL, nunca no repositório; (2) fontes abertas (OpenStreetMap, Wikimedia,
  Wikidata); (3) avaliações, gastos e fotos de quem usa o app. Registrado também no CLAUDE.md.
- D-152 (27/12): Selo de premiado (colunas `selo`, `selo_fonte`, `selo_em`; fonte https obrigatória). Na revista de
  quem viaja, "Premiados para comer e beber", do mais perto do hotel ao mais longe; sem foto, o cartão mostra o prêmio,
  nunca foto inventada. Na página do lugar, o selo amarelo com a fonte no (i). Primeiro lote: 18 casas de Salvador
  (ranking Exame Casual 2026 e Prêmio Melhores da Gastronomia Salvador 2026). Regra da fundadora: vale para todas as
  cidades do Brasil; a pesquisa segue em lotes pelas 208 cidades da base.
  Andamento em 27/12: 26 selos em 6 de 208 cidades (Salvador, SP, Rio, Curitiba, BH, Fortaleza). Fontes nacionais:
  ranking Exame Casual 2026 e Guia Michelin 2026. Limite: muitos premiados não estão no OpenStreetMap; cadastrar exige
  geocodificação (ver CHECKLIST_FUNDADORA).
- D-153 (27/12): Premiados que não estão no OpenStreetMap entram pela curadoria (id `cur-`, fonte `curadoria`,
  `local_preciso = false`), com o endereço da fonte. O ponto é aproximado pela nossa base (lugar da mesma rua com
  número mais perto, até 500 de diferença; senão, centro do bairro). Na página, o mapa do Google busca pelo nome e
  endereço (o alfinete fica certo) e "Ir com o Google Maps" também. Custo zero, sem serviço novo. Primeiro lote:
  19 casas (Michelin 2026 em SP e Rio; Exame 2026 em BH e Curitiba). Total: 45 selos em 6 de 208 cidades.
  Andamento ao fim de 27/12: 86 selos em 21 de 208 cidades. Processo para continuar em AGENTE.md ("Selos de
  premiados: como continuar").

## D-155 — Mapinha logo depois do login (27/12/2026)
- Quem entra cai em `/mapinha`: mapa girando da próxima viagem (ou do primeiro destino favorito), com lugares
  famosos, pouco conhecidos e grátis. Toque guarda o lugar; "Guardar na viagem" põe um por dia no roteiro; sem
  viagem, "Montar minha viagem" leva os guardados para a nova viagem.
- Vale para qualquer cidade (`mapinha_da_cidade(destino_id)`): experiências curadas com fonte + lugares grátis e
  regionais da base. Hoje: experiências em 26 cidades, grátis curadas em 17; o resto da pesquisa segue em lotes.
- Mapa: MapLibre + OpenFreeMap (grátis). Cantos maiores (16 a 24 px) só no mapinha; mudar a regra geral depende da fundadora.

## D-156 — Nome do app: Voalá (28/12/2026)
- A fundadora decidiu: o app passa a se chamar **Voalá**. Trocado em todas as telas, título, ícone do celular
  (manifesto, Android, Capacitor) e no mapinha ("Curadoria Voalá"). Código interno, chaves `bovair.*` e o domínio
  bovair.com.br continuam até ela registrar o novo domínio (checklist 8.0).

## D-157 — Porta de entrada (28/12/2026)
- Nova primeira tela de quem não tem conta (`/comecar`; no app instalado é o começo, no site é o "Entrar"):
  fotos reais de 6 cidades do Brasil se revezando (créditos no Info), cartão-postal com selo picotado e carimbo com
  a cidade e a data de hoje, números ao vivo da base (`numeros_da_porta`) e "Criar conta grátis" / "Já tenho conta"
  (Google aparece quando estiver ligado). Ao tocar, o carimbo "Voalá!" bate no cartão.
- Sem Apple e sem WhatsApp: Apple exige conta de desenvolvedor paga e WhatsApp exige serviço pago de mensagens.

## D-158 — Painel da viagem no visual novo (28/12/2026)
- Aprovado pela fundadora ("Sim"). Só no tema claro, dentro da viagem: creme, terracota e verde (as cores da
  marca são trocadas por CSS em `styles/viagemNova.css`). Capa que se funde no creme com o nome grande, partes da
  viagem em blocos com ícone (o escolhido fica escuro), dias em blocos com o escolhido em terracota, voltar redondo
  translúcido. Mesmos nomes e papéis acessíveis de antes (testes continuam valendo).

## D-159 — Menu de baixo próprio e painel organizado (28/12/2026)
- Menu (celular): barra flutuante de papel creme com desfoque; o item ativo ganha um carimbo postal redondo
  (fundo terracota claro e anel picotado girando devagar) que "bate" ao trocar de aba. Nada copiado de concorrente.
- Painel da viagem com a organização que a fundadora preferiu: clima logo abaixo do nome, partes da viagem em
  pílulas compactas numa linha e os dias como parte principal. Tudo leve, sem blocos pretos.

## D-160 — Datas com calendário e gastos com rosca (28/12/2026)
- Nova viagem, passo "Quando": foto do destino com ida, volta e dias encaixados embaixo; calendário do mês com
  a faixa da viagem marcada (toque no dia de ida). O campo de data continua embaixo, discreto, para quem prefere digitar.
- Dinheiro: rosca com o total e cada parte na sua cor; ícone em cada parte do custo; "Quem deve a quem" em verde
  escuro. Botão principal em terracota dentro da viagem e da nova viagem. Comparado lado a lado com as telas que a
  fundadora mandou do concorrente (só referência, nada copiado).

## D-162 — Cores da Voalá no app inteiro e entrar na porta (28/12/2026)
- Pedido da fundadora ("toda essa parte ainda está igual"): creme, terracota, ouro e verde valem para todas as
  telas (`styles/marca.css`), não só viagem e nova viagem. Escolhas marcadas em terracota claro, sem blocos escuros.
  Tema escuro: ação em terracota clara. O modo de comparação com o design continua igual.
- "Já tenho conta" abre o e-mail e a senha no próprio cartão da porta; a tela /entrar segue existindo para links antigos.
- No celular pelo navegador, sem conta, o começo é a porta (no computador, o site).

## D-161 — Conversa, mural e "A fazer" do grupo (28/12/2026)
- Aba Grupo ganha Conversa (ao vivo), Mural (recados e links, fixar no topo) e A fazer (lista livre com marca de
  feito e progresso), além de Pessoas. Tabela `trip_conversa`, só quem participa da viagem (ativo) lê e escreve;
  texto só muda por quem escreveu; quem organiza pode tirar. Links só https. Sem custo (Supabase Realtime já usado).

## D-163 — Planeta das possibilidades e capa da viagem viva (28/12/2026)
- "Para onde você quer ir?" mostra um planeta girando com fotos das cidades da base (fotos de destaque com
  coordenada no banco); tocar escolhe. Fotos que se amontoam se escondem até o planeta girar. Sem custo (OpenFreeMap).
- Capa da viagem: a foto fica viva até embaixo, nome em branco sobre ela, e o conteúdo sobe como folha creme.

## D-164 — Mapinha com Praias e À noite, mais lugares e botão de adicionar (28/12/2026)
- Novos filtros "Praias" (lugares da categoria praias, com foto primeiro) e "À noite" (experiências de noite da
  curadoria e bares/vida noturna marcados pela curadoria). Vale para todas as cidades (por destino_id).
- Mais lugares: até 10 famosos e 8 em cada outro filtro.
- Tocar num lugar só abre o cartão; o botão "Adicionar ao roteiro" decide (tocar de novo tira).
- Cobertura hoje: praias com foto em 64 de 101 cidades que têm praia na base; bares e vida noturna quase sem foto
  (aparece o desenho próprio). Falta curadoria de noite e fotos de praias nas outras cidades.

## D-165 — Página da cidade (28/12/2026)
Pedido da fundadora depois de ver a página de cidade do concorrente. Rota pública `/cidade/:id` (vale para qualquer destino):
foto real passando, região e país, contagem real (praias, pouco conhecidos, à noite), lista "Não dá para perder" com
filtros e "+" que põe direto no roteiro (quem tem viagem para lá) ou guarda para a nova viagem; "Antes de ir" com as dicas
das experiências (com fonte, nada escrito por IA); "Quem já foi" só aparece se houver recado (RPC `recados_da_cidade`).
Sem números de "viajantes" até termos volume real. Entrada: botão "Ver a cidade" na foto do Descobrir.

## D-166 — Organização: menos telas, menos fundos (28/12/2026)
Pedido da fundadora ("telas poluídas", "fundo tipo no de roteiro desnecessário").
- Viagem: 4 abas (Roteiro, Mapa, Dinheiro, Grupo). Abre no roteiro. Etapas e Hospedagem viram o cartão
  "Faltam N dias" / "Onde ficar" no topo. Um botão "Mais" por lugar; "Só o grupo vê" só na aba Grupo.
- Cartões brancos com sombra leve sobre o creme no app todo (`--cartao-2` branco; `--cartao-1` em caixa vira branco).
- Com conta, Início e Viagens são uma aba só (Viagens, tela inicial); a vaga vira **Avisos** (`/notificacoes`):
  convites, pedidos de amizade, viagem chegando, "como foi" e @ faltando, com não lidos guardados no aparelho.
  Sem conta, o menu continua Início, Descobrir, Viagens, Perfil.
- Experiências: só a foto do próprio lugar (antes podia aparecer foto de outro ponto da cidade).
- (28/12, revisão, a pedido da fundadora com a referência): com conta, o menu é **Início, Descobrir, Viagens**.
  O Início é o perfil (`/pessoa/eu`): no topo, avisos (com contagem), favoritos e ajustes. Depois vêm o cartão do perfil,
  "Planejar nova viagem" (+ "Para onde dá?"), as próximas viagens em fotos com selo, o mapa e as abas Viagens/Lugares/Fotos.
  Avisos é um botão, não uma aba. A aba Viagens mostra "Minhas viagens" com + e as abas Próximas, Já feitas e Salvas.

## D-159 — Escolher arrastando (28/12/2026)
- Pedido da fundadora ("cartões para arrastar, mas melhor que o deles", referência: Roameo). Dentro da viagem,
  `/viagem/:id/escolher`: baralho de lugares da cidade com foto real. Direita (ou botão +) põe no roteiro no dia em
  que o lugar fica mais perto do que já está planejado, sem lotar o dia (até 6 paradas); esquerda pula e não volta
  nesta viagem; desfazer; setas do teclado. O cartão diz antes de escolher onde o lugar cabe ("Cabe no dia 3, perto
  de X") e por que combina com a pessoa. Sem nota inventada: só a média de quem usa o app, quando existe.
- Ordem: combina com o jeito de viajar, selo de premiado, pouco divulgado, fama; categorias alternadas.
- Limite honesto: em Salvador só 3 de 190 lugares com foto têm "o que torna especial" (destaque). A curadoria desse
  texto, cidade a cidade e com fonte, é o que vai deixar os cartões mais fortes.

## D-160 — Cartões: só arrastar, foto viva e cidades vizinhas (28/12/2026)
- Fundadora, comparando com o Roameo: "acho melhor arrastar que apertar nesse botão". Saíram os botões + e x; ficam
  arrastar, setas do teclado, "Desfazer" e os botões ocultos para leitor de tela. Na primeira vez o cartão balança.
- Foto viva: o app mede no aparelho (cor, brilho, contraste) e tira do baralho foto em preto e branco, sépia,
  desbotada ou escura. Para fotos do Commons usa a miniatura padrão de 500 px (regra da Wikimedia). O cartão só
  aparece com a foto já carregada. Puxar para cima ou "Ver detalhes" abre o painel; "Concluir" sempre no topo.
- Comida e noite: quase não há foto aberta de restaurante. Bar, restaurante e café com curadoria (selo ou destaque)
  entram mesmo sem foto, com capa desenhada (sem foto inventada). Foto achada no Google não entra; pedir licença ao
  lugar (CHECKLIST 0.9).
- Cidades vizinhas ("às vezes a pessoa não tem problema em ir para a cidade vizinha"): o baralho traz lugares das
  cidades até 30 km (comida com curadoria e passeios com foto), com o nome da cidade no cartão e um pouco menos de
  prioridade. O roteiro automático continua só na cidade (ninguém escolhe ali). Genérico por coordenada.
- Dado corrigido: 83 lugares de Barra dos Coqueiros (entre eles o La Taipa) estavam como Aracaju, e 15 de Coqueiro
  Seco e Marechal Deodoro como Maceió. A correção geral (limite real de cada município, IBGE) fica pendente.

## D-167 — Nova viagem mais curta, mapa do mapinha, horários e hotel (28/12/2026)
- Orçamento em faixa: Baixo, Médio ou Alto (sem valor exato). A conta do voo e do dinheiro guardado continua,
  atrás do link "Anote quanto tem", para quando tivermos uma boa base de preços.
- Caminho principal com 4 passos: Para onde, Orçamento, Quando, Sua viagem. Hotel e dia a dia abrem pelo resumo.
- Ao escolher a cidade, o planeta desce até ela e passeia de perto pelos lugares, igual ao mapinha: prédios em
  volume, foto ou desenho do monumento, e gira com dois dedos. A vista de satélite foi testada e descartada.
- Horário de chegada e de saída: o 1º dia começa 1 h depois de chegar e o último termina 3 h antes de sair.
- Hotel já definido: pode-se informar o nome (se estiver na base) ou o endereço, localizado no OpenStreetMap
  (Nominatim, grátis). Cada dia começa perto dele. Quem informa o hotel depois tem o roteiro remontado: o que a
  pessoa mexeu fica, e só as paradas automáticas mudam.
- Onde vai ficar (pedido de 28/12): tipo (hotel, pousada, Airbnb, outro), link do Google Maps (o lugar sai das
  coordenadas do próprio link), nome ou endereço e quanto paga por noite. Vira "Onde quem foi ficou" na cidade:
  nome, tipo, link e preço do meio, sem dizer quem nem quando; preço só com 2 pessoas ou mais. A diária também
  entra em "quanto quem foi pagou por noite".
- Regra da curadoria: toda pesquisa de hotel, restaurante ou bar registra a faixa de preço
  (`preco_min_centavos`, `preco_max_centavos`, `preco_fonte`) com a fonte. Sem fonte, fica vazio.
- Dados: 3.502 lugares estavam no município errado e foram corrigidos pelo limite oficial do IBGE (ex.: Recife
  para Olinda, Teresina para Timon).

## D-168 — O app abre sem conta (revê a D-128) (28/12/2026)
- Pedido da fundadora ("Pode abrir sem conta"). A porta de entrada tem "Começar" (vai ao Início) e "Já tenho conta".
- Sem conta dá para usar o Início, o Descobrir, o mapinha, as páginas de cidade e de lugar, os destinos, o "Para onde dá",
  as curiosidades, os idiomas e para criar a viagem. A conta é pedida ao salvar a viagem
  ("Criar conta grátis e salvar"); depois de criar a conta, a pessoa volta para a viagem que estava montando.
- Pedem conta: perfil, amigos, avisos, viagens salvas, a página de uma viagem e as telas sociais.

## D-169 — Descobrir em cartas de arrastar (28/12/2026)
- Pedido da fundadora ("o nosso está muito sem graça"). Só no Descobrir geral; dentro da cidade continua a grade.
- Direita (coração inflado) = Quero ir; esquerda (X) = pular; toque abre o lugar; Desfazer volta a última.
- Na primeira visita, uma prévia mostra a carta indo para a direita e para a esquerda. Sem legenda fixa.
- Só entra carta com foto já carregada (nunca cartão vazio).

## D-170 — As cartas aprendem o gosto (28/12/2026)
- Cada lugar tem categoria e tipo. Quero ir soma pontos (+1) nos dois; pular tira um pouco (−0,4); Desfazer devolve.
- O tipo pesa 1,5 vez a categoria. As cartas ainda não vistas se reordenam pelo gosto a cada escolha.
- Por enquanto o gosto fica no aparelho (localStorage). Próximo passo: gravar no perfil da conta e usar nas
  recomendações de roteiro e de destinos.

## D-171 — Meu mapa só com a vista de mapa (28/12/2026)
- Saíram Satélite e 3D do Meu mapa do perfil (pedido da fundadora). Cidade sem foto mostra a inicial.
- "Não sabe para onde? Veja o que cabe no bolso" saiu da tela do Descobrir e aparece ao tocar na busca.

## D-172 — O nome passa a ser voalar (28/12/2026)
- Decisão da fundadora. Troca de "voalá" para "voalar" no app, no título, no Android e no site. Instagram: @voalar.app.
- Logo: a da marca nova sem o acento, com um "r" desenhado no mesmo traço; o "o" (janela com sol) e o ícone não mudam.
- Ainda falta a versão oficial do "r" pela pessoa que desenhou a marca (a atual é adaptação nossa).

## D-173 — Fonte Inter em todo o app; paleta continua a nossa (28/12/2026)
- Decisão da fundadora sobre o kit da marca voalar: trocar a fonte (Open Sans e Lexend Exa saíram; tudo em Inter),
  mas manter a paleta atual do app (terracota #C8553D, terracota escuro #B04A33, creme #FBF4E9, tinta #2A211B).
- O kit (docs/marca/GUIA_VOALAR.md) traz outra paleta (#B85C45...). Vale a nossa; o kit será refeito com ela pelo designer.

## D-174 — Cidade não recebe nota direta; vale a média dos lugares (29/12/2026)
- Decisão da fundadora: avaliar a cidade inteira é injusto. A nota da cidade é a média das notas que a pessoa deu
  aos lugares daquele `destino_id`, mostrada em estrelas na folha do carimbo ("média dos lugares").
- Carimbo de viagem e carimbo sem viagem abrem a mesma folha (fotos, média, lugares). Notas antigas em
  `avaliacoes_cidade` ficam no banco, mas não aparecem mais.

## D-175 — Mensagens diretas (29/12/2026)
- Pedido da fundadora. Conversa de uma pessoa com outra, ao vivo, texto até 2000 letras.
- Cada pessoa escolhe em Ajustes quem pode escrever: só amigos (padrão) ou qualquer pessoa com conta.
  Responder é sempre possível em conversa que a outra pessoa começou. Bloqueio corta tudo nos dois sentidos.
- Regras no banco (migração 20261229100000): escrever só por função; limite de 30 mensagens por minuto e
  20 conversas novas sem resposta por dia (contra spam). Quem escreveu pode apagar a própria mensagem.
- Ícone de avião no topo do perfil com o número de não lidas. O olho ("ver como") foi para o cartão do perfil.
- Falta: aviso no celular (push) quando chega mensagem, junto com as outras notificações do celular.

## D-176 — Sem sobretítulos (29/12/2026)
- Pedido da fundadora ("cara de IA", desnecessário). Saiu a linha pequena colorida acima do título
  (ex.: "Perfil · Amigos", "Viagens", "Destinos dos sonhos") em todas as telas, inclusive nas que vinham do design.
  Não usar de novo. As telas do design ficam diferentes do arquivo nesse ponto por decisão dela.

## D-177 — @ e cidade de onde sai obrigatórios (29/12/2026)
- Logo depois de criar a conta, a pessoa escolhe o @ e a cidade de onde sai; "Continuar" só libera com os dois.
- Conta antiga sem um dos dois é levada uma vez para completar e volta ao Início. Quem já tem @ só mantém.

## D-178 — Folha do carimbo mais útil (29/12/2026)
- Cada lugar avaliado mostra o comentário e as fotos daquela avaliação (qualquer pessoa que pode ver o perfil).
- A dona tem "+ Avaliar mais um lugar" (busca na cidade, marca como visitado na viagem e abre a avaliação)
  e "Quanto custou": passagem e hospedagem, total em reais, só ela vê; a hospedagem entra sem nome na média por noite.

## D-179 — Descobrir vira feed; cartas de arrastar num botão (29/12/2026)
- Fundadora: "a principal funcionalidade dessa página [deve ser] um feed" com posts e avaliações de perfis públicos.
- Feed (`feed_publico`): avaliações com foto aprovada ou comentário, só de perfil público, sem bloqueados e sem contas de teste.
- Entre os posts entram fileiras com o que mais se procura em viagem. Ordem pela pesquisa MTur/Nexus e IBGE 2025: praia, depois comida e cultura, depois natureza.
- As fileiras são: praias (com selo Tripadvisor Travellers' Choice 2025 e fonte), premiados para comer e beber, lugares com história (curiosidades), natureza e "mais salvos no voalar".
- "Mais salvos" só aparece com 4 ou mais lugares salvos por 2 ou mais pessoas reais.
- Cartas de arrastar: botão ao lado da busca (`?arrastar=1`).
- O "não quero" das cartas fica na conta (tabela `lugares_pulados`, RLS própria), não só no aparelho. Fundadora: "arrastei e continua aparecendo".
- Lacuna: nenhum dos 87 premiados de comer e beber tem foto. Até ter foto, o cartão vira uma medalha com o prêmio.

## D-180 — Foto da viagem só com lugar (29/12/2026)
- Fundadora: "só dê pra colocar uma foto da viagem se estiver associado a um local".
- O banco agora exige o lugar: `viagem_fotos.place_id` é NOT NULL. O app já pedia o lugar ao postar.
- A folha do carimbo não tem mais "álbum" solto no topo. A foto da viagem aparece dentro do lugar dela.
- Se a avaliação do lugar já tem fotos, a do álbum não aparece de novo (em geral é a mesma imagem).

## D-181 — Um caminho só para foto de viagem; Descobrir pelo bolso (29/12/2026)
- Fundadora achou "muito confuso onde se deve colocar o lugar" (a mesma foto aparecia duas vezes).
  - "Postar fotos" na viagem só pergunta o lugar. Depois abre a avaliação dele, e a foto vai junto com a nota.
  - O cartão da viagem ("Viagens da galera") e a página da viagem mostram o álbum antigo e as fotos das avaliações de quem viajou, em lugares daquela cidade.
  - No perfil, a foto do álbum não aparece de novo se o lugar já tem foto da avaliação.
- Fundadora: o Descobrir é o único lugar dos posts, avaliações e recomendações. Precisa servir a quem tem pouco e a quem não tem limite.
  - "Seu bolso: Pouco / No meio / Sem limite" é o mesmo orçamento do perfil de viajante. A escolha muda a ordem das fileiras:
    - Pouco: passagens baratas saindo da cidade da pessoa, de graça e lindo, experiências baratas.
    - Sem limite: experiências que valem a viagem e estrelas Michelin primeiro.
  - Passagens: menor preço visto no Aviasales (função "voos"), com fonte no ⓘ.
  - O post mostra "Gastou R$ X por pessoa" quando a pessoa contou.
- Lacunas, sem inventar nada:
  - só 1 experiência "conforto" no Brasil;
  - premiados de comer e beber sem foto;
  - feed com poucas avaliações públicas.

## D-182 — Motivos para voltar ao Descobrir (29/12/2026)
- Fundadora aprovou as três ideias ("pode fazer todas").
- **Hoje no voalar.** Cartão escuro no topo que muda todo dia, com três itens: a passagem mais barata de hoje saindo da cidade da pessoa, um lugar com história e um passeio de graça.
- **Quanto você tem para viajar?** A pessoa digita um valor e vê os 3 destinos com mais sobra por dia: passagem e "sobra R$ X por dia". Tem link para a lista completa (Para onde dá).
- **Ficou mais barato.** Compara a passagem de hoje com a da última vez que a pessoa abriu o Descobrir (guardada no aparelho). Vale para cidades de lugares salvos e destinos favoritos. Só avisa queda de 5% ou mais e de pelo menos R$ 20.
- Os três usam uma só busca de voos por cidade de saída. Preço: menor visto no Aviasales, com a fonte no Info.
- Depois: aviso no celular (push) quando cair o preço, junto com o de mensagens.
- Ajuste (29/12, fundadora): "Quanto você tem para viajar" saiu. Não temos custo real de hotel e comida, então "sobra por dia" seria chute.
  - No lugar ficou "Ida e volta saindo de {cidade}", com botões Até R$ 300 / 500 / 800 / 1.200 / Qualquer valor. Usa só o preço real da passagem.
  - Essa fileira substitui a de passagens, para não repetir.
  - O valor inicial segue o bolso: Pouco = R$ 500, No meio = R$ 1.200, Sem limite = qualquer valor.
- O que aparece em "Hoje no voalar" sai das fileiras de baixo, para não se repetir.
- Cartão com foto que não carrega some.
- Post tem o botão "Quero ir", que salva o lugar.
- Ajuste 2 (29/12, fundadora): a fileira de ida e volta mudou.
  - Os botões de valor viraram um filtro deslizante ("Até R$ X", de R$ 50 em R$ 50, do menor ao maior preço visto).
  - Ganhou a aba "Ônibus ou carona": cidades a até 700 km, com a distância em linha reta e os botões "Ônibus" (busca no Google) e "Carona" (busca no BlaBlaCar).
  - Não há preço público de ônibus nem de carona, então essa aba não mostra preço.
- Premiados sem foto: nova busca pelo nome, no Wikidata (imagem do item) e no Commons (arquivo que cite o restaurante e a cidade), só com licença livre. Workflow "Fotos dos premiados", primeiro em modo amostra.
- Ajuste 3 (29/12, fundadora):
  - "Seu bolso" virou um chip só ("Bolso: No meio"), que abre as três opções.
  - "Hoje no voalar" ficou em terracota, não em marrom.
  - Cada item do "Hoje no voalar" tem nome e uma linha curta: preço, país ou "De graça, cidade".
  - Os itens do "Hoje no voalar" nunca se repetem: o aparelho guarda o que a pessoa já viu, e um item só volta depois que todos do mesmo tipo passaram. Nunca dois da mesma cidade no mesmo dia.
  - Premiados: a busca pelo nome acha os restaurantes no Wikidata, mas nenhum tem foto livre. Continua a medalha com o prêmio.
- Ajuste 4 (29/12, fundadora):
  - **Cartas de arrastar ocupam a tela.** A carta vai do topo até o menu, sem título. O voltar e o desfazer (só o ícone, só depois da 1ª carta) ficam por cima da foto.
  - **Baralho misto.** A cada 5 cartas: 3 do Brasil e 2 de fora.
    - Um tema por carta: praia, arte e cultura (alterna museu, centro cultural e histórico), natureza, muito visitado e lugar curioso.
    - As vagas de fora giram a cada bloco, e a ordem dos temas também.
    - Nunca a mesma cidade duas vezes na página, nem duas seguidas do mesmo país.
  - **Hoje no voalar sempre com preço (fundadora: "tem que ter os valores").** Os três mostram "Ida e volta R$ X". A história (curiosidade, ou um lugar histórico ou museu famoso) e o passeio grátis vêm só de cidades com passagem saindo da cidade da pessoa.
  - **Fotos.** O Commons nunca tinha sido procurado fora do Brasil (8.221 lugares sem foto, 1.269 famosos). O workflow "Fotos por localização" ganhou a opção mundo e roda todo dia às 15h17 UTC até esgotar.
- Ajuste 5 (29/12, fundadora):
  - **Ficha do lugar redesenhada.** Foto grande com o nome por cima e Quero ir como coração. Fatos com ícone e ações em ícones (como chegar, ligar, WhatsApp, site). Ida e volta saindo da cidade da pessoa, e "Mais em {cidade}" com fotos. Crédito da foto vai para o Info.
  - **Por que vale a pena (verídico).** Trecho do próprio artigo da Wikipédia/Wikivoyage em português, com link no Info (CC BY-SA). Regra rígida: só o presente (nada de "foi o maior", "até 1938"), nada de apelido ("conhecido como"), nada vago. Sem trecho, sem frase. Workflow "Por que vale a pena", diário.
  - **O que viver na sua cidade.** No Descobrir, os lugares da cidade da pessoa com "Já fui" para avaliar na hora. Some o que ela já avaliou.
  - **Destaque de outra pessoa vira story.** Tela cheia: capa da cidade, uma tela por foto de cada lugar (nome, nota, comentário), e no fim "Planejar viagem". Toque avança ou volta, segurar pausa. A dona continua vendo a folha (para editar).
  - **Hoje no voalar volta ao fundo marrom escuro** ("acho que o marrom fica melhor mesmo").
  - **O que viver em {cidade} e arredores.** Entram cidades a até ~120 km e os temas se alternam (praia, natureza, passeio, história, comida, mercado, arte), no máximo um museu por rodada.
  - **Quanto custou:** passagem é ida e volta; hospedagem é por noite, com noites (− +) e o total. "Onde ficou": nome, link do Google Maps e onde reservou (Booking, Airbnb, Direto, Outro), guardado em `trip_lodging.plataforma`.
  - **Especial da época (Carnaval 2027).** Qualquer festa da agenda (`eventos_destino`) em 3+ cidades nos próximos 75 dias vira fileira no Descobrir, com "Faltam N dias", datas e resumo. Ordem: cidades mais procuradas. Sem ranking de "melhor carnaval" (sem fonte) e sem preço (a passagem que temos não é da data da festa).
  - **Várias viagens à mesma cidade.** Um destaque por cidade ("Recife · 2 viagens"); dentro, uma aba por viagem (mês e noites), cada uma com os seus lugares, custo e roteiro. A avaliação vai para a viagem pela data da visita (gravada quando se avalia a partir da viagem), pelo roteiro dela ou pela última viagem antes da avaliação. No story de outra pessoa, cada viagem abre com o mês e as noites.
  - **Carnaval com público real.** A data, igual no país, vai uma vez no título. No cartão, o público que cada prefeitura/governo divulgou em 2025 (SP 16,5 mi, Salvador 11 mi, Rio 6,8 mi nos blocos, Olinda 4 mi, Recife 3,5 mi), com link no Info e o aviso de que cada um conta de um jeito. BH, Ouro Preto e Florianópolis sem número verificado: sem número. Colunas `eventos_destino.publico*` e `foto*` (foto da festa no Commons, gravada pela curadoria).
  - **Lugares do Wikidata para todas as cidades (workflow "Lugares do Wikidata", a cada 4 h).** Por código IBGE: praias, cachoeiras, ilhas, mirantes, parques, museus, catedrais, fortes, mercados, teatros, com foto livre do Commons e fama = nº de Wikipédias. Já existente só é completado. Cidades mais procuradas primeiro; revisão a cada 60 dias. Cidade pequena pode ter pouco no Wikidata: aí entra a pesquisa (descobertas).
  - **Página da cidade:** tocar no lugar abre os detalhes; a dica "antes de ir" de um lugar aparece na linha dele e na página dele; o bloco "Antes de ir" fica só com dicas gerais da cidade.
  - **Postar foto (29/12):** abertura animada "Vamos registrar sua viagem" com 3 polaroids das viagens mais recentes (nunca mais de 3; foto de reserva sem nome de cidade), rota e avião; "Escolher da galeria" ou "Tirar foto agora". A foto vem primeiro; depois onde foi, nota e legenda. A legenda é a avaliação do lugar (mantém gasto, wifi e objetivo de avaliação anterior). Fim: carimbo "Viagem registrada".
  - **Lugares do interior (29/12):** coleta turística do OpenStreetMap (praias, cachoeiras, mirantes, parques, histórico, museus, mercados, lazer) pelo contorno oficial do município (IBGE:GEOCODIGO) em todas as cidades; 4 buscas paralelas a cada 6 h. "O que viver na sua cidade" completa com lugares com foto quando faltam famosos.
  - **Tempo entre paradas e mapa por dia (29/12):** entre cada parada do roteiro, tempo a pé e de carro pelas ruas (serviço aberto do OpenStreetMap, sem chave; sem ele, estimativa pela distância); o modo que compensa (até 20 min a pé) vem primeiro. Com hospedagem no mapa, aparece "Da hospedagem" até a primeira parada; sem ela, convite para mandar o link. Aba Mapa abre em "Todos os dias": cada dia com sua cor, caminho pelas ruas e etiqueta "Dia N" que abre aquele dia.
  - **Ordem automática e horário de funcionamento (29/12):** o roteiro sai na ordem do caminho mais curto a partir da hospedagem (até 8 paradas: testa todas as ordens; acima: 2-opt). Refeições ficam na hora; nenhum lugar vai para horário em que está fechado (horário do OpenStreetMap, lido por `lib/horario.ts`; sem dado, vale o período típico da categoria). Chegada e volta também ficam numa região. Roteiros existentes se reorganizam sozinhos quando economiza 15% e 0,8 km, salvo se a pessoa mexeu na ordem com Subir/Descer/Horário. Parada longe de todo o dia e perto de outro vai sozinha para lá, se estiver aberta naquele dia (fundadora: "automaticamente"); avisa numa linha. Quem mudou o dia na mão manda. Parada fechada no horário: aviso em vermelho. Mapas não desenham linha reta, só o caminho pelas ruas.
  - **Horários reais e pôr do sol (29/12):** cada parada começa quando a anterior termina mais o caminho (tempo de visita estimado por tipo de lugar, `lib/agenda.ts`); almoço a partir de 12h, jantar a partir de 19h; espera o lugar abrir e avisa se fecha antes. Hora marcada vale como "não antes de". Pôr do sol calculado (NOAA) com o fuso da cidade dado pelo Open-Meteo; aparece no cabeçalho do dia e no lugar ao ar livre onde a pessoa estará ("Fique até 17h15: pôr do sol daqui").
  - **Plano de chuva (29/12, padrão para todas as cidades):** só com previsão de verdade (Open-Meteo, até 15 dias), nunca com clima típico. Chuva provável (60%+ ou código de chuva/trovoada): cada parada ao ar livre (praia, natureza, parque, mirante, trilha) troca sozinha por lugar coberto até 3 km, aberto na hora, com foto e fama primeiro. De dia: museu, mercado, galeria, centro cultural, igreja, palácio; teatro e casa de show só à noite. Aviso azul com "Voltar" por troca; o que voltou não troca de novo.
  - **Tempo de visita de quem foi (29/12):** Postar e o formulário de avaliação perguntam "Quanto tempo ficou?" (30 min a meio dia) e "Foi de" (manhã, tarde, noite), opcionais, um toque. Colunas `avaliacoes.tempo_min` e `periodo`; a função `tempo_de_visita` devolve só a mediana e contagens com 3+ avaliações. O roteiro usa esse tempo real no lugar da estimativa por tipo.
  - **Post no feed (29/12):** cada post do Descobrir tem um coração só ("Quero ir", com quantos querem ir; fundadora: "o quero ir já é uma curtida") e comentar (mesma regra das fotos: só perfil público, bloqueio vale; sem conta leva a entrar), o nome abre o perfil, etiquetas curtas com o que a pessoa contou (tempo, período, Wi-Fi, acessibilidade, objetivo, gasto), quantos querem ir ao lugar e "Ver o roteiro dessa viagem" quando a viagem de quem postou é pública. `feed_publico` devolve `foto_ids`, esses campos, `querem_ir` e `roteiro_id`.
  - **Mosaico (29/12):** cada cartão novo vai para a coluna mais curta medida na tela (antes alternava e uma coluna ficava vazia).
  - **Variedade no mural (29/12, todas as cidades):** `lib/variar.ts` reordena cada página sem tirar nada: o mesmo tipo de lugar (primeira palavra do nome: fonte, igreja, praça, largo) não se repete em 4 cartões, nem a mesma categoria mais de 2 vezes seguidas, considerando o que já está na tela. Obras de trânsito (rótula, viaduto, trevo, complexo viário, túnel) saem do mural.
  - **Foto que falha no mural (29/12):** o Commons às vezes recusa por excesso de pedidos (429) e o cartão ficava branco. Agora a foto tenta de novo duas vezes, qualquer imagem do Commons que falhe tenta a miniatura direta do servidor de imagens (`ligarResgateDeFotos`), e se nada vier o cartão some. Solução definitiva seria guardar as fotos no nosso armazenamento (tem custo de tráfego; decidir antes).
  - **Post do feed redesenhado (29/12):** nome do lugar e estrelas sobre a foto; uma linha de ações (coração "Quero ir", comentar com número, "Roteiro" pequeno à direita); texto como legenda ("Lorena Espaço muito..."); detalhes numa linha cinza; comentários abrem depois da legenda.
  - **Roteiro do post (29/12, correção):** só aparece se o lugar está nos itens daquela viagem pública ou se a data da visita cai nas datas da viagem. Antes bastava ter uma viagem pública para a mesma cidade e mostrava roteiro errado.
  - **Carimbo da cidade no post (29/12): testado e retirado.** Fundadora: em todos os posts vira repetição; inovar por outro caminho.
  - **Do post para a viagem (29/12):** botão terracota na linha de ações. Com viagem ativa para a cidade: "Na minha viagem" põe o lugar no roteiro (dia 1, tarde; a ordem e o dia se ajustam sozinhos) e vira "Na viagem". Sem viagem: "Viajar para cá" abre a viagem nova da cidade com o lugar guardado (mesmo caminho do mapinha). Sem conta: entrar.
  - **Passagem no post (29/12):** "De {saída}: ida e volta a partir de R$ X" quando há preço real para a cidade (mesma busca da fileira de passagens, Aviasales, fonte no Info). Sem preço, a linha não aparece. O roteiro do autor virou link de texto abaixo.
  - **Post menos "vendedor" (29/12, fundadora: "muito gritando"):** o botão de viagem virou só o ícone da aba Viagens com um "+" pequeno (visto verde quando já está na viagem), na cor das outras ações. O preço da passagem saiu de cada post; fica uma vez só na fileira de passagens.
  - **Dica do ícone de viagem (29/12):** "Leve para sua viagem", balão escuro sobre o ícone, só no primeiro post de uma cidade em que a pessoa tem viagem e só uma vez por aparelho (some ao tocar nele ou no ícone).
  - **Varredura de lógica (29/12):**
    - Curtir e comentar foto de avaliação agora respeita perfil privado (só amigos e a própria pessoa); antes bastava a foto estar aprovada. `privado.pode_ver_foto` (migração `pode_ver_foto_respeita_privado`).
    - Viagem em andamento conta como viagem válida no mural da cidade ("No roteiro") e nas "minhas cidades" do Descobrir; antes só viagens futuras. `fimDaViagem()` em `lib/datas.ts`.
    - "Hoje" em UTC trocado por `hojeLocal()` no perfil visto por outra pessoa, nas mensagens e no remontar do roteiro (das 21h à meia-noite contava como amanhã).
    - Números públicos sem contas de teste: notas (também a visão `v_notas_lugares`), gastos, "bem avaliados", "mais queridos", tempo de visita e "querem ir" do feed contam só pessoas reais (contas e2e.* continuam vendo os próprios dados de teste, para os testes). `privado.e_teste`, `public.conta_de_teste`.
    - Aeroporto e rodoviária saem do "Tudo" da cidade (no Rio o 1º lugar era o Aeroporto Santos Dumont); aparecem se a pessoa buscar pelo nome.
    - Limites diários (fotos, álbum e os de `limite_diario`) não furam mais com envios simultâneos (trava por pessoa).
    - Editar o perfil sem mexer na cidade não apaga mais a cidade de saída (antes gravava vazio e a pessoa caía em "completar cadastro"). `salvarPerfil`.
    - Conferido e certo: mensagens (bloqueio e "quem pode mandar"), feed sem perfil privado, viagens próximas/feitas, banco sem avaliação ou foto órfã.

## 29/12/2026 — Auditoria de segurança pré-lançamento
- Função `aulas` não devolve mais a mensagem de erro bruta (em falha de rede ela trazia o endereço com a chave do YouTube).
- `erros_app` (aberto a quem não tem conta) com limite de tamanho em todos os campos.
- "Onde quem foi ficou" (`hospedagens_de_quem_foi`) só mostra hotel, pousada, Airbnb e hostel: tipo "outro" pode ser casa de alguém.
- Android: `allowBackup=false` (a sessão não vai para backup do Google nem sai por `adb backup`).
- Planeta de fotos monta a imagem sem innerHTML; botão de atualizar o app só abre APK do nosso GitHub.
- Dependências de desenvolvimento atualizadas (`npm audit fix`); as de produção não tinham falhas.
- `tools/seguranca/ataque.mjs` ganhou 12 checagens (funções do banco e do servidor).


## 29/12/2026 — Auditoria de código
- Lugares do Wikidata (`wd-`, 4.025) não abriam: a página voltava para o Descobrir e sumiam de viagens e salvos. Regra única `ID_DA_BASE`.
- Telas com id no endereço (perfil, lugar, viagem, cidade, conversa, roteiro) recomeçam do zero quando o id muda (`PorEndereco`).
- Buscas por texto, o @ do cadastro e trocas de lugar/idioma descartam resposta atrasada.
- Conflito de datas ignorava "Já fiz" por um campo que não existia (`comoPeriodo`, `Diagnostico.registrada`).
- Compartilhar perfil e convite usam a folha do Android no app; exportação de dados não cancela mais no Safari.
- Sessão que falha ao ler não fica "carregando" para sempre; Descobrir para de girar sem internet.
- Lógica dos avisos em `lib/avisos.ts` (fim do ciclo abas ↔ tela de avisos).
- Teste novo: `tools/e2e/troca-rapida.mjs`.

## 29/12/2026 — Desempenho
- Telas que não abrem o app saíram do arquivo principal (913 → 790 KB; 267 → 236 KB comprimido).
- Leituras iguais ao mesmo tempo dividem uma resposta (`lib/emVoo.ts`); qualquer escrita ou troca de conta invalida. Não é cache.
- Fotos locais: JPEG progressivo sem perda (mesmos pixels) e miniatura de 320 px (`fotos/mini`) para pinos, selos e cartões pequenos (`srcset`, `sizes=auto`).
- Porta baixa só a foto da vez e a próxima. Mapa (maplibre) só baixa quando o espaço dele chega perto da tela.

## 29/12/2026 — Desempenho, 2ª etapa (aprovada pela fundadora)
- Quem tem conta abre direto no perfil; o Início sem conta não é mais desenhado (nem baixa fotos) enquanto a sessão carrega.
- Fotos do Commons: miniatura direta em larguras padrão, escolhida pelo tamanho na tela (srcset); o link Special:FilePath
  fica como reserva. Carrossel de capa baixa só a foto da vez e a próxima; a primeira com prioridade.
- Fotos embutidas de 1280 px ganharam versão de 800 px (fotos/media, 26 arquivos, 2,4 MB a mais no APK).
- Fotos enviadas: o aparelho gera <nome>.mini.jpg (480 px) ao enviar; grades, carimbos e mapa usam a miniatura.
  Quem pode ver a original pode ver a miniatura (regra no Storage); a moderação mostra as duas. Sem custo.
  As 38 fotos antigas seguem sem miniatura (caem na original).
- Medido (4G lento simulado, CPU 4x): app aberto com conta, LCP 10,0–10,4 s → 5,2–5,5 s. Viagem: fotos baixadas
  3,75 → 1,37 MB. Descobrir: 6,3 → 3,8 MB.

## D-183 — Criar conta como passagem "de você para o mundo" e voltar minimalista (31/12/2026)
- **Contexto:** um testador não conseguiu criar conta no iPhone (o aviso de instalar cobria o botão) e a fundadora achou
  a tela sem cara de cadastro, sem movimento e sem valor à vista.
- **Decisão:** sem conta, o aviso de instalar só aparece na porta; o Início tem o convite na página e "Entrar" no topo.
  "Crie sua conta" fica no alto, com o planeta girando (cidades com foto) e o cadastro numa passagem "De Você → Para o
  mundo": o nome vira a origem, o avião anda a cada campo, Google primeiro (quando ligado) e, ao criar, carimbo
  "Boa viagem, Nome. Passagem emitida" e o avião decola antes da tela do código (sem animação para quem pede menos movimento).
- **Voltar:** no app todo é só a seta, sem caixa (área de toque de 44 px). Sobre foto mantém o círculo translúcido.
- **Não feito (sincero):** pedir a data de nascimento depois de criar a conta. Criaria conta de menor de 18 antes de
  saber a idade (risco de LGPD). A data continua na passagem só para quem não confirmou a idade antes.

## D-184 — Data de nascimento exata, gênero e o novo "Seu jeito de viajar" (31/12/2026)
- **Pedido da fundadora:** guardar a data de nascimento exata de cada pessoa e o gênero, e fazer perguntas que
  façam sentido para a idade, curtas, puláveis (menos a data), sem tela poluída. Substitui a parte da D-011
  que dizia "não pergunta idade nem gênero".
- **Onde fica:** `profiles.birth_date` e `profiles.gender` (mulher, homem, outro, nao_dizer). Só o dono lê
  (RLS); nenhuma função pública devolve essas colunas. Respostas cruas em `travel_preferences.respostas`.
  Aviso de privacidade atualizado (versão 31/12/2026). A cópia dos dados inclui os campos novos.
- **Fluxo:** data pedida na porta (1.1) ou no cadastro e gravada ao criar a conta. Conta antiga ou pelo Google
  sem data passa uma vez por `/bem-vindo/perfil?completar=1`. Menor de 18 vai para a tela de menor.
- **Perguntas (uma por tela, um toque):** gênero; com quem viaja; qual é a sua viagem (fotos); depois por idade
  (18–26: gasto por dia e famosos ou escondidos; 27–40: gasto e trabalho na viagem; 41–59: gasto e planejado ou
  improviso; 60+: escadas e ritmo; "com pais ou avós" também pergunta escadas); mulher sozinha: voltar antes de
  escurecer; comida. Termina com o nome do perfil sobre uma foto ("Exploradora da natureza").
- **Para que serve cada uma:** vira as preferências que o app já usa (ordem do Descobrir, roteiro, restaurantes
  por dieta, período do dia, evitar caminhadas longas, orçamento). Não perguntamos o que o app ainda não usa
  (milhas, sem lactose/glúten), para nada ser coletado à toa.
- **Base:** pesquisa de 31/12 (research_notes/Dores de viajar por geração); números ainda a conferir na fonte.
- **Revisão de lógica (31/12, fundadora):** o perfil vale para todas as viagens, então sai o que muda a cada viagem
  ("vai trabalhar na viagem?"); gasto vira hábito ("costuma gastar"). Escadas e acessibilidade e o gasto passam a valer
  para todas as idades. "Voltar antes de escurecer" diz que vale para todos os roteiros (o planejador não sabe quem vai
  em cada viagem). Respostas de perguntas que saíram do caminho (voltou e mudou) não são gravadas. Texto neutro para
  Outro e Prefiro não dizer. "Cidades com a sua cara" vem de destinos.tipos + dados/perfilDestinos.json (lote 1: 7 de 214).

## D-185 — Início sem conta vira baralho de destinos; "Criar conta" leva direto ao cadastro (31/12/2026)
- **Pedido da fundadora:** o Início sem conta parecia catálogo (4 blocos iguais de fotos); ela escolheu o baralho.
- **Como ficou:** uma cidade por vez (curadoria de `destinos` com foto, genérico por destino_id), arrastar ou tocar
  em coração e X. O cartão traz região e um gancho real (quem vai, de `perfilDestinos.json`, ou os tipos da cidade).
  Rodadas de 5 cartas variadas (praia, história, natureza, comida, exterior), só arrastar (Amei / Não amei, com dica animada até o primeiro toque). No fim: leque das que amou, "Seu lado: X e Y" (tipos das escolhidas) e "Criar conta e guardar". Sem abas e sem pergunta de dinheiro (fundadora, 31/12).
  As escolhidas ficam no aparelho e viram favoritos quando a pessoa entra. Saem do Início sem conta os blocos
  destaque, No Brasil e Lá fora; ficam Lugares curiosos, o convite e a busca.
- **Porta (revisto 31/12):** "Criar conta" abre o baralho; o fim do baralho ("Criar conta e guardar") leva ao cadastro. Saem "Explorar sem conta" e "Conhecer o app".
- **Frase de cada carta:** escrita à mão por cidade (`dados/fraseDestinos.json`, fonte: artigo da Wikipédia em português, cada fato conferido no texto). Lote 1: 43 de 214 cidades; Goiânia e Palmas ficaram de fora (fato não confirmado). Sem frase: os 3 lugares mais conhecidos (lugares.fama), sem nomes em inglês. Substitui o
  "Começar" da D-157/28-12.

## 31/12/2026 — Feedback da primeira usuária nova
- Avaliação e Postar sem "as fotos são minhas" (já está nos Termos) e sem "Quanto tempo ficou?".
- Quem vê a viagem feita segue o perfil: público mostra para todos.
- Uma busca só (busca_geral): cidades e lugares, sem acento e com erro de digitação; a barra não muda ao abrir.
- Valor por pessoa aparece depois do objetivo, com a pergunta certa (refeição, passeio, compras).
- Contra lugar duplicado: o banco já recusa o mesmo nome na mesma cidade; o cadastro mostra os parecidos
  ("Já está no app?") e o Postar só oferece cadastrar depois que a busca respondeu.
- "Onde você já foi?" (cadastro, depois de "quer conhecer", e em /ja-fui): marca cidade sem foto e sem data.
  Guarda só a cidade (cidades_visitadas); o carimbo no perfil não mostra data, para não inventar quando foi.

## 01/01/2027 — Fotos de quem foi em todo lugar
- Foto publicada entra na hora (já era assim desde 19/11): quem posta responde por ela. Denúncia esconde a foto
  até ser revista (necessário para tirar do ar o que for denunciado; não é aprovação prévia).
- Sem foto nossa (base/curadoria), a foto de quem foi vira a capa: roteiro, página do lugar, mapinha e cidade.
- Foto grande (roteiro e capa do lugar) vai passando: a nossa primeiro, depois as de quem foi, a cada 4 s.
  Miniaturas de lista ficam paradas (muitas girando cansam e gastam internet).
- Cada foto de quem foi mostra o @ de quem postou; tocar abre o perfil (sem conta, leva para criar conta,
  como qualquer perfil).

## 01/01/2027 — "Quando dá para ir" no Início
- O cartão "Planejar nova viagem" deixou de sugerir cidade genérica: usa as favoritas ("quero conhecer") sem viagem
  e onde a pessoa ainda não foi, e mostra a passagem ida e volta mais barata vista dos próximos 6 meses, saindo da
  cidade dela (das 3 primeiras favoritas, a mais barata). Fonte no (i): Aviasales, por pessoa, pode mudar.
- Tocar abre a viagem nova já com a cidade, a data e as noites desse voo (antes abria em branco).
- Sem preço visto, só a sugestão (nunca inventamos). Guardado no aparelho por 12 h.
- Por quê: o risco nº 1 do produto é a pessoa não voltar entre uma viagem e outra. "Quero conhecer" vira
  "dá para ir, e quando", com dado real, e o preço muda: motivo para abrir o app de novo.

## 01/01/2027 — Faixa "Sem conexão" só quando o servidor está mesmo fora
- Erro 500/501 (o servidor respondeu, mas uma consulta falhou, ex.: tempo esgotado) não acende mais a faixa.
  Fora = 502 a 599 (inclui 540, projeto pausado) ou a rede não chegar.
- "Conexão de volta" some sozinha depois de 10 s. Antes, um único 500 deixava a faixa verde na tela até tocar
  em Atualizar, empurrando a tela 44 px para baixo.

## 01/01/2027 — "Hoje no voalar" respeita o bolso
- Pedido da fundadora: com Bolso "Pouco", o "Hoje" mostrava passagem de R$ 10.814. Agora só cidades com ida e
  volta dentro do bolso: Pouco até R$ 1.500, No meio até R$ 4.000, Sem limite sem teto (por pessoa). Se nada
  couber, as 3 mais baratas. História e passeio grátis do "Hoje" também vêm só dessas cidades.

## 01/01/2027 — "Hoje no voalar": uma foto por vez, com o motivo de ir
- Pedido da fundadora: uma foto grande passando de cada vez, com o preço da passagem e "por que eu viajaria para
  conhecer esse lugar". Sem a caixa escura: título como as outras seções, foto 4:5, pontinhos, passa sozinha a cada
  5 s (para quando a pessoa mexe; sem movimento com "reduzir movimento"). Até 5 lugares, um por cidade.
- Motivo = trecho da Wikipédia já gravado (`lugares.porque`), mostrado como está, com a fonte no (i). Só entra o que
  responde à pergunta (`lib/motivoDeViagem.ts`): alcance amplo (mundo, Brasil, América Latina, UNESCO,
  cartão-postal); fora texto local ("do bairro"), cortado, com negação, e tipos que ninguém viaja para ver (ponte,
  prédio, estádio, estação, rua...). Com menos de 3 cidades com motivo, volta o trio antigo.

## Primeira abertura rápida e banco lento sem tela enganosa (01/01/2027)
- Pedido da fundadora: abrir rápido, sem esconder conteúdo nem parecer pronto antes da hora; falha do banco não pode
  sumir com a seção sem explicação.
- Decidido: o meu perfil abre com a cópia do aparelho (dados reais da última vez) e troca pelo atual; o que ainda não
  chegou aparece como bloco que pisca, não como "0"; falha do banco no Perfil e em Viagens mostra "Não deu..." com
  "Tentar de novo" (nunca "Perfil não encontrado" nem "Nenhuma viagem marcada").
- Sem custo: cache das cidades em destaque no próprio banco (pg_cron, a cada 30 min) e uma função que busca a capa de
  várias cidades de uma vez.

## Abertura sem espera, teste de aparência e capacidade (01/01/2027)
- Perfil sem cópia no aparelho mostra só a estrutura (barra, cartão, menu) com blocos que piscam; nenhum dado
  provisório. "Hoje no voalar" guarda lugares e fotos (nunca preço) por 6 h; preço sempre vem da busca do dia.
- Teste de aparência: o design é comparado na fonte Inter (D-173) e com o nome voalar (D-172), como já era com os
  emojis (D-037). Limite continua 2%. Tela mudada por decisão da fundadora só vira "referência aprovada"
  (`tools/visual/aprovadas.json`) com o "pode" dela (U.4). O teste visual não segura mais o APK de teste.
- Capacidade: roteiro pronto (`tools/capacidade/`), só depois da coleta; nenhum teste de carga com a coleta rodando.
- 01/01/2027, U.4 (fundadora: "pode gravar"): 1.1, 1.5, 5.1, 5.2, 5.3, 5.4, 5.5, 5.7, 5.13, 5.14, 5.15 e 5.16 passam a ser
  comparadas com a tela atual (`tools/visual/aprovadas/<id>.png`, lista em `aprovadas.json`). Limite 2% igual. As
  demais 147 seguem comparadas com o design. As 4 que falham só no CI (7.3, 28.7, 5.9, 5.10) não foram aprovadas:
  seguem em investigação. Para mudar uma tela aprovada de propósito: nova decisão dela e `--gravar-aprovadas`.
- 01/01/2027, causa das 4 telas que falhavam só no CI: a máquina do CI desenhava as letras um pouco diferente deste
  ambiente (suavização). Corrigido no teste (`--font-render-hinting=none` e afins no navegador do compare.mjs), sem
  aprovar nada: 7.3, 28.7, 5.9 e 5.10 passam contra o design. CI verde: 159 de 159, limite 2%.
- 01/01/2027, publicação de funções: só pelo roteiro do GitHub (`funcoes.yml`), a partir do `main`, com aprovação da
  fundadora no ambiente `supabase-producao` e a chave guardada só nesse ambiente. Nada de colar código no painel.
  O importador v27 no ar já tem a correção (igual ao repositório, menos uma anotação de tipo): não será republicado
  enquanto a coleta roda; a próxima publicação dele vai pelo roteiro.

## Da vontade à viagem com menos toques (01/01/2027)
Feedback de testador: "entediante, não foi feito para diminuir os cliques, falta algo mais integrado". Fluxo escolhido:
ver uma cidade com passagem -> viagem criada (o caminho central do produto).
- A passagem vista (cartões "Passagens saindo de...", "Hoje no voalar", "ficou mais barato") leva a data junto:
  `/cidade/<id>?ida=&noites=`. A cidade mostra a data numa linha acima do "Planejar" e a repassa.
- Nova viagem com cidade e data já escolhidas vai direto ao resumo "Sua viagem" (cada item com "Alterar"); sem data,
  começa pela etapa 1 como antes. Vale também para o cartão "Planejar nova viagem" e o "Para onde dá".
- O orçamento já escolhido (perfil de viajante ou o "bolso" do Descobrir) vem marcado; a pessoa muda com um toque.
- "Alterar" no resumo volta ao resumo (antes passava pelas etapas seguintes). Noites e pessoas passam pela data.
- Resumo ganhou "Quando" e "Quem vai" com "Alterar" (antes data, noites e pessoas não tinham como mudar dali).
- Coração "Quero conhecer" na tela da cidade (com conta): a mesma lista de destinos favoritos que alimenta Início,
  Descobrir, "Quando dá para ir" e a ideia do "Planejar nova viagem".
- Preço não vai na data repassada: é "o menor visto"; o preço da data é buscado de novo no planejamento.
Medido (e2e.ana, Descobrir -> cartão de passagem, versão anterior x nova): 6 toques e 4 telas até "Criar viagem"
(7 escolhendo o orçamento) -> 3 toques e 1 tela, com orçamento e data já preenchidos.

## Salvos que viram roteiro e coração nos cartões de passagem (01/01/2027)
- **Lugares salvos entram com controle.** Antes, ao criar a viagem, todos os "Quero ir" da cidade (e o "+" da cidade)
  entravam no roteiro sem a pessoa ver. Agora o resumo mostra "Seus salvos em <cidade>", todos marcados; um toque tira.
  Só os marcados entram.
- **Aba Roteiro:** os salvos da cidade que ainda não estão no roteiro aparecem com "Pôr N no roteiro". Some quando todos
  já estão. Não mostra o que a pessoa tirou do roteiro (ela já decidiu). Nada repete (colocarNaViagem confere).
- **Coração nos cartões de passagem** (Descobrir e Hoje): mesma lista de destinos favoritos (favorite_destinations),
  sem segundo sistema. Cidade, cartões, Início/perfil e "Quando dá para ir" usam a mesma tabela. Sem conta: não grava
  e mostra "Crie uma conta para guardar destinos." com Criar conta e Entrar.
- **Destino desejado que virou viagem:** em "Destinos que curti" mostra "Viagem em DD/MM" e abre a viagem. Cidade onde
  a pessoa já esteve mostra "Você já foi". Continuam na lista: foi ela que marcou; tirar sozinho seria perder dado dela.
- Passos: guardar um destino visto numa passagem: abrir a cidade + coração + voltar (3) -> 1 toque no cartão.
  Pôr no roteiro um salvo que ficou de fora: "+ Adicionar lugar", procurar no Descobrir, adicionar (3 ou mais, e
  lembrar o nome) -> 1 toque.

## Auditoria de uso, primeira vez (01/01/2027)
Revisão dos caminhos com e sem conta (porta, baralho, Descobrir, cidade, passagens, planejamento, salvos, viagem,
social). Só correções claras; nada de redesenho.
- **Baralho sem conta:** "Amei" e "Não amei" pareciam botões mas não respondiam ao toque (só arrastar). Um toque
  batia na foto, a dica sumia e nada acontecia. Agora os dois respondem ao toque e ficam à vista para quem toca;
  arrastar continua igual (D-185 preservada). Também atende à regra de acessibilidade "arrastar precisa de
  alternativa" (WCAG 2.5.7).
- **Cidade de saída sem conta:** o Descobrir sem conta não mostrava passagens e não dizia por quê. Quando a saída não é
  conhecida, aparece "De onde você sai?" com o mesmo campo e a mesma gravação do "Para onde dá"
  (salvarCidadeDeSaida). Sem conta fica só no aparelho; ao criar a conta vai para o perfil, então o cadastro já vem
  com a cidade (não pergunta duas vezes). Some depois de escolher; troca-se no perfil ou no "Para onde dá".
  Não é sistema novo: reusa plano.origem. Pergunta a cidade, não a localização (nenhum pedido de GPS).
- **Voltar do perfil de outra pessoa** volta para onde a pessoa estava (Descobrir, post, amigos). Antes levava sempre
  para Amigos. Sem tela anterior (link aberto direto), continua indo para Amigos.
- **Experiências da viagem:** "Ver o lugar" abre o lugar já com a viagem e o dia que a pessoa via; "pôr no dia" fica a
  um toque, sem escolher de novo.
- **Filtros de Minhas viagens:** "Já feitas" quebrava em duas linhas a 390 px; agora fica numa linha (em telas mais
  estreitas o terceiro desce).
- **Pedidos à toa sem conta:** o Descobrir pedia eventos e favoritos ao banco sem sessão e recebia 401 toda vez. Sem
  conta esses pedidos não saem mais.
Não feito, de propósito: menu diferente com e sem conta (D-185 e 28/12); cadastro longo (@, cidade e "Seu jeito de
viajar"), que é decisão registrada e pulável; espaço vazio no topo do cadastro (D-183).

## D-186 — Horário de funcionamento no roteiro: três estados, avisar e nunca mexer sozinho (01/01/2027)
Pedido da fundadora depois do Teatro Santa Isabel marcado às 23h40 numa sexta (Recife).
- **Causa do 23h40:** o lugar salvo entrava na viagem sempre no fim do dia (`colocarNaViagem`, `adicionarItem`,
  mover de dia com `ordem 99`). A agenda empilha as paradas, então caiu depois do bar. Agora entra na posição do
  período (antes da primeira parada de período mais tarde) e mudar de dia também respeita o período.
- **Três estados por parada:** Compatível (aberto a visita toda), Conflito (fechado na hora, ou fecha antes de acabar
  a visita) e Não confirmado (sem horário que dê para ler). Sem horário nunca vale como "aberto" para avisar, e
  também não vale como "fechado" para esconder: só aparece aviso de "não confirmado" fora do comum (antes das 7h ou
  a partir das 22h, fora de bares e casas noturnas), para não encher a tela.
- **No conflito:** uma frase curta ("Não abre na sexta. Abre no domingo, 14h." / "Fecha às 17h: dá 30 min de visita.")
  e três ações: Mudar horário, Trocar, Manter. Nada sai do roteiro sozinho. "Manter" vale para aquele horário; se o
  horário da parada mudar, o aviso volta.
- **Feriados nacionais** (leis federais) entram no cálculo; se o lugar não diz nada sobre feriado, avisa "Feriado:
  confirme o horário antes de ir". Estaduais, municipais, Carnaval e Corpus Christi ainda não.
- **Fonte e data do horário** ficam gravadas (`horario_fonte`, `horario_url`, `horario_em`) e aparecem no ⓘ.
  Ordem de confiança: site oficial > canais oficiais > fonte pública/institucional > OpenStreetMap > avaliações.
  Pesquisa à mão, com fonte citada, gravada por SQL; nada de API paga nem consulta em massa.
- **Avaliações** só complementam (ex.: alguém foi à noite e estava fechado): hoje há 5 avaliações no app e nenhuma
  fala de horário, então não há cruzamento a fazer ainda.
- **Horários em português da curadoria** ("Terça a Sábado: 11h30–23h") passam a ser lidos quando dá para entender a
  regra inteira; o que tem só a hora de abrir, "até o último cliente" ou erro de digitação continua "não confirmado".

## D-187 — Horário no planejamento: não pôr lugar fechado sozinho, propor o que dá, respeitar a escolha (01/01/2027)
Pedido da fundadora: "não quero resolver com textos soltos"; o planejador não deve pôr um lugar num horário em que se
sabe que está fechado.
- **Automático** (salvos -> roteiro, baralho): o lugar vai para o dia e período em que abre, o mais perto do que cabia.
  Se não abre em nenhum dia da viagem, não entra: fica nos salvos, desmarcado, com "Não abre nos dias da viagem".
  Sem horário conhecido, entra como antes (falta de dado nunca é "fechado").
- **Manual**: pode pôr onde quiser. A escolha já mostra o que está fechado ("Dia 1 · fechado") e o botão principal é
  a alternativa; "mesmo assim" grava a escolha consciente (`trip_items.horario_ciente`), e o aviso não se repete.
  Mudar a parada de dia ou de hora desfaz a escolha (o aviso volta se houver conflito no horário novo).
- **Roteiro**: o estado fica sob a hora (indicador); só o fechado ganha um bloco no cartão, com a saída em um toque e
  "Manter". O "Trocar" de texto saiu do bloco (o ícone do cartão já troca).
- **Graus**: fechado (fonte oficial), provavelmente fechado (OpenStreetMap), sem visita (horário de visitação), a
  confirmar (sem dado, só em hora fora do comum).
- **Avaliações**: não confirmam aberto nem fechado. Hoje há 5 avaliações no app, 2 com período e nenhuma sobre
  horário; usar "o melhor período segundo quem foi" só com 3 ou mais avaliações concordando, separado do horário oficial.
- **Teatro Santa Isabel**: visitas guiadas grátis aos domingos às 14h, 15h e 16h (Prefeitura do Recife); espetáculos
  têm agenda e ingresso à parte. Gravado como `horario_tipo = visitacao`, com nota. A viagem da fundadora não foi mexida.

## D-188 — Contraste da marca por tokens (A.1, aprovado pela fundadora em 01/01/2027)
Pedido: "Pode escurecer o terracota dos botões", com o tom mais perto do atual que passe de 4,5:1.
- **Botão** (`--acao`): #C45038, branco em cima 4,61 (era #C8553D, 4,35; no escuro #D9654B, 3,55). #C75138 passava
  com 4,50 exatos, sem folga para arredondamento de tela; #B84A33 (5,17) escurecia mais que o necessário.
- **Texto e link terracota** (`--azul`, claro): #B34933, 4,6 ou mais em todos os fundos claros usados (creme, areia,
  branco). Selecionado (rosa-claro) #A74630 (era #B04A33, 4,4). Abas inativas #6F6257 (era #8a7a6c, 3,2 a 4,0).
- **Um token, várias telas**: 31 regras com `#C8553D` fixo e texto branco passaram a `var(--acao)`; 3 botões com
  `var(--azul)` e texto branco passaram a `var(--acao)`; cores fixas em componentes viraram `var(--azul)`. O
  terracota decorativo (bordas, pontos, gradientes) ficou como estava.
- **Tema escuro**: dia escolhido no roteiro usa `--acao` (era branco em coral, 2,25); cartão do baralho, dica do globo
  e link das experiências seguem os tokens do tema.
- **Resultado (axe, WCAG 2 AA, 12 telas com e sem conta)**: claro 42 -> 0, escuro 33 -> 0. O `acessibilidade.mjs`
  agora reprova com problema grave e roda os dois temas.

## D-189 — Banco frio não é "nada encontrado" (01/01/2027)
Com o banco parado, a primeira leitura pesada passava do limite de 3 s do papel anônimo (erro 57014, resposta 500):
a busca por "Florianópolis" dizia "Nada com esse nome ainda" e o globo vinha vazio. A segunda, aquecida, leva < 1 s.
- Leitura (nunca gravação) que volta 500 com 57014 é repetida uma vez, no `fetch` do cliente (`lib/supabase.ts`).
- A busca mostra "Não deu para buscar agora. Tentar de novo" em erro, em vez de dizer que não existe.
- O limite de 3 s do banco não foi mudado (configuração de produção; aumentar esconderia consulta lenta).

## D-190 — Apagar foto apaga a miniatura (01/01/2027)
Apagar viagem, avaliação ou foto do perfil removia a foto e deixava a miniatura `.mini.jpg` guardada (42 arquivos
soltos). Agora todos usam `comMini`, como o álbum. Limite: quando a dona apaga a viagem, as fotos dos outros
participantes ficam (a regra do armazenamento só deixa cada um apagar as próprias); ver U.5 (c) no checklist.

## D-191 — Busca lenta: causa no RLS e na fila do índice, não no "banco frio" (01/01/2027)
O D-189 tratava o sintoma. A `busca_geral` levava 1,2 s em média e até 5,3 s pela API (108 chamadas), e
"Gramado" seguia dando erro depois da nova tentativa. Duas causas medidas:
- **RLS sem índice**: com os papéis `anon` e `authenticated`, o operador de similaridade (`<%`, pg_trgm) não é
  "leakproof" e não pode ir para o índice antes da regra de acesso. O banco lia as 153 mil linhas de lugares
  (2,3 s para "gramado"; como dono, 24 ms). Correção: a função roda como dona (`security definer`, search_path
  fixo). Ela só lê, já filtra `l.ativo` (a mesma condição da regra) e `destinos` é leitura pública: o resultado é o
  mesmo que o anon podia ver (20 lugares inativos testados: nenhum aparece). O Supabase passa a listar a função entre
  as `security definer` acessíveis ao anon (mesmo aviso das outras 44, esperado).
- **Fila do índice GIN**: 5.097 entradas pendentes (283 páginas), acumuladas pelas atualizações da coleta entre duas
  passadas do autovacuum; toda busca lia a fila inteira (280 ms -> 2,6 ms depois de esvaziar). A fila fica limitada
  a 512 KB (`gin_pending_list_limit`).
- **Resultado**: 12 termos pela API entre 0,23 e 0,52 s com a rede (antes, "Gramado" 3,4 s e erro 500). Teste de
  regressão: `tools/e2e/busca-rapida.mjs`. A nova tentativa do D-189 fica como rede de segurança.
- Para medir, a extensão `pgstattuple` foi criada e retirada na mesma hora (só leitura).

## D-192 — Globo das cidades com índice; Descobrir sem busca repetida (01/01/2027)
- **`globo_cidades`** (globo da nova viagem e do início) levava 0,9 s com tudo em memória e passava de 3 s (limite
  do anônimo) com o banco ocupado: 500 nos testes `limite-do-dia` e `hospedagem-perto`. Lia as 154 mil linhas de
  `lugares` para escolher uma capa por cidade entre 3.854 candidatas. Índice parcial `lugares_capa_globo` na ordem da
  escolha (680 KB, criado com `concurrently`, só acrescenta): 904 ms -> 118 ms. Desfazer: `drop index lugares_capa_globo`.
- **Descobrir com conta**: a lista dependia de `salvos` e `preferencias` mesmo quando não os usava; cada vez que
  chegavam do banco a mesma busca ia de novo (até 18 pedidos iguais na primeira abertura, resultado 3 a 6 s depois).
  Agora só a aba "Salvos" depende de salvos e só o "Para você" sem busca depende das preferências. Medido: 1 pedido,
  resultado em 1 s, em 8 rodadas com conta.
- **Ainda aberto**: `nomes-acentos` falhou 3 vezes em bateria com 0 itens na rodada com conta, e o pedido da busca nem
  saiu; nunca falhou isolado (11 rodadas). Causa não provada. O teste guarda print e o valor do campo se falhar de novo.

## D-193 — Testes sem e-mail real, sem arquivo e sem viagem sobrando (01/01/2027)
- `cadastro.mjs` mandava um e-mail de confirmação de verdade a cada rodada (passo "e-mail que não existe"). Agora a
  resposta do cadastro é simulada no navegador e o teste confere a mensagem; nada sai do app.
- `criar-conta.mjs` não cria mais `teste.vazada.*` enquanto U.2 estiver desligado (reprova de propósito).
- Quem limpava foto pela API esquecia a miniatura: `feed-viagens`, `amigos`, `perfil-vitrine` e `ataque` (o app gera
  a miniatura quando a dona vê a foto sem ela). Medido depois: 0 arquivos novos soltos.
- `cidades.mjs` criava uma viagem para Salvador a cada execução e não apagava; agora apaga no fim.
- Fica sem limpar (só moderador apaga): as denúncias que o `feed-viagens` cria. São 146, todas de contas de teste e de
  fotos que já não existem. Apagar uma foto não apaga as denúncias dela (proposta em U.5 (d)).
- Confirmado: a nova tentativa de leitura (D-189) só vale para GET/HEAD e para as 53 funções da lista `SO_LEITURA`;
  nenhuma delas grava (conferido no banco: nenhuma volátil, nenhuma com insert/update/delete).

## D-194 — Bateria de 01/01/2027 (versão atual): pausas do banco sob carga (02/01/2027)
72 itens (mais os 2 visuais): 66 aprovados de primeira. Os 6 que falharam passaram isolados e cada um foi conferido
no registro do servidor; `criar-conta` reprova de propósito (U.2).
- `cidades`: cortado pelo limite de 6 min do script da bateria (leva ~7 min); completo isolado, 85 de 85.
- `clima-mala`, `feed-viagens`: 4 cancelamentos seguidos (limite de 3 s do anônimo) de uma consulta do Início que
  leva 34 ms com o banco livre (`BaralhoDestinos`).
- `salvos-no-roteiro`: no minuto da falha, pedidos de 150 ms levaram 2 a 2,4 s, inclusive o login.
- `orcamento`: "Voltar a seguir o orçamento" refaz o roteiro em série (apaga, insere, recarrega); com o banco lento
  passou dos 6 s do teste. É lento também para a pessoa (5 a 7 s com aviso de "refazendo").
- `experiencias`: bloco não apareceu em 6 s no mesmo período de lentidão.
- `nomes-acentos` passou nesta bateria.
Causa comum: o banco inteiro (123 MB) cabe na memória e o cache acerta ~100%, então não é disco nem consulta sem
índice. As pausas de 3 a 10 s sob carga contínua apontam para o limite de CPU da máquina pequena; só o painel do
Supabase (Observability: CPU e Disk IO) confirma. Pendência no checklist (C.1).

## D-195 — O que as redes mais procuram, com prova pública (02/01/2027)
- Pedido da fundadora: a base deve espelhar o que mais se procura nas redes, fácil de achar.
- Fonte: busca pública do TikTok, pela ferramenta grátis da Monid (limite de 200 buscas por dia, custo zero).
  Guardamos só o link do vídeo, a data, as curtidas e o preço dito na legenda. Nada de foto nem miniatura do
  vídeo (direitos de quem criou e termos do TikTok; a miniatura também expira em horas).
- Tela do lugar: selo "Em alta nas redes" (1.000 curtidas ou mais), preço com "visto em vídeo, mês/ano" e um cartão
  nosso. O player oficial do TikTok só carrega depois do toque (LGPD: nada do TikTok carrega ao abrir a página).
- Descobrir: a aba "Em alta" aparece só se a cidade tem algum lugar com vídeo. Vem ordenada por curtidas, sem o
  bloco de experiências na frente; o verso do cartão mostra as curtidas e o preço.
- Preço: só preço fixo dito na legenda. Sem promoção de um dia e sem post patrocinado como preço. Vale por 12
  meses. Com mais de um vídeo sobre o mesmo lugar, grava-se a mediana; a data do preço é a do vídeo mais antigo
  usado.
- Cadastro de lugar novo a partir de vídeo: só quando a legenda traz nome e endereço. O ponto vem do OpenStreetMap
  (Nominatim); se só bate a rua, fica `local_preciso = false`, e mapa e "Como chegar" buscam por nome e endereço.
  Se só bate o bairro, não entra.
- Todo endereço na tela do lugar abre o mapa.
- Economia (02/01, fundadora): `preco_detalhe` (inteira, meia, o que inclui, até 120 letras) e `gratis_dias`
  (0 = domingo) valem com a mesma fonte e data do preço. A tela mostra "Grátis às quartas" junto do preço; o
  roteiro guarda o lugar para o dia grátis quando esse dia ainda vem na viagem.
- Prato para dividir e refeição (02/01, fundadora): `divide_item`, `divide_centavos`, `divide_pessoas` (prato que
  serve 2 ou mais, com quanto sai por pessoa) e `refeicoes` (cafe, almoco, lanche, jantar), só pelo que o vídeo diz.
  Com `refeicoes`, o roteiro põe o lugar só nessas refeições (pastelaria vira lanche, não jantar).
- Ficha do lugar (02/01, fundadora: "bagunçado", "avaliações sem visibilidade"): blocos do mesmo desenho; nota dos
  viajantes logo abaixo do nome; avaliações antes do mapa; "+" no alto, ao lado do Quero ir, abre Adicionar à viagem.
- Capa e tela cheia (02/01, fundadora): o cartão mostra a capa pelo player oficial parado (carrega quando o cartão
  entra na tela); o toque abre o vídeo em tela cheia, com a marca numa faixa acima (nunca sobre o vídeo). A capa
  da busca não é guardada (expira em 1 dia e é de quem gravou). Preço também vem da fala do vídeo (transcrição
  grátis da Monid); só mínimo dito vira "a partir de". Preço escrito só na imagem não é lido.
- Conferência (02/01): a legenda cita o lugar pelo nome ou pelo @ e o bairro ou o endereço bate. Na revisão dos 31
  vínculos, o Farol da Barra trocou de vídeo (o antigo era um vlog da Barra) e o Museu Náutico perdeu vídeo e preço
  (a legenda falava do Farol). Rede com várias unidades: só a unidade citada.
- Cobertura em 02/01/2027 (2 de 208 cidades): Rio de Janeiro 26 lugares com vídeo, 15 com preço, 20 novos, 9 de
  vida noturna; Salvador 24 com vídeo, 13 com preço, 9 novos, 4 de vida noturna. Faltam 206 cidades. Fora por
  endereço não achado no OpenStreetMap: Toka do TG Bar (Largo do Gudim) e Bar do Mundial (Garcia), Salvador.
  Vegetarianos e japoneses (02/01/2027, pedido da fundadora): nenhum tinha vídeo nem preço em cidade nenhuma. Primeiro lote:
  São Paulo 5 (Pop Vegan Food com preço; Kotay Vila Maria e Hao Vila Mariana com preço do rodízio; Hao Itaim e Akari Mandaqui
  só com vídeo), Salvador 2 (Jhun Restaurante, novo; Bar de Neuzão ganhou vídeo). Limite encontrado: a busca "Salvador" no
  TikTok traz quase só El Salvador, e em Salvador nenhum restaurante está marcado como vegetariano no OpenStreetMap (os 121
  "veg" são lugares com opção vegetariana). Próximo passo: buscar pelo nome de cada restaurante da base e por "Salvador Bahia".
  02/01/2027, segundo lote (cidade sempre com o estado na busca, pedido dela): Rio 3 japoneses novos (Katsuo, Umai,
  Hot da Negona), Brasília Sunsaki e Curitiba Taisho com vídeo e preço, Salvador Oriente Fast e 3 de frutos do mar
  (Vila do Caranguejo com preço, Mr. Blue, Cantinho dos Assados). Recife temáticos: Beco Mágico (Harry Potter),
  Central Coffee (Friends) e Vila Amizade. Ficaram de fora por falta de endereço exato: Jappa da Quitanda, Acarajé
  da Drica (só a avenida), Cia do Croissant Poço da Panela (rua não achada no mapa), Pôr do Sol no Solar do Unhão.
  Cozinhas da base (restaurantes ativos): pizza 2.425, hambúrguer 1.998, regional 1.944, italiana 1.137,
  japonesa 658 (+365 sushi), chinesa 562, churrasco 662, frutos do mar 241, vegetariano/vegano quase sem marcação.
  Porto Alegre (02/01): 4 novos com preço (Sakae's japonês, Boca de Sacola buffet com frutos do mar, Paparoto com peixe,
  Pod Poke). BH: busca de japonês e peixe sem endereço completo na legenda (Nazo, Kinoko, Do Peixe); nada vinculado.
  Aracaju (02/01, fundadora: "nenhum lugar em alta"): tinha 0 de 789. Agora 38 com vídeo e 7 com preço (Rancho
  do Cupim, Cabana do Camarão, Restaurante Opção, Barco do Cangaço R$ 100, Bar Bico Doce, Tasca Burger, Coalhada
  Petiscaria). 18 buscas. Da base, ganharam vídeo: Maria Farinha, Chá das Cinco, Pé Sujo, Magg's (Av. Rotary; o de
  São José não), Churrascaria Dom Pedro, Mirante da 13 e Feira do Turista. Bar Bico Doce foi movido para o Mercado
  Antônio Franco, onde o vídeo o mostra (local_preciso=false). Fora por falta de rua na legenda: Acarajé da Nete,
  Dom Enzo, Mi Piace, Espetinho do Zé Orla, Tropeço, Âncora e Duna Beach Club, Brittos. La Taipa fica na Barra dos
  Coqueiros (outra cidade). Vila do Natal e Vila da Criança: eventos que já acabaram.
  Noite em Aracaju (02/01, fundadora: "passeios noturnos igual nas outras cidades"): 4 experiências `noite` (Forró
  na Feira do Turista, Rock de sexta no Mirante da 13, Noite na Orla de Atalaia, Festa no Che Music Bar), que abrem a
  aba "À noite". Che Music Bar: endereço de guia e Sympla (sem vídeo, não vira "Em alta"). Pedidos dela ainda fora:
  Pub Baco (R. Simão Dias, 525, Centro; sem vídeo) e Fênix Haus (Av. Melício Machado, 699, Atalaia; vídeo da
  própria casa, 5.803 curtidas): endereços dados pela fundadora em 02/01, ponto na rua (local_preciso=false).
  Baladas (Che, Baco, Fênix): experiência com estilo `agitado`; quem evita festas não recebe. Nada por idade
  (fundadora, 02/01: "não quero limitar nada a idade pra não parecer etarista"): sem "público jovem" nos textos.
  Rodada seguinte (02/01): Otto, Forneria, Acarajé da Kaline, KM Espetinho, Cordel e vídeo na Tapiocaria do
  Jatobá; Aracaju com 45 lugares com vídeo. Fora por rua ausente no OpenStreetMap: Costela Prime, Tempero da
  Mira, Cheiro Verde. Peruano do Centro: legenda sem o nome da casa.
  Preço na fala (02/01, fundadora: "em todos o vídeo deve ter essa análise"): a página pública do vídeo traz a
  legenda inteira (a busca corta) e a fala transcrita pelo TikTok; `tools/dados/tiktok-fala.py` lê as duas.
  Aracaju: os 38 vídeos sem preço relidos; valor achado em Pizzaria São Judas, Barque Defumados (R$ 25 a porção,
  dito na fala), KM Espetinho (R$ 13 a R$ 28, fala) e Tapioca Jabotiana (nova, a partir de R$ 12). 11 com preço.
  Nos outros, o vídeo não cita valor. Chau-Chau (R$ 13,79 a cada 100 g) fica sem: o app não tem preço por quilo.
  Outras cidades (02/01, "faça isso em todas as cidades"): os 31 lugares com vídeo e sem preço (Recife, Rio,
  Salvador, São Paulo) relidos. Ganharam preço: Baía Sunset Bar (cardápio da legenda, pratos para 2), Umai Rio
  (omakase R$ 490 sem bebida, dito na fala) e Cantinho dos Assados (PF a partir de R$ 17, fala). Fora por ser
  promoção: Oriente Fast e Akari Sushi (valores "casal"), Hot da Negona (2 temakis por R$ 45). 38 Restaurante:
  R$ 320 era de um evento de data única. Total: 151 lugares com vídeo têm preço; 63 não, e nesses o vídeo não diz
  valor. Regra daqui em diante: todo vídeo novo passa pelo `tiktok-fala.py` antes de entrar.
  Aracaju, rodada de 02/01 (tarde): Dom Enzo (hamburgueria, Farolândia, rua sem número no mapa), vídeo do
  Arrumadinho (41 anos, Industrial) e o passeio das três ilhas do Rio Sergipe de tototó. Coalhada, Tasca, Bico Doce,
  Cabana do Camarão, Opção, Rancho do Cupim e Rancho Gaúcho já estavam. Fora: Comida Caseira do João e Acarajé da
  Nete (sem rua), Tropeço (só "perto do farol"), X-Salada de R$ 10 da Dom Enzo (preço de dia de semana, promoção).
- Fora por cuidado: o Blue Praia Bar (estrutura desabou no Réveillon de 2027, com uma morte) não recebe selo.

## D-196 — Login com prévia: o app é fechado para quem não tem conta (02/01/2027)
- **Pedido da fundadora:** "Nenhuma pessoa sem login deveria conseguir entrar no app". Entre fechar tudo, prévia ou
  manter, ela escolheu **login com prévia**. Revê a regra de 28/12 (D-128: sem conta navegava e montava viagem).
- **Sem conta fica aberto:** a porta (`/comecar`), o site no computador (`/site`), o baralho do Início (D-185), entrar e
  criar conta, idade, termos, privacidade, convite e sessão encerrada.
- **Prévia:** o link que alguém mandou (`/lugar/`, `/r/`, `/cidade/`) abre, só ele, com a barra fixa "Crie sua conta
  para ver tudo". Qualquer outra tela leva à porta e, depois da conta, volta para onde a pessoa queria ir.
- **Custo de produto (dito a ela):** menos gente explora antes de decidir; busca do Google não vê o conteúdo. Medir a
  taxa de cadastro depois do lançamento.
- **Também em 02/01:** a foto de quem avaliou aparece ao lado do @ (`avaliacoes_do_lugar_v3`; o `user_id` só vai para
  quem tem conta, como as fotos de perfil) e o Como chegar virou ícone ao lado do nome do lugar.

## D-197 — Preço do lugar no roteiro e nos custos, só o valor (02/01/2027)
- **Pedido da fundadora:** a faixa por pessoa no cartão do roteiro dá confiança; os valores de restaurantes, lazer e
  passeios entram na aba Custos; nenhum valor diz que veio de vídeo; a lista de custos mostra só o que tem valor.
- **Ordem da fonte:** preço oficial da curadoria; depois o preço recente do lugar (até 12 meses, D-195); depois a
  mediana do gasto de quem foi (avaliações). Restaurante e café vão para Alimentação; passeio e bar, para Lazer.
- **Na tela:** só o valor ("R$ 29 a R$ 48"). Na página do lugar, a linha cinza diz "Preço de out/2026". Em Custos, o
  selo "Estimativa · Preço recente (até 12 meses)" e o ⓘ "Como calculamos" avisa que só entra o que tem preço.
- **Limite dito a ela:** o total fica menor que o real enquanto muitos lugares não têm preço. "Falta somar" continua
  com passagem, hospedagem e alimentação, mas não lista mais passeios sem preço.
- **Corrigido junto:** entrada grátis no Brasil aparecia em euro ("€ 0"); faixa em reais mostrava só o mínimo.

## D-198 — Cardápio de cada restaurante, fechado na ficha (02/01/2027)
Pedido da fundadora: cada restaurante com o preço de cada prato, bebida e sobremesa, guardado e escondido.
- Tabela `cardapio` (migração `20270102070000_cardapio.sql`, só acrescenta): seção (rodízio, entrada, prato,
  sobremesa, bebida), nome, preço em centavos, quantas pessoas serve, link da fonte e data. Leitura pública, escrita só
  por SQL. Item com mais de 12 meses some, como o preço (D-195).
- Na ficha: linha "Ver cardápio · N itens" dentro do bloco de preço, fechada; um toque abre por seção. Com cardápio,
  o texto solto de detalhe do preço deixa de aparecer (não repete).
- Fonte: legenda de vídeo com o preço (sem promoção) ou curadoria com link. Nada inventado.
- Começo: 8 lugares, 21 itens (Sakae's, Paparoto, Boca de Sacola, Pod Poke, Vila do Caranguejo, Coisas de Bamba,
  Katsuo, Taisho). Daqui em diante, toda legenda com preço de item vira linha do cardápio.
- 02/01 (fundadora: "incongruência entre o valor mínimo e o máximo"): com cardápio, a faixa de preço do lugar sai
  dele, calculada no banco (gatilho em `cardapio`, migração `20270102080000_cardapio_faixa.sql`). Menor e maior item,
  por pessoa quando o prato diz quantas serve; bebidas não entram. Assim o topo e o cardápio nunca se contradizem.
- 02/01 (fundadora): o cardápio aberto tem cara de cardápio: folha de papel com moldura, seções entre filetes e
  pontilhado ligando o prato ao preço (claro e escuro pelos tokens).
- 02/01 (fundadora): na avaliação de restaurante, café e bar, "O que você pediu?" (opcional). Com cardápio, a pessoa
  toca nos itens (pílulas com o preço) e corrige o valor se pagou outro; "Outro item" põe o que não está no cardápio.
  Tabela `avaliacao_itens` (migração `20270102090000_avaliacao_itens.sql`): vê quem vê a avaliação (a moderada some
  junto), grava só o dono, no máximo 30 itens. Na avaliação aparece "Pediu Ramen R$ 58 · ...". No cardápio, se o
  último valor pago por quem foi é diferente, o item mostra esse valor com "quem foi pagou em mês/ano".
  Limite: basta um relato para o valor aparecer; uma avaliação falsa é tirada pela denúncia (some junto).
- 02/01: cardápio parcial não encolhe mais a faixa do lugar. A faixa é a união da que já existia com a do cardápio
  (migração `20270102100000_cardapio_faixa_uniao.sql`). O detalhe do preço só some quando todo valor dele já está no
  cardápio (`detalheNoCardapio`); faixa como "Sanduíche R$ 17 a R$ 23" continua à vista.
- Cardápio, 02/01: 26 lugares, 49 itens (legendas de vídeo com preço exato + site oficial do Pop Vegan Food).
- Cardápio, 02/01 (2ª rodada): 47 lugares, 151 itens em 9 de 208 cidades (SP, Rio, Salvador, Recife, BH, Fortaleza,
  Ipojuca e outras já com curadoria). Novos: Cantinho do Coreano, Pôr do Sol do Unhão (SSA); Limoni, Pastíssimo,
  Buteco do Jotta, John's Burguer, Lemon, Seen, No Carvão, Izakaya Kazu, Fábrica de Dengo (SP); Lu Ternanu, Casa
  Urich, Empório do Galeto, Zinga (Rio); Cantinho da Amara, The People, Budega do Meu Lindo (Recife); Império do
  Camarão (Porto de Galinhas); Savassi Oriental, Dona Gê (BH); Ioiô Petiscaria (Fortaleza). Fora: menu de festival,
  Restaurant Week, combo de casal, preço "a partir de" sem prato, legenda sem rua.
- Cardápio, 02/01 (3ª rodada): 53 lugares, 184 itens. Novos: Taôri, Delícia (POA); Vassoura Voadora (café temático),
  Seika Oriental, Dhoo Sushi (Curitiba); Lilás Cozinha (SSA).
- Cardápio, 02/01 (4ª rodada): 59 lugares, 207 itens em 11 de 208 cidades. Novos: O Paraíba, Galeteria DuChiquinho,
  Nossa Massa (Natal, cidade nova); Grá Bistrô (Goiânia, cidade nova); Galeto 183, Flutuante, Mondego (Rio). Fora: preço "de R$ 110 por R$ 90"
  (promoção), Brooklyn (número da rua diferente do app), Jappa da Quitanda (vídeo não diz a unidade), Égua (rede).
- **Preço não some por idade (fundadora, 02/01/2027: "não quero que os valores sumam").** Substitui o "vale 12 meses"
  de D-195 e D-198: preço, detalhe, dia grátis e item de cardápio ficam na tela com o mês em que foram vistos
  ("Preço de ago/2026"); quem troca o valor é um preço mais novo. `precoVigente` só pede que exista preço; o cardápio e
  a faixa calculada pelo banco (migração 20270102110000) não filtram mais por data. Os 12 meses de "quem foi" (gasto
  anotado por viajantes) continuam: é outra regra, de privacidade e amostra.
  Sites oficiais quase nunca publicam preço (Pop Vegan só 3; Oriente Fast redireciona; Cafélier fora do ar).

## D-199 — Carnaval na página da cidade (02/01/2027)
- Pedido da fundadora: "faça o Carnaval em Salvador, Recife e Rio". Quando a cidade tem um grande evento que começa em
  até 75 dias (tabela `eventos_destino`, D-130), a página da cidade abre com ele: nome, datas, "faltam N dias" e cartões
  com foto dos lugares da festa (ensaio, rua, "para entender"). Tocar abre o lugar, onde fica o "+" do roteiro.
- Tabela nova `evento_lugares` (evento, lugar, papel, nota curta até 80 letras, fonte, ordem). Leitura só com conta,
  como `eventos_destino`; escrita só por SQL da curadoria. Código genérico por `destino_id`: vale para qualquer evento
  de qualquer cidade que ganhar lugares na tabela.
- Nota com data ou preço só com fonte (Riotur, Diário do Rio, A Tarde, Folha de Pernambuco), listada no ⓘ da seção.
  Nota sem fonte diz só o que o lugar é. Nada de "aberto no Carnaval" sem fonte.
- 1ª rodada: 18 lugares em 4 cidades (Rio 7, Salvador 6, Recife 3, Olinda 2) de 208. Preço novo: Paço do Frevo R$ 10
  (terça grátis). Ficou de fora: abadás e camarotes (preço muda por lote e dia; o que achamos vem de matéria, não do
  lugar) e ensaios de quadra sem preço publicado.
- Lugares com vídeo e sem preço (fundadora, 02/01: "muito lugar com vídeo e sem valor"): eram 34 de 105. Procurei cada
  um no TikTok (busca grátis) e na imprensa. Entraram: Confeitaria Colombo (3 itens), Hao Sushi Itaim (rodízio sem
  promoção), Elevador Lacerda (estava "grátis"; tarifa é R$ 1, grátis com SalvadorCard) e Pedra do Sal marcada como
  grátis (praça pública). Ficam 27 sem preço: os vídeos e as buscas mostram o lugar, mas não dizem valor, ou só dizem
  preço de promoção (Oriente Fast, casal). Sem fonte, a tela continua sem valor; não inventamos faixa.

## D-200 — "Você está aqui?" durante a viagem, sem rastrear (02/01/2027)
- Fundadora mostrou um app que rastreia a viagem em segundo plano e aprovou a versão sem rastreio.
- Durante a viagem, na aba Roteiro: se a pessoa está a até 250 m de uma parada ainda não feita, aparece
  "Você está aqui?" com foto e nome. "Sim" marca como feita e oferece "Avaliar"; "Não" esconde aquela parada.
- Localização só com o app aberto, ao abrir a viagem e ao voltar para o app (`ondeEstou`, só na memória,
  nada vai para o servidor). Sem permissão dada, um convite discreto ("Ligar" ou fechar); fechado, não volta.
- No fim da viagem, "Sua viagem no mapa" mostra as paradas marcadas como feitas (2 ou mais).
- Não fizemos rastreio em segundo plano: Google Play exige justificativa e costuma recusar; a web não permite;
  risco de LGPD e bateria. Teste: `tools/e2e/voce-esta-aqui.mjs`.

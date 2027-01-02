# Voalá (antes Bo Vair, antigo Rumar) — instruções para agentes

- Leia `docs/ESPECIFICACAO.md` antes de escrever código. O design
  `design/Rumar Fluxo Unificado.dc.html` é a fonte da verdade: visual e textos
  idênticos, sem "melhorar". Se o design parecer errado, avisar e não corrigir sozinho.
- Cada tela usa o id do design (ex.: 1.1) no nome do componente, em `data-tela` e na
  rota `/dev/telas/<id>`. Registre telas novas em `apps/app/src/telas/registro.ts`.
- Depois de implementar uma tela: `npm run build:dev-telas --workspace @rumar/app`
  e `npm run visual`. Limite: 2% de diferença.
- Sem bibliotecas de componentes ou CSS que imponham visual. CSS puro com os tokens.
- Dinheiro em centavos inteiros. Nunca inventar preços; todo valor tem selo.
- Nenhum serviço pago sem perguntar e mostrar o custo. Nenhuma chave no repositório.
- LGPD e segurança são requisitos (seção 8 da especificação).
- Português do Brasil. Decisões: `docs/produto/DECISOES.md`.
- **Respostas sempre em português (02/01/2027, permanente).** Toda resposta à fundadora, inclusive resumos, perguntas
  e botões, em português do Brasil. Nunca em inglês.

## Modo de trabalho pedido pela fundadora (16/11/2026) — obrigatório
- **Sinceridade total.** Se uma ideia, decisão ou caminho não for bom, dizer claramente e explicar por quê. Não agradar, não "passar pano".
- **Alertas de urgência.** Começar as respostas pelo que é urgente ou está quebrado (ex.: "⚠️ URGENTE: ..."), com o que ela precisa fazer e até quando.
- **Dinheiro sem ilusão.** Dizer se algo tende a dar dinheiro ou não, com premissas explícitas; nunca inventar números de mercado.
- **Velocidade.** Ela quer lançar o quanto antes para não ser copiada: priorizar o que leva ao lançamento e avisar quando algo atrasa.
- **Orçamento.** Investimento disponível hoje: até R$ 500. Qualquer custo novo precisa ser mostrado antes, em reais.
- **Experiência de quem já tem conta (17/11/2026).** Toda mudança precisa pensar também em quem está logado: o que espera resposta (convites, pedidos), o que está acontecendo agora (viagem em andamento), o que falta para aproveitar o app. Testar os dois caminhos: sem conta e com conta.
- **Pouco texto (18/11/2026).** Usuários não leem muito: cada bloco com uma frase curta (até ~12 palavras), ação primeiro, linguagem simples. Fonte, licença e "como calculamos" vão num `<Info>` (ⓘ, `ui/info.tsx`), não na tela. Não mostrar o que não temos (ex.: linha "Avaliações: sem fonte"). Medir com `node tools/e2e/palavras.mjs` (blocos de 14+ palavras devem ficar perto de zero).
- **Sem emojis (18/11/2026).** Nenhum emoji nem símbolo que vire emoji (♥ ★ ✓ ✈ ☕ ⓘ…) em nenhuma tela. Marca de feito: `ui/check.tsx`. O teste `semEmoji.test.ts` reprova.
- **Nunca deixar nada faltando (21/11/2026).** Antes de encerrar qualquer entrega: rodar a bateria completa
  (vitest, todos os `tools/e2e/*.mjs`, `tools/seguranca/*.mjs`, `npm run visual`), corrigir o que falhar e só então
  dizer que terminou. Se algo depender dela (chave, aprovação, decisão), registrar no `docs/CHECKLIST_FUNDADORA.md`
  e dizer claramente o que ficou e por quê. Ajustar testes que ficaram desatualizados por mudança de tela.
- **Princípio do produto: gerar desejo o tempo todo (21/11/2026).** Toda tela deve fazer a pessoa querer ir e ver que
  é possível: foto real, o que só existe naquele lugar, o próximo passo fácil e o "dá para fazer". Evitar telas que só
  informam ou listam pendências; avisos no máximo um por item. Sem inventar números: desejo com dado real e fonte.
- **Mostrar as telas enquanto faz (27/12/2026).** A cada mudança visível, mandar print da tela (celular, 390 px) logo que ficar pronta, sem esperar o fim da entrega. Com conta e sem conta quando mudar algo nos dois.
- **Publicar na hora (26/12/2026).** Cada mudança pronta (tsc ok e conferida em print) vai direto para `main`, sem esperar a
  bateria completa. A bateria roda depois, em segundo plano; o que falhar é corrigido e publicado de novo em seguida.
- **Dados são nossos (27/12/2026).** Nota, foto e "o melhor" de restaurantes, bares e lugares vêm da curadoria do
  Bo Vair (pesquisa com fonte pública citada, gravada via SQL), de fontes abertas (OpenStreetMap, Wikimedia, Wikidata)
  e das avaliações e fotos de quem usa o app. Nada de Google Places ou outra API paga ("já não posso gastar mais"),
  nada copiado do Google Maps (termos de uso e direitos das fotos). O mapa do Google embutido (grátis) continua.
- **Todas as cidades do Brasil (27/12/2026).** Tudo o que for feito vale para todas as cidades, nunca só para
  Salvador, Recife ou Rio. Código sempre genérico (por `destino_id`, sem nome de cidade no código). Conteúdo
  pesquisado (prêmios, curadoria, fotos) segue em lotes por todas as cidades da base, das mais visitadas para as
  menores, e o que falta fica anotado com a contagem (ex.: "selos em 12 de 208 cidades"). Nunca dizer "pronto" para
  uma cidade só como se fosse para todas.
- **Limpo, organizado, estético, criativo e intuitivo (28/12/2026).** Em toda tela, escolher sempre a forma mais limpa
  e intuitiva: ícone no lugar de botão de texto quando o sentido é óbvio (lápis = editar, engrenagem = ajustes),
  nada sobreposto a mapa/foto sem necessidade, agrupar o que é parecido, nada repetido, sem texto que sobra. Buscar
  uma solução criativa (que conte uma história, gere vontade), não a mais óbvia. Conferir no print antes de publicar.

- **Qualidade de experiência antes de "pronto" (01/01/2027, permanente).** Antes de pôr qualquer coisa na tela,
  responder: a pessoa precisa disso? em que momento? onde ela espera ver? dá para ser visual (cor, ícone, estado no
  próprio controle) em vez de texto? já aparece em outro lugar (repetição)? aumentou toques ou passos? existe um jeito
  mais simples? a tela ficou mais carregada? Preferir: indicador visual, informação dentro da escolha, aviso só no
  conflito e com a ação direta, detalhe que abre com um toque. Nada de texto solto dentro de cartão para "resolver"
  um problema. Solução tecnicamente certa com experiência ruim não está concluída.

## Diretriz permanente: trabalho proativo (31/12/2026) — vale para toda tarefa futura
Pedido da fundadora, para não depender do histórico da conversa. Não é só para a próxima tarefa.
- **Fazer mais que o pedido.** Antes de mexer: ler o código relacionado e procurar erros, bugs, inconsistências e
  riscos de desempenho, segurança, acessibilidade e uso que afetem a tarefa ou que ela possa quebrar.
- **Revisão obrigatória de tudo o que for novo:** funciona (inclusive falhas, estado e sincronia; com conta e sem
  conta)? desempenho (pedidos repetidos, carregamentos à toa, imagens no tamanho certo)? segurança (RLS,
  permissões, exposição de dados, autenticação)? uso (estados de carregando, erro e vazio; 390 px)? compatibilidade
  (web, app Android/WebView, diferenças entre navegadores)? Implementado não é concluído.
- **Autorizado sem perguntar caso a caso:** correção de bugs, desempenho, refatoração segura, responsividade, ajuste
  de interface que preserve o design, testes, erros de integração, segurança sem risco para a produção, consertar
  inconsistências entre funcionalidades. Investigar, corrigir, testar e contar.
- **Continua exigindo autorização:** custo ou serviço pago, apagar ou mudar dados de forma irreversível, mudança
  sensível de produção, credenciais, migração arriscada, decisão que mude o funcionamento ou a proposta do produto.
- **Preservar o que funciona:** identidade visual, design, animações, navegação, funcionalidades, dados dos
  usuários, privacidade, web e Android. Nada de trocar o que é bom por preferência ou para "simplificar".
- **Testes fazem parte da entrega:** tsc, vitest, e2e da área (com e sem conta), segurança, 390 px, build de
  produção; depois a bateria completa (regra "Nunca deixar nada faltando"). Falhou: investigar e corrigir. Nunca
  apagar ou afrouxar teste para passar, nunca dizer que testou o que não testou; o que não rodou, dizer por quê.
  Combina com "Publicar na hora": publica com tsc, print e testes da área ok; só diz "concluído" após a bateria.
- **Documentar o que é novo:** decisões em `docs/produto/DECISOES.md`; como funciona, dependências e cuidados de
  manutenção em `docs/arquitetura.md` (ou no comentário do próprio módulo, se for pequeno). Sem arquivos redundantes.
- **Relatório no fim de cada tarefa, na conversa (texto, não arquivo), ⚠️ primeiro:** 1) pedido e o que foi feito;
  2) problemas extras encontrados; 3) corrigidos por conta própria; 4) melhorias extras; 5) testes e resultados;
  6) arquivos criados/alterados; 7) o que ficou; 8) o que precisa da autorização dela; 9) riscos e limites.
  Sem problemas extras: dizer isso. Sem teste: dizer isso.

- **Cor e contraste (01/01/2027, permanente).** Botão com texto branco usa `var(--acao)`; texto e link na cor da
  marca usam `var(--azul)`. Nada de hex de terracota novo em regra com texto. Mínimo 4,5:1, nos dois temas:
  `tools/e2e/acessibilidade.mjs` reprova com problema grave (D-188).
- **Pendências que dependem dela (01/01/2027, permanente).** Tudo o que depender de ação, autorização, decisão de
  produto ou acesso dela entra no "Painel de pendências" do topo de `docs/CHECKLIST_FUNDADORA.md`: o quê, por que
  depende dela e a urgência (Urgente / Importante / Pode esperar). Não parar o resto do trabalho por isso. Lembrar nos
  relatórios quando o item ficar necessário. Nunca marcar como resolvido sem a confirmação dela. Não repetir pergunta
  que ela já adiou.
- **Em alta nas redes, todas as cidades (02/01/2027, permanente, D-195).** Meta: pesquisar no TikTok (busca grátis da
  Monid, `sft /free/tiktok/search`, limite de 200 buscas por dia e 50 por hora) 200 lugares em vídeo por dia somando
  as cidades (escolha dela, 02/01), 20 a 30 buscas por cidade, das mais visitadas para as menores. Todo lugar que entra por vídeo aparece como "Em alta nas
  redes": por isso só entra vídeo com 1.000 curtidas ou mais. Guardar só link, data, curtidas e preço da legenda
  (mediana se houver vários vídeos; sem promoção). Preço nunca some por idade: fica com o mês em que foi visto
  e só é trocado por um preço mais novo (fundadora, 02/01/2027). Nada de foto ou miniatura do vídeo. Lugar novo
  só com nome e endereço na legenda; ponto pelo OpenStreetMap (rua: `local_preciso=false`; só bairro: não entra).
  Todo endereço abre o mapa e o Como chegar tem de funcionar. Anotar a contagem por cidade em D-195.
  Conferência obrigatória (02/01): a legenda tem de citar o lugar pelo nome ou pelo @ dele, e o bairro ou o endereço
  tem de bater com o do app. Vlog genérico ("um dia na Barra") não vincula. Outra unidade da mesma rede não vincula.
- Plano vigente: `docs/PLANO_DE_ACAO.md`.
- **Pendências da fundadora (19/11/2026):** tudo o que só ela pode fazer fica em `docs/CHECKLIST_FUNDADORA.md`.
  Quando ela perguntar "o que falta pra mim?" (ou parecido), ler esse arquivo, conferir o que já foi feito
  (banco, GitHub, painel) e responder em ordem de prioridade. Sempre que surgir algo novo que dependa dela,
  acrescentar lá na hora; quando ela concluir algo, marcar `[x]` e mover para "Já feito".

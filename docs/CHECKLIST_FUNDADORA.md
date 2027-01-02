# O que depende da Lorena

> **Atualizado em 20/11/2026.** É a lista única do que só você pode fazer. Ordem = prioridade.
> Quando quiser saber o que falta, pergunte "o que falta pra mim?": eu leio esta lista, confiro o que já
> foi feito e atualizo. Marque `[x]` ou me avise que eu marco.
> Detalhes de custo: `docs/PLANO_DE_ACAO.md` · Segurança: `docs/SEGURANCA.md`.
> **Regra:** nunca cole senha ou chave no chat; elas vão direto no painel (Supabase → Edge Functions → Secrets).

---

## Painel de pendências (atualizado 01/01/2027, noite) — lista central

Regra (fundadora, 01/01/2027): tudo o que depende de você entra aqui, com o motivo e a urgência. Eu sigo com o resto,
lembro quando chegar a hora e só marco como feito quando você confirmar. Itens adiados por você não são perguntados
de novo; só lembrados quando ficarem necessários.
Urgência: **Urgente** (trava uso real ou segurança agora) · **Importante** (antes dos testadores) · **Pode esperar**.

| # | O que | Por que depende de você | Urgência | Detalhe |
|---|---|---|---|---|
| U.2 | Ligar a proteção contra senhas vazadas no Supabase (2 min) | Só você entra no painel do Supabase | Urgente (o teste `criar-conta` reprova até ligar) | U.2 abaixo |
| V.1 | Autorizar apagar 17 cadastros de teste `teste.vazada.*` (nenhum confirmado; criados pelo teste `criar-conta` com o U.2 desligado; desde 01/01/2027 o teste não cria mais) e a conta não confirmada `e2e.teste@dominio-que-nao-existe-bovair.com.br` (o teste de cadastro criava e mandava e-mail; parou em 01/01/2027) | Apagar dados é irreversível | Pode esperar | abaixo |
| U.5 | Limpezas no banco: 43 arquivos soltos (42 de teste, 1 real), regra da foto trocada e fotos de participantes quando a dona apaga a viagem | Apagar dados / regra no banco | Importante | U.5 abaixo |
| D.1 | Início sem conta com caminho para o Descobrir (hoje quem não tem conta só vê o baralho) | Muda o fluxo do produto | Importante | recomendação no relatório de 01/01/2027 |
| T.1 | Teste de usabilidade com pessoas reais (5 a 8 pessoas, 20 min cada) | Precisa de pessoas e do seu contato | Importante | 0.8 e `docs/TESTADORES.md` |
| U.3 | Teste num Android de verdade | Só você tem o aparelho | Urgente | `docs/TESTES_ANDROID.md` |
| H.1 | Horários não confirmados: aprovar a proposta (confirmação por quem foi ao lugar) ou escolher outra | Decisão de produto | Pode esperar | H.1 abaixo |
| 5.5 | Ligar a publicação de funções pelo GitHub (token) | Credencial sua | Pode esperar | 5.5 abaixo |
| R.1 | Vídeos do TikTok (D-195): 1) política de privacidade precisa citar o TikTok: a capa do vídeo carrega quando o cartão aparece na tela (antes do toque), então o TikTok recebe a visita; 2) confirmar o corte de "Em alta" (1.000 curtidas); 3) decidir se um dia buscamos parceria com criadores para usar imagens | Texto legal e decisão de produto | Urgente (a capa já está no ar) | D-195 |
| C.1 | Teste de capacidade do banco Antes: olhar no painel do Supabase (Observability) o uso de CPU e Disk IO de 01/01 23:30 a 02/01 00:15; a bateria teve pausas de 3 a 10 s no banco (D-194). | Só depois de acabar a coleta e com a sua autorização (gera carga) | Pode esperar | `tools/capacidade/` |


## URGENTE

- [ ] **U.3 Testar num Android de verdade (31/12, 1 a 2 h, grátis).** Nenhum teste foi feito em aparelho real ainda.
      A lista pronta, em ordem, está em `docs/TESTES_ANDROID.md` (abrir, baralho, sem internet, foto grande, voltar).
      Melhor num celular simples (2 a 3 GB). Me mande o modelo e o que falhou que eu corrijo.
- [ ] **U.5 Autorizar limpezas no banco (31/12, atualizado 01/01/2027, decisão, grátis).**
      (a) Apagar 43 arquivos de álbum soltos (fotos sem registro, ninguém vê; 42 de contas de teste e 1 de uma conta
      real, todos de viagens já apagadas). Eram 27; a causa era a miniatura (.mini.jpg) que ficava ao apagar a
      viagem, já corrigida (D-190). É irreversível, por isso espero o seu "pode".
      (b) Fechar uma brecha pequena: quem enviou uma foto pode apagá-la e subir outra com o mesmo nome, e a nova
      herda o "aprovada". A correção é uma regra no banco (não deixa apagar o arquivo enquanto a foto existe).
      (c) Novo (01/01/2027): quando a dona apaga a viagem, as fotos que outros participantes puseram no álbum ficam
      guardadas (a regra só deixa cada um apagar as próprias). Proposta: uma função no servidor que apaga os arquivos
      das fotos quando a viagem é apagada (grátis; mexe em produção, por isso espero o "pode").
      Como seria, com segurança: uma Edge Function com a chave de serviço (fica só no servidor), chamada pelo app
      depois que a dona confirma. Ela confere que quem chama é a dona, lê os caminhos das fotos da viagem (de todos)
      antes de apagar e remove foto e miniatura de cada um. Nada muda para quem não é dona; sem custo no plano atual.
      (d) Novo (01/01/2027): apagar uma foto não apaga as denúncias dela. Hoje há 146 denúncias soltas, todas de
      contas de teste. Proposta: apagar as 146 junto com o V.1 e um gatilho no banco que apaga as denúncias da foto
      quando ela é apagada.
- [ ] **U.2 Religar a proteção contra senhas vazadas (30/12, 2 min, grátis no plano Pro).** O Supabase avisa que está
      desligada; antes o app recusava senha vazada, hoje aceita. Onde: painel do Supabase → Authentication →
      Sign In / Providers → Email → "Prevent use of leaked passwords" → ligar e salvar. Me avise que eu rodo o teste.
      Enquanto estiver desligada, o teste `criar-conta` reprova de propósito ("PENDENTE U.2") e não cria conta.

- [x] **U.1 Pagar a fatura em aberto do Supabase (30/12).** Pago e projeto reativado em 30/12. O projeto "bo vair" foi pausado pelo Supabase por fatura
      não paga. Sem ele o app não abre contas, viagens nem perfis. Onde: painel do Supabase → organização → Billing →
      Invoices. Depois de pagar, me avise que eu reativo o projeto e rodo os testes.


## 0. Responder quando puder (sem pressa, depois da prova)

- [ ] **H.1 Horários não confirmados das atrações (01/01/2027, grátis, pode esperar).**
      Situação: 12 atrações pesquisadas sem fonte oficial; só o Aquário de SP confirmado (9h às 17h). Nos outros, os guias
      se contradizem e alguns são de 2012: nada foi gravado. Os sites oficiais não abrem a partir deste ambiente.
      Como o app trata hoje (não muda sem você): **confirmado** = fonte oficial com data ("Fechado"); **provável** =
      OpenStreetMap ("Provavelmente fechado"); **não confirmado** = sem dado, nunca tratado como fechado.
      Proposta (decisão sua): (1) quem avalia o lugar responde "Estava aberto?" com um toque; (2) 3 respostas iguais
      e recentes (até 6 meses) viram "confirmado por quem foi", com a data, separado do oficial; (3) uma resposta
      "fechado" contra o dado oficial não muda nada, só põe o lugar numa lista para eu conferir a fonte; (4) dado com
      mais de 12 meses volta a "provável". Custo: zero. Alternativa: você liga ou entra nos sites, eu gravo.

- [ ] **0.10 Seções do Início antigo que sumiram (29/12).** "Onde seus amigos estiveram", "Viagens da galera" e "Curiosos"
      continuam no código, mas ninguém vê: o Início agora leva ao perfil. Decidir: (a) levar para o Descobrir (recomendado:
      conteúdo real que dá vontade de ir); (b) apagar. Junto: quem tem perfil privado não aparece em nenhum feed, nem para amigos.
- [x] **0.2 Nome: voltar para "Rumar"? (25/12).** Resolvido: o nome escolhido é Voalá (ver 8.0). Risco: "RUMAR" tem registro em vigor da RUMAR VIAGENS LTDA no INPI,
      classe 39 (viagens), e rumar.com.br tem dono (D-013). Usar no app publicado pode gerar notificação e troca forçada.
      Hoje "rumar" está só nas telas do Figma. Decidir: (a) manter Bo Vair; (b) consultar advogado de marcas antes; (c) assumir o risco.
- [ ] **0.3 Foco do app em avaliações de lugares feitas por quem viajou (25/12).** Proposta: avaliação curta (estrelas,
      etiquetas, "voltaria?", foto) só para quem marcou o lugar na viagem. Tela desenhada no Figma ("Bo Vair — Telas do app").
      Aprovar a direção antes de eu construir no app.
- [ ] **0.5 Limite do Figma no plano grátis (25/12).** Acabaram as chamadas que eu posso fazer no Figma pelo plano Starter.
      Para eu continuar desenhando lá, precisa de plano pago (conferir o preço em reais na página de planos do Figma antes).
      Alternativa grátis: eu sigo o visual direto no app, numa versão de teste para você abrir no celular.
- [x] **0.6 Conta de teste e2e.teste** (autorizada e criada em 26/12; o teste `cadastro` passa; como recriar: `docs/produto/SENHA_TESTE.md`).
- [ ] **0.4 Aprovar o novo visual no Figma (25/12).** Branco, Inter, fotos que passam sozinhas. Telas: Início, Viagem e
      Avaliar, em celular e computador. Comentar direto no Figma o que mudar.
      (25/12: o visual limpo já foi aplicado direto no app e publicado; dá para avaliar no próprio site.)

- [x] **0.1 Reconectar o Supabase do agente (24/12, 5 minutos; feito 25/12).** O conector daqui passou a mostrar só a conta
      "Buovai" (projeto pausado). O projeto do app, "bo vair" (iunrivtuhwaytmwclmui), sumiu da lista. Sem ele não consigo
      ver os erros do app nem rodar SQL. O app em si funciona normal. Como: claude.ai → Configurações → Conectores →
      Supabase → desconectar e conectar de novo, entrando com a conta onde está o projeto "bo vair".

- [ ] **0.7 Advogado: duas mudanças no Aviso de privacidade (26/12).** (a) "Quem foi gastou": gastos anotados nas
      viagens, somados sem nome (5+ pessoas), mostram a faixa de gasto por dia da cidade. Usamos "legítimo interesse";
      ele confirma se basta ou se precisa de opção para a pessoa ficar de fora. (b) Aceite dos termos por toque, sem
      caixinha (D-103).

- [ ] **0.8 Colocar o app na mão de 20 a 50 pessoas (26/12, o mais importante agora).** Hoje há 5 contas reais.
      Sem gente usando não dá para saber se o app é útil. Mandar para quem vai viajar nos próximos meses
      (amigos, família, grupos). Mensagem pronta:
      "Tô criando um app que mostra quando dá pra você fazer sua próxima viagem com o dinheiro que tem.
      Testa e me fala o que achou? https://lorenacodes.github.io/rumar/"
      Eu meço toda semana quantas pessoas criaram viagem e quantas voltaram (sem olhar dado de ninguém).

- [ ] **Notificação no celular (passagem barata, D-129).** O aviso já aparece no Início. Para chegar como notificação
      no celular: criar um projeto grátis no Firebase (console.firebase.google.com) com o app Android `com.bovair.app`,
      baixar o `google-services.json` e me avisar; eu peço a chave pelo formulário seguro. Custo: R$ 0.

- [ ] **0.9 Pedir fotos aos restaurantes e bares (28/12).** Foto achada no Google não pode entrar no app (é de quem
  tirou). Comece pelos 10 a 20 mais procurados de cada cidade grande (ex.: La Taipa, em Aracaju). Mande pelo Instagram
  ou WhatsApp do lugar:
  > "Oi! Sou do Voalá, app brasileiro de roteiros de viagem. Queremos indicar o [nome] para quem visita [cidade].
  > Podemos usar 2 ou 3 fotos do Instagram de vocês, com o crédito do restaurante? É grátis e vocês aparecem para
  > quem planeja a viagem."
  Quando aceitarem, me mande o nome do lugar, as fotos e o print do "pode" (vale como autorização). Eu gravo com o
  crédito. Grátis; só leva tempo.

## Nome voalar (28/12/2026)
- [ ] Buscar "voalar" no INPI (busca.inpi.gov.br), classes 9 (aplicativo) e 39 (viagens). Se estiver livre, registrar
      (a partir de cerca de R$ 142 por classe para pessoa física ou MEI; conferir o valor atual no site do INPI).
- [ ] **Registrar voalar.com.br no registro.br (30/12: disponível, R$ 40 por 1 ano).** É por isso que o endereço não abre:
      o domínio ainda não existe. Depois de registrar, me avise: eu passo os registros de DNS para o GitHub Pages,
      ligo o domínio no site e troco o link de convite e os endereços do Supabase e do Google para o novo.
- [ ] Pedir a quem desenhou a marca a versão oficial com o "r" (a atual é adaptação nossa) e o ícone em PNG.
- [ ] Instagram @voalar.app: pôr o link do app na bio quando o site tiver o nome novo.

## 1. Urgente: sem isso, gente de verdade não consegue usar

- [x] **1.1 E-mail próprio para o cadastro (SMTP)** (feito 21/11 com o Gmail da Buovai, só para enviar os códigos; remetente "App de viagens"; trocar pelo e-mail próprio quando o nome for decidido) — o envio grátis do Supabase é para testes (poucos e-mails por
      hora, pode não entregar para pessoas de fora). **Jeito grátis, sem domínio e sem MEI: usar um Gmail.**
      1. Crie um Gmail só para o app (ex.: bovair.app@gmail.com) e ligue a verificação em 2 etapas.
      2. Conta Google → Segurança → **Senhas de app** → criar "Bo Vair" → copie a senha de 16 letras.
      3. Supabase → Authentication → Emails → **SMTP Settings** → ligar: host `smtp.gmail.com`, porta `465`,
         usuário = o Gmail, senha = a senha de app, remetente "Bo Vair". Salvar.
      4. Me avise: eu testo um cadastro. (Gmail aguenta ~500 e-mails por dia, sobra para o teste.)
      Depois, com o domínio (7.1), dá para trocar pelo Resend com e-mail @bovair.com.br.
- [x] **1.2 Ajustes no Supabase (Authentication)**, 10 minutos:
  - [x] Ligar **"Leaked password protection"** (feito 21/11; conferido no painel de segurança) (proteção contra senhas vazadas; está no plano Pro que você paga).
  - [x] Senha mínima de 8 caracteres com letras e números (feito 21/11).
  - [x] Nos e-mails "Confirm signup" e "Change email address", usar o código `{{ .Token }}` (feito 21/11, texto sem o nome do app: "app de viagens"; trocar quando o nome for decidido).
  - [x] Redirect URL: `com.bovair.app://auth` (já estava, conferido 21/11).
- [ ] **1.3 Testar criar conta no APK** com o seu e-mail principal e me contar o resultado. Isso também libera a
      sua **Moderação** (Perfil → Moderação de fotos). As fotos aparecem na hora; lá chegam só as denunciadas
      (2 denúncias tiram a foto do ar). Olhe 1 vez por semana.

- [ ] **1.5 Canal de contato (antes dos testadores).** O Aviso de privacidade e a Ajuda precisam de um contato
      real (a LGPD exige um canal para pedidos sobre dados). Pode ser o próprio Gmail do item 1.1. Me passe o
      endereço (não é segredo) e eu coloco no app. **O app citava um Instagram "@bovair.app": ele é seu?** Se não
      for, foi bom ter tirado; se for, me avise que eu volto a mostrar.
- [ ] **1.6 Entrar com o Google (grátis, ~15 min) — o que mais aumenta cadastros. Para depois (fundadora, 31/12).** O site
      público já existe. O botão já está pronto no app e aparece sozinho quando isto for ligado: desde 31/12 é a primeira
      opção da passagem em "Crie sua conta" ("Continuar com Google", depois "ou com e-mail").
      1. console.cloud.google.com → projeto `app-viagens` → **Google Auth Platform** → **Branding**: nome do app
         **voalar**; e-mail de suporte; sem logotipo (logo exige revisão do Google, que demora); página inicial
         `https://lorenacodes.github.io/rumar/`; privacidade `https://lorenacodes.github.io/rumar/#/privacidade`;
         termos `https://lorenacodes.github.io/rumar/#/termos`; domínios autorizados `lorenacodes.github.io` e
         `iunrivtuhwaytmwclmui.supabase.co`; e-mail de contato. Salvar.
      2. **Audience (Público)** → **Publicar app** → confirmar (fica "Em produção").
      3. **Clients (Clientes)** → Criar cliente → Aplicativo da Web → nome "voalar web" → Origens JavaScript:
         `https://lorenacodes.github.io` → URIs de redirecionamento: `https://iunrivtuhwaytmwclmui.supabase.co/auth/v1/callback`
         → Criar → guarde o ID do cliente e a chave secreta (não cole no chat).
      4. Supabase → Authentication → **Sign In / Providers** → **Google** → ligar → colar ID e chave → salvar.
      5. Supabase → Authentication → **URL Configuration** → Redirect URLs: conferir que tem
         `https://lorenacodes.github.io/rumar/` e `com.bovair.app://auth` (adicionar o que faltar).
      Me avise: eu confiro se ligou e testo.
- [ ] **1.4 Teste com o pessoal do trabalho** — guia e mensagem pronta em `docs/TESTADORES.md`. Faça depois do 1.1.
      Peça "relatório dos testadores" quando quiser ver os números (só contagens, sem dados pessoais).

## 2. iPhone (grátis)

- [x] **2.1 Ligar o GitHub Pages** (feito: o site publica sozinho a cada mudança, conferido em 28/12) — github.com/lorenacodes/rumar → Settings → Pages → Source: **GitHub Actions**.
      Depois me avise: eu publico e mando o link. No iPhone: Safari → Compartilhar → Adicionar à Tela de Início.
- [ ] **2.2 (Depois, para a App Store)** conta Apple Developer: US$ 99/ano ≈ R$ 575. Só quando for lançar no iPhone.

## 3. Decisão que mexe no custo
- [ ] **Preço de passagem ao vivo (26/12/2026).** Hoje o app mostra preços vistos nos últimos dias (Aviasales); o
  Google Voos mostra o de agora e às vezes é mais barato. Para o app sempre mostrar o menor, precisa de uma busca ao
  vivo. Pesquisa feita (26/12/2026, dólar PTAX R$ 5,68):
  - Travelpayouts busca ao vivo: grátis e paga comissão, mas exige 50 mil usuários ativos por mês.
  - Amadeus: o plano aberto fechou em 17/07/2026; só contrato de empresa, preço não publicado.
  - Kiwi: só por convite desde 2024.
  - Duffel: é API de venda (contraria D-106); busca sem venda ≈ US$ 0,005 cada.
  - SerpApi (dados do Google Voos): 250 buscas/mês grátis; US$ 25 (≈ R$ 150/mês) por 1.000. Ida e volta conta 2.
    Risco: ela coleta do Google sem acordo com o Google.
  Recomendação: manter como está até ter usuários; testar SerpApi grátis só se ela aprovar o risco.

- [ ] **3.1 Repositório público ou privado?** Público (como está): automações grátis, mas qualquer um vê o código.
      Privado: ninguém copia, mas as automações passam a custar ≈ **R$ 200 a 300/mês** e o link do iPhone (Pages)
      deixa de ser grátis. Se escolher privado, me avise antes: eu reduzo a busca diária de fotos para caber.

- [ ] **Endereço e fotos do Google nos lugares (26/12).** Metade dos lugares (cerca de 58 mil) não tem endereço, e
  restaurante quase nunca tem foto real. O botão "Como chegar" já abre o Google Maps de graça. Para endereço e foto do
  Google em cada lugar é preciso a API do Google Places, que é paga depois de uma cota grátis por mês. O agente confere o
  preço atual e traz a conta em reais antes; nada é ligado sem você aprovar.

- [ ] **Preço de ônibus automático (26/12).** Não existe API pública de preço de ônibus no Brasil. Hoje o botão
  "Ver ônibus" abre a busca já com a data e quem viajou conta quanto pagou. Para o app mostrar o preço sozinho, é preciso
  virar parceira de quem vende: mandar e-mail para a área comercial/parcerias da Quero Passagem, ClickBus ou Buser
  pedindo acesso à API de parceiros (perguntar se tem custo). Se aprovarem, o agente liga em seguida.

## 4. Dinheiro (primeira receita)
- [ ] **Ônibus (26/12/2026).** Não achamos API oficial com preço de ônibus no Brasil (ClickBus, Buser, Quero Passagem).
  O Travelpayouts lista a Busbud como parceira de ônibus (comissão de 5% numa página de 2023; conferir no painel).
  Se quiser: entrar no programa da Busbud no painel do Travelpayouts (grátis) e me avisar; aí o "Ver ônibus" leva
  para lá com comissão. Preço dentro do app só com fonte oficial ou com o que os próprios usuários anotarem.

- [ ] **4.1 Cadastrar um afiliado de seguro-viagem** (o melhor encaixe: o app já mostra o seguro no custo total).
      Opções: Assist Card (anunciou 40% por venda), Allianz Travel (na Awin), ou Travelpayouts. Me mande só o
      **link de afiliado** (não é segredo) e eu coloco na etapa "Seguro" da viagem (≈ 1 dia de trabalho).
- [ ] **4.2a Travelpayouts:** token já guardado e preço de passagem funcionando (D-106). Falta: quando o projeto
      for aprovado, em Programs catalog entrar em **Aviasales** e **Booking.com** (Join), para as comissões valerem.
      **Não instalar o "Drive".** ID de parceiro: 829396. Token: nunca colar no chat; se colar, gerar outro.
- [ ] **4.2 Contas grátis:** Travelpayouts (passagens), LiteAPI (hotéis), Unsplash (fotos). Avise e eu peço as
      chaves por formulário seguro. **Importante para o orçamento:** com passagem e hotel com preço real, o app
      passa a dizer sozinho "quanto custa no mínimo" (hoje a pessoa pesquisa e anota).
- [ ] **4.3 Conversar com um contador sobre CNPJ** antes de receber comissões (software em geral não pode ser MEI).
      Pesquisa 26/12: **Inova Simples** = CNPJ grátis pelo gov.br (conta Prata), para startup sem CNPJ, teto de
      R$ 81 mil/ano, sem Junta nem contrato social (não protege o patrimônio pessoal). ME no Simples: abertura
      ~R$ 500–3.000 + contador ~R$ 250–900/mês (blogs de contabilidade; pedir orçamento). Perguntar ao contador se
      Inova Simples serve para comissão de afiliado do exterior e para a verificação da LiteAPI.
- [ ] **4.4 Parceria com banco/fintech (depois dos testadores):** quando houver números de uso (quantos voltam
      na 2ª e 3ª semana, quantos usam o cofrinho), procurar bancos que combinam com "viajar pelo bolso":
      Nubank (caixinhas), Inter (porquinho), C6/Nomad/Wise (viagem internacional). Eu preparo a apresentação com
      os números. Ordem: testadores → números → bancos/fintechs → investidores.
- [ ] **4.5 (Só se o cofrinho for usado) conexão com a conta pelo Open Finance** (Pluggy ou Belvo): pedir orçamento;
      provavelmente exige CNPJ. Não fazer antes de ver se as pessoas usam o cofrinho manual.

## 5. Chaves que ligam o que já está pronto

- [ ] **5.2 LiteAPI (hotéis)** — 26/12: conta criada (nuitee connect). A chave de produção exige cartão. Plano
      "Connect Build" é grátis e inclui busca de preços (print 26/12). Não assinar extras de US$ 4,99 nem o teste grátis.
      A produção também pede verificação de empresa (nome registrado, nº de registro, endereço): depende do CNPJ (4.3).
      Não usar "Rumar" como nome legal.
      Antes do CNPJ (pode ser depois): salvar a chave **nova de teste** (Sandbox) como `LITEAPI_KEY` no Supabase
      para o agente medir quantos hotéis do Brasil têm (Aracaju, Recife, Porto Velho) e se vêm com foto. Chave sandbox colada no chat foi revogada.
      Antes: — Secrets → `LITEAPI_KEY` (a de teste primeiro; depois uma de produção nova,
      porque a de teste apareceu num print). Liga a busca de hotéis com preço.
- [ ] **5.3 (Opcional) Google Places** — fotos de restaurantes, que a Wikimedia quase não tem. Precisa de cartão no
      Google Cloud; com o teto de 900/mês já configurado o custo esperado é R$ 0. Passos: Faturamento → ativar
      **Places API (New)** → criar chave restrita → alerta de US$ 5 → Secrets → `GOOGLE_PLACES_KEY`.

- [ ] **5.4 Hugging Face (grátis, 5 min) — PRIORIDADE MÁXIMA (22/11): é o que põe todos os restaurantes, bares e padarias com CNPJ no app.** A Receita não responde ao
      GitHub; a cópia dos dados no Hugging Face exige conta. huggingface.co → criar conta → abrir
      huggingface.co/datasets/cnpjaberto/cnpj-dados-receita-brasil-2026-09 → aceitar os termos (se pedir) →
      Settings → Access Tokens → New token (tipo **Read**) → GitHub do repositório → Settings → Secrets and
      variables → Actions → New secret `HF_TOKEN`. Me avise; eu rodo a importação do Recife.

- [ ] **5.5 Ligar a publicação de funções pelo GitHub (grátis, ~10 min, quando puder)** — atualizado 01/01/2027.
      Conferido em 01/01/2027: o roteiro `funcoes.yml` nunca rodou no GitHub (0 execuções); daqui não dá para ver se o
      ambiente `supabase-producao` existe. Quando fizer os 3 passos, me avise que eu rodo uma vez para conferir.
      Para que serve: publicar funções do servidor direto do repositório, sem ninguém colar código no painel. O
      roteiro confere os tipos antes, pede a sua aprovação e testa depois. Não é urgente: a correção do importador
      já está no ar e a coleta funciona; isto vale para as próximas mudanças.
      Passo 1 (GitHub → repositório rumar → Settings → Environments → New environment): nome `supabase-producao`.
        - "Required reviewers": marque você. Sem o seu clique, a chave não é usada.
        - "Deployment branches and tags": "Selected branches" → `main`.
      Passo 2 (supabase.com → avatar → Account preferences → Access Tokens → Generate new token): nome
        `github-publicar-funcoes`; se o painel oferecer validade, escolha a menor que servir (ex.: 90 dias).
        Copie o valor uma vez só.
      Passo 3 (no mesmo ambiente `supabase-producao` → Environment secrets → Add secret): nome
        `SUPABASE_ACCESS_TOKEN`, valor = o token. Não salve em "Repository secrets", só no ambiente.
      Cuidado: esse token dá acesso à conta inteira do Supabase (o Supabase não tem token só de um projeto).
        Nunca cole no chat nem em arquivo. Se vazar: Access Tokens → Revoke, e gere outro.
      Depois, me avise: eu rodo uma publicação de teste de uma função que não mexe em dados e confiro.

## 6. Limpeza no painel do Supabase (5 min)

- [ ] **6.1 Apagar a função antiga `sonda-lugares`** (Edge Functions; está desligada, só ocupa lugar).
- [ ] **6.2 Aprovar quando eu pedir** a limpeza de dados de teste (um gasto "Jantar teste" e viagens de teste nas
      contas e2e.*@bovair.com.br). A janela de aprovação aparece no app do Claude e some em ~4 minutos.

## 7. Antes de publicar na Google Play

- [ ] **7.0 Chave de assinatura do app (29/12, segurança).** Hoje o APK é assinado com uma chave de teste que está no
      repositório público. Para a Play Store: gerar uma chave nova só sua, guardar fora do GitHub (com cópia de segurança)
      e ativar a "Assinatura de apps do Google Play". Sem isso, qualquer pessoa pode publicar um APK falso "assinado igual".
- [ ] **7.0b Painel do Supabase > Authentication (29/12, 5 min).** Conferir: proteção contra senhas vazadas ligada,
      CAPTCHA (Turnstile, grátis) no cadastro e login, e limites de envio de e-mail. Daqui eu não consigo ver essas opções.
- [ ] **7.1 Domínio `bovair.com.br`** (≈ R$ 40/ano, no seu CPF) — depois do dia 30. Também serve para o e-mail (1.1). Quando existir, eu troco o endereço do convite por link (hoje usa lorenacodes.github.io/rumar).
- [ ] **7.2 Conta de desenvolvedor Google Play** (US$ 25 ≈ R$ 145, uma vez). Conta pessoal nova exige
      **teste fechado com 12 pessoas por 14 dias**.
- [ ] **7.3 Juntar 12+ testadores** com Android (nome e e-mail do Google de cada um).
- [ ] **7.4 E-mail de privacidade** (ex.: privacidade@bovair.com.br) — me passe para eu colocar no app (é público).
- [ ] **7.5 Página pública de "como excluir sua conta"** (exigência da Play). Eu monto; precisa do domínio.
- [ ] **7.6 Revisão por advogado(a)** do Aviso de privacidade e dos Termos de uso.
- [ ] **7.7 Assinatura de publicação da Play Store** (a chave do APK de TESTE está no repositório; a de publicação
      é criada pela Play e nunca fica no repositório). Até lá, **não distribua APK por link solto**.

## 8. Proteção da marca

- [ ] **8.0 Nome escolhido: Voalá (28/12). Falta conferir e registrar:** buscar "Voalá" e "Voala" no INPI (classes 9, 39 e 42) e o domínio voala.com.br / voala.app no registro.br antes de divulgar. Até lá o e-mail e o site seguem em bovair.com.br.
  - Texto antigo: Conferir em 5 min:
      busca.inpi.gov.br → Marcas → "Voalar" (radical) nas classes 9 e 42, e registro.br → "voalar.com.br".
      Atenção à "Voalle" (software, mesma classe): som parecido, pode gerar oposição. Se estiver livre e você
      escolher Voalar, me avise: eu troco o nome no app (o código interno pode continuar).
- [ ] **8.1 Registrar "Bo Vair" no INPI**, classe 9 (aplicativo): R$ 440 com desconto para pessoa física/MEI/ME
      (confirmar na tabela oficial). É o próximo gasto a planejar.
- [ ] **8.2 Acordo de confidencialidade (NDA)** antes de mostrar o projeto em detalhe. Peça que eu redija.
      Na primeira conversa com investidor ou banco: mostrar problema, público e números, não código nem detalhes.
      Lembrete: o maior risco de cópia hoje é o repositório público (decisão 3.1), não os investidores.

## 9. Conferências rápidas (10 min no celular)

- [ ] **9.0 (Conforto) Modo "Auto" nas conversas comigo** — no app, no seletor ao lado da caixa de mensagem,
      escolha **Auto**: quase tudo roda sem pedir aprovação (eu não posso ligar isso sozinho). Liberar tudo no
      repositório também é possível, mas aí até apagar dados no banco passaria sem confirmação; não recomendo.

- [ ] **9.1 Conferir os links oficiais** em Etapas (PF, Itamaraty, UE, Receita, Ministério da Saúde, Banco Central).
- [ ] **9.2 Rodar o workflow "Câmbio"** (GitHub → Actions → Câmbio → Run workflow) para trazer mais moedas.
- [ ] **9.3 Uma vez por mês:** taxa do passaporte, ETIAS, IOF e cota da Receita (o app mostra a data da consulta).

---

## O que eu acompanho sozinho (não precisa fazer nada)

- **Tarefa diária às 10h17** (erros do app, fotos, passeios, pesquisa de lugares), com aviso de até 5 linhas.
- **Fotos dos lugares do Brasil:** busca diária na Wikimedia (Nordeste primeiro). Realidade: 500 a 600 fotos
  novas por dia; Brasil com 2.623 lugares com foto (de 57 mil). Cresce mais com fotos de quem foi e com o Google (5.3).
- **Passeios por cidade:** 6 a 10 por dia. Já têm: Recife (9), Salvador (7), Aracaju (6), Maceió, Maragogi,
  Milagres, Olinda, Porto de Galinhas, Carneiros, Xingó. Meta: 8 por cidade turística do Nordeste.
- **Pesquisa de lugares (Fase 1, Recife):** 2 a 3 bairros por dia (o que torna especial, quão conhecido, fontes).
  Recife já tem bairro em 1.675 de 1.678 lugares.
- **Testes de segurança:** `tools/seguranca/ataque.mjs` (~98 verificações), `xss.mjs` e `concorrencia.mjs`.
- **Senha das contas de teste:** fica fora do repositório. Numa conversa nova, eu gero outra se precisar rodar os testes.

## Já feito
- [x] **A.1 Contraste da cor da marca (aprovado por você em 01/01/2027, feito no mesmo dia).** Botão #C45038 (4,61),
      texto e link #B34933, selecionado #A74630, abas #6F6257. Auditoria axe: claro 42 -> 0, escuro 33 -> 0 (D-188).
- [x] **0.H (01/01/2027)** Teatro Santa Isabel às 23h40 na viagem a Recife: ela mesma trocou o teatro pelo Palácio do
      Campo das Princesas (confirmado por ela em 01/01/2027). A causa (salvo entrando no fim do dia) já estava corrigida.

- [x] **U.4 (01/01/2027)** Aprovou as 12 telas como referência do teste de aparência. Gravadas; as 4 que só falham no CI
      (7.3, 28.7, 5.9, 5.10): causa achada (letras desenhadas diferente no CI) e corrigida no teste; passam contra o design. CI verde.

- [x] 0.2 Autorizado redefinir a senha das contas de teste sempre que sumir na troca de ambiente (10/12). Só o hash vai ao banco; só as 5 contas e2e.*.
- [x] 0.1 Autorizada a nova senha das contas de teste (09/12). Feita só para as 5 contas e2e.*; login conferido.

- [x] 5.1 Chave do YouTube salva no Supabase (22/11); aulas com vídeos escolhidos a dedo.
- [x] Nome "Bo Vair" livre no INPI (15/11).
- [x] Supabase Pro pago (16/11).
- [x] Mudanças no banco aprovadas e aplicadas (praia, café, roteiro público, álbum, segurança) — 19/11.
- [x] Escolhida a opção A para a base de restaurantes: dados abertos do CNPJ, grátis (20/11). Falta só o 5.4.

## Custos (lembrete)

| Item | Valor | Situação |
|---|---|---|
| Supabase Pro | ≈ R$ 145/mês | ✅ pago (recorrente) |
| GitHub (automações) | R$ 0 público · ≈ R$ 200–300/mês se privado | decisão 3.1 |
| Google Play | ≈ R$ 145, uma vez | a fazer |
| Domínio | ≈ R$ 40/ano | a fazer |
| Marca INPI (classe 9) | R$ 440 | quando houver verba |
| Apple Developer | ≈ R$ 575/ano | só para App Store |

- [ ] (27/12) Google Maps dentro do app: decidir se vale. Precisa de chave do Google Maps Platform com conta de
  cobrança (cartão) criada por você. Há cota grátis por mês por produto; acima dela, cobra em dólar. A navegação com
  voz ("guia") só existe no app do Google Maps; dentro do nosso app daria para mostrar o mapa e a rota. Hoje "Como
  chegar" já abre o Google Maps direto na navegação (grátis).

- [x] (27/12, decidido: dados nossos, sem custo; D-151) Restaurantes "só o melhor": nossa base não tem nota nem foto da maioria dos restaurantes (Barra, Salvador:
  195 perto do hotel de teste, 1 com foto, 0 com nota). Opções: (a) Google Places (nota e fotos reais; tem cota grátis
  por mês e depois cobra em dólar, precisa de chave e cartão seus); (b) curadoria nossa via SQL com fonte, cidade a
  cidade; (c) só as avaliações de quem usa o app (demora a encher). Decidir antes de eu seguir.
  Custos levantados em 27/12 (preços do Google em dólar, US$ 1 = R$ 5,68, PTAX de 21/12; mais IOF do cartão):
  busca com nota US$ 35 por mil (1.000 grátis por mês), foto US$ 7 por mil. Recomendado: nota na lista e foto só ao
  abrir o restaurante, com teto de gasto no Google Cloud. Ver a conversa de 27/12 para a tabela.

- [x] (27/12, decidido: sem Nominatim; mapa do Google pelo nome e distância aproximada pela nossa base, D-153) Premiados que não estão na nossa base: dos ~25 premiados de 2026 que pesquisei em Curitiba, BH, Porto
  Alegre, Recife, SP e Rio, só 8 existem no nosso mapa (OpenStreetMap). Para cadastrar os outros com o endereço certo,
  preciso de um serviço grátis que transforma endereço em ponto no mapa (Nominatim, do OpenStreetMap; uso
  limitado a 1 por segundo, sem custo). Decidir se libero o endereço nominatim.openstreetmap.org no ambiente.
  Andamento dos selos: 26 lugares em 6 de 208 cidades.
- [ ] (29/12, opcional) Apagar no painel do Supabase (Storage, balde `fotos-viagem`) o arquivo órfão `a07eb0d4-…/e579f5ca-…_9aaaa3ef-….jpg`: a foto duplicada do álbum já saiu do banco; o arquivo (~200 KB) não aparece em lugar nenhum, só ocupa espaço. O banco não deixa apagar por SQL.
- [x] U.6 (31/12) Juntar 3 lugares repetidos: Arena Fonte Nova → wd-q6499360; Ilha dos Frades → wd-q20056100;
  Olinda Art & Grill vazio desativado (fica o usr-e637…). Avaliações, fotos e salvos movidos; arquivos intactos.
  Para desfazer: os ids antigos (usr-3e11…, usr-b6f7…, usr-8fbc…) seguem no banco com ativo=false.

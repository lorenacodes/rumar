# voalar: guia de marca

## Para o Claude Code
O app mudou de nome para **voalar** e ganhou identidade fixa. Antes de mudar qualquer coisa, identifique a stack, liste onde aparecem o nome antigo (Voalá), a logo, os ícones, as cores e as fontes, e me mostre o plano.
1. Troque o nome visível para "voalar". Não altere identificadores de publicação (bundle id, package name), domínio ou banco sem me perguntar.
2. Centralize cores e fontes nos tokens abaixo e substitua valores soltos.
3. Use os arquivos de `logo/`, `icone/` e `tokens/`. Gere favicon, ícone do app e splash a partir deles. A Inter pode ser instalada pelo Google Fonts ou pelo pacote @fontsource/inter.
4. Mantenha layout e componentes atuais.

## Cores (fixas)
| Token | Hex | Uso |
|---|---|---|
| terracota | #C8553D | botões, destaques, sol da logo, fundo do ícone |
| terracota-escuro | #B04A33 | texto pequeno e links em terracota sobre creme ou branco |
| terracota-claro | #F6DCCF | fundo de chip ou aba selecionada |
| rosado | #FBEDE6 | fundo de destaque suave |
| creme | #FBF4E9 | fundo das telas e dos posts |
| papel | #FFFCF6 | cartões sobre o creme |
| areia-clara | #F5EDE2 | campos e caixas de apoio |
| branco | #FFFFFF | cartões |
| tinta | #2A211B | texto principal |
| cinza-quente | #75675B | texto secundário |
| linha | #E6D6BF | bordas tracejadas e divisórias |
| marrom-noite | #3A2F27 | fundo escuro e tema escuro |
| terracota-noite | #F0957C | destaque sobre fundo escuro |
| amarelo | #E9A23B | só estrelas de avaliação |
| verde | #2F7D5B | só confirmação ("salvo") |

- Texto pequeno em terracota: #B04A33. Texto branco sobre #C8553D só com 18 px em negrito ou maior.
- Proporção: 70% creme, 20% terracota, 10% tinta. Sem gradiente.

## Combinações de cores (use só estas)
| Fundo | Texto | Destaque | Logo | Onde usar |
|---|---|---|---|---|
| creme #FBF4E9 | tinta #2A211B | terracota #C8553D | principal | telas e posts (padrão) |
| papel #FFFCF6 ou branco | tinta #2A211B | terracota-escuro #B04A33 | principal | cartões |
| terracota #C8553D | branco, 18 px negrito ou maior | branco | creme | botões, faixa dos posts, ícone |
| terracota-claro #F6DCCF | tinta #2A211B | tinta | principal não se aplica | chip ou aba selecionada |
| marrom-noite #3A2F27 | creme #FBF4E9 | terracota-noite #F0957C | creme | tema escuro |
| foto escurecida | branco | branco | creme | topo com foto |

- Texto secundário: cinza-quente #75675B, sobre creme, papel ou branco.
- Proporção: 70% creme, 20% terracota, 10% tinta. Sem gradiente.

## Animações
| Momento | O que acontece | Duração |
|---|---|---|
| Abertura do app | letras se desenham da esquerda para a direita, depois o sol nasce na janela | 2,3 s |
| Carregando | só a janela; o sol sobe e desce em ciclo | 1,6 s por ciclo |
| Botão tocado | reduz para 97% e volta | 0,12 s |
| Cartões ao entrar | sobem 8 px e aparecem, um após o outro (intervalo de 0,06 s) | 0,4 s |
| Novo carimbo | desce de 120% para 100%, como carimbada | 0,3 s |

- Curva: cubic-bezier(.3,.7,.3,1). A abertura toca uma vez.
- Com "reduzir movimento" ligado, mostre tudo parado no estado final.
- Sobre creme: voalar-animada-principal.svg. Sobre terracota, marrom-noite ou foto: voalar-animada-creme.svg.
- Em app nativo, o CSS dentro do SVG pode não rodar: recrie com a biblioteca de animação da stack.

## Fonte: Inter em tudo
Se o app já usa outra fonte muito parecida, me avise antes de trocar.

| Estilo | Peso | App (px) | Post 1080 px |
|---|---|---|---|
| Título grande | 700 | 32 | 96 |
| Título de seção | 700 | 22 | 56 |
| Corpo | 400 | 16 | 40 |
| Botão e rótulo | 600 | 16 | 36 |
| Legenda | 400 | 13 | 30 |

A logo é desenho em SVG: nunca escreva "voalar" em Inter para fazer as vezes dela.

## Logo
- Sempre minúscula, sem acento. O "o" é uma janela de avião com o sol.
- principal: sobre creme ou branco. creme: sobre terracota, marrom-noite ou foto. preta: uma cor só.
- Área livre em volta: a largura do "o". Largura mínima: 80 px.

## Formas
- Cantos: botões 16 px, cartões 24 px.
- Borda tracejada: só em selos, carimbos e fotos em destaque.

## Instagram
- Posts 1080 × 1350, story 1080 × 1920, perfil 1080 × 1080.
- Fundo creme com faixa terracota de cerca de 20%. Uma ideia por arte, sem emojis.
- Frase: "Viaje como quem mora lá. Diga quanto tem. A gente mostra para onde dá e monta o roteiro."

## Bom uso da marca
Faça:
- Deixe espaço livre em volta da logo (a largura do "o").
- Use a logo sobre fundo liso ou foto escurecida.
- Use a janela sozinha como ícone e foto de perfil.

Não faça:
- Esticar, girar, contornar ou pôr sombra pesada na logo.
- Escrever o nome em outra fonte no lugar da logo.
- Mudar as cores, a altura ou o tamanho do sol.
- Trocar o "o" janela por um "o" comum dentro da logo.
- Usar gradiente ou tons fora da paleta. Verde só em confirmação, amarelo só em estrelas.

## Voz
- Acolhedora, curiosa e direta. Dá vontade de ir. Pouco texto, sem emojis.
- "voalar" sempre em minúsculas.
- Slogan: "Viaje como quem mora lá. Diga quanto tem. A gente mostra para onde dá e monta o roteiro."
- Não usar "o famoso, o escondido e o grátis" (pedido da fundadora, 30/12/2026).
- Não prometer o que não dá para provar. O app não vende passagem nem hotel.

## O app
Roteiro dia a dia com horários e custo; lugares famosos, pouco conhecidos e grátis com foto real; planejamento em grupo; fotos e avaliações num mapa; Descobrir com cartas para arrastar. Brasil e alguns destinos no exterior.
Público: brasileiros de 20 a 45 anos que viajam com orçamento e querem fugir do óbvio.

## Instagram: perfil (sugestão)
- @voalar.app (conferir disponibilidade)
- Nome: voalar | roteiros de viagem
- Bio:
  Viaje como quem mora lá
  Diga quanto tem, a gente mostra para onde dá
  Roteiro que cabe no seu bolso
  Em breve

## O que há nesta pasta
- `logo/`: principal, creme, preta e as duas animadas
- `icone/`: SVG e PNG
- `tokens/`: cores, fonte e cantos em CSS e JSON
- `redes-sociais/`: perfil, posts, story, logo em PNG e vídeo da abertura

## Site
Veja `site/SITE.md`.

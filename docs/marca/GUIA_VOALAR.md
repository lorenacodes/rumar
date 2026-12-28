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
| terracota | #B85C45 | botões, destaques, sol da logo, fundo do ícone |
| terracota-escuro | #9C4A36 | texto pequeno em terracota sobre creme, botão pressionado |
| creme | #F8F3E9 | fundo das telas e dos posts |
| branco | #FFFFFF | cartões |
| tinta | #2B2521 | texto principal |
| cinza-quente | #6B5F55 | texto secundário |
| areia | #E6CBB8 | bordas tracejadas e divisórias |
| dourado | #E8A84C | somente estrelas de avaliação |

Texto sobre terracota: branco para texto pequeno; creme só em títulos grandes. Não usar o verde da caixa de números nem outros tons de terracota.

## Combinações de cores (use só estas)
| Fundo | Texto | Destaque | Logo | Onde usar |
|---|---|---|---|---|
| creme #F8F3E9 | tinta #2B2521 | terracota #B85C45 | principal | telas e posts (padrão) |
| branco #FFFFFF | tinta #2B2521 | terracota-escuro #9C4A36 | principal | cartões |
| terracota #B85C45 | creme #F8F3E9, só títulos grandes | creme | creme | abertura, story, ícone |
| terracota #B85C45 | branco #FFFFFF | branco | creme | botões |
| tinta #2B2521 | creme #F8F3E9 | terracota, só em elementos grandes | creme | bastidores, tema escuro |
| foto escurecida | branco #FFFFFF | branco | creme | topo com foto |

- Texto secundário #6B5F55 só sobre creme ou branco.
- Texto pequeno em terracota sobre creme: use #9C4A36.
- Proporção em cada tela ou post: cerca de 70% creme, 20% terracota, 10% tinta.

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
- Sobre creme: voalar-animada-principal.svg. Sobre terracota, tinta ou foto: voalar-animada-creme.svg.
- Em app nativo, o CSS dentro do SVG pode não rodar: recrie com a biblioteca de animação da stack.

## Fonte: Inter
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
- principal: sobre creme ou branco. creme: sobre terracota, tinta ou foto. preta: uma cor só.
- Área livre em volta: a largura do "o". Largura mínima: 80 px.

## Formas
- Cantos: botões 16 px, cartões 24 px.
- Borda tracejada: só em selos, carimbos e fotos em destaque.

## Instagram
- Posts 1080 × 1350, story 1080 × 1920, perfil 1080 × 1080.
- Fundos: creme, terracota ou tinta. Uma ideia por arte, sem emojis.
- Frase: "Viaje como quem mora lá. O famoso, o escondido e o grátis."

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
- Usar gradiente, verde ou outro tom de terracota.

## Voz
- Acolhedora, curiosa e direta. Dá vontade de ir. Pouco texto, sem emojis.
- "voalar" sempre em minúsculas.
- Slogan: "Viaje como quem mora lá. O famoso, o escondido e o grátis."
- Não prometer o que não dá para provar. O app não vende passagem nem hotel.

## O app
Roteiro dia a dia com horários e custo; lugares famosos, pouco conhecidos e grátis com foto real; planejamento em grupo; fotos e avaliações num mapa; Descobrir com cartas para arrastar. Brasil e alguns destinos no exterior.
Público: brasileiros de 20 a 45 anos que viajam com orçamento e querem fugir do óbvio.

## Instagram: perfil (sugestão)
- @voalar.app (conferir disponibilidade)
- Nome: voalar | roteiros de viagem
- Bio:
  Viaje como quem mora lá
  O famoso, o escondido e o grátis
  Roteiro que cabe no seu bolso
  Em breve

## O que há nesta pasta
- `logo/`: principal, creme, preta e as duas animadas
- `icone/`: SVG e PNG
- `tokens/`: cores, fonte e cantos em CSS e JSON
- `redes-sociais/`: perfil, posts, story, logo em PNG e vídeo da abertura

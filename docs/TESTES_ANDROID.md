# Testes no Android real (lista para quando houver aparelho)

Revisão técnica feita em 31/12/2026, **sem aparelho**. Nada aqui foi medido em celular de verdade.
Quando houver acesso a um Android, rodar a lista abaixo e anotar: modelo, versão do Android, versão da WebView
(Configurações → Apps → Android System WebView) e o resultado de cada item.

## O que a revisão de código encontrou

- O app aceita **Android 7.0 em diante** (minSdk 24, alvo 36). A tela roda dentro da WebView do sistema, que se
  atualiza pela Play Store. Em aparelho sem essa atualização, a WebView pode ser antiga.
- **Corrigido em 31/12:** `.at(-1)` (15 usos) e `crypto.randomUUID` (envio de fotos) não existem antes do Chrome 92.
  Agora há um complemento (`src/lib/compat.ts`) que só entra quando falta.
- **Fica visualmente diferente em WebView antiga, sem quebrar:** `:has()` (23 usos, Chrome 105+), `dvh` (19, Chrome 108+),
  `color-mix()` (6, Chrome 111+), `backdrop-filter` (30). Em WebView antiga podem sumir sombras ou vidros, e alturas
  podem ficar um pouco diferentes.
- **Memória:** a foto escolhida é decodificada inteira antes de ser reduzida para 1600 px. Uma foto de 12 MP ocupa
  cerca de 48 MB nesse momento. Desde 31/12, essa memória é liberada logo depois (`img.close()`). Em aparelho de 2 GB
  ou menos, enviar várias fotos seguidas é o ponto de maior risco de fechar o app.
- **Miniaturas:** são geradas no próprio aparelho (canvas, 480 px). Se falhar, a foto original é usada no lugar.

## Lista de testes (em ordem de prioridade)

Use um aparelho simples (2 a 3 GB de RAM, Android 8 a 10) e, se der, um mais novo.

1. **Abrir o app (frio):** tempo até aparecer a porta. Anotar em segundos (cronômetro).
2. **Baralho:** arrastar 10 cartões para os dois lados. Fica fluido? O cartão volta ao centro se soltar no meio?
   O coração e o X aparecem? A rolagem da página interfere no arrastar?
3. **Sem internet:** abrir o app no modo avião. Aparece "Sem conexão agora" no baralho e no Descobrir?
   Ao religar a internet, o conteúdo carrega sozinho?
4. **Criar conta e entrar:** cadastro completo, código por e-mail, sair e entrar de novo. O teclado cobre algum campo?
5. **Enviar foto pela câmera** e **pela galeria** (foto grande, de 12 MP ou mais). A foto sai em pé (não deitada)?
   A miniatura aparece na grade? Enviar 5 fotos seguidas: o app fecha?
6. **Enviar vídeo curto** (até 20 s). Toca na página do lugar?
7. **Álbum da viagem:** postar foto, ver a grade (miniaturas), abrir a foto grande (original).
8. **Botão voltar do Android:** em 5 telas diferentes, volta para a tela certa e não fecha o app sem querer.
9. **Mapas:** mapa da cidade e mapinha. Arrastar e dar zoom com dois dedos. O mapa do Google embutido carrega?
10. **Compartilhar** (roteiro, curiosidade): abre a folha de compartilhar do Android?
11. **Troca rápida de telas:** tocar rápido Início → Descobrir → Viagens → Perfil 10 vezes. Algo trava ou pisca?
12. **Deixar o app em segundo plano 10 minutos** e voltar: continua logado? A tela recarrega certo?
13. **Fonte grande do sistema** (Configurações → Tela → Tamanho da fonte no máximo): algo fica cortado?
14. **Tema escuro do sistema:** o app continua legível?
15. **Notificações e permissões:** câmera e galeria pedem permissão uma vez, com texto em português.

## Como medir sem inventar

- Tempo: cronômetro do próprio celular, 3 vezes, anotar a média.
- Memória: Configurações → Sistema → Opções do desenvolvedor → Memória (ou Android Studio, se houver computador).
- Erros: com o celular no computador, `chrome://inspect` no Chrome mostra o console da WebView.

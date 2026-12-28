# Site da voalar: "a janela do avião"

`index.html` é o protótipo que funciona (HTML, CSS e canvas, sem bibliotecas). Os vídeos mostram o comportamento esperado. O desktop é a prioridade.

## Antes de mexer
Mostre um plano e espere a aprovação. Não mude domínio, banco de dados nem o app sem perguntar.

## Ideia que não pode se perder
- A tela inteira é uma janela de avião. Rolar é voar.
- Ordem: decolagem, Rio, Olinda, Lençóis, mapa, noite com "Em breve".
- O dia vira pôr do sol e depois noite ao longo da rolagem.
- Sempre há algo vivo: nuvens, pássaros, balões, barcos, luz da asa.
- Cores, fonte e logo seguem o VOALAR-marca.md. O verde-azulado #2F6F73 e os tons das paisagens valem só nas ilustrações.

## Para produção
1. Separar o código em módulos (céu, paisagens, objetos, textos), mantendo o visual.
2. Hospedar a fonte Inter junto do site.
3. Título, descrição, favicon e imagem de compartilhamento.
4. Manter `prefers-reduced-motion`, navegação por teclado e textos em HTML (não desenhados no canvas).
5. Pausar o desenho quando nada muda no modo de movimento reduzido.

## Aceite
- 60 quadros por segundo em um notebook comum (medir em aparelho real).
- Sem texto coberto em 1024x700, 1280x720, 1366x650, 1920x1080 e no celular.
- Testar em Chrome, Safari, Firefox e Edge.

## Antes de publicar
- Conferir o roteiro de exemplo de Olinda (lugares e horários).
- Cada função citada precisa existir no app quando o site for ao ar.
- Se for coletar e-mail: definir onde guardar e publicar um aviso de privacidade.

Obs.: este protótipo ainda usa a paleta anterior e gradientes no céu. A paleta oficial é a do README.md da pasta principal.

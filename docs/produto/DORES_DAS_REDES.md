# Dores de quem viaja, vistas nas redes (TikTok)

Ideia da fundadora (02/01/2027): ouvir quem conta a própria viagem, dá dicas e fala dos erros, e transformar
as dores mais repetidas em funções do voalar.

**Como é feito.** Busca grátis do TikTok (Monid, `sft /free/tiktok/search`, mesmo limite diário da D-195). De
cada vídeo lemos a legenda inteira e a fala transcrita (`tools/dados/tiktok-fala.py`). Guardamos só o link e o
resumo da dor, nunca imagem nem texto longo copiado.

**Limite honesto.** É uma amostra de vídeos populares, não uma pesquisa. Serve para descobrir dores e ideias,
não para dizer "X% das pessoas". Uma dor só sobe de prioridade quando aparece em vários vídeos de pessoas
diferentes.

## Rodada 1 (02/01/2027): 3 buscas, 10 vídeos lidos

Buscas: "erros que cometi na viagem dicas", "perrengue de viagem", "como organizei minha viagem planilha
roteiro gastos".

| # | Dor (o que a pessoa disse) | Vídeos | O app hoje | Proposta |
|---|---|---|---|---|
| 1 | Hotel escolhido só pelo preço, longe de tudo: gasta em Uber e perde tempo no trânsito | [Salvador](https://www.tiktok.com/@giupelomundoo/video/7717692518535630132), [Chile](https://www.tiktok.com/@marianinhacardoso/video/7674369848939498759) (hotel do pacote em área perigosa, cancelaram), [passagens baratas](https://www.tiktok.com/@msrondon/video/7680304380809055509) ("localização faz muita diferença") | "Onde vou ficar" grava a hospedagem e o roteiro começa perto dela | **Antes de reservar:** "Onde ficar" por bairro, com distância até o que a pessoa salvou. Só com dado real (mapa e tempo de trajeto). |
| 2 | Ingresso de horário marcado esgota; quem deixa para a hora fica sem | [Foz](https://www.tiktok.com/@errei/video/7714058068492864786) (Cataratas, pôr do sol), [Beto Carrero](https://www.tiktok.com/@embarquecomclayton/video/7659774658341883144) (reserva de atração 5 dias antes) | Sem aviso de antecedência | Campo "comprar com X dias" na experiência; lembrete na viagem. Só onde houver fonte oficial. |
| 3 | Chegar na hora exata do pôr do sol e não achar lugar | [Salvador](https://www.tiktok.com/@giupelomundoo/video/7717692518535630132) (Farol: 1 h antes de carro, 30 min de Uber) | O roteiro já mostra a hora do pôr do sol | Dizer "chegue 1 h antes" nos mirantes de pôr do sol concorridos (curadoria com fonte). Pequeno. |
| 4 | Medo de golpe e de preço inventado na hora | [Egito](https://www.tiktok.com/@josymalilo/video/7695871456529501458) (3.158 comentários) | Preços reais dos vídeos e cardápio | Já é a nossa força: "preço justo" visível. Próximo: avisos de golpe comuns por cidade, com fonte. |
| 5 | A época conta tanto quanto o destino | [Calendário Europa](https://www.tiktok.com/@brubaworld/video/7685520327794887957) (100 mil curtidas) | "Quando ir" e clima da data | Inverter a busca: "Tenho férias em julho: para onde?" com clima e eventos do mês. |
| 6 | Planejar toma meses: planilha, notas, 10 abas, pasta de vídeos salvos | [3 meses planejando](https://www.tiktok.com/@anutri.nomadee/video/7673684031384374548) (49 mil curtidas, 1.064 comentários), [pasta de vídeos](https://www.tiktok.com/@msrondon/video/7680304380809055509) | Roteiro montado, salvos | **Colar link de vídeo do TikTok e o lugar entrar nos salvos.** É o hábito que eles já têm. |
| 7 | "Quanto gastamos" é o vídeo que todo mundo quer ver | [Chile](https://www.tiktok.com/@marianinhacardoso/video/7674369848939498759), [Paraguai](https://www.tiktok.com/@samuel_albuquerque1/video/7682211166797499656), [Bolívia](https://www.tiktok.com/@mochilaemovimento/video/7698476244769213703) (guardaram R$ 500 por mês, por um ano) | Gastos e divisão na viagem | Resumo "quanto custou" no fim da viagem, para compartilhar. Vira divulgação grátis. Meta de poupança antes da viagem. |
| 8 | Viajar sozinha: segurança do celular, transporte, pins no mapa offline | [Itália solo](https://www.tiktok.com/@taurinagens/video/7696266174333455623) | Mapa e salvos | Mapa dos salvos por categoria para usar sem internet. |

## O que recomendo fazer primeiro

Critério: a dor aparece em mais de um vídeo, o app resolve melhor que a planilha, e leva rápido ao lançamento.

1. **Colar link do TikTok nos salvos (dor 6).** É o hábito real de quem planeja e puxa gente das redes para o app.
2. **Resumo "quanto custou" compartilhável (dor 7).** O formato que mais viraliza; cada viagem vira propaganda.
3. **Onde ficar por bairro (dor 1).** A dor mais citada; exige cuidado para não inventar dado.

Próximas rodadas: mais buscas (viajar com criança, com idosos, grupo de amigos, primeira viagem de avião,
viagem barata) e leitura dos vídeos com mais comentários.

# Indicadores do dia: design curto

Status: decisões minhas, com base na referência visual do dono (painel de indicadores por dia). O dono pediu para seguir sem perguntas e pode mudar qualquer uma. Primeira parte da issue #8.

## Intenção

Ver num só lugar se o dia está bem planejado: quanto se anda, quanto tempo vai para visitas, deslocamentos, refeições e descanso, quando o dia termina e por que o esforço é leve, moderado ou pesado. Cada número diz **de onde vem**. Quando não há dado confiável, o painel diz "indisponível" ou "parcial", sem falsa precisão.

## Decisões

- **Onde abre:** num painel (modal) **"Indicadores · <data>"**, igual no PC e no celular.
  - No PC, abre pelo botão de gráfico na linha de resumo do cabeçalho do dia.
  - No celular, abre pelo mesmo botão no topo da folha do dia e pelo item **Indicadores do dia** do menu "⋯".
- **Blocos de números** (rótulo, valor e origem):

  | Rótulo | Valor | Origem |
  |---|---|---|
  | Caminhada | km a pé | "estimado (linha reta × 1,3)", porque o trajeto pelas ruas é só visual |
  | Tempo total | da saída ao fim | |
  | Fim previsto | ~HH:MM | |
  | Atrações | locais do catálogo | |
  | Atividades | atividades próprias | |
  | Deslocamentos | minutos de trechos | |
  | Descanso | minutos de descanso e volta ao hotel | |
  | Reservas | locais que exigem reserva | detalhes turísticos; "parcial" quando parte dos locais não tem a informação, e o controle das reservas vem na #12 |
  | Custo familiar | **indisponível** | os custos chegam com o controle financeiro (#11) |

- **Distribuição do tempo:**
  - É uma barra segmentada alta, com 28 px.
  - As partes vêm nesta ordem e com estas cores fixas: **Visitas**, **Deslocamento**, **Refeições**, **Descanso**, **Livre**, **Outras atividades** e **Margem**.
    - Visitas: locais do catálogo.
    - Deslocamento: trechos e volta ao hotel.
    - Refeições: café, almoço, jantar e lanche.
    - Descanso: descanso e volta ao hotel.
    - Livre: tempo livre.
    - Outras atividades: check-in e check-out, transfer, aeroporto, voo, encontro, compras e evento.
    - Margem: folgas e esperas por horário fixo.
  - As partes somam o tempo total do dia. Uma parte em zero não aparece.
  - O percentual vai dentro da parte quando cabe. Logo abaixo fica a **tabela** com parte, tempo e %, que serve também de legenda.
- **Ambiente:** a contagem de locais internos, externos, mistos e sem informação, a partir dos detalhes turísticos.
- **Esforço explicável:**
  - Um medidor de 5 blocos, com o rótulo do nível (leve, moderado ou pesado).
  - Uma explicação de **onde vêm os pontos**: as atrações (esforço do catálogo: baixo 1, moderado 2, alto 3), a caminhada (km × 1,5) e o +2 quando o tempo ativo passa de 9 h. Também mostra os limites (leve até 5 pontos, moderado até 9).
  - Quando há detalhes, fatores informativos: locais com escadas, com subida íngreme e com tempo em pé alto. Eles não somam pontos nesta etapa.
  - Aviso fixo: **"Estimativa para planejar o dia, não avaliação médica."**
- **Origem dos dados:** os detalhes turísticos são baixados sob demanda, como na ficha. Sem eles (offline ou com falha), ambiente, reservas e fatores aparecem como **indisponível**.

## Não objetivos (próximas partes da #8 ou de outras issues)

- Indicadores consolidados da viagem e limites de esforço configuráveis: segunda parte da #8.
- Custos (#11), reservas pendentes de verdade (#12), recomendações e fadiga de dias anteriores (alertas, #9).
- Medir a distância pelo trajeto real das ruas.

## Restrições

- **Visual:** paleta categórica do guia de visualização, na ordem fixa e validada pelo script. Como as cores claras ficam abaixo de 3:1 de contraste, a tabela sempre aparece. O texto dentro das partes usa, em cada cor, a tinta de maior contraste (AA, pelo menos 4,5:1): quase preto nas cinco primeiras, branco em "Outras atividades" e "Margem" (revisão). As larguras são proporcionais ao tempo, e o % só aparece quando cabe. Textos usam as cores de texto, nunca a cor da série.
- **Celular:** alvos de pelo menos 44 px e textos de pelo menos 12 px.
- **Repositório público:** sem dados da família.
- **Tamanho:** o JS inicial fica em no máximo 200 KB gzip.

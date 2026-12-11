# Folga entre atividades: design curto

Status: decisões minhas. O dono pediu para seguir sem perguntas e pode mudar qualquer uma. Item 2 da issue #7.

## Intenção

Os tempos de deslocamento são estimativas: achar a entrada, ir ao banheiro, esperar o metrô. Uma **folga** fixa em cada troca de lugar deixa o dia mais realista sem a família ter de inflar cada duração à mão.

## Decisões

- **Por dia:** o campo é `day.folga`, em minutos inteiros de 0 a 120. Sem o campo, a folga é 0, que é o comportamento de hoje.
  - Valores inválidos são descartados na normalização.
  - A folga faz parte da comparação com a proposta inicial.
- **Onde se ajusta:**
  - No PC, no cabeçalho do dia, ao lado de "saída", fica "folga" com uma lista de 0, 5, 10, 15, 20 e 30 min.
  - No celular, no "Editar dia", em "Folga entre atividades".
- **Onde vale:**
  - Em cada **trecho real** entre duas paradas, isto é, um trecho com deslocamento, do 2º trecho em diante.
  - Não vale na saída do hotel, porque o horário de saída já é o planejado. Não vale na volta ao hotel. Não vale entre paradas sem deslocamento: um almoço "aqui" seguido da próxima parada sem trecho não ganha folga.
- **Cálculo:**
  - A chegada passa a ser a hora anterior mais o trecho mais a folga.
  - O horário fixo continua soberano: a folga só antecipa ou atrasa a chegada, e a espera ou o atraso aparecem como antes.
  - A folga conta no tempo total do dia, mas **não** no tempo ativo do esforço, assim como as esperas.
  - No modo Agora, o recálculo depois de um "Feito" também soma a folga.
- **Onde aparece:**
  - Na linha do tempo, a linha do trecho ganha "+ folga N min".
  - Na impressão, a linha do trecho ganha "· folga N min".

## Não objetivos

- Uma folga padrão para todos os dias, ou um "aplicar a todos".
- Folga por parada.
- Folga proporcional ao trecho.

## Restrições

- JSON `version: 1`, com o campo opcional.
- Celular com alvos e campos de 44 px e 16 px.
- Os testes usam a proposta de referência.

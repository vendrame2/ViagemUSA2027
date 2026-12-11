# Indicadores da viagem e limites do esforço: design curto

Status: decisões minhas. O dono pediu para seguir e pode mudar qualquer uma. Segunda parte da issue #8.

## Intenção

Ver a viagem inteira de uma vez: quanto se anda e quanto tempo vai para cada coisa no total, e quais dias são pesados. Os **limites** que separam leve, moderado e pesado passam a ser ajustáveis pela família, porque o que é "pesado" depende do grupo. Com isso, o rótulo de cada dia e o painel do dia passam a seguir os limites escolhidos.

## Decisões

- **Painel "Indicadores da viagem"** (modal):
  - No PC, abre pelo botão **Indicadores** nas ações do cabeçalho, com ícone de gráfico.
  - No celular, abre pelo item **Indicadores da viagem** do menu "⋯".
- **Blocos**, cada um com a origem:
  - Dias (com paradas / total);
  - Atrações (paradas de local; locais diferentes);
  - Atividades;
  - Caminhada (total e média por dia com paradas, estimado);
  - Tempo total;
  - Deslocamentos;
  - Dias pesados;
  - Custo familiar: indisponível.
- **Distribuição do tempo** da viagem: a mesma barra e a mesma tabela do painel do dia, somando todos os dias.
- **Tabela por dia:** data e tema, caminhada, tempo total, fim previsto e nível de esforço (selo).
- **Limites do esforço**, na mesma janela:
  - "Leve até [5] pontos" e "Moderado até [9] pontos" (acima disso, pesado).
  - São campos numéricos inteiros de 1 a 50, e o leve precisa ser menor que o moderado.
  - Botão **Restaurar padrão**.
  - Ficam no plano, em `plan.limitesEsforco = { leve, moderado }`. Vão no JSON compartilhado (`version: 1`, campo opcional), para a família inteira ver os mesmos rótulos.
  - Sem o campo, ou com valores inválidos, valem 5 e 9.
  - Importar traz os limites do arquivo. "Proposta inicial" mantém os atuais, como a curadoria.
- **Efeito dos limites:**
  - O rótulo do dia (linha do tempo, cabeçalho, impressão) e o medidor e a explicação do painel do dia usam os limites escolhidos.
  - A pontuação (atrações + caminhada × 1,5 + tempo ativo acima de 9 h) continua a mesma.

## Não objetivos

- Fadiga entre dias seguidos, que fica com os alertas (#9).
- Mudar a fórmula dos pontos.
- Custos (#11).

## Restrições

- Ícones de traço do Lucide.
- No celular, alvos de pelo menos 44 px, textos de pelo menos 12 px e campos de pelo menos 16 px.
- Paleta da distribuição igual à do painel do dia.
- Sem dados da família.
- JS inicial com no máximo 200 KB.

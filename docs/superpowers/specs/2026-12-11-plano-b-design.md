# Plano B para chuva ou cansaço: design curto

Status: decisões minhas. O dono pediu para seguir sem perguntas e pode mudar qualquer uma. Item 4 da issue #7.

## Intenção

Ao planejar, deixar escolhida para uma parada a alternativa para **chuva** e a alternativa para **cansaço**. Na hora, com um toque, a parada vira o plano B, sem refazer o dia.

## Decisões

- **Dado:** `stop.planoB = { chuva?: <id do catálogo>, cansaco?: <id do catálogo> }`, só em paradas de **local do catálogo**.
  - As alternativas são locais do catálogo, porque um plano B precisa de posição e dados.
  - A normalização descarta:
    - ids fora do catálogo;
    - o próprio local da parada;
    - chaves desconhecidas;
    - o objeto vazio.
  - O campo faz parte da comparação com a proposta inicial. O JSON continua `version: 1`.
- **Onde se escolhe:** na ficha do local vindo de uma parada, na seção "Neste dia", aparece o bloco **Plano B**, com as linhas **Com chuva** e **Com cansaço**. Cada linha:
  - sem alternativa: botão **Escolher**, que abre a lista de sugestões e um campo **Buscar local**;
  - com alternativa: o nome do local, **Usar** e **Tirar**.
- **Sugestões:** até 6 locais do catálogo, do mais perto para o mais longe da parada.
  - Para chuva, locais com a marca "Bom com chuva" (🌧️). Para cansaço, locais com a marca "Descanso" (🪑) ou esforço baixo.
  - Ficam de fora o próprio local e os locais que já estão no mesmo dia.
  - A busca por nome vale para qualquer local do catálogo, com as mesmas exclusões.
- **Usar o plano B:**
  - A parada passa a ser o local alternativo, com a duração padrão dele.
  - Nota, horário fixo, prioridade e posição na ordem do dia continuam.
  - O local original vira o plano B do mesmo motivo, para dar para voltar.
  - O aviso `Plano B: <alternativa> no lugar de <original>` traz **Desfazer**.
- **Onde aparece:**
  - Na linha do tempo, um ícone de chuva e/ou de descanso ao lado do nome, quando há plano B, com `aria-label` "tem plano B para chuva".
  - Na impressão, a linha "Plano B — chuva: X · cansaço: Y" embaixo da parada.

## Não objetivos

- Plano B para atividades próprias.
- Mais de uma alternativa por motivo.
- Previsão do tempo, ou troca automática.
- Usar o plano B direto do modo Agora: basta abrir a ficha da parada.

## Restrições

- Celular com alvos de pelo menos 44 px e campos com pelo menos 16 px.
- Sem `v-html`.
- Os testes usam a proposta de referência.

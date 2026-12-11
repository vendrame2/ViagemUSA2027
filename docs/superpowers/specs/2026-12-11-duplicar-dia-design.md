# Duplicar um dia: design curto

Status: decisões minhas. O dono pediu para seguir sem perguntas e pode mudar qualquer uma. Item 3 da issue #7.

## Intenção

Montar um cenário alternativo de um dia (por exemplo, "e se chover", ou uma ordem diferente) sem refazer tudo e **sem mexer no dia original**.

## Decisões

- **Ação "Duplicar dia":**
  - No PC é um botão com ícone de cópia no cabeçalho do dia, ao lado da lixeira.
  - No celular fica no menu "⋯", quando há um dia aberto.
- **A cópia:**
  - Entra **logo depois** do original, com a mesma data e o título `Cópia · <título>`, ou `Cópia` quando o dia não tem título. A marca vem na frente porque o fim do tema fica cortado no cabeçalho estreito do PC (revisão). O app passa a mostrar a cópia. Uma ficha aberta numa parada do original passa para a mesma parada da cópia, e o Desfazer devolve a pessoa ao dia e à parada do original (revisão).
  - É independente:
    - Dia e paradas ganham uids novos, então as marcações de "Feito" do original não passam para ela.
    - Mudar a cópia não muda o original, e vice-versa.
  - Copia tudo do dia: saída, volta ao hotel, folga, observações e as paradas com duração, nota, modo, horário fixo, prioridade, atividades e posição.
- **Aviso:** `Dia duplicado` com **Desfazer**, que remove a cópia.
- **Modo Agora:** com duas datas iguais, vale o primeiro dia da lista, que é o original. Para trocar de cenário, a família apaga o original ou a cópia (não dá para reordenar dias).

## Não objetivos

- Uma noção formal de "cenário", com escolha ou troca automática entre o original e a cópia.
- Comparar os dois lado a lado.

## Restrições

- Nada muda no formato do JSON.
- Celular com alvos de pelo menos 44 px.
- Os testes usam a proposta de referência.

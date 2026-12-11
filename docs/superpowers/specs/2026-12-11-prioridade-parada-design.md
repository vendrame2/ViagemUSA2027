# Prioridade da parada (e horário de fim): design curto

Status: decisões minhas. O dono pediu para seguir sem perguntas ("seguir como previsto") e pode mudar qualquer uma. Itens 1 e 6 da issue #7.

## Intenção

Ao montar e ajustar um dia, a família precisa saber o que não pode cair (essencial), o que enriquece (complementar) e o que dá para pular (opcional). A marca ajuda a decidir na hora de cortar e prepara os alertas e as sugestões da validação inteligente (#9).

## Decisões

- **Dado:** `stop.prioridade` pode ser `essencial`, `complementar` ou `opcional`, em qualquer parada (local ou atividade).
  - Sem o campo, a parada fica "não classificada", sem selo. O app não deduz a prioridade da `prio` do catálogo, que é do local e não do dia.
  - O campo é opcional, com JSON `version: 1`. Um valor inválido é descartado na normalização.
  - Mudar a prioridade tira o plano da "proposta inicial", como qualquer edição.
- **Onde se marca:** na seção "Neste dia", que aparece na ficha do local e no painel da atividade, na linha **Prioridade**.
  - São três botões, Essencial, Complementar e Opcional, com `aria-pressed`.
  - Tocar no botão já marcado desmarca.
- **Onde aparece:**
  - Na linha do tempo, como selo ao lado do nome: `essencial` (forte), `complementar` (neutro) e `opcional` (discreto).
  - Na impressão, como `· essencial`, `· complementar` ou `· opcional` na linha da parada.
  - O mapa não muda.
- **Horário de fim (item 6):** já aparece fixo no cabeçalho do dia no PC e no topo da folha no celular.
  - A única falha é a impressão escrever "volta ~HH:MM" em dia sem volta ao hotel. Nesse caso passa a escrever **"fim ~HH:MM"**.

## Não objetivos

- Sugerir pular opcionais quando o dia atrasa: fica para a validação inteligente (#9).
- Filtrar ou esconder paradas por prioridade.
- Prioridade padrão por tipo ou pelo catálogo.

## Restrições

- Alvos de toque de pelo menos 44 px no celular, selos com pelo menos 12 px e contraste AA.
- Sem dados da família.
- Os testes usam a proposta de referência congelada.

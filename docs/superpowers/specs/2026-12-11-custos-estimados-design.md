# Custos estimados (ingressos) e câmbio: design curto

Status: decisões minhas, com o que o dono já decidiu: dólar mais real, com a cotação informada à mão e sem API paga. A referência visual (custo por faixa, total familiar e média por pessoa) serve só de formato. Primeira parte da issue #11.

## Intenção

Ter uma estimativa honesta do custo dos **ingressos** da viagem a partir dos preços dos detalhes turísticos e do perfil do grupo:

- por parada, por dia e no total;
- em US$ e em R$, pela cotação informada;
- sempre marcada como **estimativa**, com "não estimado" quando falta o dado e sem contar duas vezes o que já está incluído no ingresso de outro local.

## Decisões

- **Preço por pessoa,** pela faixa do perfil do grupo:
  - Adulto: o preço de adulto.
  - Criança: o preço de criança. Sem esse preço, a pessoa fica **sem preço** e o total vira "parcial".
  - Idoso: o preço de idoso. Sem ele, usa o de adulto com a nota "sem desconto de idoso informado", como manda o contrato dos detalhes.
  - `tipo: gratuito` vale 0, e um preço 0 é grátis.
  - `a_partir_de`, `dinamico` e `doacao_sugerida` entram com o valor de referência e uma nota ("a partir de", "varia por data", "doação sugerida").
- **Parada sem preço nos detalhes:** "não estimado".
- **Atividades próprias** (refeições, transporte…) ficam fora desta etapa. São lançamentos manuais, na parte 2.
- **Sem grupo configurado:** a parada mostra o preço por faixa ("adulto US$ 30"), e os totais aparecem como "não estimado (configure o grupo)".
- **Sem dupla contagem:**
  - O mesmo local repetido no **mesmo dia** conta uma vez. As outras ocorrências mostram "já contado neste dia".
  - Uma subatração com `relacao.ingresso = incluido` cujo local principal está no **mesmo dia** vale 0, com "incluído no ingresso de X".
  - Com `parcial` ou `desconhecido`, o preço próprio entra, se houver, com a nota "pode estar incluído no ingresso de X".
- **Status:** "estimado", ou "confirmado para maio/2027" quando `precos.status = confirmado`.
- **Câmbio:**
  - Fica em `plan.cambio = { brlPorUsd, data }` (número de 0,5 a 20, data `AAAA-MM-DD`), dentro do plano compartilhado.
  - Sem câmbio, os valores aparecem só em US$, com o aviso "informe o câmbio para ver em R$".
  - Os valores em R$ vêm com "câmbio de DD/MM/AAAA".
- **Onde aparece:**
  - **Neste dia** (ficha de um local): a linha **Ingresso**, com o total da parada em US$ e R$, o status e o detalhe por faixa.
  - **Indicadores do dia:** o bloco **Custo familiar**, com o total do dia, "estimado" e "N sem preço".
  - **Indicadores da viagem:**
    - o bloco **Custo familiar**, com o total;
    - a coluna **Custo** por dia;
    - a seção **Câmbio**: "1 US$ = R$ [ ] em [data]", que grava ao confirmar e só se for válido.
- **Formatação:** `Intl.NumberFormat('pt-BR')` com USD e BRL ("US$ 120,00", "R$ 642,00").

## Não objetivos

Ficam para a parte 2 da #11:

- lançamentos manuais (categorias, pago, pendente, participantes, descontos, moeda, observações);
- totais por categoria, por pessoa e por destino.

## Restrições

- Nunca mostrar como certo um valor que é estimativa.
- No celular, alvos de pelo menos 44 px e campos com pelo menos 16 px.
- Ícones de traço do Lucide.
- Sem dados da família nos testes (grupo fictício).
- JS inicial com no máximo 200 KB.

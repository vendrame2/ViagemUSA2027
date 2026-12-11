# Lançamentos de custos e totais: design curto

Status: decisões minhas. O dono pediu para seguir e pode mudar qualquer uma. Segunda parte da issue #11. Valem as decisões do dono: US$ e R$, com câmbio informado à mão.

## Intenção

Além dos ingressos estimados automaticamente, registrar os gastos que a família conhece ou prevê:

- hospedagem, transporte, alimentação, ingressos já comprados, gorjetas…;
- com situação (estimado, confirmado, pago ou pendente), participantes e desconto;
- com os totais por categoria, por dia, por pessoa e por destino.

## Decisões

- **Dado:** `plan.lancamentos = [{ uid, categoria, descricao, valor, moeda, situacao, dia?, parada?, participantes?, desconto?, obs? }]`, com no máximo 300 lançamentos.
  - `categoria`, na ordem da issue: `ingressos`, `alimentacao`, `transporte`, `hospedagem`, `estacionamento`, `pedagios`, `taxas`, `impostos`, `gorjetas`, `compras`, `outros`.
  - `valor` é o **total do lançamento**, um número de 0 até 1.000.000. `desconto` vale de 0 até o `valor`, na mesma moeda.
  - `moeda` é `USD` ou `BRL`.
  - `situacao` é `estimado`, `confirmado`, `pago` ou `pendente`.
  - `dia` é o uid de um dia; sem ele, o lançamento vale para a viagem inteira. `parada` é o uid de uma parada desse dia (opcional).
  - `participantes` são uids de pessoas do grupo. Sem a lista, o lançamento é de todos.
  - `descricao` tem até 80 caracteres e `obs` até 200.
  - A normalização descarta um lançamento inválido e remove os campos opcionais inválidos.
- **Sem dupla contagem com a estimativa:** um lançamento de **ingressos** ligado a uma parada **substitui** a estimativa automática dessa parada. O valor real vence o estimado.
- **Conversão:**
  - Os totais saem em US$, com os lançamentos em R$ convertidos pelo câmbio.
  - Sem câmbio, os lançamentos em R$ ficam à parte ("+ R$ X sem câmbio"), nunca somados à força.
- **Totais** (painel "Custos"):
  - **Total da viagem** = ingressos estimados + lançamentos (valor − desconto), separado por situação: pago, a pagar (confirmado ou pendente) e estimado.
  - **Por categoria.** Os ingressos estimados entram em "ingressos", marcados "(estimado)".
  - **Por dia.** Os lançamentos sem dia aparecem como "Viagem inteira".
  - **Por pessoa:** cada lançamento é dividido em partes iguais entre os participantes, e as estimativas de ingresso por pessoa usam o preço da faixa. Sem grupo, a divisão fica indisponível.
  - **Por destino:** hoje há um destino só (Nova York), e a seção já fica pronta para a #22.
  - **Não estimado:** o número de locais sem preço.
- **Tela "Custos da viagem"** (modal):
  - Abre pelo botão **Custos** (ícone `Wallet`) no topo do PC e pelo item **Custos da viagem** no menu "⋯" do celular.
  - Tem a lista de lançamentos com **+ lançamento**. Cada um abre um formulário com categoria, descrição, valor, moeda, situação, dia, parada (opcional, se houver dia), participantes (as "Pessoa N" do grupo, todos por padrão), desconto e observação, e os botões Salvar, Cancelar e Tirar.
  - Mostra as seções de totais.
  - Os campos são validados ao salvar: um formulário inválido não grava e mostra a mensagem.
- **Painéis de indicadores:** o "Custo familiar" do dia e o da viagem passam a somar estimativa e lançamentos. A origem mostra as duas partes, e continuam o "≥" quando algo está incompleto e o "câmbio de DD/MM/AAAA".

## Não objetivos

- Anexos e comprovantes.
- Mais de um destino (#22).
- Divisão desigual entre participantes.
- Importar extrato bancário.

## Restrições

- No celular, alvos de pelo menos 44 px, campos com pelo menos 16 px e textos com pelo menos 12 px.
- Ícones Lucide de traço.
- Sem dados da família nos testes: grupo e valores fictícios.
- JSON `version: 1` com campo opcional.
- JS inicial com no máximo 200 KB.

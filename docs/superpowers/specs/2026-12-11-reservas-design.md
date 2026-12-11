# Controle de reservas: design curto

Status: decisões minhas, que o dono pode mudar (ele pediu para seguir). Issue #12. Depende do horário fixo (#7), dos custos (#11) e dos alertas (#9).

## Intenção

Ligar cada reserva à parada dela e acompanhar o status:
- **O horário da reserva** vira o horário fixo da parada.
- **O valor** entra nos custos, sem contar duas vezes com a estimativa.
- **Uma pendência** (reserva pendente, compra indisponível, prazo de cancelamento chegando) aparece nos alertas.

## Decisões

- **Dado:** `stop.reserva = { status, necessidade?, data?, horario?, valor?, moeda?, participantes?, link?, prazoCancelamento?, obs? }`. Vale para local do catálogo e para atividade própria (jantar, show, transfer…).
  - `status`: `nao_necessaria` (Não necessária), `pendente` (Necessária e pendente), `indisponivel` (Compra indisponível), `confirmada`, `paga` ou `cancelada`.
  - `necessidade`: `obrigatoria`, `recomendada` ou `nao_necessaria`. Ao criar, vem preenchida pelos detalhes turísticos quando há.
  - `data` e `prazoCancelamento`: AAAA-MM-DD.
  - `horario`: HH:MM.
  - `valor`: de 0 a 1.000.000, com `moeda` USD ou BRL e digitado em pt-BR. É o total da reserva.
  - `participantes`: uids do grupo; sem a lista, a reserva é de todos.
  - `link`: só `https://`, até 500 caracteres.
  - `obs`: até 200 caracteres.
  - A normalização descarta campos inválidos e descarta a reserva sem status válido.
- **Horário fixo:** uma reserva **ativa** (pendente, compra indisponível, confirmada ou paga) com horário define `stop.fixo = horario`.
  - O campo "Horário fixo" da ficha fica travado, com a dica "pela reserva", enquanto a reserva estiver ativa.
  - Quando a reserva é cancelada, tirada ou fica sem horário, o fixo que veio dela sai.
  - A normalização mantém os dois em acordo.
- **Custos:**
  - Uma reserva com valor e não cancelada vira um **lançamento derivado**, que não é gravado. A situação segue o status: paga → pago, confirmada → confirmado, pendente → pendente, os demais → estimado. A categoria segue a parada:
    - local do catálogo → ingressos;
    - café, almoço, jantar ou lanche → alimentação;
    - transfer, aeroporto ou voo → transporte;
    - check-in, check-out ou hotel → hospedagem;
    - o resto → outros.
  - Assim o valor da reserva substitui a estimativa do ingresso (mesma ligação "dia|local" da #11) e entra nos totais e na divisão por pessoa.
  - Na tela de custos, as reservas aparecem na lista marcadas "pela reserva", e são editadas na reserva.
  - Se o mesmo local também tem um ingresso lançado à mão, o formulário da reserva avisa que os dois somam.
- **Alertas:**
  - pendente → Atenção "Reserva pendente";
  - compra indisponível → Atenção "Compra da reserva indisponível";
  - cancelada com a parada ainda no roteiro → Verificar "Reserva cancelada";
  - data da reserva diferente da data do dia → Verificar;
  - prazo de cancelamento entre hoje e os próximos 7 dias → Atenção.
  - O alerta dos detalhes "exige reserva" some quando a parada já tem reserva registrada, porque a família está acompanhando.
- **Segurança e privacidade:**
  - O formulário avisa, sempre visível: "Não guarde cartão, documentos ou senhas: os dados ficam neste aparelho e no plano exportado, sem criptografia".
  - Observação e link (e a descrição e a observação dos lançamentos) recusam um texto que pareça número de cartão (13 a 19 dígitos que passam no teste de Luhn) ou CPF.
  - O link abre com `rel="noopener noreferrer"`.
- **Telas:**
  - **Ficha ("Neste dia"):** linha **Reserva** com o resumo ("Confirmada · 10:30 · US$ 120,00") ou com a dica dos detalhes ("exige reserva"). O botão abre o formulário **Reserva**, um modal com Salvar, Cancelar e Tirar reserva (com Desfazer).
  - **"Reservas da viagem":** botão **Reservas** no topo do PC e item no menu do celular. Lista, por dia, as reservas com o status e as paradas que os detalhes dizem exigir ou recomendar reserva e ainda não têm ("sem reserva registrada"). Mostra também a contagem por status. Cada linha abre o formulário.
- **Cópia do dia:** a cópia não leva a reserva (só o horário fixo), para não duplicar valor nem alertas.
- **Versões e import:** a linha "Reservas" entra na comparação e avisa se forem perdidas.
- **Orçamento:** as janelas (custos, grupo, versões, importar, reservas) passam a carregar sob demanda. O service worker já guarda todos os chunks, então continuam funcionando offline.

## Não objetivos

- Código de confirmação com campo próprio (cabe em Observações, com o aviso).
- Lembretes por notificação.
- Integração com sites de venda.
- Várias reservas por parada.

## Restrições

- Celular: alvos de pelo menos 44 px, campos com 16 px e textos com pelo menos 12 px.
- Ícones Lucide de traço.
- Sem `v-html`.
- Testes com grupo e valores fictícios.
- JSON `version: 1` com campos opcionais.
- JS inicial com no máximo 200 KB.

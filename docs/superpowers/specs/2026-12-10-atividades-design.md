# Atividades próprias e horário fixo: design

Status: aprovado pelo dono em 10/12/2026, com local na opção A ("onde você estiver" ou "no hotel").

## Intenção

Hoje um dia só tem locais do catálogo, e os horários são calculados em sequência: saída do hotel, deslocamento, permanência, e assim por diante. O dia real também tem refeições, descanso no hotel, check-in e check-out, transfer e voo, e alguns compromissos têm hora marcada (reserva, ingresso com horário, voo).

O dono quer que o roteiro mostre esse dia real. As atividades que não estão no catálogo entram na mesma sequência. Qualquer parada pode ter **horário fixo**, que o recálculo nunca desloca em silêncio. Isso é a SPEC de evolução, §8 e §9. Prepara também a etapa seguinte (indicadores e alertas: tempo de refeição, de descanso, etc.).

## Objetivos

1. **Atividade própria:** uma parada sem local do catálogo, com:
   - **tipo**;
   - **título**, editável, que começa com o nome do tipo;
   - **duração**;
   - **onde**: `aqui` ("onde você estiver") ou `hotel`;
   - **nota**;
   - **horário fixo**, opcional.
2. **Tipos e padrões:**

   | Tipo | Rótulo | Duração (min) | Onde |
   |---|---|---|---|
   | `cafe` | Café da manhã | 45 | aqui |
   | `almoco` | Almoço | 60 | aqui |
   | `jantar` | Jantar | 75 | aqui |
   | `lanche` | Lanche | 20 | aqui |
   | `descanso` | Descanso | 60 | hotel |
   | `livre` | Tempo livre | 60 | aqui |
   | `hotel` | Volta ao hotel | 15 | hotel |
   | `checkin` | Check-in | 30 | hotel |
   | `checkout` | Check-out | 30 | hotel |
   | `transfer` | Transfer | 45 | aqui |
   | `aeroporto` | Aeroporto | 120 | aqui |
   | `voo` | Voo | 0 | aqui |
   | `encontro` | Encontro | 30 | aqui |
   | `compras` | Compras | 60 | aqui |
   | `evento` | Evento | 90 | aqui |

3. **Adicionar:** cada dia ganha o botão **"+ atividade"** no fim da linha do tempo (PC e celular).
   - O botão abre a escolha do tipo, com chips e ícones.
   - A atividade entra no fim do dia e pode ser arrastada para a posição certa, como as paradas de hoje.
4. **Linha do tempo:**
   - A atividade aparece com **ícone do tipo** no lugar do número.
   - Os **números contam só os locais do catálogo** (1, 2, 3…), para continuarem batendo com os pinos do mapa.
   - Uma atividade "no hotel" mostra a marca "no hotel".
5. **Painel da atividade:** tocar na atividade abre, no lugar da ficha, um painel com:
   - título, tipo, duração (−15/+15), onde (aqui ou hotel), horário fixo e nota;
   - mover para outro dia e tirar do dia.
6. **Horário fixo**, valendo para **qualquer parada**, local ou atividade, editado no "Neste dia" da ficha ou no painel da atividade:
   - **Chegada antes do horário:** a parada começa no horário fixo, e a linha do tempo mostra **"espera N min"**.
   - **Chegada depois:** a parada começa na hora real de chegada, a linha do tempo mostra **"atraso N min"** em vermelho, e o restante do dia segue dessa hora real.
   - O horário fixo **nunca** muda sozinho.
   - No modo Agora, o recálculo depois de um "Feito" respeita o horário fixo do mesmo jeito.
7. **Cálculo do dia:**
   - **`aqui`:** não há deslocamento (0 min, 0 km) nem linha no mapa. A posição continua a da parada anterior; antes da primeira parada, é o hotel.
   - **`hotel`:** o trecho até o hotel é real (km, minutos e modo automático), e a próxima parada sai do hotel. Se a parada anterior já é o hotel, o trecho fica em 0.
   - **Esforço e km:** atividades não somam esforço. Os km a pé contam só os trechos reais.
   - **"Volta ao hotel" no fim do dia** (a opção existente `back`): continua igual, saindo da última posição.
8. **Mapa:**
   - Atividades `aqui` não têm pino.
   - Atividades `hotel` não ganham pino próprio, porque o hotel já tem o seu.
   - As linhas ligam só as posições reais, na ordem.
   - O trajeto a pé pelas ruas (OSRM) só pede os pares reais.
9. **Impressão, modo Agora e avisos:** mostram as atividades pelo título, com o ícone do tipo quando couber.
   - No modo Agora, "Como chegar" não aparece para uma atividade `aqui`, e para uma `hotel` leva ao hotel.
10. **Persistência:**
    - A atividade fica em `plan.days[].stops[]`, com `atividade: { tipo, titulo, onde }` e **sem `id`**. Qualquer parada ganha o campo opcional `fixo: "HH:MM"`.
    - A normalização mantém uma atividade válida: tipo conhecido e título de 1 a 60 caracteres.
    - Uma atividade sem título válido recebe o rótulo do tipo; uma de tipo desconhecido é descartada.
    - Um `fixo` fora do formato HH:MM é descartado.
    - Vai no JSON exportado e entra na comparação da importação: atividades contam em "Paradas".

## Não objetivos

- Endereço ou posição no mapa para a atividade (opção B, para depois).
- Custo e participantes por atividade (etapa de custos e indicadores).
- Alertas ("sem pausa para refeição", "atraso no horário fixo"), além da indicação "espera/atraso" na própria parada.
- Converter as notas de texto da proposta atual em atividades.
- Sugestão automática de horários.

## Anti-objetivos

- Trajeto ou pino **fictício** para uma atividade sem posição real.
- Deslocar um horário fixo sem mostrar.
- Mudar a numeração dos locais de um jeito que deixe a lista diferente do mapa.

## Restrições

- O app continua estático no GitHub Pages, com localStorage e JSON `version: 1`. Os campos novos são opcionais.
- Uma versão antiga do app descarta paradas sem `id` ao abrir o JSON. É um risco aceito, porque todos usam o mesmo site e o PWA se atualiza.
- O JS inicial fica em no máximo 200 KB gzip. No celular, os alvos de toque têm pelo menos 44 px.
- Repositório público: nenhum dado da família em testes ou docs.
- Os testes usam a proposta de referência congelada (`tests/fixtures/proposta-referencia.json`).

## Abordagens consideradas

1. **Atividade como parada sem `id` (escolhida).** Fica na mesma lista do dia, então arrastar, reordenar, lixeira, mover, "Feito", cópias e Desfazer funcionam sem código novo. O custo é tirar a suposição "toda parada tem local do catálogo" de uns 10 pontos, como cálculo, mapa, impressão, Agora e avisos.
2. **Lista separada de atividades por dia.** Perderia a ordem entre atividades e atrações e duplicaria arrastar e reordenar.
3. **Atividades como "locais falsos" no catálogo.** Misturaria dados do plano com o catálogo e continuaria sem posição para "onde você estiver".

## Decisões tomadas

- **Local:** opção A, `aqui` ou `hotel`. A opção B fica para depois.
- **Tipos e padrões:** os da tabela acima, decisão minha a partir da lista da SPEC. O dono pode ajustar.
- **Numeração:** só locais recebem número, e as atividades usam ícone.
- **Atraso:** o resto do dia segue da hora real, não da hora fixa.
- **Tempo do dia e esforço** (decisão minha, depois da revisão do desenho; o dono pode mudar):
  - O cabeçalho do dia e a impressão mostram o **tempo real** do início ao fim, com atividades e esperas.
  - A pontuação de esforço (+2 acima de 9 h) usa só o **tempo ativo**: o tempo total menos as durações das atividades e as esperas por horário fixo. Assim, almoço, descanso ou uma espera para um ingresso com hora marcada não deixam o dia mais "pesado".
  - A revisão completa da pontuação fica para a etapa de indicadores.

## Fica a critério de quem implementa

- Os ícones lucide de cada tipo e o visual do chip "espera/atraso", dentro do estilo atual. O atraso usa `--pes-*` e a espera um tom neutro.
- Onde fica a lógica nova: um módulo puro para tipos e padrões, e as funções de "posição da parada" e "nome da parada".
- Como o painel da atividade reaproveita a seção "Neste dia".

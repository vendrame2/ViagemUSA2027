# Eventos do período: design curto

Status: decisões minhas, que o dono pode mudar (ele pediu para seguir). Issue #13. Depende das atividades próprias (#5), do horário fixo (#7), das reservas (#12) e dos alertas (#9).

## Intenção

Registrar os eventos do período da viagem: Fleet Week, Memorial Day, jogos, festivais, exposições. Cada evento guarda as datas e de onde elas vieram:
- **confirmadas** pela fonte oficial;
- ou **previstas** pelas edições anteriores.

Um evento que ainda não foi confirmado sempre aparece como previsão. Um evento pode entrar num dia como atividade.

## Decisões

- **Dado:** `plan.eventos = [{ uid, nome, inicio, fim?, horario?, horarioFim?, local?, descricao?, preco?, link?, reserva?, status, mobilidade?, lotacao?, verificadoEm?, fonte? }]`, com no máximo 100 eventos.

  | Campo | Formato |
  |---|---|
  | `nome` | 1 a 60 caracteres (vira o título da atividade) |
  | `inicio`, `fim` | AAAA-MM-DD, com `fim` maior ou igual a `inicio` |
  | `horario`, `horarioFim` | HH:MM |
  | `local` | até 120 caracteres |
  | `descricao` | até 300 caracteres |
  | `preco` | texto livre de até 80 caracteres ("grátis", "a partir de US$ 50"), porque preço de evento raramente é um número só |
  | `link` | link oficial, só `https://` |
  | `reserva` | `obrigatoria`, `recomendada` ou `nao_necessaria` |
  | `status` | `confirmado`, `previsao` ou `cancelado` |
  | `mobilidade`, `lotacao` | impacto `baixo`, `medio` ou `alto` |
  | `verificadoEm` | data da verificação, AAAA-MM-DD |
  | `fonte` | até 80 caracteres |

  - Os rótulos de status são "Confirmado", "Previsão (edições anteriores)" e "Cancelado".
  - Um evento novo começa como **previsão**: o app nunca supõe que um evento está confirmado.
  - A normalização descarta um evento sem nome, sem início válido ou sem status válido, e tira os campos inválidos.
- **Incluir no dia:** o evento vira uma atividade do tipo "Evento".
  - O título é o nome do evento e o endereço é o local.
  - O horário fixo é o horário do evento, e a duração vai do horário ao horário de fim; sem eles, fica o padrão de 90 min.
  - A atividade guarda `stop.evento = uid`.
  - Se o evento exige reserva, a atividade já nasce com a reserva "Necessária e pendente" (#12), que gera alerta.
  - Ao escolher o dia, os dias dentro das datas do evento aparecem marcados.
- **Alertas:**

  | Situação | Nível | Alerta |
  |---|---|---|
  | Atividade ligada a evento em previsão | Verificar | "Evento sem confirmação" |
  | Atividade ligada a evento cancelado | Atenção | "Evento cancelado" |
  | Atividade num dia fora das datas do evento | Verificar | "Evento fora das datas" |
  | Dia com paradas, dentro das datas de um evento não cancelado com mobilidade ou lotação **alta** | Verificar | "Evento no período" (status e impacto) |

  O alerta "Evento no período" usa a chave `evento-periodo:dia:evento`.
- **Telas:**
  - **"Eventos da viagem":** botão **Eventos** no topo do PC e item no menu do celular. A lista vem ordenada pelo início e mostra para cada evento: status, datas e horário, local, impacto, preço, reserva, link oficial, "verificado em" e fonte, além de "fora das datas da viagem" quando for o caso.
    - Ações: **+ evento**, Editar, Tirar (com Desfazer) e **Incluir no dia** (escolha do dia).
  - **Painel do dia:** seção "Eventos neste dia".
  - **Painel da atividade de evento:** linha com o status e as datas do evento.
- **Versões e import:** a linha "Eventos" entra na comparação e avisa a perda. A "Proposta inicial" mantém os eventos, como mantém os lançamentos.

## Não objetivos

- Catálogo pronto de eventos de 2027. Isso exige pesquisa com fonte e data, e pode vir numa rodada própria.
- Notificações.
- Eventos de vários destinos (#22).

## Restrições

- Celular: alvos de pelo menos 44 px, campos com 16 px e textos com pelo menos 12 px.
- Ícones Lucide de traço.
- Sem `v-html`.
- Dados de teste fictícios.
- JSON `version: 1` com campos opcionais.
- JS inicial com no máximo 200 KB, com a janela carregada sob demanda.

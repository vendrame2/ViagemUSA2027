# Alertas do roteiro (validação inteligente): design curto

Status: decisões minhas, com base na referência visual do dono (tabela "situação detectada → alerta sugerido"). O dono pediu para seguir e pode mudar qualquer uma. Issue #9.

## Intenção

O app aponta problemas do roteiro antes da viagem, com regras fixas no navegador, sem IA. Ele **alerta e nunca impede**: cada alerta diz o motivo e a fonte, e pode ser dispensado. Só há alerta quando o dado é suficiente.

## Níveis

Cada alerta mostra sempre ícone de traço e rótulo, nunca só a cor:

| Nível | Rótulo | Ícone | Uso |
|---|---|---|---|
| `conflito` | Conflito | `CircleAlert` | algo que não fecha |
| `atencao` | Atenção | `TriangleAlert` | provável problema |
| `verificar` | Verificar | `Info` | vale conferir |

## Regras (por dia)

| Regra | Quando | Nível | Fonte |
|---|---|---|---|
| Atraso no horário fixo | parada com atraso > 0 | conflito | roteiro |
| Fechado no dia / fora do horário | `horarios.semana` do dia da semana: lista vazia, ou a visita fora de todos os intervalos (só com o dado) | conflito | detalhes turísticos |
| Reserva obrigatória | `reserva.tipo = obrigatoria` | atenção | detalhes turísticos |
| Muita caminhada | caminhada > 8 km | atenção | roteiro (estimado) |
| Esforço físico elevado | nível "pesado" (pelos limites da família) | atenção | roteiro |
| Fadiga acumulada | dia pesado logo depois de outro dia pesado | atenção | roteiro |
| Programar refeição | dia com mais de 5 h e um intervalo maior que 5 h sem refeição (da saída ou do fim da última refeição até a próxima, ou até o fim do dia) | atenção | roteiro |
| Programar pausa | intervalo maior que 3 h sem pausa | atenção | roteiro |
| Rever sequência | trecho de 40 min ou mais | verificar | roteiro (estimado) |
| Muitas atrações | mais de 8 locais no dia | verificar | roteiro |
| Verificar duplicação | o mesmo local duas vezes no dia, ou um local que já está num dia anterior | verificar | roteiro |
| Restrição de idade/altura | `restricoes` do local; a comparação com o grupo vem com o perfil (#10) | verificar | detalhes turísticos |
| Informações antigas | `verificado_em` com mais de 180 dias em relação a hoje | verificar | detalhes turísticos |

Na regra da pausa, contam como pausa as refeições, o descanso, a volta ao hotel, o tempo livre e os locais com a marca de descanso.

**Fora por falta de dado:**
- Clima do dia: não há previsão do tempo.
- Comparação da restrição com o grupo: vem com o perfil (#10).

## Onde aparecem

- **Cabeçalho do dia** (PC e topo da folha no celular): selo com ícone e "N alertas", no nível mais alto do dia. O toque abre o painel de indicadores do dia.
- **Painel de indicadores do dia:** a seção **Alertas** vem primeiro.
  - Cada alerta mostra nível, título, motivo (com a parada) e fonte, e tem o botão **Dispensar**.
  - Os alertas dispensados ficam num "Dispensados (N)" que pode ser aberto, com **Restaurar**.
- **Painel da viagem:** o bloco "Alertas" com o total e a coluna "Alertas" na tabela dia a dia.

## Dispensar

- Fica no plano, em `plan.alertasDispensados`, uma lista de chaves `regra:uidDoDia:uidDaParada`, compartilhada com a família.
- A chave usa os uids, que são estáveis. Um alerta dispensado só volta se a situação mudar de parada ou de dia.
- O campo é opcional, com JSON `version: 1`. A normalização mantém só textos, sem repetidos, com no máximo 500 itens.

## Dados

- Os detalhes turísticos passam a ser baixados **logo depois da abertura do app**, em segundo plano, para os alertas que dependem deles. O arquivo é de dados, fora do JS inicial, e fica guardado offline.
- Sem os detalhes, só valem as regras do roteiro.

## Restrições

- Ícones Lucide de traço.
- Os níveis usam as cores de estado do app e sempre têm rótulo.
- No celular, alvos de pelo menos 44 px e textos de pelo menos 12 px.
- Repositório público: sem dados da família.
- JS inicial com no máximo 200 KB.

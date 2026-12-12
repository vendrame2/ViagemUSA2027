# Comparação detalhada na importação (#15) — design

## Intenção

Ao importar o plano compartilhado (arquivo do OneDrive), mostrar com clareza **o que muda item a item** e **o que se perde**, para a pessoa decidir com segurança. Saber quando o plano deste aparelho foi alterado e importado pela última vez, e de quando é o arquivo.

## Decisões do dono

- **Só ver as diferenças** (12/12/2026): a pessoa continua escolhendo "Tudo" ou "Só o roteiro", como hoje; nada de escolher item a item.
- Nunca presumir que o arquivo mais recente contém todas as alterações.
- Nunca nomes de pessoas no repositório; o grupo aparece só como "Pessoa N".

## Como funciona hoje

- `ImportarModal.vue` (carregado sob demanda) mostra a tabela de quantidades de `compararPlanos` (`src/lib/versoes.js`: dias, paradas, avaliações, notas, capas, pessoas, lançamentos, reservas, eventos), com "serão perdidas" quando o arquivo tem menos; os avisos do que será ignorado (`lerPlano`); "Arquivo mais antigo que a última alteração deste plano (dd/mm)"; a cópia em Versões e o Desfazer.
- Plano atual igual à proposta inicial (`ehProposta`): perder paradas e notas da proposta não é perda (`comparacaoImportacao` em `src/store.js`).
- `nyc2027-editado-v1`: última alteração local (ISO); ao importar, recebe o `exported` do arquivo. Exportar grava `exported` com a data da exportação.
- Não existe registro da última importação.

## Objetivos

1. **Diferenças, Atual → Arquivo**, em seções:
   - **Dias:** entram, saem, mudam (data, tema, início, volta ao hotel, folga, observação, **ordem das paradas**).
   - **Paradas:** entram, saem, mudam de dia, mudam (duração, horário fixo, observação, prioridade, modo de chegada, título e endereço da atividade, ligação com evento, reserva — status, horário e os demais campos —, plano B); qualquer outro campo diferente vira "outros detalhes alterados".
   - **Avaliações (curadoria):** classificação nova, trocada ou removida; nota alterada.
   - Grupo, lançamentos, eventos e câmbio continuam só na tabela de quantidades.
2. **"Só neste aparelho":** o que existe aqui e não está no arquivo (seria perdido) fica destacado, **mesmo quando o arquivo é mais novo**.
3. **Datas visíveis:** última alteração deste aparelho; última importação (quando, e a data do arquivo importado); data e hora do arquivo que está sendo lido.
4. Resumo legível no celular.

## Não-objetivos

- Escolher item a item ou mesclar dois planos.
- Comparar lançamentos, eventos e grupo item a item.
- Histórico de importações (só a última).

## Anti-objetivos

- Lista enorme e ilegível no celular.
- Falso alarme: plano ainda na proposta inicial acusando tudo como perdido; mesmo plano com outros uids acusando tudo como novo.
- Pesar no JS inicial (o modal já é carregado sob demanda).

## Abordagens

- **A. Função pura de diferenças + seções recolhíveis no modal** *(escolhida — decisão minha, o dono delegou o como)*. Reaproveita a leitura atual; fica no chunk do modal.
- **B. Diferença textual do JSON.** Barata, mas ilegível para a família.
- **C. Tela própria, lado a lado.** Mais clara no PC, pesada e apertada no celular.

## Desenho

### 1. Pareamento (função pura, `src/lib/diferencas.js`, importada só pelo modal)

- **Dias:** pelo `uid`; sem par, pela data (os 5 primeiros caracteres de `date`, "DD/MM"; datas repetidas, como as de um dia duplicado, pareiam na ordem); sem par, entra ou sai.
- **Paradas:** pelo `uid` no plano inteiro (assim se vê a mudança de dia), desde que seja o mesmo local (`id`) ou a mesma atividade (`tipo`) — mesmo `uid` com outro local (plano B usado) conta como saída de um e entrada de outro, como em `completarComBase`; sem par, dentro do dia pareado, pelo mesmo local ou pela mesma atividade (`tipo` + `titulo`), na ordem; sem par, entra ou sai.
- **Ordem:** num dia pareado, se as paradas pareadas aparecem em outra ordem, uma linha "17/05: ordem das paradas mudou" (sem listar cada troca).
- **Avaliações:** pelo id do local.
- **"Só o roteiro":** compara o plano como ficaria (`lido.plano`, que já completa com o atual): avaliações não mudam e a seção some.

### 2. Linhas (texto curto, nomes do catálogo ou título da atividade)

- Dia: "+ 19/05 qua · Museus" · "− 20/05 qui · Brooklyn" · "17/05: tema 'Midtown' → 'Midtown e Chelsea'; início 09:00 → 08:30".
- Parada: "17/05: + Chrysler Building" · "17/05: − FAO Schwarz" · "St. Patrick's: 17/05 → 18/05" · "Top of the Rock (17/05): duração 75 → 90 min; horário fixo — → 11:45; observação alterada".
- Avaliação: "Vessel: Talvez → Imperdível" · "Edge: avaliação removida".
- Dia que sai é uma linha só, com a contagem: "− 20/05 qui · Brooklyn (5 paradas)".
- Cada linha sabe se é perda (algo daqui que sai, ou um campo preenchido aqui que fica vazio no arquivo — ex.: link ou valor da reserva) e o modal marca "só neste aparelho".

### 3. Exibição (`ImportarModal.vue`)

- Acima da tabela, "O que muda" com seções recolhíveis (Dias, Paradas, Avaliações), cada uma com a contagem; a seção com perdas abre sozinha.
- Até 30 linhas por seção, as perdas primeiro, depois "e mais N".
- Plano atual na proposta inicial: as linhas que saem da proposta não são marcadas como perda (mesma regra de hoje).
- Sem diferenças nessas seções: "O roteiro e as avaliações do arquivo são iguais aos deste aparelho."
- Alvos ≥ 44 px e texto ≥ 12 px no celular.

### 4. Datas

- Chave nova `nyc2027-importado-v1`: `{ em: ISO (quando importou), arquivo: ISO | null (exported do arquivo) }`, gravada ao importar, nos dois modos.
- **Última alteração** continua sendo `nyc2027-editado-v1` (ao importar, recebe a data do arquivo: o plano daqui passa a ser aquele). O **Desfazer da importação devolve as duas** (`editado` e `importado`) aos valores de antes — reimportar o mesmo arquivo depois de desfazer não acusa mais "mais antigo" à toa (item da #25). Os outros Desfazer e restaurações continuam contando como alteração agora.
- Horas no fuso do aparelho, no formato de `dataHora` (dd/mm hh:mm).
- No modal: "Este aparelho: alterado em dd/mm hh:mm · última importação dd/mm hh:mm (arquivo de dd/mm hh:mm)" e "Arquivo: exportado em dd/mm hh:mm" (ou "sem data de exportação").
- O aviso "mais antigo" passa a mostrar data **e hora** dos dois.
- **Nunca presumir:** arquivo mais novo e com perdas → "O arquivo é mais novo, mas não tem coisas deste aparelho: 1 dia, 3 paradas, 2 avaliações, 1 lançamento" — as perdas das seções e as da tabela de quantidades (pessoas, lançamentos, reservas, eventos, notas), por tipo.
- Versões: a mesma linha "alterado em · última importação" no topo.

### 5. Testes

- Unitários: pareamento por uid, por data e por local; cada tipo de linha; perdas; proposta inicial; "Só o roteiro"; plano igual.
- E2E: importar arquivo com mudanças → seções e textos; perdas destacadas com arquivo mais novo; datas visíveis; Desfazer devolve a última importação anterior; celular legível.

## Decisões minhas na revisão do desenho (para o dono conferir)

- Mudança de ordem dentro do dia e campos fora da lista principal também aparecem ("outros detalhes alterados"); "iguais" só quando não há diferença nenhuma nessas seções.
- O Desfazer da importação devolve a data da última alteração e a da última importação.
- O aviso "arquivo mais novo" diz o que falta por tipo, incluindo grupo, lançamentos, reservas e eventos.
- Mesmo `uid` com outro local conta como saída e entrada.

## Deixado ao construtor

- Nomes e divisão de componentes; estilos dentro do padrão (Lucide, sem emoji).
- Ordem exata das seções e dos campos dentro de uma linha; texto exato das mensagens.

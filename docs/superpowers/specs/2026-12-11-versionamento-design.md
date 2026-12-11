# Versionamento, validação e migração do plano: design curto

Status: decisões minhas, que o dono pode mudar (ele pediu para seguir). Issue #16.

## Intenção

O plano cresceu e ganhou atividades, horário fixo, plano B, grupo, câmbio, lançamentos, reservas e eventos. Esta etapa entrega:

- **Um esquema formal.**
- **Uma importação que explica o que aconteceu:** o erro, quando o arquivo não serve, e os avisos, com o que foi ignorado.
- **Uma base para migrar versões.** O plano continua `version: 1`: todos os campos novos são opcionais e compatíveis.

## Decisões

- **Esquema** `docs/contrato-dados/plano.schema.json` (JSON Schema 2020-12):
  - descreve o plano **normalizado**: dias, paradas (local ou atividade), curadoria, capas, limites, grupo, câmbio, eventos, lançamentos e alertas dispensados;
  - aceita campos extras, para ser compatível com versões futuras;
  - os testes validam o exemplo `plano.exemplo.json`, a proposta, a referência e qualquer entrada normalizada, inclusive lixo;
  - o app **não** carrega o ajv. Quem valida em tempo de execução é o próprio normalizador, para não pesar no JS.
- **Migração** (`src/lib/versao.js`):
  - `VERSAO_PLANO = 1` e um registro `MIGRACOES` (de N para N+1), aplicado em sequência;
  - **arquivo sem `version`** (os mais antigos) é lido como v1, sem aviso;
  - **`version` inválida** é lida como v1, com aviso;
  - **versão maior que a do app** é recusada: "Este plano é de uma versão mais nova do app (vN). Atualize a página e importe de novo."
- **Leitura** (`lerPlano(texto, byId)`): faz o parse, confere o formato mínimo, migra e normaliza, coletando os avisos.
  - Com erro, devolve `{ erro }`, com mensagem compreensível:
    - "O arquivo não é um JSON válido (pode ter sido cortado ou editado à mão).";
    - "Este JSON não é um plano do app: falta a lista de dias (days).".
  - Sem erro, devolve `{ bruto, plano, avisos }`.
- **Sem descartes silenciosos:** o normalizador aceita um coletor opcional de avisos e conta o que ignora:
  - dias e paradas inválidos;
  - locais desconhecidos no catálogo, com os ids;
  - atividades de tipo desconhecido;
  - campos inválidos: horário fixo, prioridade, plano B, reserva, folga, ligação com evento;
  - posições fora da área;
  - identificadores repetidos refeitos;
  - capas, avaliações da curadoria, pessoas do grupo, eventos e lançamentos inválidos;
  - câmbio e limites inválidos.

  Na tela de importação, as mensagens em pt-BR aparecem **antes** de importar ("Ao importar, será ignorado: …"), e o erro aparece no lugar, em vez do `alert`.
- **Dias inválidos**, como `null` na lista, passam a ser ignorados com aviso, em vez de recusar o arquivo inteiro.

## Não objetivos

- Uma v2. Nenhuma mudança incompatível foi necessária; a migração fica pronta e testada com uma migração de teste.
- Validação com o ajv no app.

## Restrições

- Arquivo v1 antigo sempre importa.
- Exportar e reimportar preserva tudo: normalizar é idempotente.
- Sem dados da família nos exemplos.

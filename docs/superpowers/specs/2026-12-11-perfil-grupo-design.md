# Perfil do grupo: design curto

Status: o formato foi escolhido pelo dono (uma linha por pessoa, sem nome). O resto são decisões minhas, e o dono pode mudar qualquer uma. Issue #10.

## Intenção

Os cálculos precisam saber quem viaja. Os custos (#11) dependem de quantas pessoas há por faixa, e os alertas de restrição dependem da idade e da altura. São dados pessoais: ficam **só no navegador e no JSON que a família exporta para o OneDrive**, nunca no código, nos testes ou nos documentos do repositório.

## Decisões

- **Dado:**
  - Formato: `plan.grupo = { pessoas: [{ uid, faixa, idade?, alturaCm? }], contextoIA? }`.
  - `faixa` é `adulto`, `crianca` ou `idoso`.
  - `idade` é um inteiro de 0 a 120, e `alturaCm` um inteiro de 40 a 250.
  - O grupo tem **no máximo 20 pessoas**.
  - **Sem nome:** a tela mostra "Pessoa 1", "Pessoa 2"… pela ordem.
  - A normalização descarta uma pessoa com faixa inválida e descarta só o campo quando a idade ou a altura é inválida.
  - Sem `grupo`, ou com a lista vazia, o perfil é tratado como **não configurado**.
  - `contextoIA` (booleano, falso por padrão) marca se o perfil entra na exportação de contexto para IA (#17).
- **Tela "Grupo da viagem"** (modal):
  - No PC, abre pelo botão **Grupo** nas ações do cabeçalho, com o ícone `Users`.
  - No celular, abre pelo item **Grupo da viagem** do menu "⋯".
  - Cada linha tem "Pessoa N", a faixa (Adulto, Criança ou Idoso), a idade (opcional), a altura em cm (opcional) e **Tirar**.
  - Abaixo das linhas ficam **+ pessoa** e um resumo como "4 pessoas: 2 adultos, 1 criança, 1 idoso".
  - Aviso fixo: "Fica só neste aparelho e no plano que você exportar (OneDrive). Não vai para o site."
  - Caixa **Incluir no contexto para IA**, desmarcada por padrão.
- **Alertas de restrição (#9):**
  - Com idade mínima ou altura mínima nos detalhes e o perfil configurado:
    - Alguém com idade ou altura conhecida abaixo do mínimo gera um alerta de **atenção**, como "Pessoa 3 (5 anos) abaixo da idade mínima de 6 anos".
    - Se todas têm o dado e atendem, não há alerta.
    - Se faltar o dado de alguma pessoa, o alerta continua **verificar**, dizendo quantas estão sem idade ou altura.
  - Só texto, sem número, continua **verificar**.
- **Indicadores da viagem:** um bloco **Grupo** com o total de pessoas, ou "não configurado".
- **Plano:**
  - Exportar leva o grupo.
  - Importar traz o grupo do arquivo.
  - "Proposta inicial" mantém o grupo atual.

## Não objetivos

- Nome e foto das pessoas.
- Custos por faixa (#11).
- Divisão do grupo em atividades paralelas (#7, item 5).

## Restrições

- **Repositório público:**
  - Os testes usam um grupo **fictício**.
  - Documentos e commits nunca citam a composição real da família.
- **Celular:** alvos de pelo menos 44 px, campos com pelo menos 16 px e textos com pelo menos 12 px.
- **Ícones:** ícones de traço do Lucide.
- **Tamanho:** o JS inicial fica em no máximo 200 KB.

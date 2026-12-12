# Contrato de dados — `locais-detalhes.json` (versão 1)

Status: **aprovado com ajustes** · 15/12/2026 (alternativa B de tamanho, `fontes_editoriais`, horários por dia da semana, tipo × status de preço, avisos e ciclos na consolidação)

Este contrato liga duas partes:

- **Pesquisa turística (externa, projeto ChatGPT):** pesquisa os locais e entrega arquivos `locais-detalhes.json` por rodada.
- **Aplicativo (este repositório):** valida, consolida e exibe os detalhes na ficha do local.

Arquivos deste contrato:

| Arquivo | Papel |
|---|---|
| `LOCAIS_DETALHES_SCHEMA.md` | Este documento: regras completas |
| `locais-detalhes.schema.json` | JSON Schema formal (draft 2020-12) para validação automática |
| `locais-detalhes.exemplo.json` | Exemplos válidos: museu, parque, observatório, experiência interativa, transporte panorâmico e atração interna |
| `../prompts/prompt-enriquecimento-locais.md` | Prompt definitivo para a IA de pesquisa |

## 1. Princípios

1. **O catálogo base (`src/data/locais.json`) é somente leitura.** IDs, nomes e coordenadas não mudam por este arquivo. Erros encontrados viram **correções sugeridas** (§8).
2. **O arquivo de detalhes é separado e opcional.** O app funciona sem ele, com ele parcial e com campos ausentes (§10).
3. **Nunca inventar.** Sem informação, o campo é **omitido**. Ausência de informação **não** é ausência do recurso (acessibilidade principalmente).
4. **Fonte publicada ≠ curadoria.** Fatos citam uma fonte. Avaliações do pesquisador (duração sugerida, esforço, adequação ao público, clima) usam `"fonte": "curadoria"` e sempre `"status": "estimado"`.
5. **Compacto.** O arquivo vai para o celular para uso offline. Os limites de tamanho (§9) são verificados em **bytes UTF-8**.
6. **Sem dados pessoais.** O repositório é público. O perfil do grupo de viajantes fica só no prompt preenchido por quem pesquisa, nunca no arquivo.

## 2. Estrutura raiz

```json
{
  "schema": "nyc2027-locais-detalhes",
  "versao": 1,
  "gerado_em": "AAAA-MM-DD",
  "rodada": "AAAA-MM-DD-rN",
  "fontes": { "<chave>": { "titulo": "…", "url": "https://…", "consultado_em": "AAAA-MM-DD" } },
  "locais": { "<ID do catálogo>": { … } },
  "correcoes_sugeridas": [ … ]
}
```

| Campo | Obrigatório | Tipo | Regra |
|---|---|---|---|
| `schema` | sim | texto | sempre `"nyc2027-locais-detalhes"` |
| `versao` | sim | inteiro | sempre `1` nesta versão |
| `gerado_em` | sim | data | `AAAA-MM-DD` |
| `rodada` | não | texto | `AAAA-MM-DD-rN` (ex.: `2026-12-20-r1`) |
| `exemplo` | não | booleano | `true` só nos arquivos de exemplo; **nunca consolidados** |
| `fontes` | sim | objeto | dicionário de fontes do arquivo (§4) |
| `locais` | sim | objeto | chave = ID existente no catálogo (`NYC-RR-NN`) |
| `correcoes_sugeridas` | não | lista | até 200 itens (§8) |

## 3. Como representar o que não se sabe

| Situação | Como escrever | Exemplo |
|---|---|---|
| Informação não encontrada | **Omitir o campo** (forma preferida) | — |
| Não encontrada, mas vale registrar o motivo | `{ "status": "desconhecido", "obs": "…" }` (sem `valor` e sem `fonte`) | `"acessibilidade": { "status": "desconhecido", "obs": "Fonte não detalha rampas." }` |
| Não se aplica ao local | `{ "status": "nao_se_aplica" }` | parque sem ingresso: `"ingressos_url": { "status": "nao_se_aplica" }` |
| Dentro de um objeto (ex.: acessibilidade), item desconhecido | **omitir a chave** desse item | `{ "cadeira_rodas": "sim" }` sem `rampas` = rampas desconhecido |
| Número desconhecido (ex.: preço de idoso) | **omitir a chave** (nunca `null`) | sem `idoso` = sem preço próprio informado |
| Preço zero | `0` (diferente de omitido) | `"adulto": 0` |

O app mostra campo ausente como "não verificado". Ele **nunca** é exibido como "não".

## 4. Fontes

- O dicionário `fontes` fica na raiz, e cada campo aponta para a **chave** da fonte. A URL não se repete em cada campo.
- Chave: minúsculas, números e hífen, de 2 a 48 caracteres. Sugestão: `<local>-<assunto>`, como `amnh-ingressos` ou `mta-estacoes`.
- `"curadoria"` é uma palavra reservada. Não é uma fonte; marca uma avaliação do pesquisador.
- **No máximo 4 fontes publicadas distintas por local**, somando as referenciadas nos campos, em `curiosidades`, em `relacao` e em `fontes_editoriais`.
- Prioridade: site oficial do local, depois órgãos oficiais (NYC Parks, MTA, NPS), e só então fontes secundárias, sempre com explicação em `obs`.
- **Proibido:** sites de reviews, estimativas de fila, revendedores de ingresso e links de afiliados.
- `curiosidades[].fonte` exige uma fonte publicada (`curadoria` não vale).
- `fontes_editoriais` (opcional) lista as fontes publicadas que embasam `descricao` e `destaques`. O texto continua sendo um resumo com palavras do pesquisador.

## 5. Status

| Status | Quando usar | `valor` | `fonte` |
|---|---|---|---|
| `confirmado` | A fonte publicada afirma e vale para o período | obrigatório | obrigatória (publicada) |
| `estimado` | Baseado em dado atual/anterior a confirmar, **ou** curadoria | obrigatório | obrigatória (publicada ou `curadoria`) |
| `variavel` | A informação muda por data ou evento sem um valor de referência estável (ex.: reserva exigida só em horários de pico). **Não vale para `precos`** | obrigatório | obrigatória (publicada) |
| `desconhecido` | Pesquisado e não encontrado (prefira omitir) | proibido | proibida |
| `nao_se_aplica` | Não faz sentido para o local | proibido | proibida |

Regras de status:
- **Maio de 2027:** horário e preço publicados hoje são `estimado`, com `referencia` igual ao mês da fonte (`AAAA-MM`). Só são `confirmado` se a fonte valer explicitamente para maio de 2027.
- `"fonte": "curadoria"` exige `"status": "estimado"`.
- `horarios` e `precos` exigem `referencia` sempre que têm valor.
- **O status é a confirmação temporal da informação, não a forma dela.** Um preço dinâmico publicado hoje para usar em maio de 2027 é `"tipo": "dinamico"` + `"status": "estimado"`.

## 6. Registro de um local

Todo campo informativo usa o mesmo **envelope**:

```json
{ "valor": <conforme o campo>, "status": "<status>", "fonte": "<chave|curadoria>", "obs": "<opcional, ≤ 200>", "referencia": "<AAAA-MM, quando exigido>" }
```

### 6.1 Campos editoriais (sem envelope; escritos pelo pesquisador)

| Campo | Obrigatório | Tipo / limite | Observação |
|---|---|---|---|
| `verificado_em` | sim | data `AAAA-MM-DD` | data da pesquisa do local |
| `categoria` | sim | uma de §6.3 | |
| `descricao` | não | texto de 40 a 600 caracteres, PT-BR | o que é, o que se encontra, o que se faz e o diferencial; tem preferência sobre o `desc` do catálogo, que fica como reserva |
| `destaques` | não | 1 a 4 itens, até 60 caracteres cada | experiências ou pontos principais (**requisito central**, logo depois da descrição) |
| `fontes_editoriais` | não | 1 a 4 chaves de fontes publicadas, sem repetir | fontes da descrição e dos destaques; contam no limite de 4 |
| `curiosidades` | não | 1 a 2 itens `{ "texto" ≤ 160, "fonte" }` | fatos históricos, culturais ou arquitetônicos, **com fonte publicada** |
| `dicas_foto` | não | 1 a 2 itens, até 100 caracteres | |
| `recomendacoes` | não | 1 a 2 itens, até 140 caracteres | só o que nenhum outro campo cobre |

### 6.2 Campos informativos (com envelope)

| Campo | `valor` | Limites / valores aceitos |
|---|---|---|
| `endereco` | texto | 5 a 150 caracteres, como na fonte |
| `site_oficial` | URL | `https://`, até 300 |
| `ingressos_url` | URL | `https://` oficial de ingressos ou reservas |
| `duracao_min` | `{ "minima"?, "recomendada", "maxima"? }` | minutos inteiros de 5 a 720; mínima ≤ recomendada ≤ máxima |
| `horarios` | `{ "resumo", "fechado"?, "melhor_periodo"?, "semana"? }` | resumo ≤ 140 (sempre presente); fechado ≤ 100; melhor período ≤ 100; **exige `referencia`**. `semana` é opcional: chaves `seg` `ter` `qua` `qui` `sex` `sab` `dom`, cada uma com 0 a 3 intervalos `"HH:MM-HH:MM"` (início < fim; meia-noite = `24:00`). Lista vazia = fechado; dia omitido = desconhecido |
| `reserva` | `{ "tipo", "antecedencia"? }` | tipo: `nao_necessaria` · `recomendada` · `obrigatoria`; antecedência ≤ 60 |
| `restricoes` | `{ "idade_minima"?, "altura_minima_cm"?, "texto"? }` | ao menos um; texto ≤ 120 |
| `precos` | ver §6.4 | **exige `referencia`** |
| `esforco` | `{ caminhada?, tempo_em_pe?, escadas?, inclinacao?, intensidade_sensorial? }` | caminhada, tempo em pé e intensidade sensorial: `baixo` · `moderado` · `alto`; escadas: `nao` · `evitaveis` · `sim`; inclinação: `plana` · `leve` · `ingreme` |
| `acessibilidade` | `{ cadeira_rodas?, elevador?, rampas?, banheiros?, assentos?, areas_descanso? }` | cada um `sim` · `parcial` · `nao`; omitir o que não souber |
| `publico` | `{ crianca?, adulto?, idoso? }` | `otimo` · `ok` · `atencao`; motivo em `obs`; curadoria, sem estrelas |
| `clima` | `{ ambiente?, chuva?, calor?, sol?, area_coberta? }` | ambiente: `interno` · `externo` · `misto`; chuva e calor: `bom` · `parcial` · `ruim`; sol (exposição): `baixa` · `media` · `alta`; área coberta: `sim` · `parcial` · `nao` |
| `transporte` | `{ "metro"?: [ até 2 ], "alternativas"? }` | estação ≤ 60; linhas de 1 a 8 (ex.: `"B"`, `"4"`); `distancia_m` de 0 a 3000; `acessivel`: `sim` · `parcial` · `nao`; alternativas (ônibus, ferry) ≤ 160 |

Regras de conteúdo:
- **Acessibilidade e esforço:** nunca inferir limitação pela idade de quem viaja. A avaliação é do local, não das pessoas.
- **Estações de metrô:** `acessivel` reflete a lista oficial da MTA. Se só algumas plataformas ou entradas são acessíveis, use `parcial` e explique em `obs`. **Não** registre interrupções temporárias (elevador quebrado hoje).
- **Clima:** ambiente fica **só** em `clima`. Não há campo de ambiente separado.
- **Público:** curadoria turística, não avaliação médica nem review.

### 6.3 Categorias

`museu` · `parque` · `jardim` · `observatorio` · `monumento` · `igreja` · `arquitetura` · `experiencia_interativa` · `gastronomia` · `compras` · `teatro` · `esporte` · `transporte_panoramico` · `bairro` · `mercado` · `atracao_infantil` · `zoologico_aquario` · `curiosidade_turistica` · `logistica`

São as 18 categorias da spec mais `zoologico_aquario`, porque o catálogo tem zoológicos e aquário. Uma categoria por local, a principal.

### 6.4 Preços

```json
"precos": {
  "valor": { "tipo": "fixo", "moeda": "USD", "adulto": 30, "crianca": 17, "idoso": 24,
             "faixa_crianca": "3–12 anos", "faixa_idoso": "60+ anos", "gratis": "até 2 anos",
             "taxas": "…", "obs_desconto": "…" },
  "status": "estimado", "fonte": "amnh-ingressos", "referencia": "2026-12"
}
```

| Chave | Obrigatória | Regra |
|---|---|---|
| `tipo` | sim | `gratuito` · `fixo` · `a_partir_de` · `doacao_sugerida` · `dinamico` |
| `moeda` | sim | `"USD"` |
| `adulto`, `crianca`, `idoso` | não | número ≥ 0, sem símbolo; **0 = grátis; omitido = desconhecido** |
| `faixa_crianca`, `faixa_idoso` | não | até 40 caracteres, como a fonte define |
| `gratis` | não | quem não paga, ex.: "até 2 anos" |
| `taxas` | não | taxas conhecidas, até 100 caracteres |
| `obs_desconto` | não | regras de elegibilidade, até 120 caracteres |

- **Não presuma desconto para idoso.** Sem preço de idoso publicado, omita `idoso`, e o app usará o preço de adulto com o aviso "sem desconto informado".
- **`tipo` e `status` são independentes.**
  - `tipo` descreve a **estrutura** do preço: grátis, fixo, "a partir de", doação sugerida ou dinâmico (varia por data e horário).
  - `status` descreve a **confirmação temporal**: `confirmado` só se valer para maio de 2027; senão, `estimado`.
  - `precos.status` não aceita `variavel`.
  - Para preço dinâmico: `"tipo": "dinamico"`, `"status": "estimado"` (ou `confirmado`, se publicado para maio de 2027) e o valor de referência (ex.: o menor preço) explicado em `obs`.
- O custo familiar é calculado pelo **app**, cruzando estes preços com o perfil do grupo configurado no plano. O arquivo **não** traz custo familiar.

### 6.5 Relações entre atrações

Para atrações cadastradas separadamente que fazem parte de outra (ex.: Gilder Center no Museu de História Natural):

```json
"relacao": { "parte_de": "NYC-06-16", "tipo": "subatracao", "ingresso": "parcial", "fonte": "amnh-ingressos", "obs": "…" },
"relacionados": ["NYC-06-17"]
```

| Chave | Regra |
|---|---|
| `parte_de` | ID **existente** do catálogo, diferente do próprio local |
| `tipo` | `subatracao` (ala, pavilhão, espaço) ou `experiencia_interna` (show, sessão, galeria) |
| `ingresso` | `incluido` · `separado` · `parcial` · `desconhecido`; **qualquer valor diferente de `desconhecido` exige fonte publicada** |
| `relacionados` | até 4 IDs existentes; ligação temática ou complementar (não proximidade) |

- A relação é registrada **só na subatração**. A lista de subatrações de um local principal é deduzida pelo app.
- **Não crie IDs.** Se a parte interna não existir no catálogo, mencione-a em `destaques` do local principal.
- **Proximidade não é armazenada.** O app calcula "atrações próximas" pelas coordenadas do catálogo.
- Pares já identificados no catálogo: Grand Central `NYC-02-03` → Whispering Gallery `NYC-02-04`; Museu de História Natural `NYC-06-16` → Hayden Planetarium `NYC-06-17` e Gilder Center `NYC-06-18`; The Met `NYC-07-01` → Temple of Dendur `NYC-07-02`; Intrepid `NYC-11-02` → Space Shuttle Pavilion `NYC-11-03`.

## 7. Campos obrigatórios × opcionais (resumo)

- **Obrigatórios em cada local:** `verificado_em` e `categoria`.
- **Todo o resto é opcional.** Campo ausente = desconhecido.
- **Prioridade de preenchimento**, por ser o que mais pesa no planejamento: `descricao` → `destaques` → `duracao_min` → `precos` → `reserva` → `horarios` → `clima` → `esforco` → `acessibilidade` → `publico` → `site_oficial` → `transporte` → `relacao` → `endereco` → `ingressos_url` → `restricoes` → `curiosidades` → `dicas_foto` → `recomendacoes`.
- **Descrição e destaques são requisitos centrais** do catálogo, não informação complementar.

## 8. Correções sugeridas ao catálogo

O catálogo base **não é alterado** pela pesquisa. Inconsistências viram itens em `correcoes_sugeridas`:

```json
{ "id": "NYC-06-15", "tipo": "relacao", "campo": "outro", "atual": null, "sugerido": "parte de NYC-06-01", "fonte": "<chave opcional>", "motivo": "…" }
```

| Chave | Obrigatória | Valores |
|---|---|---|
| `id` | sim | ID existente |
| `tipo` | sim | `erro` · `desatualizado` · `fechado_definitivamente` · `duplicado` · `relacao` |
| `campo` | sim | `name` · `desc` · `lat` · `lng` · `region` · `prio` · `effort` · `flags` · `outro` |
| `atual`, `sugerido` | não | texto, número ou `null` |
| `fonte` | não | chave publicada (recomendada para `erro`, `desatualizado` e `fechado_definitivamente`) |
| `motivo` | sim | 5 a 200 caracteres |

As correções são revisadas por uma pessoa e, se aceitas, aplicadas no catálogo por um commit próprio, **sem mudar IDs**.

## 9. Limites de tamanho (bytes UTF-8)

Medidos em JSON **sem espaços** (`separators=(',', ':')`, `ensure_ascii=False`). Valores aprovados em 15/12/2026 (alternativa B):

| Limite | Valor | Observação |
|---|---|---|
| Por local | **≤ 3.000 bytes** | teto, não alvo |
| Média por rodada | **≤ 2.750 bytes** | garante que 186 locais + dicionário de fontes cabem no consolidado |
| Alvo de média | **~2.400 bytes** | |
| Arquivo consolidado | **≤ 573.440 bytes (560 KB)** | cerca de 110 KB compactados |
| Descrição | ≤ 600 **caracteres** | |
| Fontes publicadas por local | ≤ 4 | inclui `fontes_editoriais` |

**Por que esses números:**
- O app tem um orçamento de **200 KB compactados para o JavaScript inicial**, e o deploy é bloqueado acima disso. Esse orçamento **continua valendo**.
- O arquivo de detalhes não entra nele, porque é baixado sob demanda quando a primeira ficha abre. Fica guardado para uso offline.
- 186 × 3.000 = 558 KB não deixaria espaço para o dicionário de fontes. Por isso a média por rodada é 2.750.
- Um local com todos os campos no máximo pode passar de 3 KB. A ordem de prioridade (§7) define o que preencher primeiro.

## 10. Comportamento do app

| Situação | Comportamento |
|---|---|
| Arquivo ausente ou falha ao baixar | A ficha mostra o catálogo base como hoje |
| Local sem registro | Idem, com o selo "detalhes ainda não pesquisados" |
| Campo ausente | "não verificado" (nunca "não") |
| `estimado` / `variavel` | Valor exibido com o selo "estimado"/"varia" e o mês de referência |
| `curadoria` | Exibido como "sugestão", sem atribuir a uma fonte oficial |
| Fontes | Seção "Fontes e atualização" com títulos, links e `verificado_em` |
| Relação de ingresso `incluido` | O custo da subatração não soma no dia |

O arquivo consolidado fica em `public/dados/locais-detalhes.json`. O app o baixa quando a primeira ficha abre (`src/lib/detalhes.js`), e as seções ficam em `src/components/FichaDetalhes.vue`. O service worker o mantém no pré-cache para uso offline, e a revisão muda a cada nova mesclagem. O consolidado **não** entra no JavaScript inicial.

| Situação adicional | Comportamento |
|---|---|
| Link que não é `https://` | Não é exibido |
| `relacao.parte_de` ou `relacionados` com ID fora do catálogo | Ignorado |
| Seção sem nenhum dado | Não aparece; a lista "Ainda não verificado" mostra os campos principais ausentes |

## 11. Consolidação das rodadas

Cada rodada (até 20 locais) é um arquivo completo neste formato, com só os locais daquela rodada.

1. **Guardar a rodada como veio:** `dados/rodadas/AAAA-MM-DD-rN.json` (auditoria; fora do app).
2. **Validar a rodada:** JSON Schema + regras do §12. Uma rodada inválida não entra.
3. **Mesclar no consolidado** (`public/dados/locais-detalhes.json`):
   - **Locais (`"modo": "completo"`, o padrão):** o registro da rodada **substitui o registro inteiro** do mesmo ID, sem mistura campo a campo.
   - **Locais (`"modo": "complemento"`):** cada local traz `categoria` (cópia), `verificado_em` e **só os campos pesquisados**; a mesclagem troca esses campos e mantém os outros do registro. Um campo que tinha valor e volta sem valor (desconhecido/não se aplica) **não** apaga o existente: fica o consolidado, com aviso. Local que ainda não existe entra como registro novo.
     - Se a rodada tiver `verificado_em` mais antigo que o já consolidado, mantém-se o consolidado e emite-se um aviso.
     - **Se a substituição remover campos que estavam preenchidos, emite-se um aviso** listando o local e os campos (ex.: `NYC-01-03: remove precos, horarios`). Assim a revisão humana decide se a perda é intencional.
   - **Fontes:** união por chave. A mesma chave com URL diferente é **erro** (a comparação ignora barra final, `#…`, maiúsculas no host, `www.` e parâmetros de rastreio `utm_*`/`fbclid`/`gclid`); renomeie a chave na rodada.
   - **Correções:** acrescentadas, removendo duplicatas iguais em `id`, `campo` e `sugerido`.
   - Arquivos com `"exemplo": true` são recusados; pela linha de comando, também rodadas com fontes de exemplo (URL `example.org`/`.com`/`.net` ou título com `[EXEMPLO]`).
   - Uma rodada tem no máximo **20 locais** (os lotes do pedido).
   - No complemento, `nao_se_aplica` não é trocado por `desconhecido`, uma `categoria` diferente da consolidada é ignorada (com aviso) e `verificado_em` só avança se algum campo foi aceito.
   - Se nada mudar (todo local pulado ou recusado), a linha de comando não regrava o consolidado nem guarda a rodada.
4. **Validar o consolidado inteiro**, incluindo o teto de 560 KB (573.440 bytes).
5. **Revisão humana** do que mudou (locais e fontes) antes do commit; a mesclagem lista o resumo (locais novos, campos acrescentados ou substituídos e fontes acrescentadas ou removidas) e `gerado_em` sai na data local.
6. Fontes que nenhum local referencia mais são removidas na consolidação, **exceto as referenciadas por `correcoes_sugeridas`**.
7. O consolidado não pode ter **ciclos de relação** (A parte de B, B parte de A, direta ou indiretamente). Um ciclo formado entre a rodada e o consolidado recusa a mesclagem.

Comandos do repositório:
- `npm run detalhes:validar -- <arquivo.json>`: valida uma rodada.
- `npm run detalhes:mesclar -- <rodada.json>`: valida, mescla, revalida e grava o consolidado e a cópia da rodada.

O `npm test` valida o consolidado versionado e bloqueia o deploy se ele sair do contrato.

## 12. Regras verificadas além do JSON Schema

O JSON Schema não consegue expressar tudo. O validador do repositório também confere:

1. Todo ID em `locais`, `relacao.parte_de`, `relacionados` e `correcoes_sugeridas[].id` **existe no catálogo**.
2. `relacao.parte_de` e `relacionados` não apontam para o próprio local.
3. Toda `fonte` referenciada existe no dicionário `fontes`.
4. No máximo 4 fontes publicadas distintas por local.
5. `duracao_min`: mínima ≤ recomendada ≤ máxima.
6. `horarios.valor.semana`: cada intervalo com início < fim.
7. Sem ciclos em `relacao.parte_de`.
8. Os limites de bytes do §9 (média só para rodadas).

## 13. Avaliação crítica e decisões

- **Mantidos os 18 campos anteriores**, agrupados em objetos: horários, preços, esforço, acessibilidade, público, clima e transporte. As novidades da spec complementar entraram **dentro** desses grupos: duração mínima e máxima, melhor período, restrições, faixas e regras de preço, escadas, rampas, inclinação, intensidade sensorial, exposição ao sol, área coberta, acessibilidade da estação e alternativas de transporte. Só cinco campos editoriais novos foram criados (destaques, curiosidades, dicas de foto, recomendações) mais a relação entre atrações.
- **Compactação adotada:** fontes no dicionário da raiz; omissão em vez de `desconhecido`; valores enumerados; sem `null`; ambiente só em `clima`; proximidade calculada pelo app; custo familiar calculado pelo app.
- **Sem abreviações:** os nomes são completos (`valor`, `status`, `fonte`), para qualquer IA entender o contrato.
- **Limites:** adotada a alternativa B em 15/12/2026 (3.000 bytes por local, 560 KB no consolidado). Preencher **todos** os campos de **todos** os locais ainda pode passar do teto; a ordem de prioridade (§7) resolve.
- **Fora do contrato, de propósito:** tempo de fila, reviews, eventos temporários (pertencem ao plano, não ao catálogo) e dados do grupo de viajantes.

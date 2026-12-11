# Detalhes turísticos (locais-detalhes) — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fazer o app receber, validar, consolidar (em rodadas de até 20) e exibir na ficha os detalhes turísticos pesquisados fora do repositório, sem tocar no catálogo base.

**Architecture:**
- O contrato (`docs/contrato-dados/`) passa a ter forma executável: um validador Node (Ajv + regras) e um mesclador de rodadas, usados pelo `npm test` e por uma linha de comando.
- O consolidado fica em `public/dados/locais-detalhes.json`. O app o baixa só quando a primeira ficha abre (fora do JS inicial) e o service worker o guarda para uso offline.
- A ficha ganha seções que leem os detalhes e mostram selos de status. Sem o arquivo, ou sem o registro, a ficha volta a ser como hoje.

**Tech Stack:** Vue 3, Vite 8, vite-plugin-pwa, Vitest, Playwright, Ajv 8 (só devDependency).

**Spec:** `docs/contrato-dados/LOCAIS_DETALHES_SCHEMA.md`, com os ajustes aprovados em 15/12/2026 (itens 1 a 10, abaixo).

## Global Constraints

**Ajustes aprovados**

| # | Ajuste |
|---|---|
| 1 | Por local ≤ **3.000 bytes**; consolidado ≤ **560 KB (573.440 bytes)**; JS inicial continua ≤ 200 KB gzip; detalhes sob demanda e offline |
| 2 | Campo opcional `fontes_editoriais` (chaves publicadas) para descrição e destaques; conta no limite de **4 fontes publicadas** por local |
| 3 | `horarios.valor.semana` opcional, com intervalos por dia; o `resumo` textual continua obrigatório |
| 4 | Em `precos`, `tipo` (estrutura do preço) e `status` (confirmação temporal) são independentes; `precos.status` **não** aceita `variavel`; preço dinâmico = `tipo: "dinamico"` |
| 5 | A mesclagem avisa quando substituir um registro remove campos que estavam preenchidos |
| 6 | Prioridade de preenchimento: `descricao` → `destaques` → `duracao_min` → … |
| 7 | A limpeza de fontes sem uso preserva as referenciadas só por `correcoes_sugeridas` |
| 8 | Proibidos ciclos em `relacao.parte_de` |

**Regras do projeto**
- `src/data/locais.json`, os IDs, a persistência no navegador e o Exportar/Importar **não mudam**.
- Média por rodada ≤ 2.750 bytes por local, para 186 locais + fontes caberem em 560 KB. Alvo ~2.400.
- Bytes = `Buffer.byteLength(JSON.stringify(registro), 'utf8')`, com JSON sem espaços.
- Ajv só como devDependency, **nunca** no bundle do app.
- O app só exibe links `https://`. Texto sempre por interpolação do Vue, nunca `v-html`.
- Publicar (push) só com pedido explícito do dono.

## Review Focus

1. **Consolidado ausente (404) ou JSON malformado.** A ficha funciona só com o catálogo, sem `console.error`. Teste na Task 3.
2. **Registro mínimo** (só `verificado_em` + `categoria`). A ficha mostra "não verificado" e nenhuma seção vazia. Teste na Task 3.
3. **URL não https no consolidado**, se alguém burlar o validador. O link não é renderizado. Teste na Task 3.
4. **`relacao.parte_de` ou `relacionados` apontando para um ID fora do catálogo** (dado burlado). Ignorados sem erro. Teste na Task 3.
5. **Offline depois de abrir uma ficha online.** Os detalhes continuam aparecendo. Teste na Task 3.

---

### Task 1: Contrato atualizado + validador executável

**Files:**
- Modify: `docs/contrato-dados/LOCAIS_DETALHES_SCHEMA.md`, `docs/contrato-dados/locais-detalhes.schema.json`, `docs/contrato-dados/locais-detalhes.exemplo.json`, `docs/prompts/prompt-enriquecimento-locais.md`
- Create: `scripts/detalhes/validar.mjs`, `tests/unit/detalhes-validar.test.js`
- Modify: `package.json` (devDependency `ajv`), `vite.config.js` (`test.include` também aceita `.mjs`, se preciso)

**Interfaces:**
- Produces: `validarDetalhes(dados: object, catalogo: { items: { id: string }[] }, { modo: 'rodada' | 'consolidado' } = { modo: 'rodada' }) → { erros: string[], avisos: string[], bytesPorLocal: Record<string, number>, total: number }`
  - `erros` vazio = válido.
  - Os limites de média valem só em `modo: 'rodada'`; o limite de 573.440 bytes vale nos dois modos.

- [ ] **Step 1: Teste RED**

  Em `tests/unit/detalhes-validar.test.js`:
  - O exemplo (`locais-detalhes.exemplo.json`) é válido nos dois modos.
  - Cada caso abaixo aparece em `erros`, com o texto indicado:
    - ID inexistente → `"não existe no catálogo"`;
    - status inválido;
    - `curadoria` com `confirmado`;
    - `desconhecido` com valor;
    - campo extra no envelope;
    - fonte inexistente;
    - preço sem `referencia`;
    - ingresso `incluido` sem fonte;
    - duração fora de ordem;
    - descrição com 601 caracteres;
    - URL `http://`;
    - relação consigo mesmo;
    - `null` em preço;
    - 5 fontes publicadas contando `fontes_editoriais` → `"5 fontes (máx. 4)"`;
    - registro com 3.001 bytes → `"(máx. 3000)"`;
    - média 2.751 numa rodada (só modo `'rodada'`);
    - arquivo > 573.440 → `"máx. 573440"`;
    - `precos.status = "variavel"`;
    - `semana.seg = ["18:00-10:00"]` → `"intervalo"`;
    - dia inválido em `semana`;
    - ciclo `A.parte_de B` e `B.parte_de A` → `"ciclo"`;
    - `fontes_editoriais` com `curadoria`.

- [ ] **Step 2:** Rodar `npx vitest run tests/unit/detalhes-validar.test.js` e confirmar a falha (módulo inexistente).

- [ ] **Step 3: Atualizar o schema**
  - `fontes_editoriais`: lista de 1 a 4 chaves publicadas, únicas.
  - `horarios.valor.semana`:
    - chaves `seg`, `ter`, `qua`, `qui`, `sex`, `sab`, `dom` (todas opcionais);
    - cada uma com uma lista de 0 a 3 strings `HH:MM-HH:MM` (lista vazia = fechado);
    - padrão `^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$|^([01][0-9]|2[0-3]):[0-5][0-9]-24:00$`.
  - `precos`: `status` limitado a `confirmado`, `estimado`, `desconhecido` e `nao_se_aplica`.

- [ ] **Step 4: Implementar `validarDetalhes`**
  - Ajv 2020, com `allErrors` e `strict: false`.
  - Regras além do schema:
    - IDs existentes;
    - fonte referenciada existe;
    - até 4 fontes publicadas por local, contando campos, `curiosidades[].fonte`, `relacao.fonte` e `fontes_editoriais`;
    - bytes;
    - ordem das durações;
    - intervalos com início < fim;
    - auto-relação;
    - ciclos (seguir `parte_de` até 186 passos);
    - `exemplo: true` gera **aviso** (vira recusa na mesclagem).

- [ ] **Step 5: Exemplo e documentação**
  - **Exemplo:**
    - Top of the Rock: `precos` com `tipo: "dinamico"` e `status: "estimado"`.
    - Gilder: `precos` com `status: "estimado"`.
    - Museu: `horarios.valor.semana` preenchido; `fontes_editoriais`.
  - **Contrato:**
    - §5 e §6.4 com a independência entre tipo e status;
    - §6.1 com `fontes_editoriais`;
    - §6.2 com `semana`;
    - §7 com a nova prioridade;
    - §9 com os limites novos;
    - §11 com os avisos de remoção e a limpeza que preserva correções;
    - §12 com os ciclos.
  - **Prompt:** as mesmas mudanças, mais o exemplo revalidado.

- [ ] **Step 6:** Rodar `npm test`. Tudo deve passar e o exemplo continuar válido.

- [ ] **Step 7: Commit**

  `git commit -m "feat: contrato locais-detalhes v1 ajustado e validador"`

---

### Task 2: Mesclagem de rodadas + consolidado inicial

**Files:**
- Create: `scripts/detalhes/mesclar.mjs`, `scripts/detalhes/cli.mjs`, `public/dados/locais-detalhes.json`, `dados/rodadas/.gitkeep`, `tests/unit/detalhes-mesclar.test.js`, `tests/unit/detalhes-consolidado.test.js`
- Modify: `package.json` (scripts `detalhes:validar` e `detalhes:mesclar`)

**Interfaces:**
- Consumes: `validarDetalhes` (Task 1)
- Produces:
  - `mesclarRodada(consolidado, rodada, catalogo, { hoje = 'AAAA-MM-DD' } = {}) → { resultado: object | null, avisos: string[], erros: string[] }`. É uma função pura: não grava nada; `resultado` é `null` quando há erro.
  - CLI:
    - `node scripts/detalhes/cli.mjs validar <arquivo>`: sai com código 1 se houver erros.
    - `node scripts/detalhes/cli.mjs mesclar <rodada.json>`:
      1. valida a rodada;
      2. mescla;
      3. valida o consolidado;
      4. grava `public/dados/locais-detalhes.json` e copia a rodada para `dados/rodadas/<rodada>.json` (ou `<gerado_em>.json`);
      5. imprime os avisos.

- [ ] **Step 1: Teste RED** (`detalhes-mesclar.test.js`)
  - Mescla em consolidado vazio.
  - Registro do mesmo ID substitui o registro inteiro.
  - `verificado_em` mais antigo mantém o consolidado e gera aviso `"mais antigo"`.
  - Remoção de campos gera aviso listando os campos (ex.: `"remove: precos, horarios"`).
  - Mesma chave de fonte com URL diferente → erro `"conflito de fonte"`.
  - Correções sem duplicatas (`id` + `campo` + `sugerido`).
  - Fonte sem uso é removida.
  - Fonte usada só por uma correção é **mantida**.
  - `exemplo: true` → erro.
  - Rodada inválida → erro e `resultado: null`.
  - Ciclo entre rodada e consolidado (`A → B` antes, `B → A` agora) → erro.

- [ ] **Step 2:** Rodar e confirmar a falha.

- [ ] **Step 3: Implementar**
  - `mesclarRodada` com a ordem da §11 do contrato. O resultado sai com `gerado_em = hoje`, sem `rodada` e sem `exemplo`.
  - `cli.mjs` com o catálogo `src/data/locais.json`.
  - Consolidado inicial: `{ "schema": "nyc2027-locais-detalhes", "versao": 1, "gerado_em": "2026-12-15", "fontes": {}, "locais": {} }`.

- [ ] **Step 4: Teste do consolidado**

  `detalhes-consolidado.test.js`: o `public/dados/locais-detalhes.json` versionado passa em `validarDetalhes(…, { modo: 'consolidado' })` e não tem `exemplo`. É isso que bloqueia o deploy quando o dado sai do contrato.

- [ ] **Step 5:** Rodar `npm test` e mesclar o exemplo pela linha de comando. A recusa por `exemplo` deve aparecer com saída de código 1.

- [ ] **Step 6: Commit**

  `git commit -m "feat: mesclagem de rodadas de detalhes e consolidado inicial"`

---

### Task 3: Ficha lê os detalhes (sob demanda, offline, dados parciais)

**Files:**
- Create: `src/lib/detalhes.js`, `src/lib/detalhesFormato.js`, `src/components/FichaDetalhes.vue`, `tests/unit/detalhes-formato.test.js`, `tests/e2e/detalhes.spec.js`, `tests/fixtures/detalhes-*.json` (variações do exemplo para os testes)
- Modify: `src/components/Ficha.vue`, `src/style.css`, `tests/e2e/helpers.js` (o padrão serve um consolidado vazio, salvo indicação)

**Interfaces:**
- Produces:
  - `carregarDetalhes() → Promise<{ locais, fontes } | null>`: um `fetch` de `import.meta.env.BASE_URL + 'dados/locais-detalhes.json'` por sessão (promessa em cache). Para 404, rede ou JSON inválido: `console.warn` e `null`.
  - `useDetalhes(localIdRef) → { estado: Ref<'carregando' | 'ok' | 'sem_registro' | 'indisponivel'>, registro: Ref<object | null>, fontes: Ref<object> }`
  - Funções puras em `detalhesFormato.js`:
    - `linkSeguro(url) → string | null`: só `https://`.
    - `seloStatus(envelope) → { texto, classe } | null`: estimado → "estimado · <mês/ano>"; variável → "varia"; curadoria → "sugestão"; não se aplica → "não se aplica"; confirmado → `null`.
    - `textoSemana(semana) → [{ dia: 'Seg', texto: '10:00–17:30' | 'fechado' }]`
    - `subatracoesDe(id, locais) → string[]`
    - `precoTexto(valor) → string`: o idoso sem preço aparece como "sem desconto informado".
    - `ROTULOS`: nomes em PT-BR dos valores enumerados.

- [ ] **Step 1: Teste RED**
  - **Unit** (`detalhes-formato.test.js`), para cada função pura:
    - `linkSeguro('http://x')` → `null`;
    - `seloStatus({ status: 'estimado', referencia: '2026-12' })` → texto `"estimado · dez/2026"`;
    - `textoSemana({ seg: [] })` → `[{ dia: 'Seg', texto: 'fechado' }]`;
    - `subatracoesDe('NYC-06-16', locais)` → `['NYC-06-18']`;
    - `precoTexto` com idoso omitido contém `"sem desconto informado"`.
  - **E2E** (`detalhes.spec.js`, PC e celular), com `page.route` servindo o arquivo pedido:
    - ficha do museu com o exemplo → seções Visão geral, Planejamento, Preços, Acessibilidade e conforto, Como chegar e Fontes; o selo `"estimado"`; e o link "Richard Gilder Center" em "Também neste local";
    - ficha de um local sem registro → `"Detalhes ainda não pesquisados"` e a descrição do catálogo;
    - consolidado 404 → ficha normal, zero erros no console (o coletor já falha com `console.error`);
    - JSON malformado → idem;
    - registro mínimo → `"não verificado"` e nenhum título de seção vazio;
    - `site_oficial` com `http://` no arquivo servido → nenhum link "Site oficial";
    - `relacionados` com ID fora do catálogo → ignorado;
    - offline: com service worker, abrir a ficha online, ficar offline, recarregar e abrir a mesma ficha → detalhes presentes.

- [ ] **Step 2:** Rodar e confirmar a falha.

- [ ] **Step 3: Implementar**
  - `detalhes.js` e `detalhesFormato.js` conforme as Interfaces.
  - `FichaDetalhes.vue`, com seções em `<details>` (Visão geral aberta e as demais fechadas no celular):
    - **Visão geral:** destaques e público com motivo;
    - **Planejamento:** duração, horários com semana, reserva, restrições;
    - **Preços:** tipo, valores, faixas, grátis, taxas, desconto e referência;
    - **Acessibilidade e conforto:** esforço, acessibilidade e clima;
    - **Como chegar:** metrô e alternativas;
    - **Também neste local / Parte de:** relação e subatrações deduzidas, que abrem a ficha do local relacionado;
    - **Curiosidades**, **Dicas de foto**, **Recomendações**;
    - **Fontes e atualização:** data de verificação, fontes e "sugestões da curadoria".
  - `Ficha.vue`: `descricao` enriquecida no lugar de `desc` quando existir, e o selo de estado.

- [ ] **Step 4:** Rodar `npm test`, `npm run test:e2e` e `npm run check:bundle`. Tudo deve passar e o JS inicial continuar ≤ 200 KB.

- [ ] **Step 5: Commit**

  `git commit -m "feat: ficha com detalhes turísticos sob demanda"`

---

### Task 4: Documentação de uso e verificação final

**Files:**
- Modify: `README.md` (seção "Detalhes turísticos: como receber uma rodada"), `docs/contrato-dados/LOCAIS_DETALHES_SCHEMA.md` (§10 com o caminho e os comandos reais)

- [ ] **Step 1:** README com o passo a passo:
  1. salvar a resposta da IA em `rodada.json`;
  2. rodar `npm run detalhes:mesclar -- rodada.json`;
  3. revisar os avisos;
  4. rodar `npm test`;
  5. fazer o commit.

- [ ] **Step 2:** Verificação completa (`npm test`, `npm run test:e2e`, `npm run check:bundle`) e capturas da ficha com detalhes (PC e celular).

- [ ] **Step 3: Commit**

  `git commit -m "docs: como receber rodadas de detalhes"`

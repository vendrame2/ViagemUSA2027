# Curadoria pessoal dos locais — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the person who builds the itinerary classify each of the 186 places (Imperdível, Quero conhecer, Talvez, Alternativa, Descartado, Não avaliado), add a note, filter and count by class, and step through unrated places. The classification travels inside the plan JSON.

**Architecture:**
- **Pure logic:** lives in `src/lib/curadoria.js`.
- **State:** the data is `plan.curadoria`, so localStorage, Exportar and Importar carry it through the existing paths. Actions and filters live in `src/store.js`.
- **UI:** a new `AvaliacaoLocal.vue` in the ficha, a badge in `ItemLocal.vue`, chips with counts in `Catalogo.vue`, and dot styling in `Mapa.vue`. The map already redraws on deep `plan` changes and already follows `filtered`.

**Tech Stack:** Vue 3.5, Vite 8, Leaflet 1.9, lucide-vue-next, Vitest (happy-dom), Playwright (`channel: 'chrome'`, projects `pc` and `celular`).

**Spec:** `docs/superpowers/specs/2026-12-10-curadoria-design.md`

## Global Constraints

- Plan JSON stays `version: 1`; `curadoria` is optional. An old JSON without it opens normally.
- Shape: `plan.curadoria = { "<id do catálogo>": { "c": "imperdivel" | "quero" | "talvez" | "alternativa" | "descartado", "nota"?: string } }`.
  - An absent place means Não avaliado.
  - IDs outside the catalog and unknown classes are dropped.
  - A note without a class is kept.
- Note limit: 500 characters.
- The catalog (`src/data/locais.json`) and its `prio` are not touched.
- Descartado is faded, never hidden, unless a filter hides it.
- No new map colors that compete with the day colors (`COLORS` in `src/lib/constantes.js`).
- Importar replaces everything, curadoria included. Proposta inicial and Limpar touch only the days and keep the curadoria.
- Initial JS ≤ 200 KB gzip (`npm run check:bundle`).
- Touch targets on mobile ≥ 44 px.
- Public repo: no family details in code, docs or tests.

## Review Focus

1. **Malformed `curadoria` in an imported JSON** (`"x"`, `[]`, `{ "NYC-01-01": { "c": "favorito" } }`, unknown ID): the import succeeds, invalid entries are dropped, and there is no console error. Test: Task 1 unit `normalizarCuradoria descarta lixo`.
2. **Classifying the open place while the "Não avaliado" filter is on:** the item leaves the list, the ficha stays open, and "Próximo não avaliado" still finds the next one. Test: Task 2 e2e `classificar com filtro Não avaliado mantém a ficha e o próximo funciona` (added in Task 3, once the filter exists).
3. **A pasted note over 500 characters:** it is cut to 500 and survives a reload. Tests: Task 1 unit and the `maxlength` check in Task 2 e2e.
4. **Proposta inicial after curating:** the curadoria survives. Test: Task 2 e2e.
5. **A place already in a day that is marked Descartado:** it stays in the day, is faded in the list, and nothing blocks. Test: Task 2 e2e.

---

### Task 1: Pure logic and plan normalization

**Files:**
- Create: `src/lib/curadoria.js`
- Modify: `src/lib/plano.js` (`normalizarPlano` returns `curadoria`)
- Test: `tests/unit/curadoria.test.js`, `tests/unit/plano.test.js`

**Interfaces:**
- Produces (in `src/lib/curadoria.js`):
  - `CLASSES`: `Array<{ k, rotulo, curto }>`, in this order:
    - `imperdivel` / 'Imperdível' / 'Imperdível'
    - `quero` / 'Quero conhecer' / 'Quero'
    - `talvez` / 'Talvez' / 'Talvez'
    - `alternativa` / 'Alternativa' / 'Alternativa'
    - `descartado` / 'Descartado' / 'Descartado'
  - `NAO_AVALIADO = 'nao_avaliado'`, `NOTA_MAX = 500`
  - `normalizarCuradoria(c: unknown, byId: object) -> object`
  - `classeDe(curadoria: object, id: string) -> string`: one of the `k`s, or `NAO_AVALIADO`.
  - `contarClasses(curadoria: object, ids: string[]) -> { imperdivel, quero, talvez, alternativa, descartado, nao_avaliado }` (numbers).
  - `proximoNaoAvaliado(lista: string[], curadoria: object, atualId: string) -> string | null`.
- Produces (in `src/lib/plano.js`): `normalizarPlano(p, byId)` now also returns `curadoria` (always an object).

- [ ] **Step 1: Write the failing tests**

`tests/unit/curadoria.test.js`:
```js
import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import { CLASSES, NAO_AVALIADO, NOTA_MAX, normalizarCuradoria, classeDe, contarClasses, proximoNaoAvaliado } from '../../src/lib/curadoria.js'
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))

test('classes na ordem do design', () => {
  expect(CLASSES.map(c => c.k)).toEqual(['imperdivel', 'quero', 'talvez', 'alternativa', 'descartado'])
  expect(NOTA_MAX).toBe(500)
})
test('normalizarCuradoria descarta lixo', () => {
  expect(normalizarCuradoria('x', byId)).toEqual({})
  expect(normalizarCuradoria([], byId)).toEqual({})
  expect(normalizarCuradoria(undefined, byId)).toEqual({})
  expect(normalizarCuradoria({ 'NYC-99-99': { c: 'quero' }, 'NYC-01-01': { c: 'favorito' }, 'NYC-01-02': 'quero', 'NYC-01-03': { c: 'quero' } }, byId))
    .toEqual({ 'NYC-01-03': { c: 'quero' } })
})
test('nota sem classe fica; nota longa é cortada; vazio some', () => {
  const r = normalizarCuradoria({ 'NYC-01-01': { nota: 'ver à noite' }, 'NYC-01-02': { c: 'talvez', nota: 'x'.repeat(600) }, 'NYC-01-03': { nota: '' } }, byId)
  expect(r['NYC-01-01']).toEqual({ nota: 'ver à noite' })
  expect(r['NYC-01-02'].nota).toHaveLength(500)
  expect(r).not.toHaveProperty('NYC-01-03')
})
test('classeDe e contarClasses', () => {
  const c = { 'NYC-01-01': { c: 'imperdivel' }, 'NYC-01-02': { nota: 'só nota' } }
  expect(classeDe(c, 'NYC-01-01')).toBe('imperdivel')
  expect(classeDe(c, 'NYC-01-02')).toBe(NAO_AVALIADO)
  expect(contarClasses(c, ['NYC-01-01', 'NYC-01-02', 'NYC-01-03'])).toEqual({ imperdivel: 1, quero: 0, talvez: 0, alternativa: 0, descartado: 0, nao_avaliado: 2 })
})
test('proximoNaoAvaliado: depois do atual, dá a volta, pula avaliados, null se acabou', () => {
  const lista = ['NYC-01-01', 'NYC-01-02', 'NYC-01-03', 'NYC-02-01']
  const c = { 'NYC-01-03': { c: 'quero' } }
  expect(proximoNaoAvaliado(lista, c, 'NYC-01-02')).toBe('NYC-02-01')
  expect(proximoNaoAvaliado(lista, c, 'NYC-02-01')).toBe('NYC-01-01')
  expect(proximoNaoAvaliado(lista, c, 'NYC-01-025')).toBe('NYC-02-01') // atual fora da lista (saiu pelo filtro)
  expect(proximoNaoAvaliado(['NYC-01-01'], {}, 'NYC-01-01')).toBeNull()
})
```
Append to `tests/unit/plano.test.js`:
```js
test('curadoria ausente vira {} e a presente é normalizada', () => {
  expect(normalizarPlano(structuredClone(fixture), byId).curadoria).toEqual({})
  const p = normalizarPlano({ ...structuredClone(fixture), curadoria: { 'NYC-01-01': { c: 'quero' }, 'NYC-99-99': { c: 'quero' } } }, byId)
  expect(p.curadoria).toEqual({ 'NYC-01-01': { c: 'quero' } })
})
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `npx vitest run tests/unit/curadoria.test.js tests/unit/plano.test.js`
Expected: FAIL. `curadoria.test.js` cannot find `src/lib/curadoria.js`; the plano test fails on `curadoria` being `undefined`.

- [ ] **Step 3: Implement `src/lib/curadoria.js` and extend `normalizarPlano`**

`proximoNaoAvaliado` relies on the display order being the ID order. This was verified: the catalog is sorted by ID, and the region is the ID's middle segment.
```js
const candidatos = lista.filter(id => id !== atualId && classeDe(curadoria, id) === NAO_AVALIADO)
return candidatos.find(id => id > atualId) ?? candidatos[0] ?? null
```

- [ ] **Step 4: Run them and confirm they pass**

Run: `npx vitest run tests/unit/curadoria.test.js tests/unit/plano.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/curadoria.js src/lib/plano.js tests/unit/curadoria.test.js tests/unit/plano.test.js
git commit -m "feat: lógica da curadoria e normalização no plano"
```

### Task 2: Classifying in the ficha, list badge, persistence

**Files:**
- Create: `src/components/AvaliacaoLocal.vue`
- Modify: `src/store.js`, `src/components/Ficha.vue`, `src/components/ItemLocal.vue`, `src/style.css`
- Test: `tests/e2e/curadoria.spec.js`

**Interfaces:**
- Consumes: Task 1 (`CLASSES`, `NOTA_MAX`, `classeDe`, `proximoNaoAvaliado`, `normalizarPlano(...).curadoria`).
- Produces (in `src/store.js`):
  - `classificar(id: string, classe: string): void`. Choosing the class already set removes `c` and keeps `nota`; an entry left empty is deleted.
  - `anotar(id: string, nota: string): void`. Cuts the note to `NOTA_MAX`; an empty note removes `nota`; an entry left empty is deleted.
  - `irParaProximoNaoAvaliado(atualId: string): void`. Uses `filtered.value.map(i => i.id)` and calls `abrirFicha(id)`. When the result is `null` it calls `notify('Nenhum outro local não avaliado na lista')`.
  - `replacePlan(p, { keepActive, manterCuradoria })`. Without `manterCuradoria` it sets `plan.curadoria = p.curadoria || {}`. `resetPlan` passes `manterCuradoria: true`.
- Produces (DOM, used by Task 3 and the tests):
  - The ficha block is `.avaliacao`, with one `button` per class (accessible name = `rotulo`, `aria-pressed`), a `textarea` labelled "Nota" with `maxlength="500"`, and a button "Próximo não avaliado".
  - The list item gets `.selo-cur.cur-<k>` showing `curto`, and the class `descartado` on `.item-local` when it is Descartado.

- [ ] **Step 1: Write the failing e2e tests** in `tests/e2e/curadoria.spec.js`

Import `test`, `expect` from `./fixtures.js` and `abrirApp` from `./helpers.js`. Reuse the `abrirFicha(page, isMobile, id)` pattern from `tests/e2e/detalhes.spec.js`: on mobile, tap the "Locais" tab first, then click `.il-nome`; the visible ficha is `.ficha:visible`.
- `classificar na ficha mostra o selo na lista e tocar de novo desfaz`:
  - Open NYC-01-03 and click "Imperdível" inside `.avaliacao`.
  - Expect `aria-pressed="true"`, and the `.item-local` of Top of the Rock to have `.selo-cur.cur-imperdivel` with text "Imperdível".
  - Click it again: expect `.selo-cur` count 0.
- `nota e classe sobrevivem ao recarregar e saem no Exportar`:
  - Classify NYC-01-04 as "Talvez" and fill the note "ver o interior".
  - Check that the textarea has `maxlength` "500".
  - Reload, reopen the ficha, and expect the class pressed and the note value.
  - Export (`waitForEvent('download')` + the button "Exportar"; on mobile, skip this export part with `test.skip(isMobile)` inside a `test.step`, or run the test only on `pc`). Expect `json.curadoria['NYC-01-04']` toEqual `{ c: 'talvez', nota: 'ver o interior' }`.
- `importar substitui a curadoria; JSON antigo sem curadoria abre limpo`:
  - Seed with `abrirApp(page, { plano: { version: 1, days: [], covers: {}, curadoria: { 'NYC-01-01': { c: 'quero' } } } })` and expect the "Quero" badge on Times Square.
  - Import (via the Importar modal and `setInputFiles`) a JSON file written to `testInfo.outputPath('antigo.json')` with `{ version: 1, days: [] }`. Expect no `.selo-cur`.
  - Run on `pc` only.
- `Proposta inicial mantém a curadoria`:
  - Classify NYC-01-01 "Quero", click "Proposta inicial" and accept the dialog (`page.once('dialog', d => d.accept())`).
  - Expect the badge is still there. Run on `pc` only; the header button exists there.
- `descartado fica apagado e continua no dia`:
  - With the default plan (the initial proposal has Times Square in day 1), classify NYC-01-01 "Descartado".
  - Expect `.item-local.descartado` for Times Square, and that `.day .stop` containing "Times Square" still exists. On mobile, check the stop via the Roteiro tab.
- `próximo não avaliado abre o local seguinte da lista`:
  - Open NYC-01-01 and classify it "Talvez", then click "Próximo não avaliado".
  - Expect `.ficha:visible .ficha-nome` to have the name of NYC-01-02.

- [ ] **Step 2: Run them and confirm they fail**

Run: `npm run test:e2e -- curadoria`
Expected: every test FAILs (`.avaliacao` not found).

- [ ] **Step 3: Implement the store actions and `replacePlan`** as in Interfaces

`importPlan` and the `storage.pull`/`subscribe` callbacks keep calling `replacePlan` without `manterCuradoria`.

- [ ] **Step 4: Implement `AvaliacaoLocal.vue`** (prop `localId`) and mount it in `Ficha.vue` right after the `NesteDia` / `.ficha-add` block, for both cases

Heading "Sua avaliação".
- **Class buttons:** 5 buttons in a wrapping row, each with `aria-pressed`.
- **Note:** `textarea` (`aria-label="Nota"`, `maxlength="500"`, 2 rows) bound with `:value` and `@input` calling `anotar`.
- **Next:** button "Próximo não avaliado" with the lucide `ArrowRight` icon.
- **Colors:** each class gets a pressed style; reuse the existing tokens (`--mod-bg`/`--mod-tx` for Talvez, `--cinza-*` for Descartado). Imperdível and Quero may use dark ink with a gold accent `#b45309`. Do not use `COLORS`.
- **Mobile:** buttons are at least 44 px tall.

- [ ] **Step 5: Add the badge and the fade to `ItemLocal.vue` and the CSS**

- **Badge:** `.selo-cur.cur-<k>` showing `curto`. It goes in `.il-meta`, before the effort text.
- **Fade:** `.item-local.descartado { opacity: .5 }`, restored to 1 on `:hover`/`.sel`.

- [ ] **Step 6: Run the tests and confirm they pass**

Run: `npm run test:e2e -- curadoria` then `npm test`
Expected: PASS (both projects; the `pc`-only tests are skipped on `celular`).

- [ ] **Step 7: Commit**

```bash
git add src/store.js src/components/AvaliacaoLocal.vue src/components/Ficha.vue src/components/ItemLocal.vue src/style.css tests/e2e/curadoria.spec.js
git commit -m "feat: classificar locais na ficha, selo na lista e persistência"
```

### Task 3: Filters with counts, the "fora do roteiro" shortcut, the map, README

**Files:**
- Modify: `src/store.js`, `src/components/Catalogo.vue`, `src/components/Mapa.vue`, `src/style.css`, `README.md`
- Test: `tests/e2e/curadoria.spec.js` (append)

**Interfaces:**
- Consumes: Task 1 (`contarClasses`, `classeDe`, `CLASSES`, `NAO_AVALIADO`) and Task 2 (store actions, `.avaliacao`, `.selo-cur`).
- Produces (in `src/store.js`):
  - `filters.curadoria: string[]` (class keys, `nao_avaliado` included, OR between them).
  - `filters.foraDoRoteiro: boolean`. True keeps places whose class is `imperdivel` or `quero` and that are not in `usage`.
  - Both enter `filtered` and `activeFilterCount`.
  - `contagemCuradoria`: a computed of `contarClasses(plan.curadoria, items.map(i => i.id))` (counts over the whole catalog, not the filtered list).
  - `foraDoRoteiroCount`: a computed number.
- Produces (DOM):
  - In the "Filtros" panel, a group "Sua avaliação": chips `Imperdível 12`, …, `Não avaliado 112` (`aria-pressed`).
  - A chip "Quero e fora do roteiro (N)".
  - A line `.avaliados` "Avaliados N de 186".
- Produces (map): catalog dots get `className` `cat-dot cur-imperdivel` (radius 7, weight 2.5, `color` `#111827`, a dark outline, never a day color) or `cat-dot cur-descartado` (`fillOpacity` 0.15, `opacity` 0.3). Other dots are unchanged.

- [ ] **Step 1: Append the failing e2e tests**

- `filtro por classe com contagem e progresso`:
  - Classify NYC-01-01 "Imperdível" and NYC-01-02 "Talvez".
  - Open "Filtros": expect the chip text "Imperdível 1" and `.avaliados` "Avaliados 2 de 186".
  - Click "Imperdível 1": expect `.item-local` count 1 (Times Square).
- `quero e fora do roteiro: só desejados ainda não agendados`:
  - Classify NYC-01-03 (Top of the Rock) "Quero" and NYC-01-01 (Times Square, already in a day in the initial proposal) "Imperdível".
  - The chip "Quero e fora do roteiro (1)" filters to Top of the Rock only.
- `classificar com filtro Não avaliado mantém a ficha e o próximo funciona`:
  - Turn on the "Não avaliado" chip, open NYC-01-01 from the list and classify it "Quero".
  - Expect Times Square to leave the list while `.ficha:visible .ficha-nome` is still "Times Square".
  - "Próximo não avaliado" opens NYC-01-02.
- `mapa destaca imperdível e apaga descartado`:
  - Run on `pc`. Classify NYC-01-03 "Imperdível" and NYC-01-07 "Descartado", then click "Mostrar outros locais".
  - Expect `.leaflet-interactive.cat-dot.cur-imperdivel` count 1 and `.cur-descartado` count 1.

- [ ] **Step 2: Run them and confirm they fail**

Run: `npm run test:e2e -- curadoria`
Expected: the 4 new tests FAIL; Task 2's tests still pass.

- [ ] **Step 3: Implement the filters and counts in `store.js` and the panel group in `Catalogo.vue`**

- **Placement:** the group sits at the top of the panel, above `SelecaoRegioes`.
- **Mobile:** chips wrap.

- [ ] **Step 4: Implement the dot styling in `Mapa.vue`**

Add the class and options to the existing `L.circleMarker` call in `draw()`. Redraws already happen through the deep `plan` watch.

- [ ] **Step 5: README**

Add one feature line on curadoria: classify, note, filter and count, next unrated, and that it travels in the exported JSON.

- [ ] **Step 6: Full verification**

Run: `npm test && npm run test:e2e && npm run check:bundle`
Expected: all pass; bundle ≤ 200 KB.

- [ ] **Step 7: Commit**

```bash
git add src/store.js src/components/Catalogo.vue src/components/Mapa.vue src/style.css README.md tests/e2e/curadoria.spec.js
git commit -m "feat: filtros da curadoria com contagem, atalho fora do roteiro e mapa"
```

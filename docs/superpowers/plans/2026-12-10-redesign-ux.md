# Redesign de UX — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aplicar o redesign aprovado (visual B, Roteiro com mapa + folha no celular, ficha única do local, capas, mapa neutro, modo Agora, PWA offline) ao planejador NYC 2027 sem perder nada do que já existe.

**Architecture:** O código Vite + Vue 3 atual é mantido.
- A lógica pura sai do store para `src/lib/` (plano, progresso, hoje, links), com testes unitários em Vitest.
- As telas são refeitas em componentes Vue próprios: folha deslizante, ficha, linha do tempo, seletor de dia.
- O offline vem do `vite-plugin-pwa`.
- A E2E usa `@playwright/test` com o Chrome do sistema, rodando contra o `vite preview` com base `/ViagemUSA2027/`.

**Tech Stack:** Vue 3.5, Vite 8, vuedraggable 4 (SortableJS 1.14), Leaflet 1.9, lucide-vue-next, vite-plugin-pwa, Vitest, @playwright/test (channel `chrome`).

**Spec:** `docs/superpowers/specs/2026-12-10-redesign-ux-design.md` (mockups em `docs/superpowers/specs/mockups/`)

## Global Constraints

**Mapa e dados**
- Tiles: só `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`, com `referrerPolicy: 'strict-origin-when-cross-origin'`. Nada de CARTO ou ArcGIS/Esri, e nenhuma pré-busca de tiles.
- Formato do plano: `{version:1, days:[{uid,date,title,start,back,note,stops:[{uid,id,dur,note,mode}]}]}`. Só entram campos **opcionais** (`covers`). JSON antigo tem que importar.
- Chaves do localStorage:

  | Chave | Status | Conteúdo |
  |---|---|---|
  | `nyc2027-plan-v1` | existe | plano |
  | `nyc2027-progress-v1` | nova | "Feito", por aparelho |
  | `nyc2027-covers-cache-v1` | nova | cache das capas automáticas |
  | `nyc2027-prefs-v1` | nova | preferências do mapa |

- Miniaturas Wikimedia só em larguras padrão: 120, 250, 330, 500, 960 ou 1280 px. Capa da lista = 250 px; foto grande = 960 px.

**Interface**
- Breakpoint do celular: `(max-width: 768px)`.
- Celular: corpo 15 px, títulos 17–18 px, meta mínima 12 px, campos 16 px e alvos de toque ≥ 44 × 44 px.
- Paleta:

  | Uso | Cor |
  |---|---|
  | tinta | `#111827` |
  | cinzas | `#6b7280`, `#9ca3af`, `#e5e7eb`, `#f3f4f6` |
  | destaque | `#2563eb` |

  As cores dos dias continuam em `COLORS` (`src/lib/constantes.js`).
- Etiqueta de esforço (fundo / texto):

  | Nível | Fundo | Texto |
  |---|---|---|
  | leve | `#dcfce7` | `#166534` |
  | moderado | `#fef3c7` | `#92400e` |
  | pesado p/ os avós | `#fee2e2` | `#991b1b` |

- Filtro do fundo neutro: `grayscale(1) contrast(.9) brightness(1.07)`.
- Folha deslizante: alturas `recolhida` 120 px, `meio` 50% e `cheia` até logo abaixo do seletor de dia. Arrastar para reordenar começa com `delay: 200` e `delayOnTouchOnly: true`.
- A permissão de localização só é pedida ao tocar no botão; nunca ao abrir.

**Comportamento**
- Modo Agora: fuso `America/New_York`. Os dias são identificados pelo prefixo `DD/MM` de `day.date`, com ano 2027. Simulação por `?hoje=AAAA-MM-DD&hora=HH:MM`.
- "Como chegar": `https://www.google.com/maps/dir/?api=1&destination=LAT,LNG&travelmode=…`, com walk→`walking`, subway→`transit` e car→`driving`. Barco e "sem trecho" ficam sem `travelmode`.
- Orçamento: JS inicial (entry + modulepreload) ≤ 200 KB gzip.

**Projeto**
- Repo público: o plano real da família **nunca** é commitado. Ele é usado em teste só via `PLANO_REAL=/caminho.json`.
- Git só pelo WSL, e o repo é SHA-256. Ao final de cada commit vai a linha `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **O mesmo local duas vezes no mesmo dia, ou em dias diferentes.** A ficha aberta pela 2ª ocorrência deve editar só essa parada, porque ela é localizada pelo `stopUid` e não pelo `localId`. Teste na Task 5.
2. **Datas de dia editadas pelo usuário** ("Dia 7", "17/5", vazio). O modo Agora simplesmente não liga, sem erro. Teste na Task 2.
3. **Localização negada ou indisponível.** Aparece o aviso "Localização indisponível" e o mapa segue funcionando. Teste na Task 7.
4. **Wikimedia fora do ar ou sem imagem.** A capa mostra o placeholder, nunca uma imagem quebrada. Falha de rede não fica em cache; "sem imagem" é retentado depois de 7 dias. Teste na Task 3.
5. **JSON importado "sujo":** ids que não existem no catálogo, `covers` de ids desconhecidos, uids repetidos ou ausentes. O resultado é um plano normalizado e importável, sem quebrar. Teste na Task 1.

---

## Mapa de arquivos

| Arquivo | Responsabilidade | Task |
|---|---|---|
| `src/lib/plano.js` (novo) | `normalizarPlano` (uids preservados, `covers`) | 1 |
| `src/lib/progresso.js` (novo) | `progressoDoDia` (atual/próxima/horários ajustados) | 2 |
| `src/lib/hoje.js` (novo) | `lerSimulacao`, `agoraNY`, `indiceDoDia` | 2 |
| `src/lib/calculos.js` | `dayStats` ganha `inicios`/`fins` numéricos | 2 |
| `src/lib/links.js` (novo) | `googleMaps`, `googleImagens`, `comoChegarUrl` | 3 |
| `src/lib/fotos.js` | `buscarCapa` + cache; galeria em 960 px | 3 |
| `src/lib/icones.js` (novo) | mapa emoji/modo → componente Lucide + nomes | 4 |
| `src/components/Marcas.vue`, `Capa.vue`, `ItemLocal.vue` (novos) | ícones das marcas, capa lazy, linha da lista | 4 |
| `src/components/Catalogo.vue`, `EscolherDia.vue`, `App.vue`, `src/style.css` | lista nova, tokens visuais, cabeçalho | 4 |
| `src/components/Ficha.vue`, `NesteDia.vue` (novos); `Detalhe.vue` (remover) | ficha do local | 5 |
| `src/components/SeletorDia.vue` (novo), `Dia.vue`, `Dias.vue` | linha do tempo e colunas no PC | 6 |
| `src/components/Mapa.vue`, `src/lib/useGeolocalizacao.js` (novo) | mapa B, camadas, localização | 7 |
| `src/components/FolhaDeslizante.vue`, `Roteiro.vue`, `MenuAcoes.vue`, `EditarDia.vue` (novos) | celular | 8 |
| `src/components/CartaoAgora.vue` (novo) | modo Agora | 9 |
| `src/lib/useOnline.js` (novo), `vite.config.js`, `public/icons/*`, `scripts/check-bundle.mjs` | PWA e orçamento | 10 |
| `tests/unit/*.test.js`, `tests/e2e/*.spec.js`, `tests/fixtures/plano-exemplo.json`, `playwright.config.js` | testes | 1, 4 em diante |

**Valores do dia 17/05 na proposta** (índice 1), usados nos testes. Hotel às 09:00.

| # | Parada | Horário | Duração | Trecho até ela |
|---|---|---|---|---|
| 0 | Rockefeller | 09:18–10:03 | 45 min | metrô, 18 min |
| 1 | St. Patrick's | 10:08–10:38 | 30 min | a pé, 5 min |
| 2 | FAO Schwarz | 10:44–11:44 | 60 min | a pé, 6 min |
| 3 | Top of the Rock | 11:45–13:00 | 75 min | a pé, 1 min |

A volta ao hotel é de metrô, 17 min, com chegada às 13:17.

---

### Task 1: Base de testes + `normalizarPlano` (uids preservados, `covers`)

**Files:**
- Create: `src/lib/plano.js`, `tests/unit/plano.test.js`, `tests/fixtures/plano-exemplo.json`
- Modify: `src/store.js` (troca o `normalizePlan` interno), `vite.config.js` (bloco `test`), `package.json` (vitest + script `test`)

**Interfaces:**
- Produces:
  - `normalizarPlano(p: object, byId: Record<string, Local>): Plano`, em que `Plano = { version: 1, days: Day[], covers: Record<string, Capa> }` e `Capa = { thumb: string, big: string, page: string }`.
  - O store passa a exportar `plan.covers` (sempre objeto). `importPlan(txt)` mantém os uids.

- [ ] **Step 1: Instalar o vitest e configurar**

  Rodar `npm i -D vitest`. Script `"test": "vitest run"`. Em `vite.config.js`, adicionar `test: { environment: 'node', include: ['tests/unit/**/*.test.js'] }`.

- [ ] **Step 2: Gerar o fixture**

  `tests/fixtures/plano-exemplo.json` = `JSON.stringify({ exported: '2026-12-10T17:16:30.676Z', ...proposal() }, null, 2)`, gerado uma vez. É o formato do Exportar antigo, sem `covers`.

- [ ] **Step 3: Escrever os testes que falham**

  Em `tests/unit/plano.test.js`:

```js
import fixture from '../fixtures/plano-exemplo.json'
// byId montado de src/data/locais.json
test('preserva uids de dias e paradas', () => {
  const p = normalizarPlano(structuredClone(fixture), byId)
  expect(p.days.map(d => d.uid)).toEqual(fixture.days.map(d => d.uid))
  expect(p.days[1].stops.map(s => s.uid)).toEqual(fixture.days[1].stops.map(s => s.uid))
})
test('gera uid só para ausente ou repetido', () => {
  const f = structuredClone(fixture)
  delete f.days[0].stops[0].uid
  f.days[0].stops[2].uid = f.days[0].stops[1].uid
  const p = normalizarPlano(f, byId)
  const uids = p.days.flatMap(d => [d.uid, ...d.stops.map(s => s.uid)])
  expect(new Set(uids).size).toBe(uids.length)
  expect(p.days[0].stops[1].uid).toBe(f.days[0].stops[1].uid)   // o primeiro mantém
})
test('covers ausente vira {} e covers de id desconhecido some', () => {
  expect(normalizarPlano(structuredClone(fixture), byId).covers).toEqual({})
  const p = normalizarPlano({ ...structuredClone(fixture), covers: { 'NYC-01-01': { thumb: 'a', big: 'b', page: 'c' }, 'XYZ': { thumb: 'x', big: 'x', page: 'x' } } }, byId)
  expect(Object.keys(p.covers)).toEqual(['NYC-01-01'])
})
test('descarta paradas de ids fora do catálogo e preenche padrões', () => {
  const p = normalizarPlano({ days: [{ date: '16/05 dom', stops: [{ id: 'NAO-EXISTE' }, { id: 'NYC-01-01' }] }] }, byId)
  expect(p.version).toBe(1)
  expect(p.days[0]).toMatchObject({ title: '', start: '09:00', back: true, note: '' })
  expect(p.days[0].stops).toHaveLength(1)
  expect(p.days[0].stops[0]).toMatchObject({ id: 'NYC-01-01', dur: 45, note: '', mode: 'auto' })
})
```

- [ ] **Step 4: Rodar e confirmar a falha**

  `npx vitest run tests/unit/plano.test.js` deve falhar com "normalizarPlano is not defined" ou com erro de import.

- [ ] **Step 5: Implementar `normalizarPlano`**

  Em `src/lib/plano.js`: usar `uid()` e `makeStop` de `src/data/proposta.js`, com os mesmos padrões do `normalizePlan` atual (`src/store.js:22-38`). Um `Set` de uids já vistos, percorrendo dias e paradas em ordem, decide o que regenerar.

- [ ] **Step 6: Ligar no store**

  `src/store.js`: o carregamento e o `importPlan` usam `normalizarPlano(p, byId)`, sem `freshUids`. `replacePlan` também troca `plan.covers`. A carga inicial usa `proposal()` + `covers: {}` quando não há plano salvo. `exportJson` já serializa `...plan`, então inclui `covers`.

- [ ] **Step 7: Rodar e confirmar que passa**

  `npm test` deve passar os 4 testes. `npm run build` deve ter sucesso.

- [ ] **Step 8: Commit**

  `git add -A && git commit -m "feat: normalizarPlano preserva uids e aceita covers"`

---

### Task 2: Lógica do modo Agora (`progressoDoDia`, `hoje.js`)

**Files:**
- Create: `src/lib/progresso.js`, `src/lib/hoje.js`, `tests/unit/progresso.test.js`, `tests/unit/hoje.test.js`
- Modify: `src/lib/calculos.js` (`dayStats` retorna também `inicios: number[]` e `fins: number[]`, em minutos desde 00:00)

**Interfaces:**
- Consumes: `dayStats(d, byId)` → `{ legs:[{km,mode,min}], times, walkKm, totalMin, backLeg, end, level, inicios, fins }`
- Produces:
  - `progressoDoDia(day, st, feitos: Record<stopUid,'HH:MM'>, agoraMin: number)` → `ProgressoDia = { atual: number|null, proxima: number|null, atrasoMin: number, paradas: [{ ini, fim, iniPrevisto, fimPrevisto, feita }], voltaAjustada: number|null }`. Todos os horários são números em minutos.
  - `lerSimulacao(search: string)` → `{ data: 'AAAA-MM-DD', hora: 'HH:MM' | null } | null`
  - `agoraNY(sim, now = new Date())` → `{ data: 'AAAA-MM-DD', minutos: number }`
  - `indiceDoDia(days, dataISO)` → `number` (−1 se não achar)

- [ ] **Step 1: Escrever os testes que falham**

  Em `tests/unit/progresso.test.js`, com `d = proposal().days[1]`, `st = dayStats(d, byId)` e `u = d.stops.map(s => s.uid)`:

```js
test('sem marcações vale o relógio (10:30)', () => {
  const r = progressoDoDia(d, st, {}, 630)
  expect([r.atual, r.proxima]).toEqual([1, 2])
  expect(r.paradas.map(p => p.ini)).toEqual([558, 608, 644, 705])
})
test('no deslocamento não há atual (10:05)', () => expect(progressoDoDia(d, st, {}, 605)).toMatchObject({ atual: null, proxima: 1 }))
test('antes da 1ª parada (09:05)', () => expect(progressoDoDia(d, st, {}, 545)).toMatchObject({ atual: null, proxima: 0 }))
test('Feito às 10:55 recalcula a partir dali', () => {
  const r = progressoDoDia(d, st, { [u[0]]: '10:05', [u[1]]: '10:55' }, 655)
  expect([r.atual, r.proxima]).toEqual([2, 3])
  expect(r.paradas[2]).toMatchObject({ ini: 661, fim: 721, iniPrevisto: 644 })   // FAO 11:01
  expect(r.paradas[3].ini).toBe(722)
  expect(r.voltaAjustada).toBe(814)                                             // 13:34
})
test('atual estourada: atrasoMin e seguintes a partir de agora', () => {
  const r = progressoDoDia(d, st, { [u[0]]: '10:05' }, 650)
  expect(r.atual).toBe(1); expect(r.atrasoMin).toBe(12)
  expect(r.paradas[1].fim).toBe(650); expect(r.paradas[2].ini).toBe(656)
})
test('tudo feito', () => expect(progressoDoDia(d, st, Object.fromEntries(u.map(x => [x, '13:00'])), 790)).toMatchObject({ atual: null, proxima: null }))
test('dia vazio', () => expect(progressoDoDia({ ...d, stops: [] }, dayStats({ ...d, stops: [] }, byId), {}, 600)).toMatchObject({ atual: null, proxima: null }))
```

  Em `tests/unit/hoje.test.js`:

```js
test('indiceDoDia pelo prefixo DD/MM', () => {
  const days = proposal().days
  expect(indiceDoDia(days, '2027-05-17')).toBe(1)
  expect(indiceDoDia(days, '2027-05-22')).toBe(-1)
  expect(indiceDoDia(days, '2026-05-17')).toBe(-1)          // outro ano
})
test('datas editadas não quebram', () => {
  expect(indiceDoDia([{ date: 'Dia 7' }, { date: '17/5' }, { date: '' }, {}], '2027-05-17')).toBe(-1)
})
test('agoraNY converte para o fuso de NY', () => {
  expect(agoraNY(null, new Date('2027-05-17T03:30:00Z'))).toEqual({ data: '2027-05-16', minutos: 23 * 60 + 30 })
})
test('simulação', () => {
  expect(lerSimulacao('?hoje=2027-05-17&hora=10:30')).toEqual({ data: '2027-05-17', hora: '10:30' })
  expect(lerSimulacao('?hoje=lixo')).toBeNull()
  expect(agoraNY({ data: '2027-05-17', hora: '10:30' })).toEqual({ data: '2027-05-17', minutos: 630 })
})
```

- [ ] **Step 2: Rodar e confirmar a falha**

  `npm test` deve falhar nos imports.

- [ ] **Step 3: Acrescentar `inicios`/`fins` ao `dayStats`**

  Em `src/lib/calculos.js`: guardar `t` antes e depois da duração, no mesmo laço que já monta `times`.

- [ ] **Step 4: Implementar `progressoDoDia` com o algoritmo da spec §6.7**

  Sem marcações:
  - `atual` = o índice com `inicios[i] ≤ agora < fins[i]`;
  - `proxima` = `atual + 1`, ou, se não houver atual, o primeiro índice com `inicios[i] > agora`;
  - horários iguais aos previstos.

  Com marcações:
  - `atual` = o primeiro índice não marcado.
  - `t0` = o horário de marcação da parada marcada mais recente com índice menor que `atual`. Se não houver, usar o previsto.
  - `ini[atual] = t0 + legs[atual].min`.
  - `fim[atual] = max(ini + dur, agora)`.
  - `atrasoMin = max(0, agora − fins[atual])`.
  - Para cada `i > atual` não marcado: `ini = fim anterior + legs[i].min` e `fim = ini + dur`. Os marcados mantêm o previsto.
  - `voltaAjustada = fim da última não marcada + backLeg.min`, se `day.back`; senão `null`.

- [ ] **Step 5: Implementar `hoje.js`**

  - `agoraNY` usa `Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', hour12: false, … })`.
  - `indiceDoDia` compara `day.date?.slice(0,5)` com `DD/MM` e exige ano 2027.
  - Na simulação sem `hora`, usar 12:00.

- [ ] **Step 6: Rodar e confirmar que passa**

  `npm test` deve passar tudo.

- [ ] **Step 7: Commit**

  `git commit -am "feat: lógica do modo Agora (progressoDoDia, hoje)"`, adicionando os arquivos novos.

---

### Task 3: Links "Como chegar" e capas (`buscarCapa`, "usar como capa")

**Files:**
- Create: `src/lib/links.js`, `tests/unit/links.test.js`, `tests/unit/capa.test.js`
- Modify:
  - `src/lib/fotos.js`: move `googleMaps`/`googleImagens` para `links.js`; galeria com `iiurlwidth=960` e `pithumbsize=960`; adiciona `buscarCapa`.
  - `src/store.js`: `definirCapa`, `capaEscolhida`.
  - `src/components/Galeria.vue`: botão "Usar como capa".
  - `src/components/Detalhe.vue`: imports de links.

**Interfaces:**
- Consumes: `plan.covers` (Task 1)
- Produces:
  - `comoChegarUrl(local, mode: 'walk'|'subway'|'car'|'ferry'|null): string`
  - `buscarCapa(local): Promise<Capa|null>`
  - `definirCapa(localId: string, capa: Capa): void`
  - `capaEscolhida(localId: string): Capa|null`
  - `derivarThumb(url: string): string`, que troca `/\d+px-/` por `/250px-`

- [ ] **Step 1: Escrever os testes que falham**

```js
// links.test.js
const L = { name: 'FAO Schwarz', lat: 40.7587, lng: -73.9776 }
test('travelmode por modo', () => {
  expect(comoChegarUrl(L, 'walk')).toBe('https://www.google.com/maps/dir/?api=1&destination=40.7587,-73.9776&travelmode=walking')
  expect(comoChegarUrl(L, 'subway')).toContain('travelmode=transit')
  expect(comoChegarUrl(L, 'car')).toContain('travelmode=driving')
  expect(comoChegarUrl(L, 'ferry')).not.toContain('travelmode')
  expect(comoChegarUrl(L, null)).not.toContain('travelmode')
})
// capa.test.js — environment 'happy-dom' (instalar happy-dom) para ter localStorage; fetch via vi.stubGlobal
test('sucesso: usa a pageimage em 960 e thumb em 250, e guarda em cache', async () => { /* fetch devolve thumbnail .../960px-X.jpg */
  expect(await buscarCapa(item)).toEqual({ big: '…/960px-X.jpg', thumb: '…/250px-X.jpg', page: 'https://en.wikipedia.org/wiki/X' })
  expect(fetch).toHaveBeenCalledTimes(1); await buscarCapa(item); expect(fetch).toHaveBeenCalledTimes(1)
})
test('falha de rede: devolve null e NÃO guarda', async () => { /* fetch rejeita */ expect(await buscarCapa(item)).toBeNull(); /* 2ª chamada busca de novo */ })
test('sem imagem: guarda "none" e só tenta de novo após 7 dias', async () => { /* vi.setSystemTime */ })
```

- [ ] **Step 2: Rodar e confirmar a falha**

  `npm test` deve falhar.

- [ ] **Step 3: Implementar `links.js`**

  Mover `googleMaps` e `googleImagens` para cá e atualizar os imports em `Detalhe.vue` e `Galeria.vue`.

- [ ] **Step 4: Implementar `buscarCapa`**

  - Wikipedia `generator=search&gsrlimit=1&prop=pageimages|info&inprop=url&piprop=thumbnail&pithumbsize=960`, com `photoQuery(item)`. Se não houver thumbnail, usar a 1ª imagem da Commons, no mesmo esquema da galeria, com `iiurlwidth=960`.
  - Cache `nyc2027-covers-cache-v1` = `{ [id]: Capa | { none: true, at: epochMs } }`.
  - Erro de rede não grava. `none` vale 7 dias.

- [ ] **Step 5: Ligar no store**

  - `definirCapa` grava em `plan.covers[localId]`, que é persistido pelo watch existente.
  - `capaEscolhida` lê `plan.covers`.

- [ ] **Step 6: Galeria**

  - Botão "Usar como capa", com ícone `ImageUp` do Lucide (instalado na Task 4; aqui pode ser só texto). Chama `definirCapa(item.id, { big: foto.big, thumb: derivarThumb(foto.big), page: foto.page })` e mostra o toast "Capa definida".
  - `buscarFotos` passa a usar `iiurlwidth=960` e `pithumbsize=960`.

- [ ] **Step 7: Rodar e verificar**

  `npm test` deve passar e `npm run build` também.

- [ ] **Step 8: Commit**

  `git commit -m "feat: como chegar, capas automáticas com cache e 'usar como capa'"`

---

### Task 4: Base visual B + lista de Locais com miniatura

**Files:**
- Create:
  - `src/lib/icones.js`, `src/components/Marcas.vue`, `src/components/Capa.vue`, `src/components/ItemLocal.vue`
  - `playwright.config.js`, `tests/e2e/helpers.js`, `tests/e2e/locais.spec.js`
- Modify:
  - `src/style.css` (tokens §Global e reescrita no estilo B)
  - `src/components/Catalogo.vue` (reescrita), `src/components/EscolherDia.vue`
  - `src/App.vue` (cabeçalho com ícone + texto)
  - `package.json` (`lucide-vue-next`, `@playwright/test`, `happy-dom`; script `test:e2e`)

**Interfaces:**
- Consumes: `buscarCapa`, `capaEscolhida` (Task 3)
- Produces:
  - `ICONE_MARCA: Record<'⭐'|'🧒'|'🪑'|'🌧️'|'🆕'|'🔁', Component>`
  - `NOME_MARCA` = `{ '⭐':'Prioridade', '🧒':'Criança', '🪑':'Descanso', '🌧️':'Bom com chuva', '🆕':'Novo', '🔁':'2014' }`
  - `ICONE_MODO: Record<'walk'|'subway'|'car'|'ferry', Component>`
  - `<Marcas :flags="string[]" :com-nome="bool" />`
  - `<Capa :local-id="string" tamanho="mini|hero" />`, com carga lazy via IntersectionObserver e placeholder com ícone `Image`
  - `<ItemLocal :local="Local" @abrir @adicionar />`
  - `tests/e2e/helpers.js`: `abrirApp(page, { url?: string, plano?: object })`, que limpa o localStorage e opcionalmente injeta o plano

- [ ] **Step 1: Configurar a E2E**

  - Rodar `npm i lucide-vue-next && npm i -D @playwright/test happy-dom`.
  - `playwright.config.js`:
    - `use: { channel: 'chrome', baseURL: 'http://localhost:4173/ViagemUSA2027/' }`
    - `webServer: { command: 'npm run build && npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173/ViagemUSA2027/', reuseExistingServer: true }`
    - `projects`: `pc` (1440×900) e `celular` (390×844, `isMobile`, `hasTouch`)
  - Script `"test:e2e": "playwright test"`. Ele fica fora do workflow de deploy.

- [ ] **Step 2: Escrever a E2E que falha**

  Em `tests/e2e/locais.spec.js`:

```js
test('lista: 186 locais com miniatura lazy e sem emoji', async ({ page }) => {
  await abrirApp(page)
  await expect(page.locator('.item-local')).toHaveCount(186)
  expect(await page.locator('.item-local img.capa').count()).toBeLessThan(186)     // lazy
  expect(await page.locator('.catalogo').innerText()).not.toMatch(/⭐|🧒|🪑|🌧️|🆕|🔁/u)
})
test('chip Criança filtra só locais 🧒', async ({ page }) => {
  await abrirApp(page); await page.getByRole('button', { name: 'Criança' }).click()
  await expect(page.locator('.item-local')).toHaveCount(48)   // itens com 🧒 em locais.json
})
test('"+" adiciona ao dia escolhido', async ({ page }) => {
  await abrirApp(page)
  await page.locator('.item-local').nth(3).getByRole('button', { name: 'Adicionar a um dia' }).click()
  await page.locator('.pickday').nth(1).click()
  await expect(page.locator('.toast')).toContainText('17/05')
})
```

- [ ] **Step 3: Rodar e confirmar a falha**

  `npm run test:e2e -- locais` deve falhar.

- [ ] **Step 4: Ícones e componentes base**

  - `icones.js`, `Marcas.vue` (ícone com `aria-label`/`title`; com `comNome`, também o texto) e `Capa.vue`.
  - `Capa.vue`: a capa escolhida vence; senão `buscarCapa`. A `img` usa `crossorigin="anonymous"` e `loading="lazy"`; em `@error`, mostra o placeholder.

- [ ] **Step 5: `style.css` no estilo B**

  Tokens como variáveis CSS e tamanhos do celular (§Global). O CSS do mapa e das colunas continua até as Tasks 6 e 7.

- [ ] **Step 6: Reescrever `Catalogo.vue` + `ItemLocal.vue`**

  - Busca fixa.
  - Chips rápidos Prioridade, Criança, Descanso e Chuva, que alternam `filters.flags`.
  - Botão "Filtros" abre um painel com região, prioridade, esforço, "ocultar já agendados" e legenda (`Marcas com-nome`).
  - Lista agrupada por região.
  - O draggable clone continua no PC (`:disabled="isMobile"`, `filter=".add"`).
  - Clicar no item chama `select(id)` (a ficha vem na Task 5). O "+" faz `ui.pickFor = id`.

- [ ] **Step 7: Restilizar `EscolherDia.vue` e o cabeçalho do `App.vue`**

  Botões com ícone Lucide + texto: Download "Exportar", Upload "Importar", Printer "Imprimir", RotateCcw "Proposta inicial", Trash2 "Limpar".

- [ ] **Step 8: Rodar e verificar**

  `npm run test:e2e -- locais` e `npm test` devem passar. Conferir a captura da lista contra `mockups/3-ficha-local.png` (lista de fundo).

- [ ] **Step 9: Commit**

  `git commit -m "feat: visual B e lista de locais com miniatura"`

---

### Task 5: Ficha do local (substitui o Detalhe)

**Files:**
- Create: `src/components/Ficha.vue`, `src/components/NesteDia.vue`, `tests/e2e/ficha.spec.js`, `tests/fixtures/wiki-commons.json`, `tests/fixtures/wiki-wikipedia.json` (respostas gravadas das APIs para Times Square, usadas via `page.route`)
- Modify:
  - `src/store.js`: `ui.ficha`, `abrirFicha`, `fecharFicha`, `localizarParada`; `selId` vira computed.
  - `src/components/Mapa.vue`: painel lateral no PC; clique no pin abre a ficha.
  - `src/components/Dia.vue`: clique na parada abre a ficha.
  - `src/App.vue`: no celular, renderiza `Ficha` onde hoje fica `Detalhe sheet`.
  - `src/components/Catalogo.vue`: clique no item abre a ficha.
- Delete: `src/components/Detalhe.vue`

**Interfaces:**
- Consumes: `comoChegarUrl`, `Capa`, `Marcas`, `stats`
- Produces:
  - `ui.ficha: { localId: string, stopUid: string|null, foco: 'duracao'|null } | null`
  - `abrirFicha(localId, stopUid = null, foco = null)`, `fecharFicha()`
  - `localizarParada(stopUid)` → `{ dayIdx, stopIdx } | null`
  - `selId` passa a ser computed = `ui.ficha?.localId ?? null` (usado pelo Mapa)

- [ ] **Step 1: Escrever a E2E que falha (projeto `pc`)**

```js
test('ficha pela lista: capa, marcas com nome e Adicionar', async ({ page }) => {
  await abrirApp(page); await page.locator('.item-local', { hasText: "St. Patrick's" }).click()
  const f = page.locator('.ficha')
  await expect(f).toContainText('Prioridade'); await expect(f).toContainText('Bom com chuva')
  await expect(f.getByRole('button', { name: 'Adicionar a um dia' })).toBeVisible()
  await expect(f.locator('.neste-dia')).toHaveCount(0)
})
test('ficha pela parada: Neste dia altera duração e Como chegar tem walking', async ({ page }) => {
  await abrirApp(page); await page.locator('.day').nth(1).locator('.stop', { hasText: "St. Patrick's" }).click()
  const f = page.locator('.ficha'); await f.getByRole('button', { name: '+15 min' }).click()
  await expect(page.locator('.day').nth(1).locator('.stop', { hasText: "St. Patrick's" })).toContainText('45 min')
  await expect(f.getByRole('link', { name: 'Como chegar' })).toHaveAttribute('href', /travelmode=walking/)
})
test('mesmo local duas vezes no dia: edita só a ocorrência aberta', async ({ page }) => {
  // plano com NYC-01-01 duas vezes no dia 0 (dur 40 e 40); abrir a 2ª, +15 → [40, 55]
})
test('Tirar do dia remove a parada e fecha a ficha', async ({ page }) => {
  await abrirApp(page); const dia = page.locator('.day').nth(1)
  await dia.locator('.stop', { hasText: 'FAO Schwarz' }).click()
  await page.locator('.ficha').getByRole('button', { name: 'Tirar do dia' }).click()
  await expect(dia.locator('.stop')).toHaveCount(3); await expect(page.locator('.ficha')).toHaveCount(0)
})
test('Usar como capa persiste e sai no Exportar', async ({ page }) => {
  // page.route para commons.wikimedia.org/en.wikipedia.org devolvendo tests/fixtures/wiki-*.json (sem rede real)
  await abrirApp(page); await page.locator('.item-local', { hasText: 'Times Square' }).click()
  await page.locator('.ficha').getByRole('button', { name: 'Fotos' }).click()
  await page.locator('.phgrid img').nth(2).click(); await page.getByRole('button', { name: 'Usar como capa' }).click()
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar' }).click()])
  const json = JSON.parse(await (await dl.createReadStream()).toArray().then(b => Buffer.concat(b).toString()))
  expect(json.covers['NYC-01-01'].thumb).toMatch(/\/250px-/)
  await page.reload(); await expect(page.locator('.item-local', { hasText: 'Times Square' }).locator('img.capa')).toHaveAttribute('src', /250px-/)
})
```

- [ ] **Step 2: Rodar e confirmar a falha**

  `npm run test:e2e -- ficha --project=pc` deve falhar.

- [ ] **Step 3: Store**

  - `ui.ficha`, `abrirFicha`, `fecharFicha` e `localizarParada`. `localizarParada` varre `plan.days`; se não achar, a ficha cai para o modo "lista".
  - Remover `ui.selId` e `select()`; quem chamava passa a usar `abrirFicha`.
  - `ui.focusSeq++` dentro de `abrirFicha`.

- [ ] **Step 4: `Ficha.vue`**

  Ordem do conteúdo:
  1. Capa hero, com contador "N fotos" que abre a galeria. O N vem de `buscarFotos(local).list.length`; o contador fica oculto até a busca terminar, e se ela falhar some sem erro.
  2. Nome.
  3. `Marcas com-nome`, esforço e prioridade.
  4. Descrição · região · id.
  5. Ações: Fotos, Como chegar e "Maps ↗". O "Como chegar" usa `comoChegarUrl` com o modo do trecho (`stats[dayIdx].legs[stopIdx].mode`) quando há parada; senão `null`.
  6. `NesteDia` se houver `stopUid`; senão "Adicionar a um dia" (+ "já em: …").

- [ ] **Step 5: `NesteDia.vue`**

  - Horário previsto, só leitura (a Task 9 troca pelo ajustado).
  - Duração com botões `−15 min`/`+15 min` (`aria-label` exatos; mínimo 0) e input numérico. Com `foco === 'duracao'`, o input recebe foco.
  - Select do modo do trecho (auto + MODES), com km e min.
  - Nota.
  - Select "Mover para outro dia" (usa `moveStop`).
  - Botão "Tirar do dia", que remove a parada e chama `fecharFicha()`.

- [ ] **Step 6: Posicionamento**

  - PC: painel `.ficha` de 360 px na borda esquerda do painel do mapa, com ×.
  - Celular: mesmo lugar da folha `Detalhe sheet` atual, até a Task 8.
  - Remover `Detalhe.vue`.

- [ ] **Step 7: Rodar e verificar**

  `npm run test:e2e` (todos) e `npm test` devem passar.

- [ ] **Step 8: Commit**

  `git commit -m "feat: ficha única do local com seção Neste dia"`

---

### Task 6: Dias como linha do tempo (PC) + `SeletorDia`

**Files:**
- Create: `src/components/SeletorDia.vue`, `tests/e2e/dias.spec.js`
- Modify: `src/components/Dia.vue` (reescrita), `src/components/Dias.vue`, `src/style.css`

**Interfaces:**
- Consumes: `abrirFicha(localId, stopUid, 'duracao')`, `ICONE_MODO`, `Marcas`
- Produces:
  - `<SeletorDia variante="abas|flutuante" />`: Todos · dias com bolinha de cor · "+ dia". Usa `ui.active` e `addDay`.
  - `<Dia :day :index :compacto="bool" :progresso="ProgressoDia|null" />`. Com `compacto`, esconde os editores do cabeçalho (usado na Task 8). `progresso` é aceito mas só ganha uso na Task 9.
  - `ui.arrastando: boolean`: `true` entre o `@start` e o `@end` do draggable (usado pela folha na Task 8).

- [ ] **Step 1: Escrever a E2E que falha (`pc`)**

  - Arrastar o 1º item da lista para o dia 6 vazio deixa 1 parada no dia 6.
  - Reordenar com o mouse no dia 1 muda a ordem dos nomes.
  - Clicar em "30 min" de St. Patrick's abre a ficha com o input de duração focado (`toBeFocused`).
  - Editar o título do dia 1 persiste após `reload`.
  - Nenhum emoji em `.days`: aplicar o regex da Task 4 ao `innerText`.

- [ ] **Step 2: Rodar e confirmar a falha**

  `npm run test:e2e -- dias --project=pc` deve falhar.

- [ ] **Step 3: `SeletorDia.vue` e `Dias.vue`**

  `Dias.vue` usa a variante `abas` acima das colunas.

- [ ] **Step 4: `Dia.vue` como linha do tempo**

  - Cabeçalho: título editável, saída, volta ao hotel, observações, resumo e etiqueta de esforço (§Global), e "remover dia".
  - Corpo:
    - linha do hotel (`BedDouble`);
    - trecho: ícone do modo + km + min, com aviso quando for a pé e > 1 km;
    - parada: círculo vazado na cor do dia com o número, nome, `hh:mm`, duração sublinhada clicável e `Marcas`;
    - linha de volta ao hotel.
  - Mantém as opções do draggable de hoje (`group="plan"`, `delay`, `filter`, `@change`) e acrescenta `@start`/`@end`, que gravam `ui.arrastando` (usado na Task 8).

- [ ] **Step 5: Rodar e verificar**

  `npm run test:e2e` (todos) deve passar. Comparar a captura do PC com `mockups/4-pc.png` (colunas).

- [ ] **Step 6: Commit**

  `git commit -m "feat: dias como linha do tempo e seletor de dia"`

---

### Task 7: Mapa estilo B (fundo neutro, pins, camadas, localização)

**Files:**
- Create: `src/lib/useGeolocalizacao.js`, `tests/e2e/mapa.spec.js`
- Modify: `src/components/Mapa.vue`, `src/store.js` (`ui.mapa` + prefs), `src/style.css`

**Interfaces:**
- Consumes: `ui.ficha` (pin selecionado), `abrirFicha`
- Produces:
  - `ui.mapa = { fundoNeutro: true, mostrarCatalogo: false, trajetoRuas: false }`, persistido em `nyc2027-prefs-v1`.
  - `<Mapa :visible :padding-inferior="number" />`: o `fitBounds` usa `paddingBottomRight: [50, 50 + paddingInferior]`.
  - `useGeolocalizacao()` → `{ ativo: Ref<bool>, posicao: Ref<{lat,lng,precisao}|null>, erro: Ref<string|null>, ligar(), desligar() }`.

- [ ] **Step 1: Escrever a E2E que falha (`pc` e `celular`)**

```js
test('fundo neutro por padrão, colorido persiste', async ({ page }) => {
  await abrirApp(page); await expect(page.locator('.mapwrap')).toHaveClass(/mapa-neutro/)
  await page.getByRole('button', { name: 'Camadas' }).click(); await page.getByLabel('Fundo neutro').uncheck()
  await page.reload(); await expect(page.locator('.mapwrap')).not.toHaveClass(/mapa-neutro/)
})
test('catálogo escondido até pedir', async ({ page }) => {
  await abrirApp(page); await expect(page.locator('.leaflet-interactive.cat-dot')).toHaveCount(0)
  await page.getByRole('button', { name: 'Mostrar outros locais' }).click()
  expect(await page.locator('.leaflet-interactive.cat-dot').count()).toBeGreaterThan(100)
})
test('tiles só do OSM', async ({ page }) => { /* hosts de *.png /z/x/y ⊆ [abc].tile.openstreetmap.org */ })
test('localização concedida mostra o ponto azul', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']); await context.setGeolocation({ latitude: 40.7527, longitude: -73.9935 })
  await abrirApp(page); await page.getByRole('button', { name: 'Minha localização' }).click()
  await expect(page.locator('.eu-ponto')).toBeVisible()
})
test('localização negada: aviso e mapa segue', async ({ page, context }) => {
  await context.clearPermissions(); await abrirApp(page)
  await page.getByRole('button', { name: 'Minha localização' }).click()
  await expect(page.locator('.toast')).toContainText('Localização indisponível')
  await expect(page.locator('img.leaflet-tile').first()).toBeVisible()
})
```

- [ ] **Step 2: Rodar e confirmar a falha**

  `npm run test:e2e -- mapa` deve falhar.

- [ ] **Step 3: Store**

  `ui.mapa` + load/save em `nyc2027-prefs-v1`. Substitui `ui.showCatalog` e `ui.streetRoutes`; atualizar quem usava esses campos.

- [ ] **Step 4: `Mapa.vue`**

  - **Fundo:** classe `mapa-neutro` no wrapper quando `fundoNeutro`. O CSS `.mapa-neutro .leaflet-tile-pane { filter: … }` usa o valor de §Global.
  - **Tile layer:** acrescentar `crossOrigin: 'anonymous'` (necessário para o cache do PWA na Task 10).
  - **Pins:**
    - `L.divIcon` com `.pin` (cor do dia, número branco);
    - `.pin.sel` quando `stopUid` ou `localId` bate com `ui.ficha`;
    - hotel em `.pin-hotel`, com o SVG da cama inline.
  - **Catálogo:** `circleMarker` com `className: 'cat-dot'`, só quando `mostrarCatalogo`. Chip "Mostrar outros locais".
  - **Botão "Camadas"** (ícone `Layers`, `aria-label` "Camadas"): checkboxes "Fundo neutro", "Outros locais" e "Trajeto pelas ruas".
  - **Botão "Minha localização"** (`LocateFixed`):
    - 1º toque chama `ligar()`, que faz `watchPosition`;
    - desenha `L.circle` de precisão + `L.circleMarker` com `className: 'eu-ponto'`;
    - toques seguintes centralizam;
    - em erro, `notify('Localização indisponível')`;
    - chama `desligar()` em `visibilitychange` hidden e quando `visible` vira false.
  - **Clique:** no pin de parada, `abrirFicha(id, uid)`; no ponto do catálogo, `abrirFicha(id)`.

- [ ] **Step 5: Rodar e verificar**

  `npm run test:e2e` (todos) deve passar. Comparar com `mockups/2-mapa-folha.png` (fundo e pins).

- [ ] **Step 6: Commit**

  `git commit -m "feat: mapa neutro, pins B, camadas e minha localização"`

---

### Task 8: Celular — abas Locais/Roteiro, folha deslizante e ficha na folha

**Files:**
- Create:
  - `src/components/FolhaDeslizante.vue`, `src/components/Roteiro.vue`, `src/components/MenuAcoes.vue`, `src/components/EditarDia.vue`
  - `tests/e2e/celular.spec.js`
- Modify: `src/App.vue`, `src/store.js` (`ui.tab: 'locais'|'roteiro'`, `ui.folha`, `ui.arrastando`), `src/style.css`

**Interfaces:**
- Consumes: `SeletorDia variante="flutuante"`, `Dia compacto`, `Ficha`, `Mapa :padding-inferior`, `ui.arrastando` (Task 6)
- Produces:
  - `<FolhaDeslizante v-model="'recolhida'|'meio'|'cheia'" :topo="number" :travada="bool">`, com slots `cabecalho` e `default`. Emite a altura atual (px) via `@altura`.
  - `ui.tab` é `'roteiro'` por padrão no celular.
  - `<MenuAcoes />`: Exportar, Importar, Imprimir, Proposta inicial, Limpar.

- [ ] **Step 1: Escrever a E2E que falha (projeto `celular`)**

  - **Barra de abas:** exatamente 2 botões, "Locais" e "Roteiro". Sem rolagem horizontal: `document.documentElement.scrollWidth === 390`.
  - **Alturas da folha:** arrastar a `.folha-alca` por toque (CDP `Input.dispatchTouchEvent`) para cima resulta em `data-snap="cheia"`, e para baixo em `"recolhida"`.
  - **Ficha no Roteiro:** tocar numa parada mostra `.ficha` dentro da `.folha`, com o texto "‹ 17/05 seg · parada 2 de 4". "‹" volta para a linha do tempo.
  - **Reordenar por toque:** segurar 350 ms e arrastar muda a ordem. `data-snap` não muda durante o arraste.
  - **"Todos" com dias empilhados:** arrastar por toque uma parada do dia 1 para o dia 2 muda as contagens para `[n−1, m+1]`.
  - **Locais:** tocar num item abre a ficha por cima (`.folha.sobreposta`). "Adicionar a um dia" → escolher o dia → toast.
  - **Menu "⋯":** contém "Exportar".
  - **Ao abrir o Roteiro,** o mapa tem tiles carregados (`img.leaflet-tile` com `naturalWidth > 0`).

- [ ] **Step 2: Rodar e confirmar a falha**

  `npm run test:e2e -- celular --project=celular` deve falhar.

- [ ] **Step 3: `FolhaDeslizante.vue`**

  - Pointer events só na `.folha-alca` + slot `cabecalho`. A área de conteúdo rola e nunca arrasta a folha.
  - Ao soltar, encaixa na altura mais próxima. Um "flick" de |v| > 0.5 px/ms vai para a próxima altura na direção do gesto.
  - `travada` ignora gestos.
  - Alturas conforme §Global. `data-snap` no root.

- [ ] **Step 4: `Roteiro.vue`**

  - Mapa ocupando a tela, com `:padding-inferior` igual à altura da folha.
  - `SeletorDia flutuante` + botão "⋯" (`MenuAcoes` + "Editar dia", que abre `EditarDia`).
  - Conteúdo da folha:
    - com `ui.ficha`: cabeçalho "‹ {date} · parada k de n" (ou "‹ voltar") + `Ficha`;
    - senão, com `active === 'all'`: todos os `Dia compacto` empilhados;
    - senão: um `Dia compacto`.
  - `:travada="ui.arrastando"`.

- [ ] **Step 5: `App.vue`**

  - **Celular:** abas `Locais` (ícone `List`) e `Roteiro` (ícone `Map`). Usam `v-show` e o `invalidateSize` existente.
  - **Locais:** `Catalogo` com "⋯" (`MenuAcoes`) no topo. Com `ui.ficha`, abre `FolhaDeslizante` com classe `sobreposta`, em `cheia`, com fundo escurecido que fecha ao tocar.
  - **PC:** sem mudanças além do que as Tasks 4–7 já fizeram.

- [ ] **Step 6: `EditarDia.vue`**

  Modal com título, saída, volta ao hotel, observações e "Remover dia".

- [ ] **Step 7: Rodar e verificar**

  `npm run test:e2e` (todos os projetos) deve passar. Comparar capturas com `mockups/2-mapa-folha.png` e `mockups/3-ficha-local.png`.

- [ ] **Step 8: Commit**

  `git commit -m "feat: celular com abas Locais/Roteiro e folha deslizante"`

---

### Task 9: Modo Agora na interface

**Files:**
- Create: `src/components/CartaoAgora.vue`, `tests/e2e/agora.spec.js`
- Modify:
  - `src/store.js`: `feitos`, `marcarFeito`, `desfazerFeito`, `relogio`, `diaHojeIdx`, `progressoDe`; boot no dia de hoje.
  - `src/components/Dia.vue`, `src/components/NesteDia.vue`, `src/components/Roteiro.vue`, `src/components/Dias.vue`

**Interfaces:**
- Consumes: `progressoDoDia`, `agoraNY`, `lerSimulacao`, `indiceDoDia` (Task 2); `comoChegarUrl` (Task 3)
- Produces:
  - `feitos: Record<stopUid, 'HH:MM'>`, persistido em `nyc2027-progress-v1`
  - `marcarFeito(stopUid)` grava `hhmm(relogio.minutos)`; `desfazerFeito(stopUid)`
  - `relogio: { data, minutos }`, atualizado a cada 30 s; com simulação, fica fixo
  - `diaHojeIdx: ComputedRef<number>`
  - `progressoDe(dayIdx): ProgressoDia | null`, que só retorna valor para `diaHojeIdx`

- [ ] **Step 1: Escrever a E2E que falha (`celular`; repetir os dois primeiros em `pc`)**

```js
test('abre no Roteiro do dia 17 e destaca agora/próxima', async ({ page }) => {
  await abrirApp(page, { url: '?hoje=2027-05-17&hora=10:30' })
  await expect(page.locator('.tabbar .on')).toHaveText(/Roteiro/)
  await expect(page.locator('.stop.agora')).toContainText("St. Patrick's")
  await expect(page.locator('.stop.proxima')).toContainText('FAO Schwarz')
  await expect(page.locator('.cartao-agora')).toContainText('FAO Schwarz')
})
test('Feito avança, ajusta horário e persiste', async ({ page }) => {
  await abrirApp(page, { url: '?hoje=2027-05-17&hora=10:30' })
  await page.locator('.cartao-agora').getByRole('button', { name: 'Feito' }).click()
  await expect(page.locator('.stop.agora')).toContainText('FAO Schwarz')
  await expect(page.locator('.stop.agora')).toContainText('10:36')        // 10:30 + 6 min a pé
  await page.reload(); await expect(page.locator('.stop.agora')).toContainText('FAO Schwarz')
})
test('importar o mesmo plano mantém os Feito', async ({ page }) => { /* importar tests/fixtures/plano-exemplo.json após marcar → .stop.feita continua */ })
test('fora da viagem não há modo Agora', async ({ page }) => {
  await abrirApp(page, { url: '?hoje=2027-06-01&hora=10:30' }); await expect(page.locator('.stop.agora, .cartao-agora')).toHaveCount(0)
})
```

  O teste de importação injeta o fixture como plano inicial, para os uids baterem.

- [ ] **Step 2: Rodar e confirmar a falha**

  `npm run test:e2e -- agora` deve falhar.

- [ ] **Step 3: Store**

  - `sim = lerSimulacao(location.search)`.
  - `relogio` reativo via `agoraNY(sim)`, com `setInterval` de 30 s só sem `sim`.
  - `diaHojeIdx`, `feitos` (load/save) e `progressoDe`.
  - No boot, se `diaHojeIdx ≥ 0`: `ui.active = diaHojeIdx` e `ui.tab = 'roteiro'`.

- [ ] **Step 4: Telas**

  - **`Dia.vue`,** com `progresso`:
    - classes `.agora`, `.proxima` e `.feita` (esmaecida, com ✓);
    - mostra o `ini` ajustado e o previsto riscado quando |Δ| ≥ 5;
    - na atual, "atrasado X min" se `atrasoMin > 0`;
    - "volta ~" usa `voltaAjustada`.
  - **`CartaoAgora.vue`** (topo da folha no celular e topo da coluna de hoje no PC):
    - "Próxima: {nome} · {hh:mm} · {ícone modo} {dist}";
    - botão grande "Como chegar", com o modo do trecho até a próxima;
    - "Feito" para a atual, se existir.
  - **`NesteDia`:** "Feito ✓"/"Desfazer" quando o dia é hoje; o horário mostrado passa a ser o ajustado.

- [ ] **Step 5: Rodar e verificar**

  `npm test` e `npm run test:e2e` (todos) devem passar.

- [ ] **Step 6: Commit**

  `git commit -m "feat: modo Agora (dia de hoje, agora/próxima, Feito e horários ajustados)"`

---

### Task 10: PWA offline, ícones e orçamento do bundle

**Files:**
- Create:
  - `src/lib/useOnline.js`, `public/icons/icon.svg`, `public/icons/icon-192.png`, `public/icons/icon-512.png`
  - `scripts/gerar-icones.mjs`, `scripts/check-bundle.mjs`, `tests/e2e/offline.spec.js`
- Modify:
  - `vite.config.js` (VitePWA), `index.html` (favicon `icons/icon.svg`; remover `public/favicon.svg`)
  - `src/App.vue` (faixa offline), `.github/workflows/deploy.yml` (passo `npm run check:bundle`), `package.json`

**Interfaces:**
- Produces:
  - `useOnline()` → `Ref<boolean>`
  - `npm run check:bundle`: falha (exit 1) se o JS inicial passar de 200 KB gzip

- [ ] **Step 1: Escrever a E2E que falha (`pc`)**

```js
test('abre offline depois da 1ª visita', async ({ page, context }) => {
  await abrirApp(page); await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload(); await context.setOffline(true); await page.reload()
  await expect(page.locator('.day')).toHaveCount(6)
  await expect(page.locator('.faixa-offline')).toContainText('Sem internet — mapa só das áreas já vistas; fotos indisponíveis')
})
test('manifest instalável', async ({ request }) => {
  const m = await (await request.get('manifest.webmanifest')).json()
  expect(m).toMatchObject({ display: 'standalone', start_url: '/ViagemUSA2027/', scope: '/ViagemUSA2027/', theme_color: '#111827' })
})
```

- [ ] **Step 2: Rodar e confirmar a falha**

  `npm run test:e2e -- offline --project=pc` deve falhar.

- [ ] **Step 3: Configurar a PWA**

  Rodar `npm i -D vite-plugin-pwa`. `VitePWA` com:
  - `registerType: 'autoUpdate'`
  - manifest: `name: 'NYC 2027 · Planejador'`, `short_name: 'NYC 2027'`, `display: 'standalone'`, `theme_color: '#111827'`, `background_color: '#ffffff'`, `start_url` e `scope` em `/ViagemUSA2027/`, ícones 192/512 (512 também `purpose: 'maskable'`)
  - `workbox.globPatterns: ['**/*.{js,css,html,svg,png,json,webmanifest}']`
  - `runtimeCaching`:

    | URL | Handler | Opções |
    |---|---|---|
    | `^https://[abc]\.tile\.openstreetmap\.org/` | CacheFirst | `osm-tiles`, `maxEntries: 3000`, `maxAgeSeconds: 2592000`, `cacheableResponse.statuses: [200]` |
    | `^https://(upload\|thumb)\.wikimedia\.org/` | StaleWhileRevalidate | `wikimedia-img`, `maxEntries: 500` |
    | `^https://(commons\.wikimedia\|en\.wikipedia)\.org/w/api\.php` | NetworkFirst | `wiki-api`, `networkTimeoutSeconds: 4`, `maxEntries: 300` |

- [ ] **Step 4: Ícones**

  - `icon.svg`: quadrado arredondado `#111827` com o pin do mapa (Lucide `MapPin`) em branco. Sem emoji.
  - `scripts/gerar-icones.mjs` renderiza o SVG no Chrome (playwright) e gera os PNG de 192 e 512. Rodar uma vez e commitar os PNGs.

- [ ] **Step 5: Faixa offline e README**

  - `useOnline` + `.faixa-offline` no `App.vue`, com o texto exato do teste.
  - README: dica "antes da viagem, abra cada dia uma vez no wi-fi" e "Adicionar à tela inicial".

- [ ] **Step 6: Orçamento**

  - `scripts/check-bundle.mjs` lê `dist/index.html`, soma o gzip (`zlib.gzipSync`) do script de entrada e dos `modulepreload`, e compara com o limite 204800.
  - Script `check:bundle` e passo no workflow depois do build.

- [ ] **Step 7: Rodar e verificar**

  `npm run build && npm run check:bundle` deve imprimir o total ≤ 200 KB. `npm run test:e2e` (todos) deve passar.

- [ ] **Step 8: Commit**

  `git commit -m "feat: PWA offline, ícones e orçamento do bundle"`

---

### Task 11: Verificação final, documentação e publicação

**Files:**
- Modify: `README.md` (recursos novos, `npm test`, `npm run test:e2e`, `PLANO_REAL`, modo Agora e simulação), `tests/e2e/locais.spec.js` (teste do plano real)

- [ ] **Step 1: Teste do plano real, opcional**

  Em `locais.spec.js`: `test.skip(!process.env.PLANO_REAL)`. Importar o arquivo pelo modal e conferir que as contagens de paradas por dia batem com o JSON.

- [ ] **Step 2: Suíte completa**

  `npm test && PLANO_REAL="/mnt/c/Users/luiz.vendrAME/OneDrive/Particular/Viagens/2027 - USA/nyc2027-plano-2026-12-10.json" npm run test:e2e` deve passar tudo, sem `[Vue warn]` no console. Para isso, acrescentar em `helpers.js` um coletor de console que falha o teste se houver erro ou `[Vue warn]`.

- [ ] **Step 3: Conferência visual**

  - Capturas PC 1440×900 e celular 390×844: Roteiro, ficha, Locais e modo Agora simulado.
  - Comparar a olho com os 4 mockups. Divergências de estrutura ou estilo voltam para a task dona.

- [ ] **Step 4: Impressão**

  `page.emulateMedia({ media: 'print' })` deve mostrar só os dias, sem mapa, abas, ficha ou toasts.

- [ ] **Step 5: Commit da documentação**

  `git commit -am "docs: README do redesign"`

- [ ] **Step 6: Publicar — perguntar antes**

  O dono pediu para não publicar por enquanto (10/12/2026); os detalhes da família foram retirados da spec.
  Só publicar quando ele pedir explicitamente. Então:
  1. `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push origin main`
  2. Acompanhar com `gh run watch`.
  3. Rodar a E2E contra `https://vendrame2.github.io/ViagemUSA2027/`, com `baseURL` por env.

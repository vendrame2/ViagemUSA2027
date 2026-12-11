# Atividade com endereço e posição no mapa — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An activity can have a real position (pasted coordinates, a long Google Maps link, an address located through OpenStreetMap/Nominatim, or a point tapped on the map), validated against the day's destination area, with real legs, its own pin, "Como chegar", and the address in print.

**Architecture:**
- **New pure modules:**
  - `src/lib/destinos.js` holds the destination table and the area check.
  - `src/lib/posicao.js` reads pasted text into a position, a short-link warning or an address.
  - `src/lib/geocodificar.js` runs the Nominatim lookup with cache.
- **Existing code:**
  - `atividades.js` gains `onde: 'local'` with `pos` and `endereco`.
  - `calculos.js` treats a positioned activity as a real point, so `trechosReais` and the maps follow for free.
- **UI:** `PainelAtividade.vue` gets the address section, and `Mapa.vue` gets the activity pins and the "Marcar no mapa" mode.

**Tech Stack:** Vue 3.5, Vite 8, Leaflet, lucide-vue-next, Vitest (happy-dom), Playwright (`pc` and `celular`).

**Spec:** `docs/superpowers/specs/2026-12-11-atividade-posicao-design.md`

**Issue:** #6 (branch `atividade-posicao`). Index: #26. Debt: #38.

## Global Constraints

- **Data:** `atividade: { tipo, titulo, onde: 'aqui' | 'hotel' | 'local', pos?: { lat, lng }, endereco? }`, with JSON `version: 1`.
  - `onde: 'local'` is valid only with `pos` inside the day's destination area. Otherwise it becomes the type's default `onde`.
  - `pos` and `endereco` are kept when `onde` changes.
  - `endereco` is a trimmed string of 1–200 characters, or it is removed.
- **Destination:** the area comes from `destinoDoDia(day)`. There is a single destination, `nyc`, named `Nova York`, with area `{ sul: 40.45, norte: 41.0, oeste: -74.30, leste: -73.65 }` (bounds inclusive). Orlando and per-day destinations belong to #22.
  - Moving an activity between days needs no code now, since there is only one destination.
- **Never invent a position:**
  - Search results are always picked by the person.
  - A marked point is where they tapped.
  - Anything outside the area is refused with `Fora da área de Nova York (destino deste dia)`.
- **Nominatim:**
  - Only on a tap of `Localizar`, and at most 2 requests per tap. The 2nd is sent only when the 1st returns nothing and the text has more than one line, after `esperar(1000)`.
  - Endpoint `https://nominatim.openstreetmap.org/search` with `q`, `format=jsonv2`, `limit=5`, `countrycodes=us`, `viewbox=<oeste>,<norte>,<leste>,<sul>`, `bounded=1`.
  - Results are cached in localStorage under `nyc2027-geo-v1`.
  - The result list shows the credit `© OpenStreetMap`.
  - Offline, `Localizar` is disabled and the panel shows `Sem internet: cole coordenadas ou marque no mapa`.
- **Copy:**
  - Labels and buttons: `Num endereço`, `Endereço ou link`, `Localizar`, `Marcar no mapa`, `Toque no mapa onde fica`, `Cancelar`, `Como chegar`, `Ver no Google Maps`.
  - Messages: `Nenhum lugar encontrado em Nova York`, `Este link curto não traz a posição. Cole o endereço ou marque no mapa`, `Não consegui consultar agora. Tente de novo ou marque no mapa`.
- **Pins:** an activity pin is `.pin-atividade` (never class `pin`), shows the type icon and no number, in the day color. Numbers stay places-only.
- **Security:** no user text (title, address, search result) reaches Leaflet as an HTML string. Tooltips get a DOM element built with `textContent`. Links are `https` only.
- **Bundle and icons:** do not import `icons` from lucide-vue-next. Initial JS ≤ 200 KB gzip.
- **Mobile:** touch targets ≥ 44 px and fields ≥ 16 px.
- **Tests:**
  - e2e never hits the real Nominatim. `redeLocal` answers `[]` by default, and tests add their own `page.route`.
  - Example address: the public "205 E Houston St, New York, NY 10002". No family data anywhere.
- **Commits:** explicit paths only. `src/data/locais-detalhes.json` never goes in.

## Review Focus

1. **The full Google share text** (name line, address line, short link) **when OSM doesn't know the name:** the 2nd query, address only, finds it. Test: Task 3 unit `sem resultado com o nome: 2ª consulta só com o endereço`.
2. **A pasted Orlando coordinate, or a search result outside the area:**
   - The coordinate is refused with the message.
   - The out-of-area result is not listed.
   - Tests: Task 4 e2e `coordenadas fora da área são recusadas`, and Task 3 unit `descarta resultados fora da área`.
3. **A long link carrying both `@` (screen center) and `!3d!4d` (the place):** the place wins. Test: Task 1 unit `link longo: !3d!4d vence @`.
4. **A title with HTML in it** (e.g. `<img src=x onerror=…>`) on a positioned activity: the pin tooltip shows it as text and nothing runs. Test: Task 5 e2e `tooltip mostra o título como texto`.
5. **"Num endereço" picked but no position yet:**
   - The day computes as "aqui" (no leg, no pin, no crash).
   - Reloading normalizes `onde` back to the default.
   - Tests: Task 2 unit `local sem posição não desloca`, and Task 1 unit `onde local sem pos volta ao padrão`.

## Issue tracking

- **Before Task 1:** the "📦 Estado" in #6 becomes `Em andamento: design e plano aprovados (docs/superpowers/plans/2026-12-11-atividade-posicao.md).`.
- **After each task:** tick the #6 boxes listed in that task's "Ticks", using `gh issue view/edit 6` with a scratch body file.
- **Last commit:** carries `Closes #6`.
- **Minor review findings:** they go to #38 or to a new "Melhorias pendentes" issue.
- **Finish:**
  - push the branch;
  - fast-forward the local `main`;
  - delete the local branch;
  - **never push `main`**.

---

### Task 1: Destinations, reading pasted text, activity data

**Files:**
- Create: `src/lib/destinos.js`, `src/lib/posicao.js`
- Modify: `src/lib/atividades.js` (normalization, `temPosicao`, `destinoDaParada`), `src/lib/plano.js` (pass the day area)
- Test: create `tests/unit/destinos.test.js` and `tests/unit/posicao.test.js`; modify `tests/unit/atividades.test.js` and `tests/unit/plano.test.js`

**Interfaces:**
- Produces:
  - **`destinos.js`:**
    - `DESTINOS = { nyc: { k: 'nyc', nome: 'Nova York', area: { sul: 40.45, norte: 41.0, oeste: -74.30, leste: -73.65 } } }`.
    - `destinoDoDia(day) -> destino`, which always returns `DESTINOS.nyc` for now.
    - `dentroDaArea(pos, area) -> boolean`: finite numbers, bounds inclusive.
  - **`posicao.js`:** `lerTexto(texto: string)` returns one of:
    - `{ tipo: 'vazio' }`;
    - `{ tipo: 'pos', pos: { lat, lng } }`;
    - `{ tipo: 'link-curto' }`;
    - `{ tipo: 'endereco', endereco: string, consultas: string[] }`.

    The rules:
    - Coordinates: `lat` within ±90, `lng` within ±180, separated by a comma and/or spaces, with optional `°` and `N/S/E/W`, where S and W make the value negative.
    - The link order is `!3d…!4d…`, then `q=`, `query=` or `ll=`, then `@lat,lng`.
    - Short links are `maps.app.goo.gl/…` and `goo.gl/maps/…`.
    - For an address: drop the URLs, trim the lines and drop empty ones. `endereco` is the lines joined with `', '`. `consultas` is `[all lines joined]`, plus the lines without the first one when there are 2 or more lines.
  - **`atividades.js`:**
    - `ENDERECO_MAX = 200`.
    - `normalizarAtividade(a, area = DESTINOS.nyc.area)` keeps `pos` (as `{ lat: Number, lng: Number }`) only if `dentroDaArea`, and keeps `endereco` per the Global Constraints.
    - `temPosicao(s) -> boolean`, true when `ehAtividade(s) && s.atividade.onde === 'local' && !!s.atividade.pos`.
    - `destinoDaParada(s, byId)` returns `{ name: titulo, lat, lng }` for `temPosicao`.
  - **`plano.js`:** `normalizarParada` passes `destinoDoDia(d).area` on to `normalizarAtividade`.

- [ ] **Step 1: Write the failing tests**
  - `destinos.test.js`:
    - `destino do dia é Nova York`.
    - `dentroDaArea`:
      - true for `{40.72244,-73.98733}` and for the corners `{40.45,-74.30}` and `{41.0,-73.65}`;
      - false for `{28.5383,-81.3792}` (Orlando), `{40.44,-73.98}`, `{NaN,-73.9}` and `null`.
  - `posicao.test.js`:
    - **`coordenadas`:**
      - `'40.7484, -73.9857'`, `'40.7484,-73.9857'` and `'40.7484 -73.9857'` give `{ tipo:'pos', pos:{ lat:40.7484, lng:-73.9857 } }`.
      - `'40.7484° N, 73.9857° W'` gives the same.
      - `'95, 10'` is not a `pos`.
    - **`link longo: !3d!4d vence @`:** `'https://www.google.com/maps/place/Katz%27s+Delicatessen/@40.7223,-73.9894,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d40.7222!4d-73.9874!16s%2Fg%2F1'` gives pos `{40.7222,-73.9874}`.
    - **`link com q/query/@`:**
      - `'https://www.google.com/maps?q=40.75,-73.99'` gives `{40.75,-73.99}`.
      - `'https://www.google.com/maps/search/?api=1&query=40.75,-73.99'` gives the same.
      - `'https://www.google.com/maps/@40.7536,-73.9832,15z'` gives `{40.7536,-73.9832}`.
    - **`link curto`:** `'https://maps.app.goo.gl/AbCdEf'` gives `{ tipo:'link-curto' }`.
    - **`texto compartilhado`:** `"Katz's Delicatessen\n205 E Houston St, New York, NY 10002, United States\nhttps://maps.app.goo.gl/AbCdEf"` gives `{ tipo:'endereco', endereco:"Katz's Delicatessen, 205 E Houston St, New York, NY 10002, United States", consultas:["Katz's Delicatessen, 205 E Houston St, New York, NY 10002, United States", '205 E Houston St, New York, NY 10002, United States'] }`.
    - **`só endereço`:** `'205 E Houston St, New York'` gives `consultas` of length 1.
    - **`vazio`:** `'  '` gives `{ tipo:'vazio' }`.
  - `atividades.test.js`:
    - `onde local com pos válida fica`.
    - `onde local sem pos volta ao padrão`: almoco gives `'aqui'`, checkin gives `'hotel'`.
    - `pos fora da área some`.
    - `pos e endereço ficam com outro onde`.
    - `endereço aparado; vazio ou > 200 some`.
    - `temPosicao`.
    - `destinoDaParada de atividade com posição`, which returns `{ name: 'Almoço', lat: 40.72244, lng: -73.98733 }`.
  - `plano.test.js`: `normalização usa a área do destino do dia`. A plan with an activity `onde:'local'` at Orlando gives onde `'aqui'` and no `pos`.
- [ ] **Step 2:** Run `npx vitest run tests/unit/destinos.test.js tests/unit/posicao.test.js tests/unit/atividades.test.js tests/unit/plano.test.js`. Expected: FAIL (modules missing, `local` dropped).
- [ ] **Step 3: Implement** as described in Interfaces.
- [ ] **Step 4:** Run `npm test`. Expected: all pass, the 121 existing included.
- [ ] **Step 5: Commit** `feat: posição e endereço nos dados da atividade`. Ticks: none yet (they need the UI).

### Task 2: Positioned activity in the day calculation

**Files:**
- Modify: `src/lib/calculos.js` (`percorrer`)
- Test: `tests/unit/calculos.test.js`

**Interfaces:**
- Consumes: `temPosicao` (Task 1).
- Produces: in `percorrer`, a `temPosicao` stop sets `destino = { name: titulo, lat, lng }` and `l = leg(pos, destino, s.mode)`.
  - `onde: 'local'` without `pos` behaves like `aqui`.
  - Effort and active time rules are unchanged: an activity adds no points, and its duration is a pause.
  - `trechosReais` includes its legs.

Reference positions:
- B = `{ lat: 40.7536, lng: -73.9832 }`:
  - TS→B walk 12 min, 0.684 km;
  - B→RO walk 15 min, 0.887 km;
  - TS→B by car 10 min.
- K = `{ lat: 40.72244, lng: -73.98733 }`:
  - TS→K subway 27 min;
  - K→H subway 25 min.

- [ ] **Step 1: Write the failing tests**
  - **`atividade com posição desloca de verdade`**: `[TS 30, almoço local B 60, RO 30]`, back true.
    - `legs[1]` `toMatchObject({ mode:'walk', min:12 })` and `legs[2]` `toMatchObject({ mode:'walk', min:15 })`.
    - `inicios` is `[560, 602, 677]` and `end` is `'12:05'`.
    - `walkKm` `toBeCloseTo(2.735, 2)` and `ativoMin` is `totalMin - 60`.
  - **`modo escolhido até a atividade`**: the same day with the lunch `mode: 'car'` gives `legs[1]` `{ mode:'car', min:10 }`.
  - **`volta ao hotel sai da atividade com posição`**: `[TS 30, jantar local K 75]`, back true.
    - `legs[1]` `{ mode:'subway', min:27 }`, and `backLeg` `{ mode:'subway', min:25 }`.
    - `end` is `'11:57'`.
  - **`local sem posição não desloca`**: `onde:'local'` with no `pos` gives `legs[k]` `{ km:0, min:0, mode:null }`.
  - **`trechosReais passa pela atividade`**: the first scenario's names are `[[H,'Times Square','walk'],['Times Square','Almoço','walk'],['Almoço','Rockefeller Center','walk'],['Rockefeller Center',H,'subway']]`.
- [ ] **Step 2:** Run `npx vitest run tests/unit/calculos.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the `temPosicao` branch in `percorrer`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS, including the regression guard.
- [ ] **Step 5: Commit** `feat: cálculo do dia com atividade em endereço`. Ticks: none yet.

### Task 3: Address lookup (Nominatim)

**Files:**
- Create: `src/lib/geocodificar.js`
- Modify: `tests/e2e/helpers.js` (`redeLocal`: route `^https://nominatim\.openstreetmap\.org/` → `[]` JSON)
- Test: create `tests/unit/geocodificar.test.js` (stub `fetch` with `vi.stubGlobal`, and `localStorage` from happy-dom)

**Interfaces:**
- Consumes: `dentroDaArea` (Task 1).
- Produces:
  - `CHAVE_GEO = 'nyc2027-geo-v1'`.
  - `urlBusca(q, area) -> string`, with the parameters from Global Constraints.
  - `buscarEndereco(consultas: string[], area, { esperar = ms => new Promise(r => setTimeout(r, ms)) } = {}) -> Promise<Array<{ lat: number, lng: number, nome: string }> | null>`.
    - It tries `consultas[0]`. If that returns no in-area result and `consultas[1]` exists, it calls `await esperar(1000)` and tries `consultas[1]`.
    - Results come from `lat`/`lon`/`display_name` and are filtered with `dentroDaArea`.
    - It returns `null` on a network error or a non-200 response.
    - It caches each query's in-area results, including `[]`, and never caches `null`.

- [ ] **Step 1: Write the failing tests**
  - `monta a consulta com a área do destino`: `urlBusca('205 E Houston St', DESTINOS.nyc.area)` contains:
    - `q=205+E+Houston+St` or `%20`, so assert via `new URL(...).searchParams`;
    - `format=jsonv2`, `limit=5`, `countrycodes=us`, `bounded=1`;
    - `viewbox=-74.3,41,-73.65,40.45`.
  - `devolve resultados com nome`: the fetch returns `[{lat:'40.7224400',lon:'-73.9873270',display_name:'205, East Houston Street, Manhattan, New York, 10002, United States'}]`, giving `[{ lat:40.72244, lng:-73.987327, nome:'205, East Houston Street, …' }]`.
  - `descarta resultados fora da área`: an extra Orlando result is filtered out.
  - `sem resultado com o nome: 2ª consulta só com o endereço`:
    - The 1st fetch gives `[]` and the 2nd gives one result.
    - `fetch` is called twice, the 2nd with `q` = the address-only text.
    - `esperar` is called once with `1000`.
  - `uma linha só: uma consulta`.
  - `cache: mesma consulta não vai à rede de novo`.
  - `falha de rede ou HTTP 429 devolve null e não guarda`.
- [ ] **Step 2:** Run `npx vitest run tests/unit/geocodificar.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `geocodificar.js` (cache read and write guarded with try/catch, like `rotas.js`), and the default Nominatim route in `redeLocal`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: localizar endereço pelo OpenStreetMap`. Ticks: none yet.

### Task 4: Panel — "Num endereço", paste, Localizar, results, Chegar

**Files:**
- Modify:
  - `src/components/PainelAtividade.vue`;
  - `src/components/NesteDia.vue` ("Chegar" row);
  - `src/store.js` (`definirPosicao`, `ui.marcarNoMapa`);
  - `src/lib/links.js` (`googleMapsPos`);
  - `src/style.css`.
- Test: `tests/e2e/atividades.spec.js` (a new block, `posição`)

**Interfaces:**
- Consumes: `lerTexto`, `buscarEndereco`, `destinoDoDia`, `temPosicao`, `destinoDaParada`.
- Produces:
  - `definirPosicao(stopUid, pos, endereco?) -> boolean` in the store.
    - The area is the stop's day's. Outside it: `notify('Fora da área de Nova York (destino deste dia)')` and return `false`.
    - Otherwise it sets `atividade.pos = { lat, lng }` and `onde = 'local'`, plus `endereco` when one is given.
  - `ui.marcarNoMapa: string | null`, a stopUid, used in Task 5.
  - `googleMapsPos(pos) -> 'https://www.google.com/maps/search/?api=1&query=<lat>,<lng>'`.
  - Panel classes:
    - `.pa-endereco` (the section, shown when `onde === 'local'`);
    - `textarea[aria-label="Endereço ou link"]`;
    - the `Localizar` and `Marcar no mapa` buttons;
    - `.pa-posicao` with the text `Posição: <lat 5 decimals>, <lng 5 decimals>` and the links `Como chegar` (`comoChegarUrl(destino, mode)`) and `Ver no Google Maps`;
    - `.pa-aviso` (`role="status"`);
    - `ul.pa-resultados` with one `button` per result and the credit `© OpenStreetMap`.
  - `Localizar` reads `lerTexto(texto)`:
    - `pos`: `definirPosicao`;
    - `link-curto`: the warning;
    - `endereco`: save `atividade.endereco`, then `buscarEndereco(consultas, area)`. `null` gives the network message, `[]` the not-found message, and a list renders it.
    - Picking a result calls `definirPosicao` and clears the list.
    - The button is disabled while searching or offline (`useOnline`).
  - In `NesteDia`, the "Chegar" row shows the mode `<select>` for places **and** for `temPosicao`. A hotel activity shows the text only; `aqui` hides the row.

- [ ] **Step 1: Write the failing e2e tests** (both projects unless noted). Use the plan fixture with lunch appended to 17/05 (it starts 13:00 after Top of the Rock).
  - `colar coordenadas grava a posição`:
    - Choose `Num endereço`, fill `Endereço ou link` with `40.7536, -73.9832`, click `Localizar`.
    - `.pa-posicao` shows `Posição: 40.75360, -73.98320`.
    - `planoSalvo().days[1].stops[4].atividade` `toMatchObject({ onde:'local', pos:{ lat:40.7536, lng:-73.9832 } })`.
    - On PC, the timeline has one more `.leg`.
  - `coordenadas fora da área são recusadas`: `28.5383, -81.3792` shows the toast `Fora da área de Nova York (destino deste dia)`, and there is no `pos` in the saved plan.
  - `link curto avisa`: `https://maps.app.goo.gl/AbCdEf` makes `.pa-aviso` show the short-link message.
  - `localizar endereço e escolher o resultado`:
    - `page.route` on Nominatim returns the Houston St result plus an Orlando one.
    - Fill the shared text (name, address, short link) and click `Localizar`.
    - `.pa-resultados button` count is 1, and the list shows `© OpenStreetMap`.
    - Click the result. The saved `pos` is `{ lat:40.72244, lng:-73.987327 }`, and `endereco` is the joined text.
  - `nada encontrado avisa`: the route returns `[]` for every query. `.pa-aviso` shows `Nenhum lugar encontrado em Nova York` and no `pos` is saved.
  - `sem internet: Localizar desativado` (PC): after `page.context().setOffline(true)`, `Localizar` is disabled and `.pa-aviso` shows `Sem internet: cole coordenadas ou marque no mapa`.
  - `Como chegar e Ver no Google Maps` (PC):
    - `Como chegar` `href` matches `/destination=40\.7536,-73\.9832/`.
    - `Ver no Google Maps` `href` matches `/query=40\.7536,-73\.9832/`.
- [ ] **Step 2:** Run `npm run build && npx playwright test tests/e2e/atividades.spec.js -g posição`. Expected: FAIL.
- [ ] **Step 3: Implement** as described in Interfaces. The address textarea is 16 px and every new control is ≥ 44 px on mobile; extend the panel's 44 px e2e to `onde: 'local'` with a position.
- [ ] **Step 4:** Run `npm test && npm run test:e2e`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: endereço da atividade no painel (colar, localizar)`. Ticks:
  - "Colar link do Google Maps ou coordenadas e extrair lat/lng";
  - "Validar coordenadas (faixa de NY) e nunca inventar posição".

### Task 5: Map — activity pins and "Marcar no mapa"

**Files:**
- Create: `src/lib/pinoAtividade.js`
- Modify: `src/components/Mapa.vue`, `src/components/PainelAtividade.vue` (the button wiring), `src/style.css`
- Test: `tests/e2e/atividades.spec.js`

**Interfaces:**
- Consumes: `temPosicao`, `definirPosicao`, `ui.marcarNoMapa`, `ICONE_ATIVIDADE`.
- Produces:
  - `iconeAtividade(tipo, cor, tamanho) -> L.DivIcon`. Its `html` is an `HTMLElement` `div.pin-atividade` with the lucide component rendered into it through Vue `render(h(...), el)`.
  - `tooltipTexto(linhas: string[]) -> HTMLElement`: one line per entry, using `textContent`.
  - In `Mapa.vue`:
    - each `temPosicao` stop gets a marker with `iconeAtividade`;
    - its tooltip is `tooltipTexto([`${date} · ${titulo}`, times[k]])`;
    - a click calls `abrirFicha(null, uid)`;
    - the position is added to the bounds.
  - `Marcar no mapa`:
    - Sets `ui.marcarNoMapa = uid`; on mobile it also sets `ui.folha = 'recolhida'`.
    - `Mapa.vue` shows `.faixa-marcar` with `Toque no mapa onde fica` and a `Cancelar` button, and puts class `marcando` on the map (crosshair cursor).
    - A map `click` calls `definirPosicao(uid, e.latlng)`. On `true`: `ui.marcarNoMapa = null`, plus `ui.folha = 'meio'` on mobile. On `false` the mode stays on.

- [ ] **Step 1: Write the failing e2e tests**
  - `pino próprio para atividade com posição` (PC). 17/05 with lunch `onde:'local'` at B, inserted at index 2:
    - `.pin` texts are `['1','2','3','4']`;
    - `.pin-atividade` count is 1, and it contains an `svg`;
    - `.leaflet-overlay-pane path` count is 6;
    - clicking `.pin-atividade` shows `.painel-atividade`.
  - `tooltip mostra o título como texto` (PC):
    - Set the title to `<img src=x onerror="window.__xss=1">`, then hover `.pin-atividade`.
    - `.leaflet-tooltip` contains that literal text.
    - `window.__xss` is `undefined`, and there is no `img` inside `.leaflet-tooltip`.
  - `marcar no mapa grava a posição` (both projects):
    - Open the lunch panel and choose `Num endereço`, then `Marcar no mapa`.
    - `.faixa-marcar` is visible. Click the map center (`.leaflet-container` box center).
    - `.faixa-marcar` count is 0, and the saved `pos` is a number pair inside the area.
    - On mobile the panel is shown again afterwards.
  - `cancelar a marcação`: `Cancelar` hides `.faixa-marcar` and saves no `pos`.
- [ ] **Step 2:** Build and run the spec. Expected: FAIL.
- [ ] **Step 3: Implement** as described in Interfaces. The faixa and its `Cancelar` button are ≥ 44 px on mobile.
- [ ] **Step 4:** Run `npm test && npm run test:e2e`. Expected: PASS, with `mapa.spec.js` unchanged.
- [ ] **Step 5: Commit** `feat: pino da atividade e marcar no mapa`. Ticks:
  - "Pino próprio e trechos reais quando houver posição";
  - "Atividade sem posição continua sem pino; com posição calcula km e tempo reais".

### Task 6: Print, printed map, Agora, docs

**Files:**
- Modify:
  - `src/components/ImpressaoPlano.vue`;
  - `src/components/MapaImpressao.vue`;
  - `README.md`;
  - `src/sync/index.js` (the contract comment: `stops: [{ uid, id?, atividade?: { tipo, titulo, onde, pos?, endereco? }, dur, note, mode, fixo? }]`).
- Test: `tests/e2e/atividades.spec.js`

**Interfaces:**
- Consumes: `temPosicao`, `iconeAtividade`, `destinoDaParada`.
- Produces:
  - The print line adds `· <endereco>` when `endereco` exists.
  - The printed map has the activity pin.
  - The Agora card needs no code (`destinoDaParada` already covers it). Verify it with a test.

- [ ] **Step 1: Write the failing e2e tests**
  - `impressão mostra o endereço`: the lunch has `endereco: '205 E Houston St, New York'`; `.imp-dia` nth(1) contains it.
  - `mapa impresso com pino da atividade` (PC, same flow as the existing printed-map test): `.imp-mapa .pin-atividade` count is 1, and the `.pin` texts are `['1','2','3','4']`.
  - `Agora: Como chegar até a atividade com posição`: at `?hoje=2027-05-17&hora=10:30` with lunch at B at index 2, the `.cartao-agora` link `href` matches `/destination=40\.7536,-73\.9832/`.
- [ ] **Step 2:** Build and run the spec. Expected: the first two FAIL. The Agora one may already pass; ledger it as a guard.
- [ ] **Step 3: Implement.** README: one line under "Atividades próprias" about "Num endereço" (colar, localizar pelo OpenStreetMap, marcar no mapa). Add `geocodificar` and `destinos` to the `lib/` line.
- [ ] **Step 4:** Run `npm test && npm run test:e2e && npm run check:bundle`. Expected: PASS and ≤ 200 KB.
- [ ] **Step 5: Commit** `feat: endereço na impressão e no mapa impresso` with the body `Closes #6`. Then tick the #38 item "Comentário do contrato de sincronização…".

### Task 7: Final review and finish

- [ ] **Step 1:** Do a whole-branch review by one fresh reviewer, with the spec, the plan, this Review Focus and the ledger rulings.
- [ ] **Step 2:** Fix Critical/Important findings with RED→GREEN tests and a full suite. Minor ones go to #38.
- [ ] **Step 3:** Update the "Estado" in #6: `Pronto: código no GitHub na branch atividade-posicao (sem publicar) e na main local. Fecha quando a main for publicada.`
- [ ] **Step 4:** Run `superpowers:finishing-a-development-branch`, recommending the agreed flow:
  - push the branch, then check `gh run list` shows no new run;
  - fast-forward the local `main`;
  - delete the local branch;
  - no push of `main`.

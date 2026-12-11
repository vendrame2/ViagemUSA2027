# Atividades próprias e horário fixo — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A day can hold activities that are not catalog places (meals, rest, check-in, flight…) in the same sequence as the places, and any stop can have a fixed time that the schedule never moves silently.

**Architecture:**
- **Pure logic:**
  - A new `src/lib/atividades.js` holds the types table, validation, names, numbering and destinations.
  - `src/lib/calculos.js` tracks the real position (hotel, place, or "where you are"), applies fixed times, and exposes the real legs for the maps.
  - `src/lib/progresso.js` applies fixed times in Agora mode.
- **Store:** an activity is a stop without `id`, so drag, reorder, trash, move, Feito, copies and Desfazer keep working. Only the places that assume "every stop is a catalog place" change.
- **UI:**
  - `Dia.vue` gets the icon, the "no hotel" mark, the wait/delay chips and "+ atividade";
  - a new `EscolherAtividade.vue` modal picks the type;
  - a new `PainelAtividade.vue` reuses `NesteDia.vue`, which gains the "Horário fixo" field;
  - maps, print and the Agora card read the real legs and the stop names.

**Tech Stack:** Vue 3.5, Vite 8, lucide-vue-next, vuedraggable, Leaflet, Vitest (happy-dom), Playwright (`pc` and `celular`).

**Spec:** `docs/superpowers/specs/2026-12-10-atividades-design.md` (includes the 82c0ff5 decision: real time in the header, active time for effort).

**Issue:** #5. Index: #26.

## Global Constraints

- Static app on GitHub Pages: localStorage key `nyc2027-plan-v1`, JSON `version: 1`. The new fields are optional.
  - `stop.atividade = { tipo, titulo, onde }`, and an activity has **no `id`**.
  - `stop.fixo = "HH:MM"` on any stop. It must be valid `00–23:00–59`; `/^\d{2}:\d{2}$/` alone is not enough.
- **Types, in this order** (key · label · default min · where):
  - `cafe` Café da manhã 45 aqui
  - `almoco` Almoço 60 aqui
  - `jantar` Jantar 75 aqui
  - `lanche` Lanche 20 aqui
  - `descanso` Descanso 60 hotel
  - `livre` Tempo livre 60 aqui
  - `hotel` Volta ao hotel 15 hotel
  - `checkin` Check-in 30 hotel
  - `checkout` Check-out 30 hotel
  - `transfer` Transfer 45 aqui
  - `aeroporto` Aeroporto 120 aqui
  - `voo` Voo 0 aqui
  - `encontro` Encontro 30 aqui
  - `compras` Compras 60 aqui
  - `evento` Evento 90 aqui
- **Normalization:**
  - The title is trimmed and must be 1–60 characters. Otherwise (empty, too long, not a string) it becomes the type label; it is never truncated.
  - An unknown type is dropped.
  - An invalid `onde` becomes the type's default.
  - An invalid `fixo` is removed.
  - A stop with a valid catalog `id` is a place, and any `atividade` on it is removed.
- **Numbers** count only catalog places (1, 2, 3…) and match the map pins. Activities show their type icon.
- **No fake pin or line:**
  - `aqui` = 0 km, 0 min, no line.
  - `hotel` = a real leg to the hotel (automatic mode), or 0 if already at the hotel.
  - The OSRM walking route is requested only for real pairs.
- **Fixed time:**
  - Arriving early: the stop starts at the fixed time and the timeline shows `espera N min` (neutral tone).
  - Arriving late: the stop starts at the real arrival and the timeline shows `atraso N min` in `--pes-*`; the rest of the day follows the real time.
  - A fixed time never changes by itself, and this holds in Agora mode too.
- **Time and effort:**
  - The header and print show the real time (`totalMin`, with activities and waits).
  - The effort score uses `ativoMin` = total − activity durations − waits.
  - Activities add no effort points and no walking km.
- **UI copy:**
  - `+ atividade`, `Adicionar atividade`, `no hotel`, `espera N min`, `atraso N min`;
  - `Horário fixo`, `Tirar horário fixo`, `Onde você estiver`, `No hotel`, `Título`, `Tipo`.
- Initial JS ≤ 200 KB gzip (`npm run check:bundle`). Mobile touch targets ≥ 44 px.
- Public repo: no family data in code, tests, docs or issues, and the existing effort label text stays as it is (owner decision pending). Tests use `tests/fixtures/proposta-referencia.json`.
- **Commits:** list paths explicitly (never `git add -A` or `.`). The untracked `src/data/locais-detalhes.json` never goes in.

## Review Focus

1. **A day with only activities** (e.g. Check-out on the empty 21/05): there are no `.pin`s, no lines, and no `[Vue warn]` (`ICONE_MODO[null]`). The effort label is `leve`. Tests: Task 2 unit `só atividades: sem trechos e leve`, and Task 6 e2e `dia só com atividade: sem pino nem linha`.
2. **A `hotel` activity first, or last with `back`:**
   - First: it has no leg.
   - Last: there is no 0-min "volta ao hotel" row or line.
   - Tests: Task 2 unit `hotel logo no início não desloca` and `volta ao hotel depois de atividade no hotel fica em 0`.
3. **A fixed time before `day.start`, and a delay carrying on to later stops:** the delay shows, and the next stops follow the real time. Test: Task 2 unit `fixo antes da chegada: atraso e o resto segue da hora real`.
4. **Old or malformed JSON:**
   - unknown type;
   - `id` and `atividade` on the same stop;
   - title over 60 characters;
   - `fixo` set to `25:99`.
   - Expected: the plan opens normalized and nothing crashes. Tests: Task 1 unit cases in `plano.test.js` and `atividades.test.js`.
5. **Removing the activity whose panel is open, and an activity as próxima in Agora mode:**
   - Removing closes the panel.
   - "Como chegar" is hidden for `aqui` and goes to the hotel for `hotel`.
   - Tests: Task 5 e2e `tirar a atividade aberta fecha o painel`, and Task 6 e2e `Agora: próxima é atividade`.

## Issue tracking (applies to every task)

- **Before Task 1:** set the "📦 Estado" line in #5 to `Em andamento: plano aprovado (docs/superpowers/plans/2026-12-11-atividades.md).`. Keep `status: 🚧 em andamento`.
- **After each task's commit:** tick the #5 checkboxes that task completes, using the "Ticks" line in each task.
  - Read the body with `gh issue view 5 --json body -q .body > $SCRATCH/i5.md`.
  - Replace `- [ ] <requirement>` with `- [x] <requirement>`.
  - Write it back with `gh issue edit 5 --body-file $SCRATCH/i5.md`.
- **The commit that completes the feature (Task 7)** carries `Closes #5`. The issue closes when it reaches the published `main`. #26 gets its box ticked at publish time, not at the local merge.
- **Minor review findings** go to a new issue, `Melhorias pendentes: atividades` (labels `tipo: 🧹 débito técnico`, `status: 📋 a fazer`, `área: 📅 roteiro`), linked from #26 under "Contínuo".

---

### Task 1: Data model — `src/lib/atividades.js`, normalization, proposal check, usage

**Files:**
- Create: `src/lib/atividades.js`
- Modify: `src/lib/plano.js:7-43`, `src/store.js:131-136` (usage), `src/store.js:196-214` (toasts)
- Test: create `tests/unit/atividades.test.js`; modify `tests/unit/plano.test.js` and `tests/unit/versoes.test.js`

**Interfaces:**
- Produces (from `src/lib/atividades.js`):
  - `TIPOS_ATIVIDADE: Array<{ k, rotulo, dur, onde }>`, in the Global Constraints order. `TIPO: Record<k, entry>`. `TITULO_MAX = 60`.
  - `ehAtividade(s) -> boolean`: `!!s?.atividade && !s.id`.
  - `criarAtividade(tipo) -> stop | null`. It returns `{ uid: uid(), atividade: { tipo, titulo: rotulo, onde }, dur, note: '', mode: 'auto' }` with no `id`, or `null` for an unknown type. `uid` comes from `../data/proposta.js`.
  - `normalizarAtividade(a) -> { tipo, titulo, onde } | null`, following the Global Constraints rules.
  - `fixoValido(v) -> boolean`, matching `/^([01]\d|2[0-3]):[0-5]\d$/`.
  - `nomeDaParada(s, byId) -> string`: the activity title, or else `byId[s.id]?.name ?? ''`.
  - `numerosDoDia(stops) -> (number|null)[]`: 1, 2, 3… for places and `null` for activities.
  - `destinoDaParada(s, byId) -> { name, lat, lng } | null`: the catalog place, `HOTEL` for `onde: 'hotel'`, or `null` for `aqui`.

- [ ] **Step 1: Write the failing tests**
  - `atividades.test.js`:
    - `tipos seguem a tabela da spec`: `TIPOS_ATIVIDADE.map(t => [t.k, t.dur, t.onde])` equals the 15 rows.
    - `criarAtividade usa os padrões do tipo`: for `'descanso'`, `toMatchObject({ atividade: { tipo: 'descanso', titulo: 'Descanso', onde: 'hotel' }, dur: 60, note: '', mode: 'auto' })`, there is no `id` key, and `criarAtividade('xyz')` is `null`.
    - `normalizarAtividade`:
      - `{ tipo: 'almoco', titulo: '  Deli  ', onde: 'aqui' }` gives the title `'Deli'`.
      - A title of `''`, `'x'.repeat(61)` or `42` becomes `'Almoço'`.
      - `onde: 'praia'` becomes `'aqui'`.
      - `tipo: 'xyz'` and `null` give `null`.
    - `fixoValido`:
      - true for `'00:00'`, `'09:05'`, `'23:59'`;
      - false for `'9:00'`, `'24:00'`, `'12:60'`, `'25:99'`, `''`, `undefined`, `930`.
    - `nome, números e destino`: the stops `[NYC-01-01, almoço, NYC-01-02]` give `numerosDoDia` → `[1, null, 2]`.
      - `nomeDaParada` gives `'Times Square'` and `'Almoço'`.
      - `destinoDaParada` gives `null` for `aqui`, `HOTEL` for `onde: 'hotel'`, and the catalog item for a place.
  - `plano.test.js`:
    - `mantém atividade válida e descarta tipo desconhecido`.
    - `id do catálogo vence: atividade some da parada`.
    - `atividade sem dur recebe a do tipo` (almoco → 60).
    - `fixo inválido some e válido fica, em local e atividade`, using `'25:99'` and `'10:30'`.
    - `fixo ou título de atividade tiram o plano da proposta`: `ehProposta` is false after setting `fixo` on a copy of `proposal()`.
  - `versoes.test.js`: `atividades contam em Paradas`. One place plus one activity gives `paradas: 2`.
- [ ] **Step 2:** Run `npx vitest run tests/unit/atividades.test.js tests/unit/plano.test.js tests/unit/versoes.test.js`. Expected: FAIL (module missing, activities dropped).
- [ ] **Step 3: Implement**
  - Write `src/lib/atividades.js`.
  - In `normalizarPlano`, a stop is:
    - a place if `byId[s.id]` (delete `atividade`);
    - else an activity if `normalizarAtividade(s.atividade)` is non-null (delete `id`; `dur ?? TIPO[tipo].dur`);
    - else dropped.
  - In both cases, delete `fixo` unless `fixoValido`.
  - Change the `ehProposta` stop signature to `[s.id ?? '', s.atividade ? [s.atividade.tipo, s.atividade.titulo, s.atividade.onde] : '', s.dur, s.note || '', s.mode || 'auto', s.fixo || '']`.
  - In the store, `usage` skips stops without `id`, so the header's "agendados" count is not off by one.
  - The `moveStop` and `tirarParada` toasts use `nomeDaParada(s, byId)`; today `byId[s.id].name` crashes for an activity.
- [ ] **Step 4:** Run `npm test`. Expected: all pass, 91 existing plus the new ones.
- [ ] **Step 5: Commit** `feat: modelo das atividades e horário fixo no plano` (explicit paths). Ticks: "Atividade = parada sem `id`…" and "Normalização mantém atividades válidas…".

### Task 2: Day calculation — positions, fixed time, active time, real legs

**Files:**
- Modify: `src/lib/calculos.js:35-65`
- Test: create `tests/unit/calculos.test.js`

**Interfaces:**
- Consumes: `ehAtividade` and `fixoValido` from Task 1.
- Produces:
  - `dayStats(d, byId)` keeps every current field and adds `esperas: number[]`, `atrasos: number[]` and `ativoMin: number`.
    - A leg with no movement (`aqui`, or hotel→hotel) is `{ km: 0, min: 0, mode: null }`.
    - With `back`, if the last position is already the hotel, `backLeg = { km: 0, min: 0, mode: null }`.
  - `aplicarFixo(chegada: number, fixo?: string) -> { ini, espera, atraso }`. An invalid or missing `fixo` gives `{ ini: chegada, espera: 0, atraso: 0 }`. Never call `toMin(undefined)`, which returns 09:00.
  - `trechosReais(d, st, byId) -> Array<{ a: {lat, lng, name}, b: {lat, lng, name}, leg }>`. These are the real movements in order, the return leg included, skipping `mode: null`.

Reference legs from the hotel, start 09:00 = 540:
- H→Times Square (TS) walk 20 min, 1.164 km;
- TS→Rockefeller (RO) walk 13 min, 0.751 km;
- RO→H subway 18 min;
- H→RO subway 18 min;
- TS→H walk 20 min.

- [ ] **Step 1: Write the failing tests**
  - **Regression guard:** copy the current `dayStats` (`calculos.js:36-65`) into the test as `dayStatsAntigo`. For every day of `proposta-referencia.json`, `plano-exemplo.json` and `proposal()`, the new result `toMatchObject` the old one, `ativoMin === totalMin`, and every value in `esperas` and `atrasos` is 0.
  - **`aqui não desloca`**: `[TS 30, almoço aqui 60, RO 30]`, back true.
    - `legs[1]` is `{ km: 0, min: 0, mode: null }` and `legs[2]` `toMatchObject({ mode: 'walk', min: 13 })`.
    - `inicios` is `[560, 590, 663]` and `fins` is `[590, 650, 693]`.
    - `end` is `'11:51'`, `totalMin` 171, `ativoMin` 111, and `walkKm` `toBeCloseTo(1.915, 2)`.
  - **`hotel: trecho real e a próxima sai do hotel`**: `[TS 30, descanso hotel 60, RO 30]`, back true.
    - `legs[1]` is `{ mode: 'walk', min: 20 }` and `legs[2]` is `{ mode: 'subway', min: 18 }`.
    - `inicios` is `[560, 610, 688]` and `end` is `'12:16'`.
  - **`hotel logo no início não desloca`**: `[checkout 30, TS 30]`, back false. `legs[0].mode` is `null`, `inicios` is `[540, 590]` and `end` is `'10:20'`.
  - **`volta ao hotel depois de atividade no hotel fica em 0`**: `[TS 30, hotel 15]`, back true. `backLeg` is `{ km: 0, min: 0, mode: null }` and `end` is `'10:25'`.
  - **`fixo depois da chegada: espera`**: `[TS 30 fixo '10:00']`.
    - `inicios` is `[600]`, `esperas` `[40]`, `atrasos` `[0]` and `times` `['10:00–10:30']`.
    - `end` is `'10:50'`, `totalMin` 110 and `ativoMin` 70.
  - **`fixo antes da chegada: atraso e o resto segue da hora real`**: `[TS 30, RO 30 fixo '09:30', almoço aqui 60]`.
    - `atrasos` is `[0, 33, 0]`, `inicios` `[560, 603, 633]` and `fins[2]` 693.
    - Also `[TS 30 fixo '08:00']` (before `start`) gives `atrasos` `[80]`.
  - **`fixo exato e fixo inválido`**: `'09:20'` gives a wait and delay of 0 with `inicios` `[560]`. `'9:00'` is ignored, also giving `[560]`.
  - **`esforço usa só o tempo ativo`**:
    - `[TS 30, descanso aqui 480]`, back true, gives `totalMin` 550 and `level.label` `'leve'`.
    - `[TS 510]` gives `totalMin` 550 and `'moderado'`.
  - **`só atividades: sem trechos e leve`**: `[almoço aqui 60]`, back true, gives `walkKm` 0, `backLeg.mode` `null`, `level.label` `'leve'` and `trechosReais` `[]`.
  - **`trechosReais liga só posições reais`**: compare `.map(t => [t.a.name, t.b.name, t.leg.mode])`.
    - The `aqui` case gives `[[H, 'Times Square', 'walk'], ['Times Square', 'Rockefeller Center', 'walk'], ['Rockefeller Center', H, 'subway']]`, where `H = HOTEL.name`.
    - The hotel case gives 4 legs, and the "hotel logo no início" case gives 1.
- [ ] **Step 2:** Run `npx vitest run tests/unit/calculos.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** in `calculos.js`.
  - Keep `pos` (starting at `HOTEL`).
    - A place: `leg(pos, place, s.mode)`, add its effort, then `pos = place`.
    - `aqui`: the no-movement leg.
    - `hotel`: if `pos === HOTEL`, the no-movement leg; otherwise `leg(pos, HOTEL, 'auto')`, then `pos = HOTEL`.
  - The start of each stop is `aplicarFixo(t + l.min, s.fixo)`.
  - Score: `eff + walkKm * 1.5 + (ativoMin > 540 ? 2 : 0)`.
- [ ] **Step 4:** Run `npm test`. Expected: all pass, including `progresso.test.js` unchanged.
- [ ] **Step 5: Commit** `feat: cálculo do dia com atividades, horário fixo e tempo ativo`. Ticks: "Cabeçalho do dia com tempo real; esforço usa só o tempo ativo…".

### Task 3: Agora mode respects the fixed time

**Files:**
- Modify: `src/lib/progresso.js:9-44`
- Test: `tests/unit/progresso.test.js`

**Interfaces:**
- Consumes: `aplicarFixo`, plus `st.esperas` and `st.atrasos` (Task 2).
- Produces: each `paradas[i]` also carries `espera` and `atraso`. They start as `st.esperas[i]` and `st.atrasos[i]` and are recomputed for stops after a Feito.

Test day: `[TS 30, RO 30 fixo '10:30', almoço aqui 60 fixo '12:00']`, start 09:00, back true. The plan is TS 560–590, RO 630–660 (wait 27), lunch 720–780 (wait 60), and back 798.

- [ ] **Step 1: Write the failing tests**
  - `Feito cedo: a próxima espera o horário fixo`: with `feitos {u0: '09:40'}` and now 580:
    - `atual` is 1;
    - `paradas[1]` `toMatchObject({ ini: 630, fim: 660, espera: 37, atraso: 0 })`;
    - `paradas[2]` `toMatchObject({ ini: 720, espera: 60 })`;
    - `voltaAjustada` is 798.
  - `Feito tarde: atraso no horário fixo`: with `{u0: '10:25'}` and now 625:
    - `paradas[1]` `toMatchObject({ ini: 638, fim: 668, atraso: 8, espera: 0 })`;
    - `paradas[2]` `toMatchObject({ ini: 720, espera: 52 })`.
- [ ] **Step 2:** Run `npx vitest run tests/unit/progresso.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.** Pass the arrival through `aplicarFixo(chegada, day.stops[i].fixo)` for the current stop, which keeps `fim = max(ini + dur, agora)`, and for each following unmarked stop.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: modo Agora respeita o horário fixo`. Ticks: none yet. The fixed-time box waits for the UI in Task 5.

### Task 4: Timeline, "+ atividade", type chooser

**Files:**
- Modify:
  - `src/lib/icones.js`: `ICONE_ATIVIDADE`.
  - `src/store.js`: `ui.atividadePara` and `addAtividade`.
  - `src/components/Dia.vue`.
  - `src/components/Roteiro.vue:26-31`.
  - `src/App.vue`.
  - `src/style.css`.
  - `tests/e2e/helpers.js`: move `arrastar` there from `dias.spec.js`.
- Create: `src/components/EscolherAtividade.vue`
- Test: create `tests/e2e/atividades.spec.js`

**Interfaces:**
- Consumes: `criarAtividade`, `nomeDaParada`, `numerosDoDia`, `ehAtividade` (Task 1); `st.legs[k].mode === null`, `st.esperas` and `st.atrasos` (Task 2); `progresso.paradas[k].espera` and `.atraso` (Task 3).
- Produces:
  - `ICONE_ATIVIDADE`:
    - cafe `Coffee`, almoco `Utensils`, jantar `UtensilsCrossed`, lanche `Cookie`, descanso `Sofa`;
    - livre `Sun`, hotel `BedDouble`, checkin `LogIn`, checkout `LogOut`, transfer `Bus`;
    - aeroporto `PlaneTakeoff`, voo `Plane`, encontro `Users`, compras `ShoppingBag`, evento `Ticket`.
  - `ui.atividadePara: number | null`.
  - `addAtividade(dayIdx, tipo)` pushes the stop to the end, sets `ui.active = dayIdx`, and calls `notify(`${titulo} → ${date}`)`.
  - An activity opens with `abrirFicha(null, uid)`.
  - Classes:
    - `.mais-atividade` (the button);
    - `.chip-tipo` (one per type in the modal);
    - `.num-atividade` (the icon in the place of the number);
    - `.selo-hotel` ("no hotel");
    - `.chip-espera` (neutral, the same tokens as `.leg`);
    - `.fixo-atraso` (`--pes-bg`/`--pes-tx`).

- [ ] **Step 1: Write the failing e2e tests** in `atividades.spec.js` (projects `pc` and `celular`).
  - Add a local helper `diaNaTela(page, isMobile, i)`:
    - PC: `.day` nth(i).
    - Mobile: tap `.seletor-dia button` nth(i + 1), then `.folha .day`.
  - `adicionar almoço: entra no fim, com ícone e sem número` (day 17/05):
    - Click `+ atividade`, then the `Almoço` chip in the modal.
    - There are 5 `.stop`s, and the last `.t` is `Almoço`.
    - `.num` texts are `['1','2','3','4','']` and `.pin` count is 4.
    - On PC, the header's "agendados" text is unchanged.
    - After a reload there are still 5 stops.
  - `arrastar a atividade para o meio do dia` (PC): use `arrastar` to drag the last stop onto the 2nd. The non-empty `.num` texts are still `['1','2','3','4']`, and the last one is no longer `''`.
  - `chips de tipo com 44 px` (mobile): every `.chip-tipo` and `.folha .mais-atividade` is at least 44×44.
- [ ] **Step 2:** Run `npx playwright test tests/e2e/atividades.spec.js` (after `npm run build`). Expected: FAIL.
- [ ] **Step 3: Implement**
  - In `Dia.vue`:
    - Show the leg row only if `st.legs[k].mode`.
    - The `.num` shows `numerosDoDia[k]`, or `ICONE_ATIVIDADE[tipo]` for an activity, or the Check when done.
    - The title comes from `nomeDaParada`.
    - Show `.selo-hotel` when `onde === 'hotel'`, and `Marcas` only for places.
    - Next to the time, show a `Lock` icon with `aria-label="horário fixo HH:MM"` when the stop has `fixo`.
    - Show the wait and delay chips from `progresso.paradas[k]` in Agora mode, or from `st` otherwise.
    - The click and duration link call `abrirFicha(element.id ?? null, element.uid…)`.
    - The return-to-hotel row also needs `st.backLeg.mode`.
    - Put `.mais-atividade` after it.
  - `EscolherAtividade.vue` copies the `EscolherDia.vue` pattern, with the title `Adicionar atividade · {date}`.
  - The `Roteiro.vue` back label is `${date} · parada ${n} de ${total of places}` for a place, or `${date} · ${titulo}` for an activity.
- [ ] **Step 4:** Run `npm test && npm run test:e2e`. Expected: PASS, with `dias.spec.js` still green after the `arrastar` move.
- [ ] **Step 5: Commit** `feat: atividades na linha do tempo e escolha do tipo`. Ticks: "\"+ atividade\" no fim de cada dia…" and "Linha do tempo: ícone do tipo; números só para locais…".

### Task 5: Activity panel and fixed time in "Neste dia"

**Files:**
- Create: `src/components/PainelAtividade.vue`
- Modify: `src/components/Ficha.vue` (branch), `src/components/NesteDia.vue`, `src/style.css`
- Test: `tests/e2e/atividades.spec.js`; `tests/e2e/revisao.spec.js:64-66` (add `.neste-dia input[type=time]` and the panel radios to the targets)

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces:
  - `Ficha.vue` renders `<PainelAtividade :stop-uid :embutida>` when the open stop is an activity, and the place card otherwise. Its three mount points (`Mapa.vue`, `Roteiro.vue`, App's mobile overlay) stay unchanged.
  - `PainelAtividade.vue` is an `aside.ficha.painel-atividade` with `aria-label="Atividade: {titulo}"` and a close × when it is not embedded. It holds:
    - the type icon;
    - `Título` (input, maxlength 60; empty on blur becomes the label);
    - `Tipo` (select; changing it renames the title only if the title is still the old label; it never touches `dur` or `onde`);
    - `Onde` (radio: `Onde você estiver` / `No hotel`);
    - `<NesteDia :stop-uid>`.
  - `NesteDia.vue`:
    - The Horário row adds `· espera N min` or `· atraso N min`.
    - A new `Horário fixo` row has `<input type="time" aria-label="Horário fixo">`. An empty value deletes `stop.fixo`, and a valid one sets it. A `Tirar horário fixo` button appears when `fixo` is set.
    - The "Chegar" row keeps the select only for places. An activity with a real leg shows only the text (mode · km · ~min); `aqui` hides the row.

- [ ] **Step 1: Write the failing e2e tests.** Use the plan fixture with `{ uid: 'at1', atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'aqui' }, dur: 60, note: '', mode: 'auto' }` appended to 17/05 (it starts at 13:00).
  - `painel da atividade: título, horário fixo e onde` (both projects):
    - Open the activity. `.painel-atividade` is visible.
    - Set `Título` to `Almoço no deli`. The `.stop .t` follows.
    - Set `Horário fixo` to `13:30`. The stop shows `espera 30 min`.
    - Pick `No hotel`. The stop shows `no hotel`, and `planoSalvo().days[1].stops[4]` `toMatchObject({ atividade: { titulo: 'Almoço no deli', onde: 'hotel' }, fixo: '13:30' })`.
  - `horário fixo num local: espera, atraso e tirar` (PC), on St. Patrick's (starts 10:08):
    - `10:30` shows `espera 22 min`.
    - `10:00` shows `.fixo-atraso` `atraso 8 min`.
    - `Tirar horário fixo` removes both, and `stops[1].fixo` is `undefined`.
  - `mover a atividade e tirar com Desfazer` (PC):
    - "Mover para outro dia…" → 16/05: the toast is `Almoço → 16/05 dom`, and day 0 has it.
    - `.tirar`, then `Desfazer`: it is back.
  - `tirar a atividade aberta fecha o painel`: in the panel, `Tirar do dia` leaves `.painel-atividade` with count 0.
- [ ] **Step 2:** Build and run the spec. Expected: FAIL.
- [ ] **Step 3: Implement** as described in Interfaces.
- [ ] **Step 4:** Run `npm test && npm run test:e2e`. Expected: PASS, including `revisao.spec.js` (44 px and contrast).
- [ ] **Step 5: Commit** `feat: painel da atividade e horário fixo na ficha`. Ticks: "Painel da atividade…" and "Horário fixo (`fixo: \"HH:MM\"`) em qualquer parada…".

### Task 6: Map, printed map, print list, Agora card

**Files:**
- Modify: `src/components/Mapa.vue:69-98`, `src/components/MapaImpressao.vue:20-37`, `src/components/ImpressaoPlano.vue`, `src/components/CartaoAgora.vue`, `src/style.css` (`.imp-paradas`, `.imp-num`)
- Test: `tests/e2e/atividades.spec.js`

**Interfaces:**
- Consumes: `trechosReais`, `numerosDoDia`, `nomeDaParada`, `destinoDaParada` and `ICONE_ATIVIDADE`.
- Produces:
  - The maps draw lines only from `trechosReais`. Pins exist only for places, numbered by `numerosDoDia`, with the tooltip `${date} · ${n}. ${name}<br>${times[k]}`. The bounds are the hotel plus the places.
  - The print list becomes `<ul class="imp-paradas">` with an explicit `.imp-num` (a number, or the type icon). An `<ol>` would number activities too.
    - The leg line shows only for real legs.
    - The name comes from `nomeDaParada`.
    - Add `· no hotel`, `· espera N min` or `· atraso N min`, and `(horário fixo HH:MM)` where they apply.
  - Agora card:
    - Names come from `nomeDaParada`.
    - The km and mode meta appear only for a real leg.
    - "Como chegar" uses `destinoDaParada(proxima)` and is hidden when that is `null`.

- [ ] **Step 1: Write the failing e2e tests**
  - `mapa liga só posições reais` (PC): set day 17/05 to `[Rockefeller, almoço aqui, St. Patrick's, descanso hotel, FAO, Top of the Rock]` and view it. `.pin` texts are `['1','2','3','4']` and `.leaflet-overlay-pane path` count is 6.
  - `dia só com atividade: sem pino nem linha` (PC): add `Check-out` to 21/05 and view it. There are 0 `.pin`s and 0 paths, and the console fixture catches no `[Vue warn]`.
  - `impressão mostra a atividade e numera só os locais`: with lunch appended to 17/05, under print media `.imp-dia` nth(1) contains `Almoço`, and the non-icon `.imp-num` texts are `['1','2','3','4']`.
  - `Agora: próxima é atividade` (`?hoje=2027-05-17&hora=10:30`), with lunch inserted at index 2:
    - With `aqui`, `.cartao-agora` contains `Almoço` and the `Como chegar` link count is 0.
    - With `hotel`, the link `href` contains `destination=40.7527,-73.9935`.
- [ ] **Step 2:** Build and run the spec. Expected: FAIL.
- [ ] **Step 3: Implement** as described in Interfaces.
- [ ] **Step 4:** Run `npm test && npm run test:e2e`. Expected: PASS, with `mapa.spec.js` and `impressao.spec.js` unchanged and green.
- [ ] **Step 5: Commit** `feat: mapas, impressão e modo Agora com atividades`. Ticks:
  - "\"Onde você estiver\": sem deslocamento nem linha no mapa…";
  - "Impressão, modo Agora e avisos mostram as atividades pelo título";
  - "JSON v1 antigo continua abrindo; atividade sem posição nunca gera pino ou linha".

### Task 7: Final verification, review and issue

- [ ] **Step 1:** Run `npm test`, `npm run test:e2e` and `npm run check:bundle`. Expected: all green, and JS ≤ 200 KB gzip (report the number).
- [ ] **Step 2:** Do a manual pass on `http://127.0.0.1:5173/ViagemUSA2027/`, at PC and phone widths:
  - add each type;
  - drag;
  - set a fixed time early and late;
  - export, then import the same file. The comparison shows the same "Paradas", and the activities come back.
- [ ] **Step 3:** Get a whole-branch review by one fresh reviewer, and fix the real findings. Minor ones go to `Melhorias pendentes: atividades`.
- [ ] **Step 4:** Update the README section about the timeline, if it describes stops as only catalog places. Commit `docs: atividades no README` with the body `Closes #5`, or put `Closes #5` on the last fix commit.
- [ ] **Step 5:** Tick "Testes unitários do cálculo… e e2e…" in #5. Set its Estado line to `Pronto na main local; fecha ao publicar.`
- [ ] **Step 6:** Use `superpowers:finishing-a-development-branch`. Present the menu and recommend "juntar na main local". No push without the owner's request.

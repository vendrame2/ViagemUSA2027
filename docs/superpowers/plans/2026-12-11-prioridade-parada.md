# Prioridade da parada — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Any stop can be marked essencial, complementar or opcional. The mark shows in the timeline and in print, and print says "fim ~" on days without a return to the hotel.

**Architecture:**
- A tiny pure module, `src/lib/prioridade.js`, holds the values.
- `plano.js` normalizes the field and includes it in `ehProposta`.
- The UI lives in `NesteDia.vue` (where it is set), `Dia.vue` (selo) and `ImpressaoPlano.vue`.

**Spec:** `docs/superpowers/specs/2026-12-11-prioridade-parada-design.md`. **Issue:** #7, items 1 and 6.

## Global Constraints

- Values and labels, in this order: `essencial` Essencial, `complementar` Complementar, `opcional` Opcional. No field means unclassified, with no selo.
- Selo classes: `.selo-prio` plus `.prio-essencial`, `.prio-complementar` or `.prio-opcional`. The text is the lowercase value. On mobile, ≥ 12 px and AA contrast.
- Buttons go in the `Prioridade` row of `.neste-dia`, with `aria-pressed`. Tapping the pressed one removes the field.
- Commits list explicit paths. Finish: push the branch, fast-forward the local `main`, and never push `main`.

## Review Focus

1. **An old or imported JSON with `prioridade: 'alta'` or `prioridade: 3`:** the field is dropped and nothing breaks. Test: Task 1 `prioridade inválida some e válida fica`.
2. **The same place twice on a day:** each occurrence keeps its own mark. Test: Task 2 e2e `mesmo local duas vezes: prioridade de cada parada`.
3. **Marking a priority on the untouched proposal:** the plan stops being the proposal (import comparison and install banner). Test: Task 1 `prioridade tira o plano da proposta`.

---

### Task 1: Data

**Files:** create `src/lib/prioridade.js`; modify `src/lib/plano.js`; test in `tests/unit/plano.test.js`.

**Interfaces:**
- `PRIORIDADES = [{ k:'essencial', rotulo:'Essencial' }, { k:'complementar', rotulo:'Complementar' }, { k:'opcional', rotulo:'Opcional' }]`.
- `prioridadeValida(v) -> boolean`.
- `normalizarParada` deletes `prioridade` unless it is valid.
- The `ehProposta` signature gains `s.prioridade || ''`.

- [ ] **Step 1: Tests**
  - `prioridade inválida some e válida fica`:
    - `'alta'`, `3` and `''` are removed;
    - `'opcional'` stays, on both a place and an activity.
  - `prioridade tira o plano da proposta`.
- [ ] **Step 2:** `npx vitest run tests/unit/plano.test.js` fails.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` passes.
- [ ] **Step 5:** Commit `feat: prioridade da parada no plano`.

### Task 2: UI — Neste dia, timeline, print

**Files:**
- Modify `src/components/NesteDia.vue`, `src/components/Dia.vue`, `src/components/ImpressaoPlano.vue` and `src/style.css`.
- Test in a new file, `tests/e2e/prioridade.spec.js`.

**Interfaces:** consumes `PRIORIDADES`.

- [ ] **Step 1: e2e tests**
  - `classificar parada: selo e impressão` (both projects), on St. Patrick's (17/05, 2nd stop):
    - In the ficha, `Opcional` shows `aria-pressed="true"`, and the saved `stops[1].prioridade` is `'opcional'`.
    - On PC, the timeline stop has `.selo-prio.prio-opcional` with the text `opcional`.
    - Under print media, `.imp-dia` nth(1) contains `St. Patrick` and `· opcional`.
    - Tapping `Opcional` again removes the field.
  - `prioridade numa atividade`: the activity panel's Neste dia, `Essencial`, gives the saved `atividade` stop `prioridade: 'essencial'`.
  - `mesmo local duas vezes: prioridade de cada parada` (PC): two Times Square stops; mark only the 2nd as `Essencial`. The saved priorities are `[undefined, 'essencial']`.
  - `impressão sem volta ao hotel mostra fim`: day 16/05 with `back: false` and stops. Under print, `.imp-dia` nth(0) contains `fim ~` and not `volta ~`.
  - `alvos da prioridade com 44 px` (mobile): the three buttons are ≥ 44×44.
- [ ] **Step 2:** `npm run build && npx playwright test tests/e2e/prioridade.spec.js` fails.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test && npm run test:e2e && npm run check:bundle` all green.
- [ ] **Step 5:** Commit `feat: prioridade na ficha, na linha do tempo e na impressão`. Tick #7 items 1 and 6.

### Task 3: Review and finish

- [ ] Get a whole-branch review by a fresh reviewer. Fix Important+ with RED→GREEN tests; minors go to #38.
- [ ] Update the #7 Estado. Push the branch, check `gh run list` for no new run, fast-forward the local `main` and delete the local branch.

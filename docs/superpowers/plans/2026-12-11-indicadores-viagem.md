# Indicadores da viagem e limites — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Build a trip indicators panel and configurable effort thresholds, stored in the plan and used by every level label.

**Spec:** `docs/superpowers/specs/2026-12-11-indicadores-viagem-design.md`. **Issue:** #8, part 2.

## Global Constraints

- **Thresholds:**
  - `LIMITES_PADRAO = { leve: 5, moderado: 9 }`.
  - `normalizarLimites(l) -> { leve, moderado } | undefined`. Valid means integers 1–50 with `leve < moderado`; otherwise `undefined`, which means the defaults.
- **Effort:**
  - `dayStats(d, byId, limites = LIMITES_PADRAO)` picks the level with `total <= leve` → leve and `total <= moderado` → moderado, else pesado.
  - `esforco` gains `limites`.
- **Store:**
  - `stats` passes `plan.limitesEsforco`.
  - `replacePlan` copies `p.limitesEsforco` (or removes it), except when `manterCuradoria`.
  - `normalizarPlano` keeps a valid `limitesEsforco` and drops the rest.
- **Trip helper:** `indicadoresDaViagem(days, stats, byId) -> { dias, diasComParadas, paradasLocais, locaisDiferentes, atividades, caminhadaKm, mediaKm, totalMin, deslocamentoMin, tempo[], porDia[{ i, date, title, km, totalMin, fim, level }], diasPesados }`. `tempo` uses the same categories and colors as the day panel, and its percentages sum to 100.
- **Copy:**
  - modal title `Indicadores da viagem`;
  - section `Limites do esforço`, fields `Leve até` and `Moderado até` (in points), button `Restaurar padrão`;
  - PC button `Indicadores`, mobile menu item `Indicadores da viagem`.

## Review Focus

1. **Invalid thresholds typed in** (`leve >= moderado`, empty, 0, 99): nothing is saved, a message appears, and the labels stay coherent. Test: e2e `limites inválidos não gravam`.
2. **Changing the thresholds:** the timeline badge, the day panel's "Total … — leve até X" and print all follow. Test: e2e `limites mudam o rótulo do dia`.
3. **Import or restore of a plan with or without thresholds.** Test: unit `normalização dos limites`, plus the replacePlan behaviour covered by e2e `importar traz os limites`.

---

### Task 1: Logic (unit)

- [ ] **Tests:**
  - `dayStats com limites`: 17/05 (5.04 points) is moderado by default, leve with `{ leve: 6, moderado: 9 }`, and pesado with `{ leve: 2, moderado: 5 }`.
  - `normalização dos limites`: `{ leve: 4, moderado: 8 }` stays. `{ leve: 9, moderado: 9 }`, `{ leve: 0, moderado: 5 }`, `{ leve: 4.5, moderado: 8 }`, `{ leve: 4, moderado: 99 }` and `'x'` give `undefined`. `normalizarPlano` keeps a valid one and drops an invalid one.
  - `indicadores da viagem`, on the reference plan:
    - the sums match the per-day sums;
    - `porDia` has 6 entries;
    - `tempo` percentages sum to 100;
    - `diasPesados` matches the day levels;
    - `mediaKm` = total / days with stops.
- [ ] Watch it FAIL, implement, watch it PASS. Commit `feat: indicadores da viagem e limites do esforço (lógica)`.

### Task 2: UI (e2e `tests/e2e/indicadores-viagem.spec.js`)

- [ ] **Tests:**
  - `painel da viagem no PC`:
    - the `Indicadores` header button opens the title;
    - the Dias tile has `5 de 6`;
    - the per-day table has 6 rows;
    - the distribution % sums to 100.
  - `limites mudam o rótulo do dia` (PC):
    - set `Moderado até` 5. The 17/05 badge in the timeline becomes `pesado`, and the saved `limitesEsforco` is `{ leve: 5, moderado: 5 }`… invalid, so instead set `Leve até` 3 and `Moderado até` 5: the badge is `pesado`.
    - `Restaurar padrão` brings back `moderado` and removes the field.
  - `limites inválidos não gravam`: leve 9 with moderado 9 shows the message `O limite do leve precisa ser menor que o do moderado` and the plan is unchanged.
  - `importar traz os limites` (PC): import a file with `limitesEsforco { leve: 3, moderado: 5 }`; the 17/05 badge is `pesado`.
  - `celular: menu abre a viagem`: targets and fields at 44 px, fields at 16 px.
- [ ] Watch it FAIL, implement, then run `npm test && npm run test:e2e && npm run check:bundle`. Commit `feat: painel de indicadores da viagem e limites do esforço`. Tick the remaining #8 boxes that are now covered.

### Task 3: Review and finish

- [ ] Get a fresh reviewer and fix Important+ with RED→GREEN; minors go to #38.
- [ ] Update the README and the #8 Estado. Push the branch, fast-forward `main` and delete the local branch.

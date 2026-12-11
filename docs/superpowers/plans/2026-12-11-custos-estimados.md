# Custos estimados — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Estimate ticket costs per stop, day and trip from the tourist-detail prices and the group profile, in USD and BRL via a manual exchange rate, without double counting, always marked as an estimate.

**Spec:** `docs/superpowers/specs/2026-12-11-custos-estimados-design.md`. **Issue:** #11, part 1.

## Global Constraints

- **Module `src/lib/custos.js`.**
- **`custoDaParada(day, k, byId, detalhes, grupo)`** returns:
  - `null` for an activity;
  - otherwise `{ estado, usd, pessoasSemPreco, notas[], porFaixa, status, incluidoEm? }`.
  - `estado` is one of:
    - `estimado`;
    - `parcial`;
    - `nao_estimado` (no price);
    - `sem_grupo` (`porFaixa` is set but `usd` is null);
    - `contado` (repeat in the same day, usd 0);
    - `incluido` (usd 0, `incluidoEm` = parent name).
- **`custoDoDia(day, …)`** returns `{ usd, estimadas, semPreco, parcial, semGrupo }`.
- **`custoDaViagem(days, …)`** returns the same shape plus `porDia[]`.
- **Formatting:**
  - `fmtUSD(v)` and `fmtBRL(v)` via `Intl.NumberFormat('pt-BR', { style: 'currency', currency })`;
  - `emReais(usd, cambio)` returns `null` without a valid exchange rate.
- **Exchange rate:** `normalizarCambio(c)` gives `{ brlPorUsd, data }` (number 0.5–20, ISO date) or `undefined`. It is kept by `normalizarPlano` and copied by `replacePlan` (kept on "Proposta inicial").
- **Copy:**
  - row `Ingresso`;
  - states `não estimado`, `não estimado (configure o grupo)`, `já contado neste dia`, `incluído no ingresso de X`, `pode estar incluído no ingresso de X`;
  - notes `sem desconto de idoso informado`, `a partir de`, `varia por data`, `doação sugerida`;
  - the label `estimado`;
  - section `Câmbio` with fields `R$ por US$` and `Data do câmbio`;
  - notice `informe o câmbio para ver em R$`.

## Review Focus

1. **The same place twice in a day and a sub-attraction whose parent is in the day:** the total counts only once. Test: unit `sem dupla contagem`.
2. **No group, or a child with no child price:** the result is "parcial" or "configure o grupo", never a made-up value. Test: unit `parcial e sem grupo`.
3. **An invalid exchange rate typed** (0, "abc", 50): nothing is saved and the values stay in USD only. Test: e2e `câmbio inválido não grava`.

---

### Task 1: Logic (unit `tests/unit/custos.test.js`)

- [ ] **Tests** (fake details, fictitious group):
  - `preço por faixa`: 2 adults + 1 child × `{adulto:30, crianca:17}` gives 77, `estimado`.
  - `idoso sem preço usa adulto com nota`.
  - `gratuito vale 0`.
  - `criança sem preço deixa parcial`, with `pessoasSemPreco` 1.
  - `sem preço nos detalhes: não estimado`.
  - `sem grupo`.
  - `sem dupla contagem`: a repeat gives `contado`, and `incluido` with the parent in the day gives 0.
  - `parcial/desconhecido` keeps the price with the "pode estar incluído" note.
  - `tipo dinâmico/a partir de: nota`.
  - `custo do dia e da viagem somam`.
  - `câmbio`: normalization and `emReais`.
  - `fmtUSD/fmtBRL`.
- [ ] Watch it FAIL, implement, watch it PASS. Commit `feat: custos estimados dos ingressos (lógica)`.

### Task 2: UI (e2e `tests/e2e/custos.spec.js`)

- [ ] **Tests**, with mocked details carrying prices for 17/05 places and a fictitious group:
  - `Ingresso na ficha`: Neste dia shows `US$` and `estimado`.
  - `custo no painel do dia e da viagem`: the Custo familiar tile has a value. The trip panel's per-day column `Custo` has a value.
  - `câmbio`:
    - set `R$ por US$` 5,40 and a date. The ficha shows `R$`, and the plan saves `cambio`.
    - `câmbio inválido não grava`.
  - `sem grupo`: the tile shows `configure o grupo`.
  - **Mobile:** câmbio fields at 44 px and 16 px.
- [ ] Watch it FAIL, implement, then run `npm test && npm run test:e2e && npm run check:bundle`. Commit `feat: custos estimados na ficha e nos painéis`. Tick the #11 boxes covered.

### Task 3: Review and finish

- [ ] Get a fresh reviewer and fix Important+ with RED→GREEN; minors go to #38.
- [ ] Update the README and the #11 Estado. Push the branch, fast-forward `main` and delete the local branch.

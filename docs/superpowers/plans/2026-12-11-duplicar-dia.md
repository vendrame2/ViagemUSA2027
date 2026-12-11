# Duplicar dia — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** One action duplicates a day right after itself as an independent copy (new uids, deep copy), with Desfazer.

**Spec:** `docs/superpowers/specs/2026-12-11-duplicar-dia-design.md`. **Issue:** #7, item 3.

## Global Constraints

- **Pure helper:** `copiaDoDia(day) -> day`, in `src/lib/plano.js`. It is a deep copy with new `uid` for the day and every stop (`uid()` from `data/proposta.js`). The title is `'Cópia · <title>'` (changed after review; was `'<title> (cópia)'`), or `'Cópia'` when the title is empty.
- **Store:** `duplicarDia(i)` inserts the copy at `i + 1`, sets `ui.active = i + 1`, and calls `notify('Dia duplicado', { rotulo: 'Desfazer', fn })`. `fn` removes the copy by uid.
- **UI:**
  - PC: header button `aria-label="Duplicar dia"`, lucide `Copy`.
  - Mobile: menu item `Duplicar dia`, ≥ 44 px.
- **Finish:** explicit paths; push the branch; fast-forward the local `main`; no push of `main`.

## Review Focus

1. **Editing the copy:** removing a stop, changing a `fixo` or a nested activity `pos` leaves the original untouched. Test: unit `cópia independente (profunda)` and e2e `editar a cópia não muda o original`.
2. **"Feito" marks:** they stay on the original only. Covered by new uids: unit `uids novos`.

---

### Task 1: `copiaDoDia` (unit)

- [ ] **Tests** in `tests/unit/plano.test.js`:
  - `uids novos`: the day and every stop uid differ from the original, and there are no duplicates.
  - `cópia independente (profunda)`: mutating the copy's `stops[0].dur`, an activity's `pos.lat` and `fixo` leaves the original equal to a pre-made clone.
  - `título da cópia`: `'Rockefeller e Top of the Rock'` gives `'Rockefeller e Top of the Rock (cópia)'`, and `''` gives `'Cópia'`.
  - `copia o resto`: with uids and title stripped, the copy deep-equals the original.
- [ ] Run and watch it FAIL, implement, watch it PASS. Commit `feat: cópia independente de um dia`.

### Task 2: store and UI (e2e `tests/e2e/duplicar.spec.js`)

- [ ] **Tests:**
  - `duplicar dia no PC` (PC):
    - Click `Duplicar dia` on 17/05.
    - There are 7 `.day`s, and `.day` nth(2) has the same stop names as nth(1).
    - Its title input is `<title> (cópia)`.
  - `editar a cópia não muda o original` (PC): remove a stop from the copy. The original still has 4 stops, and the saved `days[1]` equals the reference.
  - `Desfazer remove a cópia`: 6 days again.
  - `duplicar dia no celular` (mobile): open 17/05, then "Mais ações", then `Duplicar dia`. The saved plan has 7 days, and day 2's title ends with `(cópia)`. The menu item is ≥ 44 px.
- [ ] Run and watch it FAIL, implement, then run `npm test && npm run test:e2e && npm run check:bundle`. Commit `feat: duplicar dia no PC e no celular`. Tick #7 item 3.

### Task 3: Review and finish

- [ ] Get a fresh reviewer and fix Important+ with RED→GREEN tests; minors go to #38.
- [ ] Update the #7 Estado, push the branch, fast-forward `main` and delete the local branch.

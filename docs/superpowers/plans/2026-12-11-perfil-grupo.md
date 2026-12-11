# Perfil do grupo — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Build a per-person group profile (no names) in the plan, a "Grupo da viagem" screen, restriction alerts that compare against the profile, and a trip-panel tile.

**Spec:** `docs/superpowers/specs/2026-12-11-perfil-grupo-design.md`. **Issue:** #10.

## Global Constraints

- **`src/lib/grupo.js`:**
  - `FAIXAS = [{k:'adulto',rotulo:'Adulto',plural:'adultos'},{k:'crianca',rotulo:'Criança',plural:'crianças'},{k:'idoso',rotulo:'Idoso',plural:'idosos'}]`.
  - `normalizarGrupo(g) -> grupo | undefined`, with at most 20 people.
  - `resumoGrupo(g) -> { total, adulto, crianca, idoso, texto }`, where `texto` reads like "4 pessoas: 2 adultos, 1 criança, 1 idoso" and is `''` when empty.
  - `novaPessoa(faixa = 'adulto')`.
- **Alerts:** `alertasDaViagem(…, grupo)` gains a 6th parameter.
  - **Rule `restricao`:**
    - someone below the minimum gives `atencao` with the title `Restrição de idade ou altura`;
    - everyone known and fine gives no alert;
    - someone unknown gives `verificar` with a "sem idade/altura" count;
    - text only, or no profile, gives `verificar` as today.
  - **Message format:** `Pessoa N (X anos) abaixo da idade mínima de M anos` and `Pessoa N (X cm) abaixo da altura mínima de M cm`.
- **Plan:**
  - `normalizarPlano` keeps a valid `grupo`.
  - `replacePlan` copies it (not on "Proposta inicial").
  - The store gets `ui.grupo`.
- **Copy:**
  - button `Grupo` and menu item `Grupo da viagem`;
  - modal title `Grupo da viagem`;
  - fields `Faixa`, `Idade`, `Altura (cm)` (aria-labels include "Pessoa N");
  - buttons `+ pessoa` and `Tirar`;
  - checkbox `Incluir no contexto para IA`;
  - the privacy note from the spec.
- **Privacy:** test data uses a fictitious group (e.g. 3 adults and 1 child aged 5).

## Review Focus

1. **An empty or absent profile:** nothing breaks, and restriction alerts stay "verificar". Test: unit `sem grupo: verificar como antes`.
2. **Invalid values typed** (idade -3, 200, "abc", altura 10): they are not saved, and the field shows nothing saved. Test: unit `normalização`, plus e2e `idade inválida não grava`.
3. **Import of a plan without `grupo`:** it clears the current one, and Desfazer restores it. Covered by `replacePlan`, with e2e `importar traz o grupo`.

---

### Task 1: Logic (unit)

- [ ] **Tests:**
  - `normalização`: faixa and range checks; >20 trimmed; empty gives undefined; `contextoIA` is boolean only.
  - `resumo`: counts and pluralized text.
  - `restrição com o grupo`, against the `alertas.test` helpers:
    - idade_minima 6 with a child aged 5 gives `atencao`;
    - everyone ≥ 6 gives no alert;
    - one person without an age gives `verificar` with "1 pessoa sem idade";
    - altura_minima_cm 102 with a 95 cm child gives `atencao`.
  - `sem grupo: verificar como antes`.
- [ ] Watch it FAIL, implement, watch it PASS. Commit `feat: perfil do grupo (lógica e alertas de restrição)`.

### Task 2: UI (e2e `tests/e2e/grupo.spec.js`)

- [ ] **Tests:**
  - **PC:**
    - `Grupo` opens the modal;
    - `+ pessoa` ×2, then set Pessoa 2 to Criança, idade 5;
    - the summary reads `2 pessoas: 1 adulto, 1 criança`;
    - the saved `grupo.pessoas` has 2 entries with the values;
    - it persists after a reload.
  - **Restriction alert:**
    - details mocked with `restricoes { idade_minima: 6 }` on a stop of 17/05;
    - with the child aged 5, the panel shows `Atenção` with `Pessoa 2 (5 anos)`.
  - **`idade inválida não grava`.**
  - **`importar traz o grupo`.**
  - **Mobile:** opened from the menu; targets 44 px, fields 16 px.
- [ ] Watch it FAIL, implement, then run `npm test && npm run test:e2e && npm run check:bundle`. Commit `feat: tela do grupo da viagem`. Tick the #10 boxes.

### Task 3: Review and finish

- [ ] Get a fresh reviewer and fix Important+ with RED→GREEN; minors go to #38.
- [ ] Update the README and the #10 Estado. Push the branch, fast-forward `main` and delete the local branch.

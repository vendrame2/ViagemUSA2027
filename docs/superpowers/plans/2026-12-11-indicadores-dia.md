# Indicadores do dia — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A per-day indicators panel (modal), based on the owner's visual reference. It shows tiles with their sources, a time distribution (a tall segmented bar plus a table), the environment counts, reservations (partial), an explainable effort score, and the cost as unavailable.

**Spec:** `docs/superpowers/specs/2026-12-11-indicadores-dia-design.md`. **Issue:** #8, first part.

## Global Constraints

- **Time categories, in this order:** `visitas` Visitas, `deslocamento` Deslocamento, `refeicoes` Refeições, `descanso` Descanso, `livre` Livre, `outras` Outras atividades, `margem` Margem.
  - **Colors (fixed, validated):** `#257de0`, `#f47230`, `#00b894`, `#f2a600`, `#ee7fac`, `#008a17`, `#6a4ce2`.
  - **In-segment label ink:** `#fff`, but `#0b0b0b` on `#f2a600`.
- **How the categories are measured:**
  - visitas = catalog stops' `dur`.
  - deslocamento = `legs[].min` + `backLeg.min`.
  - refeicoes = `cafe`, `almoco`, `jantar`, `lanche`.
  - descanso = `descanso` and `hotel`.
  - livre = `livre`.
  - outras = the other activity types.
  - margem = `esperas` + `folga`s.
  - The parts must sum to `totalMin`.
- **dayStats** gains `esforco: { atracoes, caminhada, tempo, total }`:
  - `atracoes` = the catalog effort points;
  - `caminhada` = walkKm × 1.5;
  - `tempo` = 2 when `ativoMin > 540`, else 0;
  - `total` = their sum (the current score).
- **Copy:**
  - modal title `Indicadores · <date>`;
  - tiles `Caminhada`, `Tempo total`, `Fim previsto`, `Atrações`, `Atividades`, `Deslocamentos`, `Descanso`, `Reservas`, `Custo familiar`;
  - sources `estimado (linha reta × 1,3)`, `indisponível` and `parcial`;
  - sections `Distribuição do tempo`, `Ambiente`, `Esforço físico`;
  - fixed note `Estimativa para planejar o dia, não avaliação médica.`;
  - button aria-label `Indicadores do dia`.
- **Finish:** explicit paths; push the branch; fast-forward the local `main`; never push `main`.

## Review Focus

1. **A day with no stops:** the panel opens, all values are zero or "—", and there is no bar and no crash. Test: unit `dia vazio`, plus an e2e opening 21/05.
2. **Details unavailable** (404 or malformed): environment, reservations and effort factors read `indisponível`. Test: e2e `sem detalhes: indisponível`.
3. **Activities, a fixed time and a slack in the same day:** the distribution sums to the total. Test: unit `partes somam o tempo total`.

---

### Task 1: Pure logic (`src/lib/indicadores.js`) and the effort breakdown

**Interfaces:**
- `CATEGORIAS_TEMPO` (the k/rotulo/cor list above).
- `indicadoresDoDia(day, st, byId, detalhes) -> { caminhadaKm, totalMin, fim, atracoes, atividades, deslocamentoMin, descansoMin, tempo: [{ k, rotulo, cor, min, pct }], ambiente, reservas, fatores, esforco }`:
  - `ambiente` is `{ interno, externo, misto, semInfo } | null` and `reservas` is `{ obrigatoria, recomendada, semInfo } | null`. Both are `null` when `detalhes` is null.
  - `fatores` is `{ escadas, ingreme, emPeAlto } | null`.
  - `tempo` drops zero parts. `pct` is an integer and the percentages sum to 100 by largest remainder.
  - The detail values are read from the `{ valor, status, fonte }` envelope (`r.clima?.valor?.ambiente`, `r.reserva?.valor?.tipo`, `r.esforco?.valor`).

- [ ] **Tests:**
  - `partes somam o tempo total`: day 17 plus lunch "aqui" 60, rest at the hotel 60, `folga: 10`, and a fixed time with a wait. Σ`min` equals `totalMin`; `refeicoes` is 60; `descanso` is 60; `margem` = waits + slacks.
  - `contagens e tempos`: `atracoes` is 4 and `atividades` is 2. `deslocamentoMin` = Σlegs + back.
  - `ambiente, reservas e fatores dos detalhes`, with a fake `detalhes` covering the day's ids: interno 1, externo 2, no info 1. Reservas obrigatória 1. Escadas 1.
  - `sem detalhes: nulos`.
  - `dia vazio`: zeros and `tempo` `[]`.
  - `esforço explicado`: `st.esforco` gives `atracoes + caminhada + tempo === total`, and the level follows `total`. Add it to calculos.test.
- [ ] Watch it FAIL, implement, watch it PASS. Commit `feat: indicadores do dia (lógica)`.

### Task 2: Panel UI (e2e `tests/e2e/indicadores.spec.js`)

**Interfaces:**
- `ui.indicadoresDia: number | null`.
- `IndicadoresDia.vue`, a modal mounted in App, which loads the details through `carregarDetalhes()`.
- Openers:
  - PC: `Dia.vue` stats row, a button with lucide `BarChart3` and aria-label `Indicadores do dia`.
  - Mobile: the same button in `Roteiro.vue` `.folha-resumo`, and the `MenuAcoes` item `Indicadores do dia`.

- [ ] **Tests:**
  - `painel do dia no PC`, using real details (`detalhes: 'real'`) on 17/05:
    - the title is `Indicadores · 17/05 seg`;
    - the Atrações tile reads `4`;
    - Caminhada contains `estimado`;
    - Custo familiar contains `indisponível`;
    - the distribution table has a `Visitas` row, and the % column sums to 100;
    - the Esforço section has the level and `Estimativa para planejar o dia, não avaliação médica.`
  - `sem detalhes: indisponível` (`detalhes: '404'`): Ambiente and Reservas contain `indisponível`.
  - `dia vazio abre sem erro` (21/05): no `.ind-barra` segments; Atrações is `0`.
  - `celular: abre pelo topo da folha e pelo menu`: the close button and the openers are ≥ 44 px, and the text is ≥ 12 px.
- [ ] Watch it FAIL, implement, then run `npm test && npm run test:e2e && npm run check:bundle`. Commit `feat: painel de indicadores do dia`. Tick the #8 items covered.

### Task 3: Review and finish

- [ ] Get a fresh reviewer. Fix Important+ with RED→GREEN; minors go to #38.
- [ ] Update the #8 Estado and README. Push the branch, fast-forward `main` and delete the local branch.

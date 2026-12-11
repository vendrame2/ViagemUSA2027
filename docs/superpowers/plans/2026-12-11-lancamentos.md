# Lançamentos de custos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Add manual cost entries with categories, situations, participants, discount and currency, and totals by situation, category, day, person and destination. Linked ticket entries replace the automatic estimate.

**Spec:** `docs/superpowers/specs/2026-12-11-lancamentos-design.md`. **Issue:** #11, part 2.

## Global Constraints

- **Module `src/lib/lancamentos.js`:**
  - `CATEGORIAS` (k, rotulo) and `SITUACOES` (k, rotulo), in the spec order;
  - `normalizarLancamentos(l, { diasUids, paradasUids, pessoasUids }) -> array | undefined`;
  - `novoLancamento()`;
  - `totaisDeCustos({ days, lancamentos, custosAuto, grupo, cambio }) -> { usd, brlSemCambio, porSituacao, porCategoria[], porDia[], porPessoa[] | null, porDestino[], naoEstimado }`.
- **The automatic estimate:**
  - `custosAuto` comes from `custoDaViagem`, with the stops replaced by a linked ticket entry removed.
  - `custoDaViagem` gains an optional `excluir: Set(stopUid)`.
- **Currency:** BRL is converted by `cambio.brlPorUsd`. Without a rate, it accumulates in `brlSemCambio` and never enters `usd`.
- **Per person:** each person's ticket estimate by faixa, plus the entry splits. It is `null` without a group.
- **Store:** `ui.custos`; `lancamentos` normalized in `normalizarPlano` and copied in `replacePlan` (not on "Proposta inicial").
- **Copy:**
  - modal `Custos da viagem` (button `Custos`, menu `Custos da viagem`);
  - `+ lançamento` (aria `Adicionar lançamento`), `Salvar`, `Cancelar`, `Tirar`;
  - sections `Total`, `Por situação`, `Por categoria`, `Por dia`, `Por pessoa`, `Por destino`;
  - `Viagem inteira`, `(estimado)`, `+ R$ X sem câmbio`.

## Review Focus

1. **A BRL entry without a rate:** it is never summed into USD and is shown apart. Test: unit `real sem câmbio fica à parte`.
2. **A linked ticket entry and the estimate for the same stop:** it is counted once, with the real value. Test: unit `lançamento de ingresso substitui a estimativa`.
3. **Invalid form input** (negative value, discount > value, empty description): nothing is saved and a message appears. Test: e2e `formulário inválido não grava`.

---

### Task 1: Logic (unit `tests/unit/lancamentos.test.js`, fictitious data)

- [ ] **Tests:**
  - normalization (categories, situations, ranges, unknown day/stop/person refs dropped, discount ≤ value, max 300);
  - totals per situation, category and day;
  - `real sem câmbio fica à parte`;
  - conversion with a rate;
  - discount;
  - participant split per person;
  - `lançamento de ingresso substitui a estimativa`;
  - destination `Nova York`.
- [ ] Watch it FAIL, implement, watch it PASS. Commit `feat: lançamentos de custos (lógica e totais)`.

### Task 2: UI (e2e `tests/e2e/lancamentos.spec.js`)

- [ ] **Tests:**
  - **PC:** add a hotel entry (hospedagem, US$ 1.000, pago, Viagem inteira). The total and the "Por categoria" row show it, and it persists after a reload.
  - **Edit and Tirar.**
  - **BRL with and without a rate.**
  - **Linked ticket replaces the estimate:** with mocked prices, the day tile changes.
  - **Participants:** with a fictitious group, the "Por pessoa" rows are split.
  - `formulário inválido não grava`.
  - **Mobile:** fields and targets.
- [ ] Watch it FAIL, implement, then run `npm test && npm run test:e2e && npm run check:bundle`. Commit `feat: tela de custos da viagem`. Tick #11.

### Task 3: Review and finish (as before).

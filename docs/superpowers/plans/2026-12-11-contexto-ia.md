# Contexto para IA — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Export a self-contained AI context, with privacy options. Read the AI's answer through the safe import flow, keeping everything but the days ("Só o roteiro").

**Spec:** `docs/superpowers/specs/2026-12-11-contexto-ia-design.md`. **Issue:** #17.

## Global Constraints

- **`src/lib/contextoIA.js`:**
  - `montarContexto({ plano, catalogo, regioes, resumoDosDias, custos, esquema, opcoes: { grupo, notas }, agora })`;
  - `INSTRUCOES_IA`.
- **`src/lib/validacao.js`:**
  - `desembrulhar(obj)` → `{ plano, ia, explicacao }`;
  - `lerPlano(texto, byId, { base })`: with `base`, the days come from the file and everything else from the current plan;
  - code fences are stripped.
- **Store:**
  - `baixarArquivo(nome, texto)`, factored out of `exportJson`;
  - `dadosParaContexto()`: day summary and cost totals.
- **ImportarModal:**
  - the "Planejar com uma IA" block (the two checkboxes and "Baixar contexto para IA");
  - the "O que importar" radio: "Tudo" or "Só o roteiro";
  - the IA explanation.

## Review Focus

1. **Privacy:**
   - the group is omitted unless chosen;
   - notes can be omitted;
   - reservation links and covers never go out.
   - Test: unit `privacidade do contexto`.
2. **"Só o roteiro"** keeps the group, curadoria, covers, costs, exchange rate and events, and the links (`stop.evento`, lançamentos). Test: unit and e2e.
3. **The AI text is shown escaped.**

---

### Task 1: logic (unit)

- [ ] **Tests:**
  - context structure;
  - privacy;
  - unwrapping (envelope, context, plain plan, fences);
  - `lerPlano` with base;
  - the explanation is capped.
- [ ] FAIL → implement → PASS → commit.

### Task 2: UI (e2e `tests/e2e/ia.spec.js`)

- [ ] **Tests:**
  - download the context without notes or group;
  - import an AI answer: explanation shown, "Só o roteiro" selected by default, group and entries kept, Desfazer works;
  - a fenced answer is accepted.
- [ ] FAIL → implement → full suites → commit. Tick #17.

### Task 3: review and finish.

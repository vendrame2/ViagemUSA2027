# Versionamento do plano — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:**
- A formal JSON Schema of the plan.
- Readable import errors.
- No silent discards: the import lists what will be ignored before you import.
- A migration registry.

**Spec:** `docs/superpowers/specs/2026-12-11-versionamento-design.md`. **Issue:** #16.

## Global Constraints

- **`src/lib/versao.js`:** `VERSAO_PLANO`, `MIGRACOES`, `migrarPlano(p, { migracoes, atual })` → `{ plano, de, migrado, aviso? }` or throws `ErroPlano`.
- **`src/lib/validacao.js`:**
  - `lerPlano(texto, byId)` → `{ erro }` | `{ bruto, plano, avisos }`;
  - `novosAvisos()`;
  - `mensagensDeAvisos(a)`.
- **`normalizarPlano(p, byId, avisos?)`:** the third argument is optional. It filters non-object days.
- **Store:** `importPlan` and `comparacaoImportacao` use `lerPlano`. The comparison carries `avisos` (messages) or `erro`.
- **ImportarModal:** shows the error as `role="alert"` and lists the warnings before Importar. There is no `alert()` anymore.
- **Example and schema:** `docs/contrato-dados/plano.exemplo.json` with fictitious data; `docs/contrato-dados/plano.schema.json`.

## Review Focus

1. **Every drop in `normalizarPlano` is counted.** Test: unit `avisos do que foi ignorado`.
2. **Idempotence:** normalizing an exported normalized plan changes nothing. Test: unit `exportar e reimportar preserva tudo`.
3. **The schema accepts every normalized output.** Test: unit `esquema aceita o plano normalizado`, which includes junk input.

---

### Task 1: logic and schema (unit)

- [ ] **Tests:**
  - errors: not JSON, no days, newer version;
  - an invalid version gives a warning;
  - migration with an injected v1→v2 that preserves ids, uids and notes;
  - warnings for each kind of drop;
  - a clean plan has no warnings;
  - round trip;
  - the schema validates the example, the proposta, the reference and normalized junk.
- [ ] FAIL → implement → PASS.
- [ ] Commit `feat: esquema, migração e avisos da importação do plano (lógica)`.

### Task 2: import screen (e2e)

- [ ] **Tests:**
  - invalid JSON shows the error and does not import;
  - a newer version is refused with the message;
  - a file with an unknown place lists the warning before Importar and imports the rest.
- [ ] FAIL → implement → full suites.
- [ ] Commit `feat: importação mostra erros e o que será ignorado`. Tick #16.

### Task 3: review and finish.

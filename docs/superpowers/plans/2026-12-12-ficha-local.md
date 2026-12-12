# Ficha do local (#20) — Plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** copiar, resumo de relance, perto daqui e fotos com crédito, alternativa e "foto errada".
**Spec:** `docs/superpowers/specs/2026-12-12-ficha-local-design.md`

## Global Constraints
- Desconhecido nunca como fato ("a verificar"); links só https; sem `v-html`; ícones Lucide; alvos ≥ 44 px no celular; JS inicial ≤ 200 KB.
## Review Focus
1. Sem internet: fotos falham, a ficha abre inteira (copiar, resumo, perto daqui funcionam). → Task 3.
2. Plano importado com `fotosOcultas` malformado: normalizado sem quebrar. → Task 3.
3. Local sem registro de detalhes: copiar traz nome e link; resumo não aparece. → Task 1/2.

### Task 1: puros — `textoParaCopiar`, `gradeResumo` (`src/lib/detalhesFormato.js`) · `tests/unit/detalhes-formato.test.js`
### Task 2: ficha — Copiar, Resumo, Perto daqui (`Ficha.vue`, `FichaDetalhes.vue`, `style.css`) · `tests/e2e/ficha-local.spec.js`
### Task 3: fotos — licença, crédito na capa, alternativa, foto errada, voltar à automática, `fotosOcultas` (`fotos.js`, `Galeria.vue`, `Capa.vue`, `store.js`, `plano.js`, `contextoIA.js`, schema, PLANO.md) · `tests/unit/fotos-ocultas.test.js`, `tests/e2e/ficha-local.spec.js`
Cada task: RED → GREEN → commit; no fim, suíte inteira, `check:bundle`, revisão independente, `Closes #20`.

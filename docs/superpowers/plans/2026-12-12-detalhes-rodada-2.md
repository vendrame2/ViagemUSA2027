# Rodada 2 dos detalhes (#21) — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mesclagem incremental (modo complemento) e gerador de pedidos por lote para a pesquisa externa.
**Architecture:** Funções puras em `scripts/detalhes/` com CLI fina; contrato estendido com `modo`.
**Tech Stack:** Node ESM, Ajv (schema), Vitest.
**Spec:** `docs/superpowers/specs/2026-12-12-detalhes-rodada-2-design.md`

## Global Constraints
- Lotes de até 20 locais; campos da rodada 2: `precos`, `reserva`, `horarios`, `endereco`.
- Nada existente se perde sem aviso; o consolidado publicado continua válido (`tests/unit/detalhes-consolidado.test.js`).
- `dados/pedidos/` fora do Git. Commits com caminhos explícitos.

## Review Focus
1. Complemento com um local que ainda não existe no consolidado: entra como registro novo (precisa de `categoria` e `verificado_em`). → teste na Task 1.
2. Complemento com `verificado_em` mais antigo que o do consolidado: não troca campos, avisa. → teste na Task 1.
3. Rodada sem `modo` (antiga): comportamento atual inalterado. → testes existentes.

### Task 1: Mesclagem — complemento, URL normalizada, erros com campo, resumo, data local
**Files:** Modify `scripts/detalhes/mesclar.mjs`, `scripts/detalhes/validar.mjs`, `scripts/detalhes/cli.mjs`, `docs/contrato-dados/locais-detalhes.schema.json`, `docs/contrato-dados/LOCAIS_DETALHES_SCHEMA.md` · Test `tests/unit/detalhes-mesclar.test.js`, `tests/unit/detalhes-validar.test.js`
**Produces:** `mesclarRodada(...)` devolve também `resumo: string[]`; `normalizarUrl(url)`; `dataLocal(d = new Date())` (AAAA-MM-DD local).
- [ ] testes (RED) → [ ] implementar → [ ] GREEN (`npx vitest run tests/unit/detalhes-*.test.js`) → [ ] commit `feat: mesclagem em modo complemento e mensagens claras (#21)`

### Task 2: Gerador do pedido por lote
**Files:** Create `scripts/detalhes/pedido.mjs`; Modify `scripts/detalhes/cli.mjs`, `package.json` (`detalhes:pedido`), `.gitignore` (`dados/pedidos/`), `docs/prompts/prompt-enriquecimento-locais.md` (seção da rodada complementar) · Test `tests/unit/detalhes-pedido.test.js`
**Produces:** `lacunas(catalogo, consolidado, campos) → [{ id, nome, categoria, regiao, faltam }]` (ordenado); `montarPedido({ catalogo, consolidado, campos, lote, tamanho = 20, hoje }) → { texto, ids, lote, totalLotes }`.
- [ ] testes (RED) → [ ] implementar → [ ] GREEN → [ ] commit `feat: gerador do pedido da rodada complementar por lote (#21)`
- [ ] revisão independente; correções com teste.

# Card resumido da lista (#19) — Plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Uma linha a mais no card de cada local da lista: categoria · duração recomendada · preço curto · reserva, só com o que se sabe.
**Spec (aprovado pelo dono em 12/12):** linha "Observatório · 1h30 · a partir de US$ 42 · reserva recomendada"; sem preço/reserva conhecidos, essas partes somem; "reserva obrigatória" destacada; "sem reserva" não aparece; entrada livre = "grátis"; sem os detalhes carregados, o card fica como hoje.

## Global Constraints
- Texto ≥ 12 px no celular; ícones/emoji não entram; JS inicial ≤ 200 KB.
## Review Focus
1. Campo com status `desconhecido`/`nao_se_aplica` (sem `valor`): não aparece. → Task 1.
2. Preço sem valor de adulto (só criança): não inventa. → Task 1.

### Task 1: `resumoDoCard(registro) → [{ texto, destaque }]` em `src/lib/detalhesFormato.js` · teste `tests/unit/detalhes-formato.test.js`
- [ ] RED → [ ] GREEN → [ ] commit
### Task 2: linha `.il-resumo` em `src/components/ItemLocal.vue` (+ `src/style.css`) · teste `tests/e2e/card-resumido.spec.js`
- [ ] RED → [ ] GREEN (`npm test && npm run test:e2e && npm run check:bundle`) → [ ] commit com `Closes #19` → [ ] revisão independente

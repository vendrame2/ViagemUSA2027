# Comparação detalhada na importação (#15) — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A janela de importação mostra, item a item, o que muda e o que se perde entre o plano deste aparelho e o arquivo, e as datas da última alteração, da última importação e do arquivo.

**Architecture:** Uma função pura (`src/lib/diferencas.js`, importada só pela janela de importação, que já é carregada sob demanda) pareia dias, paradas e avaliações e devolve linhas de texto marcadas como perda ou não. O store guarda a última importação e faz o Desfazer da importação devolver as datas. A janela e Versões mostram.

**Tech Stack:** Vue 3.5, Vite 8, Vitest (node), Playwright (contra o build), Lucide.

**Spec:** `docs/superpowers/specs/2026-12-12-comparacao-importacao-design.md`

## Global Constraints

- Só ver as diferenças: "Tudo" e "Só o roteiro" continuam como estão; nada de escolher item a item.
- Chave nova `nyc2027-importado-v1` = `{ em: ISO, arquivo: ISO | null }`, listada em `docs/contrato-dados/PLANO.md` (o teste `docs-modelo` exige).
- Horas no formato de `dataHora` (`src/store.js`): "dd/mm hh:mm", fuso do aparelho.
- Até 30 linhas por seção, perdas primeiro, depois "e mais N".
- Textos: "O que muda", "só neste aparelho", "e mais N", "O roteiro e as avaliações do arquivo são iguais aos deste aparelho.", "O arquivo é mais novo, mas não tem coisas deste aparelho: …", "Este aparelho: alterado em …", "última importação … (arquivo de …)", "Arquivo: exportado em …", "sem data de exportação".
- Nunca nomes de pessoas; ícones Lucide; alvos ≥ 44 px e texto ≥ 12 px no celular; JS inicial ≤ 200 KB gzip.
- Commits com caminhos explícitos.

## Review Focus

1. Arquivo de uma IA que só reordena as paradas (mesmos uids): a janela não pode dizer "iguais". → teste na Task 1.
2. Plano ainda na proposta inicial: nada da proposta marcado como perda; avaliações e lançamentos próprios ainda contam. → teste na Task 1.
3. Dois dias com a mesma data (dia duplicado) e mesmo local repetido no dia: pareiam na ordem, sem linhas falsas. → teste na Task 1.
4. Importar, desfazer e reimportar o mesmo arquivo: sem "Arquivo mais antigo" falso; última importação volta à anterior. → teste na Task 2.
5. Arquivo sem `exported` (JSON feito à mão ou por IA): "sem data de exportação", nenhum aviso de "mais novo"/"mais antigo". → teste na Task 3.

---

### Task 1: Diferenças entre planos (biblioteca pura)

**Files:**
- Create: `src/lib/diferencas.js`
- Test: `tests/unit/diferencas.test.js`

**Interfaces:**
- Produces:
  - `diferencasPlanos(atual, arquivo, byId, { inicial = false } = {}) → { dias: Linha[], paradas: Linha[], avaliacoes: Linha[], perdas: { dias: number, paradas: number, avaliacoes: number, detalhes: number } }`
    - `Linha = { texto: string, perda: boolean, tipo: 'dia' | 'parada' | 'avaliacao' | 'detalhe' }` — `tipo` diz o que se perde (dia/parada/avaliação inteira, ou um detalhe: observação, reserva, campo esvaziado).
    - `inicial: true` (plano atual = proposta inicial): linhas de dias e paradas nunca são perda.
    - Pareamento e textos conforme spec §1 e §2 (dia por uid, depois pela data "DD/MM" na ordem; parada por uid com o mesmo `id`/`tipo`, depois por local/atividade dentro do dia pareado na ordem; avaliação pelo id).
  - `resumoPerdas(perdas, quantidades: { pessoas, lancamentos, eventos }) → string` — "1 dia, 3 paradas, 2 avaliações, 2 detalhes, 1 lançamento" (só os não zero, singular/plural); `''` sem perdas.

- [ ] **Step 1: Write the failing tests** (`tests/unit/diferencas.test.js`; planos montados no teste com ids reais do catálogo; nomes do catálogo nos textos)

```js
test('plano igual: nenhuma linha')
  // diferencasPlanos(p, structuredClone(p), byId) → dias/paradas/avaliacoes vazios
test('dia que entra e dia que sai (uid); dia que sai é uma linha só, com as paradas')
  // textos: '+ 19/05 qua · Museus' e '− 20/05 qui · Brooklyn (2 paradas)'; a que sai é perda tipo 'dia'
test('sem par por uid, o dia pareia pela data; datas repetidas pareiam na ordem')
test('dia muda: data, tema, início, volta, folga, observação')
  // ex.: "17/05: tema 'A' → 'B'; início 09:00 → 08:30"; observação apagada no arquivo → perda tipo 'detalhe'
test('só a ordem das paradas mudou: "17/05: ordem das paradas mudou" (nunca "iguais")')
test('parada entra, sai e muda de dia')
  // '17/05: + Chrysler Building'; '17/05: − FAO Schwarz' (perda 'parada'); "St. Patrick's Cathedral: 17/05 → 18/05"
test('parada muda: duração, fixo, observação, prioridade, modo, reserva, plano B, atividade, evento; o resto é "outros detalhes alterados"')
  // 'Top of the Rock (17/05): duração 75 → 90 min; horário fixo — → 11:45; observação alterada'
  // link da reserva apagado no arquivo → perda 'detalhe'
test('mesmo uid com outro local (plano B usado) é saída de um e entrada de outro')
test('mesmo local duas vezes no dia pareia na ordem')
test('avaliação nova, trocada, removida e nota alterada')
  // 'Vessel: Talvez → Imperdível'; 'Edge: avaliação removida' (perda 'avaliacao')
test('plano na proposta inicial: dias e paradas não são perda; avaliações sim')
test('resumoPerdas junta as perdas por tipo, com singular e plural')
  // resumoPerdas({ dias: 1, paradas: 3, avaliacoes: 2, detalhes: 0 }, { pessoas: 0, lancamentos: 1, eventos: 0 }) === '1 dia, 3 paradas, 2 avaliações, 1 lançamento'
```

Cada `test(...)` com as asserções do comentário (textos exatos onde indicados).

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/unit/diferencas.test.js`
Expected: FAIL (`Cannot find module '../../src/lib/diferencas.js'`)

- [ ] **Step 3: Implement** `src/lib/diferencas.js`. Nomes: `byId[id].name` ou `atividade.titulo`; rótulo do dia: `date` + (" · " + `title` se houver).

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run tests/unit/diferencas.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/diferencas.js tests/unit/diferencas.test.js
git commit -m "feat: diferenças item a item entre o plano e o arquivo (#15)"
```

---

### Task 2: Datas da última alteração e da última importação (store)

**Files:**
- Modify: `src/store.js` (`importPlan`, `comparacaoImportacao`; novo `lerImportado`)
- Modify: `docs/contrato-dados/PLANO.md` (tabela do armazenamento)
- Test: `tests/e2e/importacao-diferencas.spec.js`

**Interfaces:**
- Produces:
  - `CHAVE_IMPORTADO = 'nyc2027-importado-v1'`; `lerImportado() → { em, arquivo } | null`; `ultimaAlteracao() → ISO | null` (lê `nyc2027-editado-v1`).
  - `importPlan(lido)`: grava `{ em: agora, arquivo: exported válido ou null }`; o Desfazer do aviso restaura o plano **e** os valores anteriores de `nyc2027-editado-v1` e `nyc2027-importado-v1` (ausente antes → removido).
  - `comparacaoImportacao(lido)` devolve também `arquivoEm` (exported válido ou `null`), `maisNovo` (arquivo mais novo que a última alteração) e `importado` (`lerImportado()`).
- Consumes: nada das outras tasks.

- [ ] **Step 1: Write the failing e2e test** (PC)

```js
test('importar grava a última importação; Desfazer devolve as datas e reimportar não acusa "mais antigo"')
  // plano salvo editado agora; arquivo com exported = ontem às 20:58
  // importar → localStorage nyc2027-importado-v1.arquivo === exported; Desfazer → chave volta ao valor de antes (ausente → null)
  // e nyc2027-editado-v1 volta ao de antes; abrir Importar com o mesmo arquivo → sem .aviso-antigo
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm run test:e2e -- tests/e2e/importacao-diferencas.spec.js`
Expected: FAIL (chave inexistente / aviso "mais antigo" aparece)

- [ ] **Step 3: Implement** no store e documentar a chave no `PLANO.md`. Para restaurar `editado`, usar `editadoForcado` antes de restaurar o plano (o vigia grava esse valor); se não havia valor, remover a chave depois do `nextTick`.

- [ ] **Step 4: Run to verify it passes**

Run: `npm test && npm run test:e2e -- tests/e2e/importacao-diferencas.spec.js tests/e2e/versoes.spec.js tests/e2e/importacao.spec.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/store.js docs/contrato-dados/PLANO.md tests/e2e/importacao-diferencas.spec.js
git commit -m "feat: última importação guardada e Desfazer da importação devolve as datas (#15)"
```

---

### Task 3: Janela de importação — "O que muda", datas e aviso de arquivo mais novo

**Files:**
- Modify: `src/components/ImportarModal.vue`
- Modify: `src/style.css`
- Test: `tests/e2e/importacao-diferencas.spec.js`

**Interfaces:**
- Consumes: `diferencasPlanos`, `resumoPerdas` (Task 1); `comparacaoImportacao` com `arquivoEm`, `maisNovo`, `importado`, `editadoEm`, `inicial`, `linhas` (Task 2); `dataHora` (store).
- Layout (spec §3 e §4): linha "Este aparelho: alterado em … · última importação … (arquivo de …)" (partes ausentes somem); "Arquivo: exportado em …" ou "Arquivo: sem data de exportação"; "O que muda" com `<details>` por seção (Dias, Paradas, Avaliações) e a contagem no `<summary>`; seção com perda abre sozinha; perdas primeiro, com "só neste aparelho"; até 30 linhas e "e mais N"; sem linhas → a frase de "iguais"; aviso "mais antigo" com data e hora dos dois; com `maisNovo` e perdas (seções + tabela: pessoas, lançamentos, eventos) → "O arquivo é mais novo, mas não tem coisas deste aparelho: " + `resumoPerdas`. No modo "Só o roteiro", a seção Avaliações não aparece.

- [ ] **Step 1: Write the failing e2e tests** (PC salvo indicado)

```js
test('importar arquivo com mudanças mostra as seções, os textos e as perdas marcadas')
test('arquivo mais novo sem coisas deste aparelho: aviso com o que falta por tipo')
test('datas: alterado em, última importação e arquivo exportado em; arquivo sem exported diz "sem data de exportação"')
test('mesmo plano: "O roteiro e as avaliações do arquivo são iguais aos deste aparelho."')
test('mais de 30 linhas: perdas primeiro e "e mais N"')
test('celular: textos ≥ 12 px e resumos das seções com 44 px')
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm run test:e2e -- tests/e2e/importacao-diferencas.spec.js`
Expected: FAIL nos testes novos

- [ ] **Step 3: Implement** na janela (o `import` de `diferencas.js` fica só nela).

- [ ] **Step 4: Run to verify it passes**

Run: `npm run test:e2e -- tests/e2e/importacao-diferencas.spec.js tests/e2e/importacao.spec.js tests/e2e/versoes.spec.js && npm run build && npm run check:bundle`
Expected: PASS; JS inicial ≤ 200 KB

- [ ] **Step 5: Commit**

```bash
git add src/components/ImportarModal.vue src/style.css tests/e2e/importacao-diferencas.spec.js
git commit -m "feat: o que muda item a item, datas e aviso de arquivo mais novo na importação (#15)"
```

---

### Task 4: Versões e fechamento

**Files:**
- Modify: `src/components/VersoesModal.vue` (linha "Este aparelho: alterado em … · última importação …" no topo)
- Modify: `CHANGELOG.md`
- Test: `tests/e2e/importacao-diferencas.spec.js`

- [ ] **Step 1: Write the failing e2e test** — `test('Versões mostra a última alteração e a última importação')`
- [ ] **Step 2: Run to verify it fails** — `npm run test:e2e -- tests/e2e/importacao-diferencas.spec.js` → FAIL
- [ ] **Step 3: Implement** a linha (mesma montagem da Task 3; extrair um helper comum se repetir) e o CHANGELOG ("[Não publicado]" → "Adicionado"; "Corrigido": "mais antigo" falso depois de desfazer).
- [ ] **Step 4: Run** `npm test && npm run test:e2e` → PASS (suíte inteira)
- [ ] **Step 5: Commit**

```bash
git add src/components/VersoesModal.vue CHANGELOG.md tests/e2e/importacao-diferencas.spec.js
git commit -m "feat: datas em Versões e CHANGELOG da comparação na importação (#15)"
```

- [ ] **Step 6:** Revisão independente da branch; correções com teste; `Closes #15` no último commit; marcar na #25 o item do "mais antigo" falso.

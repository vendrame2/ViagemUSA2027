# Modo Agora aprimorado (#14) — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** No dia da viagem, o cartão Agora mostra onde o grupo está ("Agora" / "A caminho de"), previsto × real e o contexto da parada, e permite registrar chegada, saída, pular, ajustar duração e corrigir horários — tudo só no aparelho, com o resto do dia recalculado.

**Architecture:** O andamento vira um objeto por parada guardado no aparelho (`src/lib/andamento.js`, puro), lido também do formato antigo de "Feito". `progressoDoDia` (puro) passa a calcular sobre o "dia efetivo" (sem puladas, com ajustes) e devolve o estado do cartão. O store liga isso ao relógio e às ações com Desfazer; `CartaoAgora.vue`, `Dia.vue` e `NesteDia.vue` mostram.

**Tech Stack:** Vue 3.5 (`<script setup>`), Vite 8, Vitest (unit, ambiente node), Playwright (e2e contra o build), ícones `lucide-vue-next` importados um a um.

**Spec:** `docs/superpowers/specs/2026-12-12-modo-agora-design.md`

## Global Constraints

- Andamento só no aparelho: chave `nyc2027-andamento-v1` (simulação `?hoje=`: `nyc2027-andamento-sim-v1`); nunca no JSON exportado, no contexto para IA, nas Versões nem no Desfazer de plano.
- A chave antiga `nyc2027-progress-v1` (`nyc2027-progress-sim-v1`) continua sendo gravada com `{ [uid]: 'HH:MM' }` dos `fim`.
- Entrada: `{ inicio?: 'HH:MM', fim?: 'HH:MM', pulada?: true, ajuste?: inteiro de −595 a +595 }`; duração efetiva entre 5 e 600 min.
- Atraso/adiantamento só aparecem a partir de 5 min.
- Textos: "Agora", "A caminho de", "(pelo horário)", "Cheguei", "Feito", "Pular", "−15", "+15", "Corrigir", "Próxima", "Depois", "Como chegar", "Perto daqui", "Última parada do dia", "atrasado N min", "adiantado N min", "faltam N min", "chegou HH:MM (prev. HH:MM)", "pulada", "Chegou às", "Saiu às", "(previsto N min)", "voltar ao previsto".
- Ícones de traço Lucide, sem emoji; alvos de toque ≥ 44 px e campos com fonte ≥ 16 px no celular; sem `v-html`.
- JS inicial ≤ 200 KB gzip (`npm run build && npm run check:bundle`); `npm test` e `npm run test:e2e` verdes.
- Commits com caminhos explícitos (nunca `git add -A`).

## Review Focus

1. Parada que sai do dia ou muda de dia depois de marcada: a entrada do uid fica no aparelho, mas o progresso do dia ignora uids que não são dele, sem quebrar. → teste na Task 2.
2. Marcas fora de ordem (plano reordenado depois de "Cheguei"; "Feito" numa parada adiante sem marcar as de antes): o alvo vem da última marca pelo índice; as anteriores não marcadas ficam como estão, sem horário inventado. → teste na Task 2.
3. "Corrigir" com saída antes da chegada ou hora inválida: nada é gravado e a janela diz por quê. → teste na Task 4.
4. Ajuste que levaria a duração abaixo de 5 ou acima de 600 min: fica no limite. → teste na Task 1.
5. Plano B "Usar" numa parada com chegada registrada: recusado; numa parada pulada ou com ajuste: troca e limpa `pulada`/`ajuste`. → teste na Task 3.

---

### Task 1: Andamento no aparelho (biblioteca pura)

**Files:**
- Create: `src/lib/andamento.js`
- Test: `tests/unit/andamento.test.js`

**Interfaces:**
- Produces:
  - `normalizarAndamento(bruto: object|null) → Andamento` — aceita o formato antigo (`'HH:MM'` vira `{ fim }`) e descarta o inválido em silêncio.
  - `migrarAndamento(novo: object|null, antigo: object|null) → Andamento` — `novo` ausente (null/não objeto) usa `antigo`.
  - `fimsDoAndamento(a: Andamento) → { [uid]: 'HH:MM' }` — para a chave antiga.
  - `durEfetiva(dur: number, ajuste?: number) → number` — `dur + ajuste`, entre 5 e 600 (sem ajuste: `dur`).
  - `diaEfetivo(day, a: Andamento) → { dia, idx: number[] }` — cópia do dia sem as puladas e com `dur` efetiva; `idx[e]` = índice original da parada efetiva `e`.
  - Transformações puras (devolvem um novo `Andamento`, sem mutar):
    - `comChegada(a, day, k, hora)` — `inicio` em k (apaga `fim` de k se houver) e `fim = hora` nas anteriores de k sem `inicio`/`fim` e não puladas.
    - `comSaida(a, day, k, hora, inicioPadrao)` — `fim` em k (e `inicio = inicioPadrao` se faltava) e `fim = hora` nas anteriores como acima.
    - `comPulo(a, uid, pulada: boolean)`; `comAjuste(a, uid, ajuste: number)` (0 apaga o campo); `comHorarios(a, uid, { inicio, fim })` (string vazia apaga o campo).
  - `type Andamento = { [uid]: { inicio?, fim?, pulada?, ajuste? } }` (entrada vazia não existe).

- [ ] **Step 1: Write the failing tests** (`tests/unit/andamento.test.js`)

```js
test('formato antigo vira { fim } e o inválido some', () => {
  expect(normalizarAndamento({ a: '10:05', b: { inicio: '09:00', fim: '25:00', pulada: 'sim', ajuste: 15.5 }, c: { ajuste: 900 } }))
    .toEqual({ a: { fim: '10:05' }, b: { inicio: '09:00' } })
})
test('migrar: sem a chave nova, lê a antiga; com a nova, ignora a antiga', () => {
  expect(migrarAndamento(null, { a: '10:05' })).toEqual({ a: { fim: '10:05' } })
  expect(migrarAndamento({ b: { pulada: true } }, { a: '10:05' })).toEqual({ b: { pulada: true } })
})
test('fimsDoAndamento só leva os fim', () => {
  expect(fimsDoAndamento({ a: { inicio: '09:00', fim: '09:40' }, b: { pulada: true } })).toEqual({ a: '09:40' })
})
test('durEfetiva fica entre 5 e 600', () => {
  expect([durEfetiva(60), durEfetiva(60, 15), durEfetiva(10, -15), durEfetiva(590, 30)]).toEqual([60, 75, 5, 600])
})
test('diaEfetivo tira as puladas e aplica o ajuste, guardando o índice original', () => {
  const day = { start: '09:00', stops: [{ uid: 's0', dur: 30 }, { uid: 's1', dur: 30 }, { uid: 's2', dur: 60 }] }
  const r = diaEfetivo(day, { s1: { pulada: true }, s2: { ajuste: -15 } })
  expect(r.idx).toEqual([0, 2])
  expect(r.dia.stops.map(s => s.dur)).toEqual([30, 45])
  expect(day.stops).toHaveLength(3) // não muta
})
test('comChegada marca as anteriores sem marca (não as puladas) com a hora', () => {
  const day = { stops: [{ uid: 's0' }, { uid: 's1' }, { uid: 's2' }] }
  expect(comChegada({ s1: { pulada: true } }, day, 2, '11:00'))
    .toEqual({ s0: { fim: '11:00' }, s1: { pulada: true }, s2: { inicio: '11:00' } })
})
test('comSaida completa o início que faltava; comAjuste 0 apaga; comHorarios vazio apaga', () => {
  const day = { stops: [{ uid: 's0' }] }
  expect(comSaida({}, day, 0, '10:00', '09:20')).toEqual({ s0: { inicio: '09:20', fim: '10:00' } })
  expect(comAjuste({ s0: { ajuste: 15 } }, 's0', 0)).toEqual({})
  expect(comHorarios({ s0: { inicio: '09:00', fim: '10:00' } }, 's0', { inicio: '09:10', fim: '' })).toEqual({ s0: { inicio: '09:10' } })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/unit/andamento.test.js`
Expected: FAIL (`Cannot find module '../../src/lib/andamento.js'`)

- [ ] **Step 3: Implement `src/lib/andamento.js`** with the signatures above. Horas válidas pelo mesmo critério de `fixoValido` (`src/lib/atividades.js`); limites como constantes exportadas `AJUSTE_MAX = 595`, `DUR_MIN = 5`, `DUR_MAX = 600`.

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run tests/unit/andamento.test.js`
Expected: PASS (7 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/andamento.js tests/unit/andamento.test.js
git commit -m "feat: andamento do modo Agora guardado no aparelho (#14)"
```

---

### Task 2: Progresso sobre o dia efetivo e estado do cartão

**Files:**
- Modify: `src/lib/progresso.js`
- Test: `tests/unit/progresso.test.js` (os testes existentes continuam passando sem mudança)

**Interfaces:**
- Consumes: `normalizarAndamento`, `diaEfetivo`, `durEfetiva` (Task 1).
- Produces: `progressoDoDia(day, st, marcas, agoraMin, statsDe?) → Progresso`
  - `marcas`: `Andamento` ou formato antigo (normalizado dentro).
  - `statsDe(dia) → dayStats` — usado só quando há pulada ou ajuste (sem eles, vale `st`); sem `statsDe`, puladas/ajustes são ignorados.
  - `Progresso` = campos de hoje (`atual`, `proxima`, `atrasoMin`, `paradas`, `voltaAjustada`) e mais:
    - `estado: 'agora' | 'a-caminho' | 'fim' | null`, `alvo: number|null` (índice original sobre o qual o cartão age), `pelaHora: boolean`.
    - `desvioMin` (fim ajustado da parada do alvo − fim previsto do plano; positivo = atraso), `atrasoMin = max(0, desvioMin)`, `adiantadoMin = max(0, −desvioMin)`, `faltamMin` (fim ajustado do alvo − agora, quando estado `'agora'` e positivo; senão 0).
    - em cada `paradas[k]`: `pulada`, `inicioReal`, `fimReal` (minutos ou `null`), `dur` (efetiva).
  - Regras (spec §2): previsto = `st` do plano; só `inicio`/`fim` mudam a posição; sem marca de posição, `pelaHora: true` e vale o relógio sobre os horários do dia efetivo (dentro de uma parada → `'agora'` nela; num trecho ou antes da 1ª → `'a-caminho'` da próxima não pulada); com marcas, a última por índice decide (`inicio` sem `fim` → `'agora'`; `fim` → `'a-caminho'` da próxima não feita e não pulada, ou `'fim'`); com marcas, `atual = alvo` e `proxima` = a próxima não feita e não pulada depois dele. Uids das marcas que não estão no dia são ignorados.

- [ ] **Step 1: Write the failing tests** (acrescentar a `tests/unit/progresso.test.js`; usa o dia 17/05 já definido no arquivo: `d`, `st`, `u`)

```js
const statsDe = dia => dayStats(dia, byId)
test('pelo horário: dentro de uma parada é "agora"; num trecho é "a caminho" da próxima', () => {
  expect(progressoDoDia(d, st, {}, 630, statsDe)).toMatchObject({ estado: 'agora', alvo: 1, pelaHora: true })
  expect(progressoDoDia(d, st, {}, 605, statsDe)).toMatchObject({ estado: 'a-caminho', alvo: 1, pelaHora: true, atual: null })
})
test('Cheguei (início real) deixa a parada "agora", com o fim pelo início real', () => {
  const r = progressoDoDia(d, st, { [u[0]]: { fim: '10:05' }, [u[1]]: { inicio: '10:20' } }, 625, statsDe)
  expect(r).toMatchObject({ estado: 'agora', alvo: 1, atual: 1, proxima: 2, pelaHora: false })
  expect(r.paradas[1]).toMatchObject({ ini: 620, fim: 650, inicioReal: 620 })
  expect([r.desvioMin, r.atrasoMin, r.faltamMin]).toEqual([12, 12, 25])
})
test('depois do Feito é "a caminho" da seguinte', () => {
  expect(progressoDoDia(d, st, { [u[0]]: '10:05', [u[1]]: '10:55' }, 655, statsDe)).toMatchObject({ estado: 'a-caminho', alvo: 2 })
})
test('parada pulada sai do cálculo: o trecho parte da anterior de verdade', () => {
  const r = progressoDoDia(d, st, { [u[1]]: { pulada: true } }, 540, statsDe)
  const ef = dayStats({ ...d, stops: d.stops.filter((_, i) => i !== 1) }, byId)
  expect(r.paradas[1]).toMatchObject({ pulada: true })
  expect(r.paradas[2].ini).toBe(ef.inicios[1])
  expect(r.paradas[2].iniPrevisto).toBe(st.inicios[2])
})
test('ajuste de duração empurra as seguintes', () => {
  const r = progressoDoDia(d, st, { [u[0]]: { ajuste: 30 } }, 540, statsDe)
  expect(r.paradas[0].dur).toBe(d.stops[0].dur + 30)
  expect(r.paradas[1].ini).toBe(st.inicios[1] + 30)
})
test('adiantado: saída 20 min antes do previsto', () => {
  const r = progressoDoDia(d, st, { [u[0]]: { inicio: '09:18', fim: '09:43' } }, 585, statsDe)
  expect(r).toMatchObject({ estado: 'a-caminho', alvo: 1 })
  expect(r.adiantadoMin).toBeGreaterThanOrEqual(5)
})
test('uid que não é do dia é ignorado; marcas fora de ordem não inventam horário', () => {
  expect(progressoDoDia(d, st, { outro: { inicio: '09:00' } }, 630, statsDe)).toMatchObject({ estado: 'agora', alvo: 1, pelaHora: true })
  const r = progressoDoDia(d, st, { [u[2]]: { fim: '11:30' } }, 690, statsDe)
  expect(r).toMatchObject({ estado: 'a-caminho', alvo: 3 })
  expect([r.paradas[0].feita, r.paradas[0].fimReal]).toEqual([false, null])
})
test('tudo feito: estado "fim"', () => {
  const todos = Object.fromEntries(u.map(x => [x, '13:00']))
  expect(progressoDoDia(d, st, todos, 790, statsDe)).toMatchObject({ estado: 'fim', alvo: null })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/unit/progresso.test.js`
Expected: FAIL nos testes novos (`estado` indefinido); os antigos passam.

- [ ] **Step 3: Implement** em `src/lib/progresso.js`. Calcule os horários-base no dia efetivo (`statsDe(diaEfetivo(...).dia)` quando houver pulada/ajuste) e devolva-os nos índices originais; mantenha o recálculo a partir da última marca com `aplicarFixo` e a folga (`trecho(i)`) como hoje, agora também a partir de `inicio`. As puladas ficam com `ini`/`fim` = `null` e fora de `atual`/`proxima`.

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run tests/unit/progresso.test.js`
Expected: PASS (todos, antigos e novos)

- [ ] **Step 5: Commit**

```bash
git add src/lib/progresso.js tests/unit/progresso.test.js
git commit -m "feat: progresso do dia com chegada, pulo e ajuste, e estado do cartão (#14)"
```

---

### Task 3: Store — andamento, ações com Desfazer e plano B

**Files:**
- Modify: `src/store.js` (seção "modo Agora"; `aplicarPlanoB`)
- Modify: `src/components/PlanoB.vue`, `src/components/NesteDia.vue` (só trocar `feitos` pelo novo acesso; o visual novo da ficha é da Task 6)
- Test: `tests/e2e/agora-andamento.spec.js`

**Interfaces:**
- Consumes: Task 1 e Task 2.
- Produces (exportados do store; substituem `feitos`, que deixa de existir):
  - `andamento` (reactive `Andamento`), carregado com `migrarAndamento(chave nova, chave antiga)`; um `watch` grava a chave nova e a antiga (`fimsDoAndamento`).
  - `marcaDe(stopUid) → entrada | undefined`.
  - Ações, cada uma com aviso e Desfazer que volta ao `Andamento` de antes (cópia): `marcarChegada(stopUid)`, `marcarFeito(stopUid)` (nome mantido), `pularParada(stopUid)`, `voltarParada(stopUid)` (desfaz o pulo), `ajustarDuracao(stopUid, delta)`, `voltarAoPrevisto(stopUid)`, `corrigirHorarios(stopUid, { inicio, fim }) → true | mensagem de erro` (sem aviso: a janela confirma), `desfazerFeito(stopUid)` (apaga `inicio` e `fim`).
  - `progressoDe(dayIdx)` passa `statsDe = d => dayStats(d, byId, plan.limitesEsforco)`.
  - `ehHojeNaViagem(dayIdx) → boolean` (`dayIdx === diaHojeIdx.value`).
  - `aplicarPlanoB`: recusa se `marcaDe(uid)` tem `inicio` ou `fim`; ao trocar, apaga `pulada` e `ajuste` da parada (Desfazer do plano B devolve também essas marcas).
  - `PlanoB.vue` mostra "parada já feita" quando a parada tem `inicio` ou `fim`.

- [ ] **Step 1: Write the failing e2e tests** (`tests/e2e/agora-andamento.spec.js`, só no PC; `?hoje=2027-05-17&hora=10:30`, plano de referência)

```js
test('"Feito" marcado na versão anterior continua depois da atualização', async ({ page }) => {
  // grava só a chave antiga, como a versão publicada, e abre
  // espera: .stop.feita do Rockefeller; chave nova criada com { fim }; chave antiga mantida
})
test('andamento não vai para o arquivo exportado', async ({ page }) => {
  // marca Feito, exporta: o JSON não tem "andamento", nem inicio/fim/pulada/ajuste em parada nenhuma
})
test('plano B: recusado com chegada registrada; numa parada pulada troca e limpa o pulo', async ({ page }) => {
  // planoB { chuva: 'NYC-07-01' } na parada atual; Cheguei → ficha não oferece "Usar"
  // outra parada pulada → "Usar" → a parada nova não está pulada (sem selo "pulada")
})
```

Cada teste com as asserções descritas no comentário (seletores atuais: `.stop.feita`, `.ficha .plano-b .pb-linha`, botão `Usar`; chaves de `localStorage` dos Global Constraints).

- [ ] **Step 2: Run to verify it fails**

Run: `npm run test:e2e -- tests/e2e/agora-andamento.spec.js`
Expected: FAIL (chave nova inexistente; `andamento` não existe)

- [ ] **Step 3: Implement** no store e nos dois componentes, com as interfaces acima. As ações usam as transformações da Task 1 com `hhmm(relogio.minutos)` (depois de `atualizarRelogio()`); o aviso usa `notify(msg, { rotulo: 'Desfazer', fn })` como as outras ações.

- [ ] **Step 4: Run to verify it passes**

Run: `npm test && npm run test:e2e -- tests/e2e/agora-andamento.spec.js tests/e2e/agora.spec.js tests/e2e/planoB.spec.js tests/e2e/divida3.spec.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/store.js src/components/PlanoB.vue src/components/NesteDia.vue tests/e2e/agora-andamento.spec.js
git commit -m "feat: andamento no store com Desfazer, chave antiga preservada e plano B protegido (#14)"
```

---

### Task 4: Cartão Agora — estados, contexto e ações

**Files:**
- Modify: `src/components/CartaoAgora.vue`
- Create: `src/components/CorrigirHorario.vue` (janela pequena com `useJanela`, dois `<input type="time">`: "Chegou às", "Saiu às")
- Modify: `src/style.css` (classes do cartão; alvos ≥ 44 px no celular)
- Test: `tests/e2e/agora-cartao.spec.js`

**Interfaces:**
- Consumes: `progressoDe` (`estado`, `alvo`, `pelaHora`, `atrasoMin`, `adiantadoMin`, `faltamMin`, `paradas[k].inicioReal`), ações da Task 3, `detalhesLocais` (`endereco`), `reservaDaParada`/`resumoReserva` (`src/lib/reservas.js`), `nomeDaParada`/`destinoDaParada` (`src/lib/atividades.js`), `comoChegarUrl` (`src/lib/links.js`).
- Produces: `CorrigirHorario.vue` com props `{ stopUid: String }` e evento `fechar`.
- Sem internet (spec §5): os detalhes turísticos já são pedidos 1,5 s depois de abrir (`setTimeout(() => carregarDetalhes(), 1500)` em `src/store.js`) e ficam no precache do service worker — nada a fazer além de mostrar o endereço; "Como chegar" continua link.
- Layout (spec §3): rótulo "Agora" ou "A caminho de", com "(pelo horário)" quando `pelaHora`; linha "chegou HH:MM (prev. HH:MM) · faltam N min"; linha de contexto só com o que existe (endereço da atividade ou dos detalhes · resumo da reserva · "fixo HH:MM"); observação da parada recolhida numa linha; ações: estado `'agora'` → Feito · Pular · −15 · +15 · Corrigir, e "Próxima" com Como chegar; estado `'a-caminho'` → Cheguei · Pular, Como chegar para o alvo e "Depois" com a seguinte; estado `'fim'` → "Última parada do dia".

- [ ] **Step 1: Write the failing e2e tests** (`tests/e2e/agora-cartao.spec.js`, PC e celular salvo indicado)

```js
test('pelo horário, no trecho: "A caminho de" com Cheguei e Como chegar para ela')
  // ?hoje=2027-05-17&hora=10:05 → .cartao-agora contém "A caminho de", "(pelo horário)", "St. Patrick"; botão Cheguei; link Como chegar aponta St. Patrick (href com as coordenadas dela)
test('Cheguei → "Agora" com chegou/prev./faltam; Feito → "A caminho de" a seguinte; Desfazer volta')
  // 10:20 Cheguei → "chegou 10:20 (prev. 10:08)" e "faltam"; Feito → "A caminho de" FAO; toast Desfazer → volta ao "Agora"
test('Pular a parada do alvo: ela fica de fora e o cartão vai para a seguinte')
test('−15/+15 mudam o "faltam" e o horário das seguintes; nunca abaixo de 5 min')
test('Corrigir: saída antes da chegada é recusada com explicação; horário válido é gravado')
test('contexto: reserva e horário fixo aparecem; sem endereço conhecido, nada de endereço')
test('celular: botões do cartão com 44 px')
```

Cada `test(...)` com as asserções indicadas no comentário, usando os textos exatos dos Global Constraints.

- [ ] **Step 2: Run to verify it fails**

Run: `npm run test:e2e -- tests/e2e/agora-cartao.spec.js`
Expected: FAIL (textos e botões novos ausentes)

- [ ] **Step 3: Implement** `CartaoAgora.vue` e `CorrigirHorario.vue`. Ícones Lucide (`Navigation`, `Check`, `MapPinned`, `SkipForward`, `Minus`, `Plus`, `Clock`), importados um a um.

- [ ] **Step 4: Run to verify it passes**

Run: `npm run test:e2e -- tests/e2e/agora-cartao.spec.js tests/e2e/agora.spec.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/CartaoAgora.vue src/components/CorrigirHorario.vue src/style.css tests/e2e/agora-cartao.spec.js
git commit -m "feat: cartão Agora com chegada, saída, pulo, ajuste e correção de horário (#14)"
```

---

### Task 5: "Perto daqui"

**Files:**
- Create: `src/lib/pertoDaqui.js`
- Modify: `src/components/CartaoAgora.vue` (botão "Perto daqui" e lista dentro do cartão)
- Test: `tests/unit/perto-daqui.test.js`, `tests/e2e/agora-cartao.spec.js`

**Interfaces:**
- Consumes: `hav` (`src/lib/calculos.js`), `classeDe` (`src/lib/curadoria.js`), `MOTIVOS` (`src/lib/planoB.js`).
- Produces: `pertoDaqui({ origem: {lat,lng}, day, paraIdx: number|null, items, byId, curadoria }) → { planoB: [{ motivo, id }], locais: [{ id, km }] }`
  - `planoB`: as alternativas de `day.stops[paraIdx].planoB` (na ordem de `MOTIVOS`), se houver.
  - `locais`: até 5 do catálogo, do mais perto ao mais longe de `origem`, sem os ids já no dia, sem os de classe `'descartado'` e sem os do `planoB`.
- Origem no cartão (spec §3): estado `'agora'` → a parada do alvo; `'a-caminho'` → a última feita; sem nenhuma → `HOTEL` (`src/lib/constantes.js`). `paraIdx`: `'agora'` → a "Próxima"; `'a-caminho'` → o alvo. Atividade sem posição como origem → a anterior com posição, senão o hotel.

- [ ] **Step 1: Write the failing tests**

```js
// tests/unit/perto-daqui.test.js (catálogo real; dia com 2 locais de Midtown)
test('até 5 locais, do mais perto ao mais longe, sem os do dia e sem os descartados', () => {
  // origem = Rockefeller; curadoria marca o 1º mais perto como descartado
  // espera: 5 itens, km crescente, nenhum id do dia, o descartado ausente
})
test('plano B da parada para onde o grupo vai vem primeiro e não se repete na lista', () => {})
```

```js
// tests/e2e/agora-cartao.spec.js
test('"Perto daqui" lista o plano B e locais próximos; tocar abre a ficha do local')
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/unit/perto-daqui.test.js`
Expected: FAIL (`Cannot find module`)

- [ ] **Step 3: Implement** `pertoDaqui` e a lista no cartão (tocar → `abrirFicha(id)`; distância com `fmtKm`).

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run tests/unit/perto-daqui.test.js && npm run test:e2e -- tests/e2e/agora-cartao.spec.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/pertoDaqui.js src/components/CartaoAgora.vue tests/unit/perto-daqui.test.js tests/e2e/agora-cartao.spec.js
git commit -m "feat: Perto daqui no cartão Agora (#14)"
```

---

### Task 6: Linha do tempo e ficha da parada

**Files:**
- Modify: `src/components/Dia.vue` (parada pulada riscada com selo "pulada"; selo "a caminho" quando `estado === 'a-caminho'` e `atual === k`)
- Modify: `src/components/NesteDia.vue` ("Chegou às · Saiu às", "Pulada" com Desfazer; no dia de hoje durante a viagem, o controle de duração usa `ajustarDuracao`, mostra "(previsto N min)" e "voltar ao previsto")
- Modify: `src/style.css`
- Test: `tests/e2e/agora-andamento.spec.js`

**Interfaces:**
- Consumes: `progressoDe`, `marcaDe`, `ehHojeNaViagem`, `ajustarDuracao`, `voltarAoPrevisto`, `voltarParada`, `desfazerFeito` (Task 3); `durEfetiva` (Task 1).

- [ ] **Step 1: Write the failing e2e tests**

```js
test('parada pulada aparece riscada com o selo "pulada" e volta pela ficha')
test('ficha no dia de hoje: Chegou às/Saiu às; duração muda só no aparelho, com (previsto N min) e voltar ao previsto')
  // depois do +15 pela ficha: plano salvo (nyc2027-plan-v1) com a mesma dur; andamento com ajuste 15
test('ficha em outro dia: duração continua mudando o plano')
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm run test:e2e -- tests/e2e/agora-andamento.spec.js`
Expected: FAIL nos testes novos

- [ ] **Step 3: Implement** em `Dia.vue` e `NesteDia.vue`.

- [ ] **Step 4: Run to verify it passes**

Run: `npm test && npm run test:e2e`
Expected: PASS (suíte inteira)

- [ ] **Step 5: Commit**

```bash
git add src/components/Dia.vue src/components/NesteDia.vue src/style.css tests/e2e/agora-andamento.spec.js
git commit -m "feat: parada pulada na linha do tempo e andamento na ficha (#14)"
```

---

### Task 7: Fechamento

**Files:**
- Modify: `CHANGELOG.md` ("[Não publicado]" → "Adicionado"), `docs/contrato-dados/PLANO.md` (tabela do `localStorage`: `nyc2027-andamento-v1`, e a frase de que andamento nunca vai no plano)
- Test: `tests/unit/docs-modelo.test.js` (deve continuar passando)

- [ ] **Step 1:** Atualizar os dois documentos.
- [ ] **Step 2:** Run: `npm test && npm run build && npm run check:bundle && npm run test:e2e` — Expected: tudo verde, JS inicial ≤ 200 KB.
- [ ] **Step 3: Commit**

```bash
git add CHANGELOG.md docs/contrato-dados/PLANO.md
git commit -m "docs: modo Agora aprimorado no CHANGELOG e no modelo de dados (#14)"
```

- [ ] **Step 4:** Revisão independente da branch inteira; correções com teste; marcar as caixas da #14 (com `Closes #14` no último commit, para fechar ao publicar).

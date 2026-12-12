import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import { normalizarPlano, paraExportar } from '../../src/lib/plano.js'
import { pareceSegredo } from '../../src/lib/reservas.js'
import { lerPlano } from '../../src/lib/validacao.js'
import { soltarDeDias, soltosAoTrocar } from '../../src/lib/lancamentos.js'
import { gravarComEspaco, CACHES_REFEITOS } from '../../src/lib/espaco.js'
import { readFileSync } from 'node:fs'
import { CHAVE_VERSOES } from '../../src/lib/versoes.js'

// Dívida, rodada 3 (itens de alto risco de #24, #25 e #38). Dados FICTÍCIOS.
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const ID = catalogo.items[0].id, ID2 = catalogo.items[1].id
const lanc = (uid, extra = {}) => ({ uid, categoria: 'ingressos', descricao: 'x', valor: 10, moeda: 'USD', situacao: 'pago', ...extra })

// ---------- #24: ids com nome de protótipo (corrigido em 6ca979e; este teste guarda a correção) ----------
test('ids "constructor", "__proto__" e "toString" não sobrevivem à normalização (paradas, curadoria e capas)', () => {
  const p = JSON.parse(`{
    "days": [{ "date": "2027-05-16", "stops": [{ "id": "constructor" }, { "id": "__proto__" }, { "id": "toString" }, { "id": "${ID}" }] }],
    "curadoria": { "constructor": { "c": "quero" }, "__proto__": { "c": "quero" }, "toString": { "c": "quero" } },
    "covers": { "constructor": { "thumb": "a", "big": "b" }, "__proto__": { "thumb": "a", "big": "b" }, "toString": { "thumb": "a", "big": "b" } }
  }`)
  const r = normalizarPlano(p, byId)
  expect(r.days[0].stops.map(s => s.id)).toEqual([ID])
  expect(Object.keys(r.curadoria)).toEqual([])
  expect(Object.keys(r.covers)).toEqual([])
  expect(Object.getPrototypeOf(r.curadoria)).toBe(Object.prototype)
})

// ---------- #38 (#12 reservas): detector de cartão só com prefixo e tamanho de bandeira ----------
test('pareceSegredo reconhece cartões das bandeiras comuns', () => {
  for (const n of ['4111 1111 1111 1111', '5555555555554444', '2223003122003222', '378282246310005',
    '6011111111111117', '3530111333300000', '36227206271667', '6362970000457013', '3841000000000007']) {
    expect(pareceSegredo(`cartão ${n}`), n).toBe('cartao')
  }
})

test('pareceSegredo deixa passar números longos que não são de cartão, mesmo passando no Luhn', () => {
  // bilhete aéreo de 13 dígitos, id de 15 dígitos começando em 4, de 14 começando em 5, de 18 e de 16 começando em 3
  for (const n of ['2351234567894', '412345678901233', '51234567890127', '312345678901234563', '3123456789012341']) {
    expect(pareceSegredo(`reserva ${n}`), n).toBeNull()
  }
})

// ---------- #25: exportar com a data nova sempre vencendo ----------
test('paraExportar põe a data da exportação por cima de um "exported" antigo guardado no plano', () => {
  const p = { version: 4, exported: '2026-01-01T00:00:00.000Z', days: [] }
  expect(paraExportar(p, '2026-12-12T10:00:00.000Z').exported).toBe('2026-12-12T10:00:00.000Z')
  expect(p.exported).toBe('2026-01-01T00:00:00.000Z') // não mexe no plano
})

// ---------- #38 (dívida 2): referências mantidas para o Desfazer não viram "ignorados" em outro aparelho ----------
const comReferenciasDoDesfazer = () => ({
  days: [{ uid: 'd1', date: '2027-05-16', stops: [{ uid: 's2', id: ID2, evento: 'ev9' }] }],
  lancamentos: [lanc('l1', { parada: 's1' }), lanc('l2', { dia: 'd9' })],
})
test('paraExportar solta as referências que o app deixa penduradas para o Desfazer', () => {
  const r = paraExportar(comReferenciasDoDesfazer(), '2026-12-12T10:00:00.000Z')
  expect(r.days[0].stops[0].evento).toBeUndefined()
  expect(r.lancamentos.map(l => [l.parada, l.dia])).toEqual([[undefined, undefined], [undefined, undefined]])
})
test('importar "Tudo" de um arquivo com referências do Desfazer não acusa nada ignorado', () => {
  const r = lerPlano(JSON.stringify(comReferenciasDoDesfazer()), byId)
  expect(r.avisos).toEqual([])
  expect(r.plano.lancamentos.map(l => l.uid)).toEqual(['l1', 'l2'])
})

// ---------- #38 (#11 lançamentos): trocar os dias solta ingressos ligados a paradas — com aviso ----------
const baseComIngresso = () => normalizarPlano({ days: [{ uid: 'd1', date: '2027-05-16', stops: [{ uid: 's1', id: ID }] }],
  lancamentos: [lanc('l1', { parada: 's1' }), lanc('l2')] }, byId)
test('soltarDeDias conta os lançamentos que perdem a parada ou o dia e devolve a lista sem essas ligações', () => {
  const base = baseComIngresso()
  // dia d1 continua, parada s1 sai: l1 fica no dia; l2 (da viagem inteira) não conta
  const mesmoDia = soltarDeDias(base.lancamentos, [{ uid: 'd1', stops: [{ uid: 's2' }] }])
  expect(mesmoDia.soltos).toBe(1)
  expect(mesmoDia.lista.map(l => [l.uid, l.parada, l.dia])).toEqual([['l1', undefined, 'd1'], ['l2', undefined, undefined]])
  // dias novos (proposta inicial): vira da viagem inteira
  const outros = soltarDeDias(base.lancamentos, [{ uid: 'dx', stops: [] }])
  expect(outros.soltos).toBe(1)
  expect(outros.lista[0].dia).toBeUndefined()
  expect(soltarDeDias(base.lancamentos, base.days).soltos).toBe(0)
  expect(soltarDeDias(undefined, base.days)).toEqual({ lista: undefined, soltos: 0 })
})
test('importar "Só o roteiro" sem a parada de um ingresso avisa com clareza, sem o aviso genérico', () => {
  const arquivo = { days: [{ uid: 'd1', date: '2027-05-16', stops: [{ uid: 's2', id: ID2 }] }] }
  const r = lerPlano(JSON.stringify(arquivo), byId, { base: baseComIngresso() })
  expect(r.avisos).toContain('1 lançamento de custo perde a ligação com a parada ou o dia que sai do roteiro')
  expect(r.avisos.join('\n')).not.toContain('Campos ignorados em')
  expect(r.plano.lancamentos.find(l => l.uid === 'l1')).toMatchObject({ dia: 'd1' })
})

// ---------- #25: salvar o plano com o navegador sem espaço ----------
// armazenamento com limite de caracteres (chaves + valores), como o localStorage cheio
function armazenamento(limite, inicial = {}) {
  const m = new Map(Object.entries(inicial))
  const tamanho = () => [...m].reduce((n, [k, v]) => n + k.length + v.length, 0)
  return {
    m,
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem(k, v) {
      const antes = m.get(k)
      m.set(k, String(v))
      if (tamanho() > limite) { antes === undefined ? m.delete(k) : m.set(k, antes); throw new Error('QuotaExceededError') }
    },
    removeItem: k => { m.delete(k) },
  }
}
const CACHES = ['cache-a', 'cache-b']
const versao = (em, n) => ({ em, motivo: 'x', plano: { days: [], nota: 'v'.repeat(n) } })
const versoesGuardadas = st => JSON.parse(st.getItem(CHAVE_VERSOES) || '[]').map(v => v.em)

test('gravarComEspaco grava direto quando cabe, sem apagar nada', () => {
  const st = armazenamento(1000, { 'cache-a': 'a'.repeat(100) })
  expect(gravarComEspaco(st, 'plano', 'p'.repeat(200), CACHES)).toEqual({ ok: true, liberou: false })
  expect(st.getItem('cache-a')).not.toBeNull()
})
test('sem espaço, apaga os caches na ordem até caber e não toca nas Versões', () => {
  const st = armazenamento(700, { 'cache-a': 'a'.repeat(300), 'cache-b': 'b'.repeat(100), [CHAVE_VERSOES]: JSON.stringify([versao('2', 10)]) })
  expect(gravarComEspaco(st, 'plano', 'p'.repeat(300), CACHES)).toEqual({ ok: true, liberou: true })
  expect(st.getItem('cache-a')).toBeNull()
  expect(st.getItem('cache-b')).not.toBeNull()
  expect(versoesGuardadas(st)).toEqual(['2'])
})
test('sem caches para apagar, descarta as Versões mais antigas só até caber, nunca a mais nova', () => {
  const tres = () => armazenamento(1000, { [CHAVE_VERSOES]: JSON.stringify([versao('3', 200), versao('2', 200), versao('1', 200)]) })
  const st = tres()
  expect(gravarComEspaco(st, 'plano', 'p'.repeat(300), CACHES)).toEqual({ ok: true, liberou: true })
  expect(versoesGuardadas(st)).toEqual(['3', '2'])
  expect(st.getItem('plano')).toBe('p'.repeat(300))
  const maior = tres()
  expect(gravarComEspaco(maior, 'plano', 'p'.repeat(600), CACHES)).toEqual({ ok: true, liberou: true })
  expect(versoesGuardadas(maior)).toEqual(['3'])
})
test('as chaves de cache liberadas existem nos módulos que as criam', () => {
  const fonte = f => readFileSync(new URL(`../../src/lib/${f}`, import.meta.url), 'utf8')
  const todas = ['rotas.js', 'geocodificar.js', 'fotos.js'].map(fonte).join('\n')
  for (const c of CACHES_REFEITOS) expect(todas, c).toContain(`'${c}'`)
})
test('se nem assim cabe: não grava, mantém o plano anterior e devolve as Versões (só os caches saem)', () => {
  const st = armazenamento(600, { plano: 'velho', 'cache-a': 'a'.repeat(50), [CHAVE_VERSOES]: JSON.stringify([versao('2', 200), versao('1', 100)]) })
  expect(gravarComEspaco(st, 'plano', 'p'.repeat(500), CACHES)).toEqual({ ok: false, liberou: true })
  expect(versoesGuardadas(st)).toEqual(['2', '1'])
  expect(st.getItem('cache-a')).toBeNull()
  expect(st.getItem('plano')).toBe('velho')
  const semCache = armazenamento(600, { plano: 'velho', [CHAVE_VERSOES]: JSON.stringify([versao('2', 200), versao('1', 100)]) })
  expect(gravarComEspaco(semCache, 'plano', 'p'.repeat(500), CACHES)).toEqual({ ok: false, liberou: false })
  expect(versoesGuardadas(semCache)).toEqual(['2', '1'])
})

// ---------- revisão da rodada 3 ----------
test('soltosAoTrocar só conta ligações que valiam antes da troca (as do Desfazer já penduradas não contam)', () => {
  const antes = [{ uid: 'd1', stops: [{ uid: 's1' }] }]
  const lista = [lanc('l1', { parada: 's1', dia: 'd1' }), lanc('l3', { parada: 'sumiu' }), lanc('l4', { dia: 'd-sumiu' })]
  const r = soltosAoTrocar(lista, antes, [{ uid: 'dx', stops: [] }])
  expect(r.soltos).toBe(1)
  expect(r.lista.map(l => [l.uid, l.parada, l.dia])).toEqual([['l1', undefined, undefined], ['l3', undefined, undefined], ['l4', undefined, undefined]])
})
test('"Só o roteiro": parada que a normalização descarta (local desconhecido) também conta, com o aviso próprio', () => {
  const arquivo = { days: [{ uid: 'd1', date: '2027-05-16', stops: [{ uid: 's1', id: 'NYC-99-99' }, { uid: 's2', id: ID2 }] }] }
  const r = lerPlano(JSON.stringify(arquivo), byId, { base: baseComIngresso() })
  expect(r.avisos).toContain('1 lançamento de custo perde a ligação com a parada ou o dia que sai do roteiro')
  expect(r.avisos.join('\n')).not.toContain('Campos ignorados em')
})
test('"Só o roteiro": referência do Desfazer já pendurada no plano atual não vira aviso', () => {
  const base = baseComIngresso()
  base.lancamentos.push(lanc('l9', { parada: 'removida' }))
  const arquivo = { days: [{ uid: 'd1', date: '2027-05-16', stops: [{ uid: 's1', id: ID }] }] }
  expect(lerPlano(JSON.stringify(arquivo), byId, { base }).avisos.join('\n')).not.toMatch(/lançamento/)
})

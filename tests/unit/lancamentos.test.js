import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import { CATEGORIAS, SITUACOES, normalizarLancamentos, refsDoPlano, totaisDeCustos, ingressosLancados } from '../../src/lib/lancamentos.js'
import { custoDaViagem, custoDaParada } from '../../src/lib/custos.js'

// dados FICTÍCIOS de teste
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const preco = valor => ({ precos: { valor: { moeda: 'USD', tipo: 'fixo', ...valor }, status: 'estimado', fonte: 'x', referencia: '2026-12' } })
const DET = { 'NYC-01-02': preco({ adulto: 30, crianca: 17 }) }
const GRUPO = { pessoas: [{ uid: 'p1', faixa: 'adulto' }, { uid: 'p2', faixa: 'crianca' }] }
const DAYS = [
  { uid: 'd1', date: '17/05 seg', start: '09:00', back: true, stops: [{ uid: 's1', id: 'NYC-01-02', dur: 30, note: '', mode: 'auto' }] },
  { uid: 'd2', date: '18/05 ter', start: '09:00', back: true, stops: [] },
]
const L = extra => ({ uid: 'l' + Math.random().toString(36).slice(2, 6), categoria: 'hospedagem', descricao: 'Hotel', valor: 1000, moeda: 'USD', situacao: 'pago', ...extra })
const totais = (lancamentos, { grupo = GRUPO, cambio } = {}) => {
  const excluir = ingressosLancados(lancamentos)
  return totaisDeCustos({ days: DAYS, lancamentos, custosAuto: custoDaViagem(DAYS, byId, DET, grupo, excluir), grupo, cambio })
}

test('categorias e situações na ordem', () => {
  expect(CATEGORIAS.map(c => c.k)).toEqual(['ingressos', 'alimentacao', 'transporte', 'hospedagem', 'estacionamento', 'pedagios', 'taxas', 'impostos', 'gorjetas', 'compras', 'outros'])
  expect(SITUACOES.map(s => s.k)).toEqual(['estimado', 'confirmado', 'pago', 'pendente'])
})

test('normalização', () => {
  const refs = refsDoPlano(DAYS, GRUPO)
  const l = normalizarLancamentos([
    L({ uid: 'ok', dia: 'd1', parada: 's1', participantes: ['p1', 'zz'], desconto: 100, obs: 'x'.repeat(250), descricao: 'y'.repeat(90) }),
    L({ categoria: 'xyz' }), L({ situacao: 'talvez' }), L({ valor: -1 }), L({ moeda: 'EUR' }),
    L({ uid: 'semdia', dia: 'zz', parada: 's1', desconto: 2000 }),
  ], refs)
  expect(l.map(x => x.uid)).toEqual(['ok', 'semdia'])
  expect(l[0]).toMatchObject({ dia: 'd1', parada: 's1', participantes: ['p1'], desconto: 100 })
  expect(l[0].obs).toHaveLength(200)
  expect(l[0].descricao).toHaveLength(80)
  expect('dia' in l[1] || 'parada' in l[1] || 'desconto' in l[1]).toBe(false)
  expect(normalizarLancamentos([], refs)).toBeUndefined()
  expect(normalizarLancamentos('x', refs)).toBeUndefined()
  expect(normalizarLancamentos(Array.from({ length: 310 }, () => L()), refs)).toHaveLength(300)
})

test('totais por situação, categoria e dia (com a estimativa automática)', () => {
  const t = totais([L(), L({ categoria: 'alimentacao', valor: 200, situacao: 'estimado', dia: 'd2' }), L({ categoria: 'transporte', valor: 50, situacao: 'pendente', desconto: 10, dia: 'd1' })])
  // estimativa automática: Rockefeller 30 + 17 = 47
  expect(t.usd).toBe(47 + 1000 + 200 + 40)
  expect(t.porSituacao).toEqual({ estimado: 47 + 200, confirmado: 0, pago: 1000, pendente: 40 })
  expect(t.porCategoria.find(c => c.k === 'ingressos')).toMatchObject({ usd: 47, estimado: true })
  expect(t.porCategoria.find(c => c.k === 'hospedagem').usd).toBe(1000)
  expect(t.porDia.map(d => [d.rotulo, d.usd])).toEqual([['Viagem inteira', 1000], ['17/05 seg', 47 + 40], ['18/05 ter', 200]])
  expect(t.porDestino).toEqual([{ k: 'nyc', rotulo: 'Nova York', usd: t.usd, brlSemCambio: 0 }])
})

test('real sem câmbio fica à parte; com câmbio converte', () => {
  const sem = totais([L({ moeda: 'BRL', valor: 540 })])
  expect(sem.usd).toBe(47)
  expect(sem.brlSemCambio).toBe(540)
  const com = totais([L({ moeda: 'BRL', valor: 540 })], { cambio: { brlPorUsd: 5.4, data: '2026-12-11' } })
  expect(com.usd).toBeCloseTo(47 + 100, 9)
  expect(com.brlSemCambio).toBe(0)
})

test('por pessoa: estimativa pela faixa e lançamentos divididos entre os participantes', () => {
  const t = totais([L({ valor: 100 }), L({ categoria: 'compras', valor: 30, participantes: ['p2'] })])
  expect(t.porPessoa).toEqual([
    { uid: 'p1', rotulo: 'Pessoa 1', usd: 30 + 50, brlSemCambio: 0 },
    { uid: 'p2', rotulo: 'Pessoa 2', usd: 17 + 50 + 30, brlSemCambio: 0 },
  ])
  expect(totais([L()], { grupo: null }).porPessoa).toBeNull()
})

test('lançamento de ingresso substitui a estimativa', () => {
  const lanc = [L({ categoria: 'ingressos', valor: 60, situacao: 'pago', dia: 'd1', parada: 's1' })]
  const t = totais(lanc)
  expect(t.usd).toBe(60)
  expect(t.porCategoria.find(c => c.k === 'ingressos')).toMatchObject({ usd: 60, estimado: false })
  expect(custoDaParada(DAYS[0], 0, byId, DET, GRUPO, ingressosLancados(lanc))).toMatchObject({ estado: 'lancado', usd: 0 })
})

test('não estimado vem da estimativa automática', () => {
  const days = [{ ...DAYS[0], stops: [...DAYS[0].stops, { uid: 's2', id: 'NYC-01-04', dur: 30, note: '', mode: 'auto' }] }]
  const t = totaisDeCustos({ days, lancamentos: [], custosAuto: custoDaViagem(days, byId, DET, GRUPO), grupo: GRUPO })
  expect(t.naoEstimado).toBe(1)
})

test('participantes que saíram do grupo: o lançamento volta a ser de todos', () => {
  const t = totais([L({ valor: 100, participantes: ['saiu'] })])
  expect(t.porPessoa.map(p => p.usd)).toEqual([30 + 50, 17 + 50])
})

import { somaLancamentos } from '../../src/lib/lancamentos.js'
test('soma de lançamentos (com filtro)', () => {
  const ls = [L({ valor: 100, dia: 'd1' }), L({ valor: 540, moeda: 'BRL' }), L({ valor: 50, desconto: 10, dia: 'd1' })]
  expect(somaLancamentos(ls, undefined)).toEqual({ usd: 140, brlSemCambio: 540, n: 3 })
  expect(somaLancamentos(ls, undefined, l => l.dia === 'd1')).toEqual({ usd: 140, brlSemCambio: 0, n: 2 })
  expect(somaLancamentos(undefined, undefined)).toEqual({ usd: 0, brlSemCambio: 0, n: 0 })
})

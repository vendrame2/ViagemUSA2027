import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import { dataISOValida } from '../../src/lib/datas.js'
import { normalizarEventos } from '../../src/lib/eventos.js'
import { normalizarReserva } from '../../src/lib/reservas.js'
import { normalizarCambio, custoDaViagem } from '../../src/lib/custos.js'
import { totaisDeCustos } from '../../src/lib/lancamentos.js'
import { copiaDoDia } from '../../src/lib/plano.js'

// Dívida #38, rodada 1. Dados FICTÍCIOS.
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))

test('datas AAAA-MM-DD inexistentes são recusadas (eventos, reservas, câmbio)', () => {
  expect(dataISOValida('2027-02-28')).toBe(true)
  expect(dataISOValida('2028-02-29')).toBe(true)
  for (const d of ['2027-02-30', '2027-13-01', '2027-04-31', '2027-5-1', 'x']) expect(dataISOValida(d), d).toBe(false)
  expect(normalizarEventos([{ uid: 'e', nome: 'E', inicio: '2027-02-30', status: 'previsao' }])).toBeUndefined()
  expect(normalizarReserva({ status: 'pendente', data: '2027-02-30', prazoCancelamento: '2027-04-31' })).toEqual({ status: 'pendente' })
  expect(normalizarCambio({ brlPorUsd: 5, data: '2027-02-30' })).toBeUndefined()
})

test('por pessoa: a divisão distribui os centavos (a soma bate com o total)', () => {
  const days = [{ uid: 'd1', date: '17/05 seg', start: '09:00', back: true, note: '', stops: [] }]
  const grupo = { pessoas: [{ uid: 'a', faixa: 'adulto' }, { uid: 'b', faixa: 'adulto' }, { uid: 'c', faixa: 'adulto' }] }
  const lanc = [{ uid: 'l', categoria: 'outros', descricao: 'x', valor: 100, moeda: 'USD', situacao: 'pago' }]
  const t = totaisDeCustos({ days, lancamentos: lanc, custosAuto: custoDaViagem(days, byId, null, grupo), grupo })
  expect(t.porPessoa.map(p => p.usd)).toEqual([33.34, 33.33, 33.33])
  expect(Math.round(t.porPessoa.reduce((s, p) => s + p.usd, 0) * 100)).toBe(10000)
})

test('duplicar uma cópia não repete "Cópia ·" no tema', () => {
  const dia = { uid: 'd', date: '17/05 seg', title: 'Midtown', start: '09:00', back: true, note: '', stops: [] }
  const c1 = copiaDoDia(dia)
  expect(c1.title).toBe('Cópia · Midtown')
  expect(copiaDoDia(c1).title).toBe('Cópia · Midtown')
  expect(copiaDoDia(copiaDoDia({ ...dia, title: '' })).title).toBe('Cópia')
})

// ---------- revisão da rodada 1 ----------
import { lerTaxa } from '../../src/lib/dinheiro.js'
test('câmbio aceita até 4 casas decimais (cotação do banco/PTAX), com vírgula ou ponto', () => {
  expect(lerTaxa('5,4321')).toBe(5.4321)
  expect(lerTaxa('5.4321')).toBe(5.4321)
  expect(lerTaxa('5,40')).toBe(5.4)
  expect(lerTaxa(' 6 ')).toBe(6)
  for (const t of ['abc', '5,12345', '', '5,4,3', '-5']) expect(lerTaxa(t), t).toBeNaN()
})

test('título da cópia: só o prefixo "Cópia ·" é tratado', () => {
  const dia = t => ({ uid: 'd', date: '', title: t, start: '09:00', back: true, note: '', stops: [] })
  expect(copiaDoDia(dia('Cópias do museu')).title).toBe('Cópia · Cópias do museu')
  expect(copiaDoDia(dia('Cópia · Cópia · Midtown')).title).toBe('Cópia · Midtown')
  expect(copiaDoDia(dia('Cópia')).title).toBe('Cópia')
})

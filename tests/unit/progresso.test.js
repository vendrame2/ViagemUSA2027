import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import referencia from '../fixtures/proposta-referencia.json'
const proposal = () => structuredClone(referencia)
import { dayStats } from '../../src/lib/calculos.js'
import { progressoDoDia } from '../../src/lib/progresso.js'

const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const d = proposal().days[1] // 17/05: Rockefeller, St. Patrick's, FAO Schwarz, Top of the Rock
const st = dayStats(d, byId)
const u = d.stops.map(s => s.uid)

test('dayStats expõe inícios e fins em minutos', () => {
  expect(st.inicios).toEqual([558, 608, 644, 705])
  expect(st.fins).toEqual([603, 638, 704, 780])
})

test('sem marcações vale o relógio (10:30)', () => {
  const r = progressoDoDia(d, st, {}, 630)
  expect([r.atual, r.proxima]).toEqual([1, 2])
  expect(r.paradas.map(p => p.ini)).toEqual([558, 608, 644, 705])
})

test('no deslocamento não há atual (10:05)', () => {
  expect(progressoDoDia(d, st, {}, 605)).toMatchObject({ atual: null, proxima: 1 })
})

test('antes da 1ª parada (09:05)', () => {
  expect(progressoDoDia(d, st, {}, 545)).toMatchObject({ atual: null, proxima: 0 })
})

test('Feito às 10:55 recalcula a partir dali', () => {
  const r = progressoDoDia(d, st, { [u[0]]: '10:05', [u[1]]: '10:55' }, 655)
  expect([r.atual, r.proxima]).toEqual([2, 3])
  expect(r.paradas[2]).toMatchObject({ ini: 661, fim: 721, iniPrevisto: 644 }) // FAO 11:01
  expect(r.paradas[3].ini).toBe(722)
  expect(r.voltaAjustada).toBe(814) // 13:34
  expect(r.paradas[0].feita && r.paradas[1].feita && !r.paradas[2].feita).toBe(true)
})

test('atual estourada: atrasoMin e seguintes a partir de agora', () => {
  const r = progressoDoDia(d, st, { [u[0]]: '10:05' }, 650)
  expect(r.atual).toBe(1)
  expect(r.atrasoMin).toBe(12)
  expect(r.paradas[1].fim).toBe(650)
  expect(r.paradas[2].ini).toBe(656)
})

test('tudo feito', () => {
  const todos = Object.fromEntries(u.map(x => [x, '13:00']))
  expect(progressoDoDia(d, st, todos, 790)).toMatchObject({ atual: null, proxima: null })
})

test('dia vazio', () => {
  const vazio = { ...d, stops: [] }
  expect(progressoDoDia(vazio, dayStats(vazio, byId), {}, 600)).toMatchObject({ atual: null, proxima: null })
})

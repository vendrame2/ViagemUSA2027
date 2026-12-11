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

// ---------- horário fixo no modo Agora ----------
// Times Square 30 min, Rockefeller 30 min fixo 10:30, almoço "aqui" 60 min fixo 12:00; saída 09:00, volta ao hotel.
// Previsto: TS 560–590; RO chega 603 → espera 27 → 630–660; almoço chega 660 → espera 60 → 720–780; volta 798.
const dFixo = {
  date: '17/05 seg', start: '09:00', back: true, stops: [
    { uid: 'f0', id: 'NYC-01-01', dur: 30, note: '', mode: 'auto' },
    { uid: 'f1', id: 'NYC-01-02', dur: 30, note: '', mode: 'auto', fixo: '10:30' },
    { uid: 'f2', atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'aqui' }, dur: 60, note: '', mode: 'auto', fixo: '12:00' },
  ],
}
const stFixo = dayStats(dFixo, byId)

test('sem marcações as paradas trazem a espera prevista', () => {
  const r = progressoDoDia(dFixo, stFixo, {}, 500)
  expect(r.paradas.map(p => [p.ini, p.espera, p.atraso])).toEqual([[560, 0, 0], [630, 27, 0], [720, 60, 0]])
})

test('Feito cedo: a próxima espera o horário fixo', () => {
  const r = progressoDoDia(dFixo, stFixo, { f0: '09:40' }, 580)
  expect(r.atual).toBe(1)
  expect(r.paradas[1]).toMatchObject({ ini: 630, fim: 660, espera: 37, atraso: 0 })
  expect(r.paradas[2]).toMatchObject({ ini: 720, espera: 60, atraso: 0 })
  expect(r.voltaAjustada).toBe(798)
})

test('Feito tarde: atraso no horário fixo', () => {
  const r = progressoDoDia(dFixo, stFixo, { f0: '10:25' }, 625)
  expect(r.paradas[1]).toMatchObject({ ini: 638, fim: 668, atraso: 8, espera: 0 })
  expect(r.paradas[2]).toMatchObject({ ini: 720, espera: 52, atraso: 0 })
})

test('Feito com folga: a próxima chega com a folga', () => {
  const d2 = { date: '17/05 seg', start: '09:00', back: true, folga: 10, stops: [
    { uid: 'g0', id: 'NYC-01-01', dur: 30, note: '', mode: 'auto' },
    { uid: 'g1', id: 'NYC-01-02', dur: 30, note: '', mode: 'auto' },
  ] }
  const r = progressoDoDia(d2, dayStats(d2, byId), { g0: '09:40' }, 580)
  expect(r.paradas[1].ini).toBe(603)
})

test('Feito com folga: as paradas seguintes também somam a folga', () => {
  const d3 = { date: '17/05 seg', start: '09:00', back: true, folga: 10, stops: [
    { uid: 'h0', id: 'NYC-01-01', dur: 30, note: '', mode: 'auto' },
    { uid: 'h1', id: 'NYC-01-02', dur: 30, note: '', mode: 'auto' },
    { uid: 'h2', id: 'NYC-01-04', dur: 30, note: '', mode: 'auto' },
  ] }
  const r = progressoDoDia(d3, dayStats(d3, byId), { h0: '09:40' }, 580)
  expect(r.paradas.map(p => p.ini)).toEqual([560, 603, 648])
})

import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import referencia from '../fixtures/proposta-referencia.json'
import { hav } from '../../src/lib/calculos.js'
import { MOTIVOS, normalizarPlanoB, normalizarDurPlanoB, sugestoesPlanoB, buscarAlternativas, usarPlanoB } from '../../src/lib/planoB.js'
import { DUR } from '../../src/data/proposta.js'

const items = catalogo.items
const MET = 'NYC-07-01'
const byId = Object.fromEntries(items.map(i => [i.id, i]))
const dia17 = () => structuredClone(referencia.days[1]) // Rockefeller, St. Patrick's, FAO Schwarz, Top of the Rock
const idsDoDia = d => d.stops.map(s => s.id)

test('motivos', () => {
  expect(MOTIVOS.map(m => [m.k, m.rotulo, m.marca])).toEqual([['chuva', 'Com chuva', '🌧️'], ['cansaco', 'Com cansaço', '🪑']])
})

test('planoB inválido some', () => {
  expect(normalizarPlanoB({ chuva: 'XYZ', sol: 'NYC-01-01', cansaco: 'NYC-01-02' }, 'NYC-01-02', byId)).toBeUndefined()
  expect(normalizarPlanoB({}, 'NYC-01-02', byId)).toBeUndefined()
  expect(normalizarPlanoB('x', 'NYC-01-02', byId)).toBeUndefined()
  expect(normalizarPlanoB({ chuva: 'NYC-07-01', sol: 'NYC-01-01' }, 'NYC-01-02', byId)).toEqual({ chuva: 'NYC-07-01' })
})

test('sugestões de chuva perto, com a marca, sem o próprio e sem os do dia', () => {
  const d = dia17()
  const s = sugestoesPlanoB(d, 0, 'chuva', items, byId)
  expect(s.length).toBeGreaterThan(0)
  expect(s.length).toBeLessThanOrEqual(6)
  expect(s.every(i => i.flags.includes('🌧️'))).toBe(true)
  expect(s.some(i => idsDoDia(d).includes(i.id))).toBe(false)
  const origem = byId[d.stops[0].id]
  const dist = s.map(i => hav(origem, i))
  expect(dist).toEqual([...dist].sort((a, b) => a - b))
})

test('sugestões de cansaço', () => {
  const s = sugestoesPlanoB(dia17(), 1, 'cansaco', items, byId)
  expect(s.length).toBeGreaterThan(0)
  expect(s.every(i => i.flags.includes('🪑') || i.effort === 'Baixo')).toBe(true)
})

test('busca por nome sem acento e sem os do dia', () => {
  const d = dia17()
  expect(buscarAlternativas('metropolitan', d, 0, items).map(i => i.id)).toContain('NYC-07-01')
  expect(buscarAlternativas('METROPOLITAN museum', d, 0, items).map(i => i.id)).toContain('NYC-07-01')
  expect(buscarAlternativas('rockefeller', d, 0, items).some(i => idsDoDia(d).includes(i.id))).toBe(false)
  expect(buscarAlternativas('  ', d, 0, items)).toEqual([])
  expect(buscarAlternativas('a', d, 0, items).length).toBeLessThanOrEqual(8)
})

test('usar o plano B troca e guarda a volta', () => {
  const stop = { ...dia17().stops[0], planoB: { chuva: 'NYC-07-01', cansaco: 'NYC-01-04' } }
  expect(usarPlanoB(stop, 'chuva', byId)).toEqual({
    id: 'NYC-07-01', dur: DUR[byId['NYC-07-01'].effort], planoB: { chuva: 'NYC-01-02', cansaco: 'NYC-01-04' },
    durPlanoB: { 'NYC-01-02': stop.dur }, // a duração planejada do original fica guardada para a volta
  })
})

// ---------- correções da revisão ----------
test('mesma alternativa nos dois motivos: nenhuma vaga aponta para a própria parada', () => {
  const stop = { uid: 's', id: 'NYC-01-02', dur: 45, planoB: { chuva: 'NYC-01-06', cansaco: 'NYC-01-06' } }
  const um = { ...stop, ...usarPlanoB(stop, 'chuva', byId) }
  expect(um.id).toBe('NYC-01-06')
  expect(um.planoB).toEqual({ chuva: 'NYC-01-02', cansaco: 'NYC-01-02' })
  const dois = { ...um, ...usarPlanoB(um, 'cansaco', byId) }
  expect([dois.id, dois.dur, dois.planoB]).toEqual(['NYC-01-02', 45, { chuva: 'NYC-01-06', cansaco: 'NYC-01-06' }])
})

test('usar duas vezes volta à parada como estava (duração planejada)', () => {
  const stop = { uid: 's', id: 'NYC-01-04', dur: 30, note: 'n', planoB: { chuva: MET } }
  const um = { ...stop, ...usarPlanoB(stop, 'chuva', byId) }
  expect(um.dur).toBe(DUR[byId[MET].effort])
  const umAjustado = { ...um, dur: 75 } // a pessoa ajusta a duração do plano B
  const dois = { ...umAjustado, ...usarPlanoB(umAjustado, 'chuva', byId) }
  expect([dois.id, dois.dur, dois.planoB]).toEqual(['NYC-01-04', 30, { chuva: MET }])
  const tres = { ...dois, ...usarPlanoB(dois, 'chuva', byId) }
  expect(tres.dur).toBe(75) // lembra a duração ajustada do plano B
})

test('durações guardadas: só de locais do plano B e inteiras', () => {
  expect(normalizarDurPlanoB({ [MET]: 75, 'NYC-01-02': 30, XYZ: 10 }, { chuva: MET }, byId)).toEqual({ [MET]: 75 })
  expect(normalizarDurPlanoB({ [MET]: -5 }, { chuva: MET }, byId)).toBeUndefined()
  expect(normalizarDurPlanoB({ [MET]: 2.5 }, { chuva: MET }, byId)).toBeUndefined()
  expect(normalizarDurPlanoB({ [MET]: 30 }, undefined, byId)).toBeUndefined()
})

test('cansaço: locais de descanso antes dos de esforço baixo', () => {
  const s = sugestoesPlanoB(dia17(), 0, 'cansaco', items, byId)
  expect(s[0].flags).toContain('🪑')
  const k = s.findIndex(i => !i.flags.includes('🪑'))
  if (k >= 0) expect(s.slice(k).some(i => i.flags.includes('🪑'))).toBe(false)
})

test('busca ignora pontuação e acento', () => {
  const dia16 = structuredClone(referencia.days[0])
  expect(buscarAlternativas('st patricks', dia16, 0, items).map(i => i.id)).toContain('NYC-01-04')
  expect(buscarAlternativas("St. Patrick's", dia16, 0, items).map(i => i.id)).toContain('NYC-01-04')
})

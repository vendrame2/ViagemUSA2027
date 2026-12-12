import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import referencia from '../fixtures/proposta-referencia.json'
import { dayStats, trechosReais, hav, caminhadaDoDia, origemCaminhada } from '../../src/lib/calculos.js'
import { comprimentoKm, rotaGuardada } from '../../src/lib/rotas.js'

// Distância a pé pelas ruas (#8). Dia 17/05 da proposta de referência.
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const d = referencia.days[1]
const st = dayStats(d, byId)
const aPe = trechosReais(d, st, byId).filter(t => t.leg.mode === 'walk')
const rotaDe = t => [[t.a.lat, t.a.lng], [(t.a.lat + t.b.lat) / 2 + 0.002, (t.a.lng + t.b.lng) / 2], [t.b.lat, t.b.lng]]

test('comprimentoKm soma os pedaços da rota', () => {
  const c = [[40.75, -73.98], [40.76, -73.98], [40.76, -73.97]]
  expect(comprimentoKm(c)).toBeCloseTo(hav({ lat: 40.75, lng: -73.98 }, { lat: 40.76, lng: -73.98 }) + hav({ lat: 40.76, lng: -73.98 }, { lat: 40.76, lng: -73.97 }), 6)
  expect(comprimentoKm(null)).toBe(0)
})

test('caminhadaDoDia soma a rota onde ela é conhecida e a estimativa no resto; metrô não entra', () => {
  expect(aPe.length).toBeGreaterThan(1)
  const primeiro = aPe[0]
  const r = caminhadaDoDia(d, st, byId, (a, b) => (a === primeiro.a && b === primeiro.b ? rotaDe(primeiro) : null))
  expect(r).toMatchObject({ trechos: aPe.length, pelasRuas: 1 })
  const esperado = comprimentoKm(rotaDe(primeiro)) + aPe.slice(1).reduce((s, t) => s + t.leg.km, 0)
  expect(r.km).toBeCloseTo(esperado, 6)
  expect(caminhadaDoDia(d, st, byId, () => null).km).toBeCloseTo(st.walkKm, 6) // sem rotas: a estimativa de hoje
})

test('dia sem trechos a pé: zero trechos', () => {
  const longe = { ...d, back: false, stops: [d.stops[0]] }
  const s = dayStats(longe, byId)
  expect(caminhadaDoDia(longe, s, byId, () => null)).toMatchObject({ km: 0, trechos: 0, pelasRuas: 0 })
})

test('origem do número: pelas ruas, estimado ou parcial', () => {
  expect(origemCaminhada({ trechos: 3, pelasRuas: 3 })).toBe('pelas ruas')
  expect(origemCaminhada({ trechos: 3, pelasRuas: 0 })).toBe('estimado (linha reta × 1,3)')
  expect(origemCaminhada({ trechos: 3, pelasRuas: 1 })).toBe('parcial: 1 de 3 trechos pelas ruas')
  expect(origemCaminhada({ trechos: 0, pelasRuas: 0 })).toBe('estimado (linha reta × 1,3)')
})

test('rotaGuardada só devolve rota para o mesmo par de pontos', () => {
  expect(rotaGuardada({ lat: 1, lng: 2 }, { lat: 3, lng: 4 })).toBeNull()
})

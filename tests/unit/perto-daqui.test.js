import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import referencia from '../fixtures/proposta-referencia.json'
import { pertoDaqui } from '../../src/lib/pertoDaqui.js'
import { hav } from '../../src/lib/calculos.js'

// "Perto daqui" do modo Agora (#14). Catálogo real; curadoria FICTÍCIA.
const items = catalogo.items
const byId = Object.fromEntries(items.map(i => [i.id, i]))
const day = structuredClone(referencia.days[1]) // Rockefeller, St. Patrick's, FAO Schwarz, Top of the Rock
const doDia = new Set(day.stops.map(s => s.id))
const origem = byId['NYC-01-02']
const maisPerto = items.filter(i => !doDia.has(i.id)).sort((a, b) => hav(origem, a) - hav(origem, b))

test('até 5 locais, do mais perto ao mais longe, sem os do dia e sem os descartados', () => {
  const curadoria = { [maisPerto[0].id]: { c: 'descartado' } }
  const r = pertoDaqui({ origem, day, paraIdx: null, items, byId, curadoria })
  expect(r.planoB).toEqual([])
  expect(r.locais).toHaveLength(5)
  expect(r.locais.map(l => l.id)).toEqual(maisPerto.slice(1, 6).map(i => i.id))
  expect(r.locais.every((l, k) => k === 0 || l.km >= r.locais[k - 1].km)).toBe(true)
  expect(r.locais.some(l => doDia.has(l.id) || l.id === maisPerto[0].id)).toBe(false)
})

test('plano B da parada para onde o grupo vai vem primeiro e não se repete na lista', () => {
  const d = structuredClone(day)
  d.stops[2].planoB = { cansaco: maisPerto[1].id, chuva: maisPerto[0].id }
  const r = pertoDaqui({ origem, day: d, paraIdx: 2, items, byId, curadoria: {} })
  expect(r.planoB).toEqual([{ motivo: 'chuva', id: maisPerto[0].id }, { motivo: 'cansaco', id: maisPerto[1].id }])
  expect(r.locais.map(l => l.id)).toEqual(maisPerto.slice(2, 7).map(i => i.id))
})

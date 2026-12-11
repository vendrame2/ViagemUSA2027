import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import { proposal } from '../../src/data/proposta.js'
import { normalizarPlano } from '../../src/lib/plano.js'

// Guarda da proposta atual (revisada pelo dono de tempos em tempos): os outros testes usam
// a proposta de referência congelada; este confere só que a atual é carregável sem perdas.
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const p = proposal()

test('toda parada da proposta é um local do catálogo', () => {
  const fora = p.days.flatMap(d => d.stops.map(s => s.id)).filter(id => !byId[id])
  expect(fora).toEqual([])
})

test('dias com data "DD/MM ddd" e horário de saída HH:MM', () => {
  for (const d of p.days) {
    expect(d.date).toMatch(/^\d{2}\/\d{2} [a-zç]{3}$/)
    expect(d.start).toMatch(/^\d{2}:\d{2}$/)
  }
})

test('normalizar a proposta não descarta nenhuma parada', () => {
  const n = normalizarPlano(proposal(), byId)
  const total = pl => pl.days.reduce((k, d) => k + d.stops.length, 0)
  expect(total(n)).toBe(total(p))
})

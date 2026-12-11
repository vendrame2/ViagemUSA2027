import { test, expect } from 'vitest'
import fixture from '../fixtures/plano-exemplo.json'
import catalogo from '../../src/data/locais.json'
import { normalizarPlano } from '../../src/lib/plano.js'

const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))

test('preserva uids de dias e paradas', () => {
  const p = normalizarPlano(structuredClone(fixture), byId)
  expect(p.days.map(d => d.uid)).toEqual(fixture.days.map(d => d.uid))
  expect(p.days[1].stops.map(s => s.uid)).toEqual(fixture.days[1].stops.map(s => s.uid))
})

test('gera uid só para ausente ou repetido', () => {
  const f = structuredClone(fixture)
  delete f.days[0].stops[0].uid
  f.days[0].stops[2].uid = f.days[0].stops[1].uid
  const p = normalizarPlano(f, byId)
  const uids = p.days.flatMap(d => [d.uid, ...d.stops.map(s => s.uid)])
  expect(new Set(uids).size).toBe(uids.length)
  expect(p.days[0].stops[1].uid).toBe(f.days[0].stops[1].uid) // o primeiro mantém
})

test('covers ausente vira {} e covers de id desconhecido some', () => {
  expect(normalizarPlano(structuredClone(fixture), byId).covers).toEqual({})
  const p = normalizarPlano({
    ...structuredClone(fixture),
    covers: { 'NYC-01-01': { thumb: 'a', big: 'b', page: 'c' }, XYZ: { thumb: 'x', big: 'x', page: 'x' } },
  }, byId)
  expect(Object.keys(p.covers)).toEqual(['NYC-01-01'])
})

test('descarta paradas de ids fora do catálogo e preenche padrões', () => {
  const p = normalizarPlano({ days: [{ date: '16/05 dom', stops: [{ id: 'NAO-EXISTE' }, { id: 'NYC-01-01' }] }] }, byId)
  expect(p.version).toBe(1)
  expect(p.days[0]).toMatchObject({ title: '', start: '09:00', back: true, note: '' })
  expect(p.days[0].stops).toHaveLength(1)
  expect(p.days[0].stops[0]).toMatchObject({ id: 'NYC-01-01', dur: 45, note: '', mode: 'auto' })
})

test('curadoria ausente vira {} e a presente é normalizada', () => {
  expect(normalizarPlano(structuredClone(fixture), byId).curadoria).toEqual({})
  const p = normalizarPlano({ ...structuredClone(fixture), curadoria: { 'NYC-01-01': { c: 'quero' }, 'NYC-99-99': { c: 'quero' } } }, byId)
  expect(p.curadoria).toEqual({ 'NYC-01-01': { c: 'quero' } })
})

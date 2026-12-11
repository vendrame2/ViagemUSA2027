import { test, expect } from 'vitest'
import { DESTINOS, destinoDoDia, dentroDaArea } from '../../src/lib/destinos.js'

const area = DESTINOS.nyc.area

test('destino do dia é Nova York', () => {
  expect(destinoDoDia({ date: '17/05 seg' })).toBe(DESTINOS.nyc)
  expect(DESTINOS.nyc).toMatchObject({ k: 'nyc', nome: 'Nova York', area: { sul: 40.45, norte: 41.0, oeste: -74.30, leste: -73.65 } })
})

test('dentroDaArea', () => {
  for (const p of [{ lat: 40.72244, lng: -73.98733 }, { lat: 40.45, lng: -74.30 }, { lat: 41.0, lng: -73.65 }]) expect(dentroDaArea(p, area)).toBe(true)
  for (const p of [{ lat: 28.5383, lng: -81.3792 }, { lat: 40.44, lng: -73.98 }, { lat: NaN, lng: -73.9 }, { lat: '40.7', lng: '-73.9' }, null]) expect(dentroDaArea(p, area)).toBe(false)
})

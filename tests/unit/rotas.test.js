import { test, expect, vi, afterEach } from 'vitest'
import { rotaAPe } from '../../src/lib/rotas.js'

afterEach(() => vi.unstubAllGlobals())
const A = { lat: 40.7587, lng: -73.9787 }, B = { lat: 40.7585, lng: -73.9760 }

test('devolve a linha pelas ruas em [lat, lng] e guarda em cache', async () => {
  const fetch = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ routes: [{ geometry: { coordinates: [[-73.9787, 40.7587], [-73.977, 40.7590], [-73.976, 40.7585]] } }] }) }))
  vi.stubGlobal('fetch', fetch)
  expect(await rotaAPe(A, B)).toEqual([[40.7587, -73.9787], [40.7590, -73.977], [40.7585, -73.976]])
  expect(fetch.mock.calls[0][0]).toContain('routing.openstreetmap.de/routed-foot/route/v1/foot/-73.9787,40.7587;-73.976,40.7585')
  await rotaAPe(A, B)
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('falha devolve null (quem chama usa linha reta)', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))))
  expect(await rotaAPe({ lat: 1, lng: 2 }, { lat: 3, lng: 4 })).toBeNull()
})

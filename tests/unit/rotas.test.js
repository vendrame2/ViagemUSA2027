// @vitest-environment happy-dom
import { test, expect, vi, afterEach, beforeEach } from 'vitest'

const ok = coords => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ routes: [{ geometry: { coordinates: coords } }] }) })
const limite = () => Promise.resolve({ ok: false, status: 429, json: () => Promise.reject(new SyntaxError('html')) })
const A = { lat: 40.7587, lng: -73.9787 }, B = { lat: 40.7585, lng: -73.9760 }
let rotaAPe

beforeEach(async () => { localStorage.clear(); vi.resetModules(); ({ rotaAPe } = await import('../../src/lib/rotas.js')) })
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

test('devolve a linha pelas ruas em [lat, lng] e guarda em cache', async () => {
  const fetch = vi.fn(() => ok([[-73.9787, 40.7587], [-73.977, 40.7590], [-73.976, 40.7585]]))
  vi.stubGlobal('fetch', fetch)
  expect(await rotaAPe(A, B)).toEqual([[40.7587, -73.9787], [40.7590, -73.977], [40.7585, -73.976]])
  expect(fetch.mock.calls[0][0]).toContain('routing.openstreetmap.de/routed-foot/route/v1/foot/-73.9787,40.7587;-73.976,40.7585')
  await rotaAPe(A, B)
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('rota fica guardada no aparelho (nova sessão não pede de novo)', async () => {
  vi.stubGlobal('fetch', vi.fn(() => ok([[-73.9787, 40.7587], [-73.976, 40.7585]])))
  await rotaAPe(A, B)
  vi.resetModules(); ({ rotaAPe } = await import('../../src/lib/rotas.js'))
  const fetch2 = vi.fn(() => ok([]))
  vi.stubGlobal('fetch', fetch2)
  expect(await rotaAPe(A, B)).toEqual([[40.7587, -73.9787], [40.7585, -73.976]])
  expect(fetch2).not.toHaveBeenCalled()
})

test('falha de rede devolve null (quem chama usa linha reta)', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))))
  expect(await rotaAPe({ lat: 1, lng: 2 }, { lat: 3, lng: 4 })).toBeNull()
})

test('pede uma rota de cada vez (o servidor público recusa rajadas)', async () => {
  vi.useFakeTimers()
  let emVoo = 0, pico = 0
  vi.stubGlobal('fetch', vi.fn(() => { emVoo++; pico = Math.max(pico, emVoo); return new Promise(r => setTimeout(() => { emVoo--; r(ok([[0, 0], [1, 1]])) }, 50)) }))
  const pedidos = Array.from({ length: 5 }, (_, i) => rotaAPe({ lat: i, lng: 0 }, { lat: i, lng: 1 }))
  await vi.advanceTimersByTimeAsync(10000)
  const rotas = await Promise.all(pedidos)
  expect(rotas.every(r => r && r.length === 2)).toBe(true)
  expect(pico).toBe(1)
})

test('429 (limite do servidor): espera e tenta de novo', async () => {
  vi.useFakeTimers()
  const fetch = vi.fn().mockImplementationOnce(limite).mockImplementationOnce(limite).mockImplementation(() => ok([[0, 0], [5, 5]]))
  vi.stubGlobal('fetch', fetch)
  const p = rotaAPe({ lat: 9, lng: 9 }, { lat: 8, lng: 8 })
  await vi.advanceTimersByTimeAsync(15000)
  expect(await p).toEqual([[0, 0], [5, 5]])
  expect(fetch).toHaveBeenCalledTimes(3)
})

// ---------- revisão final do #8 ----------
test('rotaGuardada: só o mesmo par de pontos, no mesmo sentido', async () => {
  localStorage.setItem('nyc2027-rotas-v1', JSON.stringify({ [[A.lat, A.lng, B.lat, B.lng].join()]: [[A.lat, A.lng], [B.lat, B.lng]] }))
  vi.resetModules()
  const { rotaGuardada } = await import('../../src/lib/rotas.js')
  expect(rotaGuardada(A, B)).toEqual([[A.lat, A.lng], [B.lat, B.lng]])
  expect(rotaGuardada(B, A)).toBeNull()
  expect(rotaGuardada({ lat: A.lat + 0.0001, lng: A.lng }, B)).toBeNull()
})
test('a busca tem limite de tempo (conexão que não responde não trava a fila)', async () => {
  const fetch = vi.fn(() => ok([[-73.9787, 40.7587], [-73.976, 40.7585]]))
  vi.stubGlobal('fetch', fetch)
  await rotaAPe({ lat: 5, lng: 6 }, { lat: 7, lng: 8 })
  expect(fetch.mock.calls[0][1]?.signal).toBeDefined()
})

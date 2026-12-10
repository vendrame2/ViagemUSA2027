// @vitest-environment happy-dom
import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { buscarCapa, derivarThumb } from '../../src/lib/fotos.js'

const item = { id: 'NYC-01-04', name: "St. Patrick's Cathedral" }
const IMG = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/X.jpg/960px-X.jpg'
const resp = body => Promise.resolve({ ok: true, json: () => Promise.resolve(body) })
const wikiCom = { query: { pages: { 1: { title: 'X', fullurl: 'https://en.wikipedia.org/wiki/X', thumbnail: { source: IMG + '?utm_source=en.wikipedia.org' } } } } }
const wikiSem = { query: { pages: { 1: { title: 'X', fullurl: 'https://en.wikipedia.org/wiki/X' } } } }

beforeEach(() => { localStorage.clear(); vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-10T12:00:00Z')) })
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

test('derivarThumb troca a largura por 250px', () => {
  expect(derivarThumb(IMG)).toBe('https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/X.jpg/250px-X.jpg')
})

test('sucesso: usa a pageimage em 960 e thumb em 250, e guarda em cache', async () => {
  const fetch = vi.fn(() => resp(wikiCom)); vi.stubGlobal('fetch', fetch)
  expect(await buscarCapa(item)).toEqual({ big: IMG, thumb: IMG.replace('/960px-', '/250px-'), page: 'https://en.wikipedia.org/wiki/X' })
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch.mock.calls[0][0]).toContain('pithumbsize=960')
  await buscarCapa(item)
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('falha de rede: devolve null e NÃO guarda', async () => {
  const fetch = vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))); vi.stubGlobal('fetch', fetch)
  expect(await buscarCapa(item)).toBeNull()
  const n = fetch.mock.calls.length
  await buscarCapa(item)
  expect(fetch.mock.calls.length).toBeGreaterThan(n)
})

test('sem imagem: guarda "none" e só tenta de novo após 7 dias', async () => {
  const fetch = vi.fn(url => resp(url.includes('wikipedia') ? wikiSem : {})); vi.stubGlobal('fetch', fetch)
  expect(await buscarCapa(item)).toBeNull()
  const n = fetch.mock.calls.length
  vi.setSystemTime(new Date('2026-12-16T12:00:00Z'))
  expect(await buscarCapa(item)).toBeNull()
  expect(fetch.mock.calls.length).toBe(n)
  vi.setSystemTime(new Date('2026-12-18T12:00:00Z'))
  await buscarCapa(item)
  expect(fetch.mock.calls.length).toBeGreaterThan(n)
})

test('no máximo 3 buscas de capa ao mesmo tempo', async () => {
  let emVoo = 0, pico = 0
  const fetch = vi.fn(() => {
    emVoo++; pico = Math.max(pico, emVoo)
    return new Promise(res => setTimeout(() => { emVoo--; res({ ok: true, json: () => Promise.resolve(wikiCom) }) }, 20))
  })
  vi.stubGlobal('fetch', fetch)
  vi.useRealTimers()
  const itens = Array.from({ length: 10 }, (_, i) => ({ id: 'X-' + i, name: 'Local ' + i }))
  const capas = await Promise.all(itens.map(buscarCapa))
  expect(capas.every(c => c && c.big)).toBe(true)
  expect(pico).toBeLessThanOrEqual(3)
})

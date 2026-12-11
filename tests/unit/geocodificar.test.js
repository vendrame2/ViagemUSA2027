// @vitest-environment happy-dom
import { test, expect, vi, afterEach, beforeEach } from 'vitest'
import { DESTINOS } from '../../src/lib/destinos.js'

const area = DESTINOS.nyc.area
const resposta = lista => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(lista) })
const HOUSTON = { lat: '40.7224400', lon: '-73.9873270', display_name: '205, East Houston Street, Manhattan, New York, 10002, United States' }
const ORLANDO = { lat: '28.5383', lon: '-81.3792', display_name: 'Orlando, Orange County, Florida, United States' }
const ESPERADO = [{ lat: 40.72244, lng: -73.987327, nome: HOUSTON.display_name }]
const semEspera = () => Promise.resolve()
let buscarEndereco, urlBusca, CHAVE_GEO

beforeEach(async () => {
  localStorage.clear(); vi.resetModules()
  ;({ buscarEndereco, urlBusca, CHAVE_GEO } = await import('../../src/lib/geocodificar.js'))
})
afterEach(() => { vi.unstubAllGlobals() })

test('monta a consulta com a área do destino', () => {
  const u = new URL(urlBusca('205 E Houston St', area))
  expect(u.origin + u.pathname).toBe('https://nominatim.openstreetmap.org/search')
  expect(Object.fromEntries(u.searchParams)).toEqual({
    q: '205 E Houston St', format: 'jsonv2', limit: '5', countrycodes: 'us', viewbox: '-74.3,41,-73.65,40.45', bounded: '1',
  })
  expect(CHAVE_GEO).toBe('nyc2027-geo-v1')
})

test('devolve resultados com nome', async () => {
  vi.stubGlobal('fetch', vi.fn(() => resposta([HOUSTON])))
  expect(await buscarEndereco(['205 E Houston St'], area)).toEqual(ESPERADO)
})

test('descarta resultados fora da área', async () => {
  vi.stubGlobal('fetch', vi.fn(() => resposta([ORLANDO, HOUSTON])))
  expect(await buscarEndereco(['205 E Houston St'], area)).toEqual(ESPERADO)
})

test('sem resultado com o nome: 2ª consulta só com o endereço', async () => {
  const fetch = vi.fn().mockImplementationOnce(() => resposta([])).mockImplementationOnce(() => resposta([HOUSTON]))
  vi.stubGlobal('fetch', fetch)
  const esperar = vi.fn(semEspera)
  const r = await buscarEndereco(["Corner Bistro Xyz, 205 E Houston St", '205 E Houston St'], area, { esperar })
  expect(r).toEqual(ESPERADO)
  expect(fetch).toHaveBeenCalledTimes(2)
  expect(new URL(fetch.mock.calls[1][0]).searchParams.get('q')).toBe('205 E Houston St')
  expect(esperar).toHaveBeenCalledTimes(1)
  expect(esperar.mock.calls[0][0]).toBeGreaterThan(900)
})

test('uma linha só: uma consulta', async () => {
  const fetch = vi.fn(() => resposta([]))
  vi.stubGlobal('fetch', fetch)
  expect(await buscarEndereco(['Lugar Nenhum 123'], area, { esperar: semEspera })).toEqual([])
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('primeira consulta acha: não faz a segunda', async () => {
  const fetch = vi.fn(() => resposta([HOUSTON]))
  vi.stubGlobal('fetch', fetch)
  await buscarEndereco(["Katz's, 205 E Houston St", '205 E Houston St'], area, { esperar: semEspera })
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('cache: mesma consulta não vai à rede de novo', async () => {
  const fetch = vi.fn(() => resposta([HOUSTON]))
  vi.stubGlobal('fetch', fetch)
  await buscarEndereco(['205 E Houston St'], area)
  vi.resetModules(); ({ buscarEndereco } = await import('../../src/lib/geocodificar.js'))
  expect(await buscarEndereco(['205 E Houston St'], area)).toEqual(ESPERADO)
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('falha de rede ou HTTP 429 devolve null e não guarda', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))))
  expect(await buscarEndereco(['205 E Houston St'], area)).toBeNull()
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 429, json: () => Promise.reject(new SyntaxError('html')) })))
  expect(await buscarEndereco(['205 E Houston St'], area)).toBeNull()
  const fetch = vi.fn(() => resposta([HOUSTON]))
  vi.stubGlobal('fetch', fetch)
  expect(await buscarEndereco(['205 E Houston St'], area)).toEqual(ESPERADO)
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('duas consultas seguidas respeitam 1 s entre elas (mesmo em toques diferentes)', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 429, json: () => Promise.reject(new SyntaxError('html')) })))
  const agora = vi.spyOn(Date, 'now')
  const esperar = vi.fn(semEspera)
  agora.mockReturnValue(10_000)
  expect(await buscarEndereco(['205 E Houston St'], area, { esperar })).toBeNull()
  expect(esperar).not.toHaveBeenCalled()
  agora.mockReturnValue(10_300) // a pessoa toca de novo 300 ms depois
  await buscarEndereco(['205 E Houston St'], area, { esperar })
  expect(esperar.mock.calls).toEqual([[700]])
  agora.mockRestore()
})

test('resultado guardado não espera nem consulta', async () => {
  const fetch = vi.fn().mockImplementationOnce(() => resposta([])).mockImplementationOnce(() => resposta([HOUSTON]))
  vi.stubGlobal('fetch', fetch)
  await buscarEndereco(['Nome, 205 E Houston St', '205 E Houston St'], area, { esperar: semEspera })
  const esperar = vi.fn(semEspera)
  expect(await buscarEndereco(['Nome, 205 E Houston St', '205 E Houston St'], area, { esperar })).toEqual(ESPERADO)
  expect(esperar).not.toHaveBeenCalled()
  expect(fetch).toHaveBeenCalledTimes(2)
})

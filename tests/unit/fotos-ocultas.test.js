// @vitest-environment happy-dom
import { test, expect, vi, afterEach } from 'vitest'
import catalogo from '../../src/data/locais.json'
import { normalizarPlano } from '../../src/lib/plano.js'
import { montarContexto } from '../../src/lib/contextoIA.js'

// Fotos da ficha (#20): chave da foto, licença, fotos escondidas no plano. Dados FICTÍCIOS.
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })

test('chaveFoto: o mesmo arquivo em larguras diferentes tem a mesma chave', async () => {
  const { chaveFoto } = await import('../../src/lib/fotos.js')
  const a = 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Top_of_the_Rock_%282021%29.jpg/960px-Top_of_the_Rock_%282021%29.jpg?utm_source=x'
  const b = 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Top_of_the_Rock_%282021%29.jpg/250px-Top_of_the_Rock_%282021%29.jpg'
  expect(chaveFoto(a)).toBe('Top_of_the_Rock_(2021).jpg')
  expect(chaveFoto(b)).toBe(chaveFoto(a))
  expect(chaveFoto('')).toBe('')
})

test('buscarFotos traz a licença de cada foto (LicenseShortName)', async () => {
  const commons = { query: { pages: { 1: { title: 'File:A.jpg', index: 1, imageinfo: [{ thumburl: 'https://upload.wikimedia.org/x/960px-A.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:A.jpg',
    extmetadata: { Artist: { value: '<a href="x">Fulana</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] } } } }
  vi.stubGlobal('fetch', vi.fn(url => Promise.resolve({ json: () => Promise.resolve(url.includes('commons') ? commons : {}) })))
  const { buscarFotos } = await import('../../src/lib/fotos.js')
  const r = await buscarFotos({ id: 'NYC-01-03', name: 'Top of the Rock' })
  expect(r.list[0]).toMatchObject({ artist: 'Fulana', licenca: 'CC BY-SA 4.0' })
})

test('plano: fotosOcultas só com ids do catálogo e textos, até 30 por local', () => {
  const muitas = Array.from({ length: 40 }, (_, i) => `F${i}.jpg`)
  const p = normalizarPlano({ days: [], fotosOcultas: JSON.parse(JSON.stringify({ 'NYC-01-03': ['A.jpg', 7, '', 'A.jpg', 'B.jpg'], 'NYC-99-99': ['C.jpg'], 'NYC-01-02': muitas })) }, byId)
  expect(p.fotosOcultas).toEqual({ 'NYC-01-03': ['A.jpg', 'B.jpg'], 'NYC-01-02': muitas.slice(0, 30) })
  expect(normalizarPlano({ days: [], fotosOcultas: 'x' }, byId)).not.toHaveProperty('fotosOcultas')
  expect(normalizarPlano({ days: [], fotosOcultas: JSON.parse('{"__proto__": ["A.jpg"]}') }, byId)).not.toHaveProperty('fotosOcultas')
})

test('contexto para IA não leva as fotos escondidas', () => {
  const c = montarContexto({ plano: { version: 1, days: [], fotosOcultas: { 'NYC-01-03': ['A.jpg'] } }, catalogo, esquema: {} })
  expect(JSON.stringify(c)).not.toContain('fotosOcultas')
})

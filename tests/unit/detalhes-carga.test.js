// @vitest-environment happy-dom
import { test, expect, vi, beforeEach, afterEach } from 'vitest'

let mod
beforeEach(async () => { vi.resetModules(); mod = await import('../../src/lib/detalhes.js') })
afterEach(() => vi.unstubAllGlobals())

test('carga dos detalhes publica o estado e tenta de novo depois de falhar', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 503 })))
  expect(mod.detalhesEstado.value).toBe('carregando')
  await mod.carregarDetalhes()
  expect(mod.detalhesEstado.value).toBe('indisponivel')
  expect(mod.detalhesDados.value).toBeNull()
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ locais: { 'NYC-01-02': { categoria: 'x' } }, fontes: {} }) })))
  await mod.carregarDetalhes()
  expect(mod.detalhesEstado.value).toBe('ok')
  expect(mod.detalhesDados.value).toEqual({ 'NYC-01-02': { categoria: 'x' } })
})

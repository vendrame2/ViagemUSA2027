import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import { CLASSES, NAO_AVALIADO, NOTA_MAX, normalizarCuradoria, classeDe, contarClasses, proximoNaoAvaliado } from '../../src/lib/curadoria.js'
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))

test('classes na ordem do design', () => {
  expect(CLASSES.map(c => c.k)).toEqual(['imperdivel', 'quero', 'talvez', 'alternativa', 'descartado'])
  expect(NOTA_MAX).toBe(500)
})
test('normalizarCuradoria descarta lixo', () => {
  expect(normalizarCuradoria('x', byId)).toEqual({})
  expect(normalizarCuradoria([], byId)).toEqual({})
  expect(normalizarCuradoria(undefined, byId)).toEqual({})
  expect(normalizarCuradoria({ 'NYC-99-99': { c: 'quero' }, 'NYC-01-01': { c: 'favorito' }, 'NYC-01-02': 'quero', 'NYC-01-03': { c: 'quero' } }, byId))
    .toEqual({ 'NYC-01-03': { c: 'quero' } })
})
test('nota sem classe fica; nota longa é cortada; vazio some', () => {
  const r = normalizarCuradoria({ 'NYC-01-01': { nota: 'ver à noite' }, 'NYC-01-02': { c: 'talvez', nota: 'x'.repeat(600) }, 'NYC-01-03': { nota: '' } }, byId)
  expect(r['NYC-01-01']).toEqual({ nota: 'ver à noite' })
  expect(r['NYC-01-02'].nota).toHaveLength(500)
  expect(r).not.toHaveProperty('NYC-01-03')
})
test('classeDe e contarClasses', () => {
  const c = { 'NYC-01-01': { c: 'imperdivel' }, 'NYC-01-02': { nota: 'só nota' } }
  expect(classeDe(c, 'NYC-01-01')).toBe('imperdivel')
  expect(classeDe(c, 'NYC-01-02')).toBe(NAO_AVALIADO)
  expect(contarClasses(c, ['NYC-01-01', 'NYC-01-02', 'NYC-01-03'])).toEqual({ imperdivel: 1, quero: 0, talvez: 0, alternativa: 0, descartado: 0, nao_avaliado: 2 })
})
test('proximoNaoAvaliado: depois do atual, dá a volta, pula avaliados, null se acabou', () => {
  const lista = ['NYC-01-01', 'NYC-01-02', 'NYC-01-03', 'NYC-02-01']
  const c = { 'NYC-01-03': { c: 'quero' } }
  expect(proximoNaoAvaliado(lista, c, 'NYC-01-02')).toBe('NYC-02-01')
  expect(proximoNaoAvaliado(lista, c, 'NYC-02-01')).toBe('NYC-01-01')
  expect(proximoNaoAvaliado(lista, c, 'NYC-01-025')).toBe('NYC-02-01') // atual fora da lista (saiu pelo filtro)
  expect(proximoNaoAvaliado(['NYC-01-01'], {}, 'NYC-01-01')).toBeNull()
})

// ---------- rodada 5 ----------
test('"Próximo não avaliado" segue a ordem da lista na tela (não a dos ids) e dá a volta', () => {
  expect(proximoNaoAvaliado(['NYC-02-01', 'NYC-01-05', 'NYC-03-01'], {}, 'NYC-02-01')).toBe('NYC-01-05')
  expect(proximoNaoAvaliado(['NYC-02-01', 'NYC-01-05', 'NYC-03-01'], {}, 'NYC-03-01')).toBe('NYC-02-01')
  expect(proximoNaoAvaliado(['NYC-02-01', 'NYC-01-05'], { 'NYC-01-05': { c: 'quero' } }, 'NYC-02-01')).toBe(null)
  expect(proximoNaoAvaliado(['NYC-02-01', 'NYC-01-05'], {}, 'NYC-99-99')).toBe('NYC-02-01') // atual fora da lista: o 1º
})

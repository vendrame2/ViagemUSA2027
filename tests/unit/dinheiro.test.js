import { test, expect } from 'vitest'
import { lerDinheiro, escreverDinheiro } from '../../src/lib/dinheiro.js'

test('lê valores em pt-BR (milhar com ponto, centavos com vírgula)', () => {
  expect(lerDinheiro('1000')).toBe(1000)
  expect(lerDinheiro('1.000')).toBe(1000)
  expect(lerDinheiro('1.000,50')).toBe(1000.5)
  expect(lerDinheiro('10,50')).toBe(10.5)
  expect(lerDinheiro(' R$ 1.234.567,8 ')).toBe(1234567.8)
  expect(lerDinheiro('US$ 60')).toBe(60)
  expect(lerDinheiro('10.5')).toBe(10.5) // ponto com 1–2 casas: decimal
  expect(lerDinheiro('0')).toBe(0)
})

test('recusa o ambíguo ou inválido', () => {
  for (const s of ['', '  ', 'abc', '-5', '1,000', '1.00.0', '10,505', '1.000.5', '1e3', ',5']) expect(lerDinheiro(s), s).toBeNaN()
})

test('escreve para editar (vírgula, sem milhar)', () => {
  expect(escreverDinheiro(1000.5)).toBe('1000,5')
  expect(escreverDinheiro(60)).toBe('60')
  expect(escreverDinheiro(undefined)).toBe('')
})

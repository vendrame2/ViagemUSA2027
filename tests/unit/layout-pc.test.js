import { test, expect } from 'vitest'
import { limitarLarguraMapa, primeiraLinha, PADRAO_MAPA } from '../../src/lib/layoutPc.js'

test('largura do mapa: padrão, recortes e telas pequenas', () => {
  expect(limitarLarguraMapa(null, 1920)).toBe(PADRAO_MAPA)
  expect(limitarLarguraMapa(Number.NaN, 1920)).toBe(PADRAO_MAPA)
  expect(limitarLarguraMapa(0.42, 1920)).toBe(0.42)
  expect(limitarLarguraMapa(0.9, 1920)).toBeCloseTo((1920 - 320 - 12 - 380) / 1920, 6)
  expect(limitarLarguraMapa(0.1, 1920)).toBeCloseTo(400 / 1920, 6)
  expect(limitarLarguraMapa(0.42, 1200)).toBeCloseTo((1200 - 712) / 1200, 6)
  expect(limitarLarguraMapa(0.42, 1100)).toBeNull()
})
test('a alça só existe quando a grade cabe (lista 320 + dias 380 + alça 12 + mapa 400 = 1112 px)', () => {
  expect(limitarLarguraMapa(0.42, 1111)).toBeNull()
  expect(limitarLarguraMapa(0.42, 1112)).toBeCloseTo(400 / 1112, 6)
})
test('primeira linha da observação', () => {
  expect(primeiraLinha('Chegada 07h30 (confirmar)\nimigração')).toBe('Chegada 07h30 (confirmar)')
  expect(primeiraLinha('\n   \n  Linha 2  ')).toBe('Linha 2')
  expect(primeiraLinha('')).toBe('')
  expect(primeiraLinha(undefined)).toBe('')
})

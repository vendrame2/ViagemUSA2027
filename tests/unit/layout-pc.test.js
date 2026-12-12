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
test('janela logo acima de 1100 px: vale o mínimo do mapa', () => {
  expect(limitarLarguraMapa(0.42, 1105)).toBeCloseTo(400 / 1105, 6)
})
test('primeira linha da observação', () => {
  expect(primeiraLinha('Chegada 07h30 (confirmar)\nimigração')).toBe('Chegada 07h30 (confirmar)')
  expect(primeiraLinha('\n   \n  Linha 2  ')).toBe('Linha 2')
  expect(primeiraLinha('')).toBe('')
  expect(primeiraLinha(undefined)).toBe('')
})

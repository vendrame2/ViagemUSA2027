import { test, expect } from 'vitest'
import { FLAG_DEFS } from '../../src/lib/constantes.js'

test('descrição da marca de descanso sem citar a família', () => {
  expect(FLAG_DEFS.find(f => f.k === '🪑').label).toBe('Descanso ativo / contemplativo')
})

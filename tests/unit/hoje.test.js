import { test, expect } from 'vitest'
import referencia from '../fixtures/proposta-referencia.json'
const proposal = () => structuredClone(referencia)
import { indiceDoDia, agoraNY, lerSimulacao } from '../../src/lib/hoje.js'

test('indiceDoDia pelo prefixo DD/MM', () => {
  const days = proposal().days
  expect(indiceDoDia(days, '2027-05-17')).toBe(1)
  expect(indiceDoDia(days, '2027-05-22')).toBe(-1)
  expect(indiceDoDia(days, '2026-05-17')).toBe(-1) // outro ano
})

test('datas editadas não quebram', () => {
  expect(indiceDoDia([{ date: 'Dia 7' }, { date: '17/5' }, { date: '' }, {}], '2027-05-17')).toBe(-1)
})

test('agoraNY converte para o fuso de NY', () => {
  expect(agoraNY(null, new Date('2027-05-17T03:30:00Z'))).toEqual({ data: '2027-05-16', minutos: 23 * 60 + 30 })
})

test('simulação', () => {
  expect(lerSimulacao('?hoje=2027-05-17&hora=10:30')).toEqual({ data: '2027-05-17', hora: '10:30' })
  expect(lerSimulacao('?hoje=lixo')).toBeNull()
  expect(lerSimulacao('')).toBeNull()
  expect(agoraNY({ data: '2027-05-17', hora: '10:30' })).toEqual({ data: '2027-05-17', minutos: 630 })
  expect(agoraNY({ data: '2027-05-17', hora: null })).toEqual({ data: '2027-05-17', minutos: 720 })
})

import { test, expect } from 'vitest'
import referencia from '../fixtures/proposta-referencia.json'
const proposal = () => structuredClone(referencia)
import { dataISODoDia, rotuloData, proximaData } from '../../src/lib/datas.js'

test('lê a data do rótulo do dia', () => {
  expect(dataISODoDia('16/05 dom')).toBe('2027-05-16')
  expect(dataISODoDia('Dia 7')).toBe('')
  expect(dataISODoDia('')).toBe('')
  expect(dataISODoDia(undefined)).toBe('')
})

test('monta o rótulo no padrão DD/MM + dia da semana', () => {
  expect(rotuloData('2027-05-22')).toBe('22/05 sáb')
  expect(rotuloData('2027-05-16')).toBe('16/05 dom')
  expect(rotuloData('2027-06-01')).toBe('01/06 ter')
  expect(rotuloData('')).toBe('')
})

test('dia novo: a data seguinte à última do plano', () => {
  expect(proximaData(proposal().days)).toBe('22/05 sáb')
  expect(proximaData([{ date: '30/05 dom' }, { date: '16/05 dom' }])).toBe('31/05 seg')
  expect(proximaData([{ date: 'Dia 1' }])).toBeNull()
  expect(proximaData([])).toBeNull()
})

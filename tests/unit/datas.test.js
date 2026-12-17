import { test, expect } from 'vitest'
import referencia from '../fixtures/proposta-referencia.json'
const proposal = () => structuredClone(referencia)
import { dataISODoDia, rotuloData, proximaData, diasEmOrdem } from '../../src/lib/datas.js'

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

test('dias em ordem de data (#42): troca de datas, cenários e dias sem data', () => {
  const nomes = days => diasEmOrdem(days).map(d => d.n).join('')
  const D = (n, date) => ({ n, date })
  // datas trocadas entre si: cada dia vai para a posição da sua data
  expect(nomes([D('a', '17/05 seg'), D('b', '16/05 dom'), D('c', '18/05 ter')])).toBe('bac')
  expect(nomes([D('a', '01/06 ter'), D('b', '31/05 seg')])).toBe('ba') // mês antes do dia
  // mesma data (cenário duplicado): a ordem entre eles fica
  expect(nomes([D('a', '18/05 ter'), D('b', '17/05 seg'), D('c', '17/05 seg')])).toBe('bca')
  // sem data ("Dia 2" ou vazio): fica na posição em que está
  expect(nomes([D('a', '18/05 ter'), D('x', 'Dia 2'), D('b', '16/05 dom'), D('y', '')])).toBe('bxay')
  // já em ordem: os mesmos objetos; a lista original não muda
  const original = [D('a', '17/05 seg'), D('b', '16/05 dom')]
  expect(diasEmOrdem(original)[0]).toBe(original[1])
  expect(original.map(d => d.n).join('')).toBe('ab')
})

import { proposal as propostaAtual } from '../../src/data/proposta.js'
test('a proposta inicial já vem em ordem de data', () => {
  const { days } = propostaAtual()
  expect(diasEmOrdem(days).map(d => d.date)).toEqual(days.map(d => d.date))
})

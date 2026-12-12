import { test, expect } from 'vitest'
import { normalizarAndamento, migrarAndamento, fimsDoAndamento, durEfetiva, diaEfetivo, comChegada, comSaida, comAjuste, comHorarios, comPulo } from '../../src/lib/andamento.js'

// Andamento do modo Agora (só no aparelho): formato, migração e transformações. Dados FICTÍCIOS.
test('formato antigo vira { fim } e o inválido some', () => {
  expect(normalizarAndamento({ a: '10:05', b: { inicio: '09:00', fim: '25:00', pulada: 'sim', ajuste: 15.5 }, c: { ajuste: 900 } }))
    .toEqual({ a: { fim: '10:05' }, b: { inicio: '09:00' } })
  expect(normalizarAndamento(null)).toEqual({})
  expect(normalizarAndamento(JSON.parse('{"__proto__": {"fim": "10:00"}}'))).toEqual({})
})
test('migrar: sem a chave nova, lê a antiga; com a nova, ignora a antiga', () => {
  expect(migrarAndamento(null, { a: '10:05' })).toEqual({ a: { fim: '10:05' } })
  expect(migrarAndamento({ b: { pulada: true } }, { a: '10:05' })).toEqual({ b: { pulada: true } })
})
test('fimsDoAndamento só leva os fim', () => {
  expect(fimsDoAndamento({ a: { inicio: '09:00', fim: '09:40' }, b: { pulada: true } })).toEqual({ a: '09:40' })
})
test('durEfetiva fica entre 5 e 600', () => {
  expect([durEfetiva(60), durEfetiva(60, 15), durEfetiva(10, -15), durEfetiva(590, 30)]).toEqual([60, 75, 5, 600])
})
test('diaEfetivo tira as puladas e aplica o ajuste, guardando o índice original', () => {
  const day = { start: '09:00', stops: [{ uid: 's0', dur: 30 }, { uid: 's1', dur: 30 }, { uid: 's2', dur: 60 }] }
  const r = diaEfetivo(day, { s1: { pulada: true }, s2: { ajuste: -15 } })
  expect(r.idx).toEqual([0, 2])
  expect(r.dia.stops.map(s => s.dur)).toEqual([30, 45])
  expect(day.stops).toHaveLength(3) // não muta
  expect(day.stops[2].dur).toBe(60)
})
test('comChegada marca as anteriores sem marca (não as puladas) com a hora', () => {
  const day = { stops: [{ uid: 's0' }, { uid: 's1' }, { uid: 's2' }] }
  const a = { s1: { pulada: true } }
  expect(comChegada(a, day, 2, '11:00')).toEqual({ s0: { fim: '11:00' }, s1: { pulada: true }, s2: { inicio: '11:00' } })
  expect(a).toEqual({ s1: { pulada: true } }) // não muta
})
test('comSaida completa o início que faltava; comAjuste 0 apaga; comHorarios vazio apaga; comPulo', () => {
  const day = { stops: [{ uid: 's0' }] }
  expect(comSaida({}, day, 0, '10:00', '09:20')).toEqual({ s0: { inicio: '09:20', fim: '10:00' } })
  expect(comAjuste({ s0: { ajuste: 15 } }, 's0', 0)).toEqual({})
  expect(comHorarios({ s0: { inicio: '09:00', fim: '10:00' } }, 's0', { inicio: '09:10', fim: '' })).toEqual({ s0: { inicio: '09:10' } })
  expect(comPulo({}, 's0', true)).toEqual({ s0: { pulada: true } })
  expect(comPulo({ s0: { pulada: true } }, 's0', false)).toEqual({})
})

test('comSaida não grava chegada depois da saída (início previsto no futuro)', () => {
  const day = { stops: [{ uid: 's0' }] }
  expect(comSaida({}, day, 0, '10:30', '11:45')).toEqual({ s0: { fim: '10:30' } })
})

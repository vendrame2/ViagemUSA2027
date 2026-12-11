import { test, expect } from 'vitest'
import { FAIXAS, normalizarGrupo, resumoGrupo, novaPessoa } from '../../src/lib/grupo.js'

// grupo fictício de teste (nunca a composição real de ninguém)
const p = (faixa, extra = {}) => ({ uid: 'p' + Math.random().toString(36).slice(2, 7), faixa, ...extra })

test('faixas', () => {
  expect(FAIXAS.map(f => [f.k, f.rotulo, f.plural])).toEqual([['adulto', 'Adulto', 'adultos'], ['crianca', 'Criança', 'crianças'], ['idoso', 'Idoso', 'idosos']])
  expect(novaPessoa()).toMatchObject({ faixa: 'adulto' })
  expect(typeof novaPessoa('crianca').uid).toBe('string')
})

test('normalização', () => {
  const g = normalizarGrupo({ pessoas: [
    p('adulto', { idade: 30, alturaCm: 175 }), p('marciano'), p('crianca', { idade: -3, alturaCm: 10 }), p('idoso', { idade: 200 }), p('crianca', { idade: 'abc', alturaCm: 95.5 }),
  ], contextoIA: 'sim' })
  expect(g.pessoas.map(x => [x.faixa, x.idade, x.alturaCm])).toEqual([['adulto', 30, 175], ['crianca', undefined, undefined], ['idoso', undefined, undefined], ['crianca', undefined, undefined]])
  expect(g.pessoas.every(x => !('idade' in x) || Number.isInteger(x.idade))).toBe(true)
  expect('contextoIA' in g).toBe(false)
  expect(normalizarGrupo({ pessoas: [p('adulto')], contextoIA: true }).contextoIA).toBe(true)
  expect(normalizarGrupo({ pessoas: Array.from({ length: 25 }, () => p('adulto')) }).pessoas).toHaveLength(20)
  for (const v of [{ pessoas: [] }, {}, null, 'x', { pessoas: [p('x')] }]) expect(normalizarGrupo(v), JSON.stringify(v)).toBeUndefined()
})

test('resumo', () => {
  expect(resumoGrupo(undefined)).toEqual({ total: 0, adulto: 0, crianca: 0, idoso: 0, texto: '' })
  expect(resumoGrupo({ pessoas: [p('adulto'), p('adulto'), p('crianca'), p('idoso')] })).toEqual({ total: 4, adulto: 2, crianca: 1, idoso: 1, texto: '4 pessoas: 2 adultos, 1 criança, 1 idoso' })
  expect(resumoGrupo({ pessoas: [p('adulto')] }).texto).toBe('1 pessoa: 1 adulto')
})

test('uids repetidos ganham uid novo', () => {
  const g = normalizarGrupo({ pessoas: [{ uid: 'x', faixa: 'adulto' }, { uid: 'x', faixa: 'crianca' }] })
  expect(g.pessoas[0].uid).toBe('x')
  expect(g.pessoas[1].uid).not.toBe('x')
})

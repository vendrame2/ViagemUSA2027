import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import { custoDaParada, custoDoDia, custoDaViagem, normalizarCambio, cambioIncomum, emReais, fmtUSD, fmtBRL, fmtTaxa } from '../../src/lib/custos.js'

// detalhes e grupo FICTÍCIOS de teste
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const preco = (valor, status = 'estimado') => ({ precos: { valor: { moeda: 'USD', tipo: 'fixo', ...valor }, status, fonte: 'x', referencia: '2026-12' } })
const loc = (id, extra = {}) => ({ uid: 'u-' + id + Math.random().toString(36).slice(2, 5), id, dur: 30, note: '', mode: 'auto', ...extra })
const at = () => ({ uid: 'a1', atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'aqui' }, dur: 60, note: '', mode: 'auto' })
const dia = stops => ({ uid: 'd', date: '17/05 seg', start: '09:00', back: true, stops })
const grupo = (...faixas) => ({ pessoas: faixas.map((faixa, i) => ({ uid: 'p' + i, faixa })) })
const G = grupo('adulto', 'adulto', 'crianca')

test('preço por faixa', () => {
  const d = dia([loc('NYC-01-02')])
  const c = custoDaParada(d, 0, byId, { 'NYC-01-02': preco({ adulto: 30, crianca: 17 }) }, G)
  expect(c).toMatchObject({ estado: 'estimado', usd: 77, pessoasSemPreco: 0, status: 'estimado' })
})

test('idoso sem preço usa adulto com nota', () => {
  const c = custoDaParada(dia([loc('NYC-01-02')]), 0, byId, { 'NYC-01-02': preco({ adulto: 30 }) }, grupo('idoso'))
  expect(c.usd).toBe(30)
  expect(c.notas).toContain('sem desconto de idoso informado')
})

test('gratuito vale 0', () => {
  const c = custoDaParada(dia([loc('NYC-01-02')]), 0, byId, { 'NYC-01-02': preco({ tipo: 'gratuito' }) }, G)
  expect(c).toMatchObject({ estado: 'estimado', usd: 0 })
})

test('criança sem preço deixa parcial', () => {
  const c = custoDaParada(dia([loc('NYC-01-02')]), 0, byId, { 'NYC-01-02': preco({ adulto: 30 }) }, G)
  expect(c).toMatchObject({ estado: 'parcial', usd: 60, pessoasSemPreco: 1 })
})

test('sem preço nos detalhes: não estimado; atividade não entra', () => {
  const d = dia([loc('NYC-01-02'), at()])
  expect(custoDaParada(d, 0, byId, {}, G)).toMatchObject({ estado: 'nao_estimado', usd: null })
  expect(custoDaParada(d, 0, byId, null, G)).toMatchObject({ estado: 'nao_estimado' })
  expect(custoDaParada(d, 1, byId, {}, G)).toBeNull()
})

test('sem grupo', () => {
  const c = custoDaParada(dia([loc('NYC-01-02')]), 0, byId, { 'NYC-01-02': preco({ adulto: 30, crianca: 17 }) }, undefined)
  expect(c).toMatchObject({ estado: 'sem_grupo', usd: null, porFaixa: { adulto: 30, crianca: 17 } })
})

test('sem dupla contagem', () => {
  const det = { 'NYC-01-02': preco({ adulto: 20, crianca: 20 }), 'NYC-01-03': { ...preco({ adulto: 40, crianca: 40 }), relacao: { parte_de: 'NYC-01-02', tipo: 'subatracao', ingresso: 'incluido', fonte: 'f' } } }
  const d = dia([loc('NYC-01-02'), loc('NYC-01-03'), loc('NYC-01-02')])
  expect(custoDaParada(d, 1, byId, det, G)).toMatchObject({ estado: 'incluido', usd: 0, incluidoEm: 'Rockefeller Center' })
  expect(custoDaParada(d, 2, byId, det, G)).toMatchObject({ estado: 'contado', usd: 0 })
  expect(custoDoDia(d, byId, det, G).usd).toBe(60)
})

test('parcial/desconhecido mantém o preço com nota', () => {
  const det = { 'NYC-01-02': preco({ adulto: 20, crianca: 20 }), 'NYC-01-03': { ...preco({ adulto: 40, crianca: 40 }), relacao: { parte_de: 'NYC-01-02', tipo: 'subatracao', ingresso: 'desconhecido' } } }
  const c = custoDaParada(dia([loc('NYC-01-02'), loc('NYC-01-03')]), 1, byId, det, G)
  expect(c.usd).toBe(120)
  expect(c.notas).toContain('pode estar incluído no ingresso de Rockefeller Center')
})

test('tipo dinâmico, a partir de e confirmado', () => {
  expect(custoDaParada(dia([loc('NYC-01-02')]), 0, byId, { 'NYC-01-02': preco({ tipo: 'dinamico', adulto: 10, crianca: 5 }) }, G).notas).toContain('varia por data')
  expect(custoDaParada(dia([loc('NYC-01-02')]), 0, byId, { 'NYC-01-02': preco({ tipo: 'a_partir_de', adulto: 10, crianca: 5 }) }, G).notas).toContain('a partir de')
  expect(custoDaParada(dia([loc('NYC-01-02')]), 0, byId, { 'NYC-01-02': preco({ adulto: 10, crianca: 5 }, 'confirmado') }, G).status).toBe('confirmado')
})

test('custo do dia e da viagem somam', () => {
  const det = { 'NYC-01-02': preco({ adulto: 30, crianca: 17 }), 'NYC-01-04': preco({ tipo: 'gratuito' }) }
  const d1 = dia([loc('NYC-01-02'), loc('NYC-01-04'), loc('NYC-01-05'), at()])
  const dd = custoDoDia(d1, byId, det, G)
  expect(dd).toMatchObject({ usd: 77, estimadas: 2, semPreco: 1, parcial: false, semGrupo: false })
  const v = custoDaViagem([d1, { ...d1, uid: 'd2', date: '18/05 ter' }], byId, det, G)
  expect(v.usd).toBe(154)
  expect(v.porDia.map(x => x.usd)).toEqual([77, 77])
  expect(custoDoDia(d1, byId, det, undefined).semGrupo).toBe(true)
})

test('câmbio', () => {
  expect(normalizarCambio({ brlPorUsd: 5.4, data: '2026-12-11' })).toEqual({ brlPorUsd: 5.4, data: '2026-12-11' })
  for (const c of [{ brlPorUsd: 0, data: '2026-12-11' }, { brlPorUsd: 50, data: '2026-12-11' }, { brlPorUsd: 'x', data: '2026-12-11' }, { brlPorUsd: 5, data: '11/12' }, null]) {
    expect(normalizarCambio(c), JSON.stringify(c)).toBeUndefined()
  }
  expect(emReais(10, { brlPorUsd: 5.4, data: '2026-12-11' })).toBeCloseTo(54, 9)
  expect(emReais(10, undefined)).toBeNull()
})

test('câmbio fora do comum (vírgula no lugar errado) é válido, mas pede conferência (#41)', () => {
  const c = brlPorUsd => ({ brlPorUsd, data: '2026-12-11' })
  expect(normalizarCambio(c(0.55))).toEqual(c(0.55)) // o contrato do plano não muda: não some ao abrir
  for (const t of [0.5, 0.55, 1.99, 10.01, 20]) expect(cambioIncomum(c(t)), String(t)).toBe(true)
  for (const t of [2, 5.4, 5.4321, 10]) expect(cambioIncomum(c(t)), String(t)).toBe(false)
  for (const x of [undefined, null, {}, c(0), c(55)]) expect(cambioIncomum(x)).toBe(false) // sem câmbio válido não há o que conferir
})

test('taxa: 2 a 4 casas', () => {
  expect(fmtTaxa(5.5)).toMatch(/^R\$\s5,50$/)
  expect(fmtTaxa(5.4321)).toMatch(/^R\$\s5,4321$/)
})

test('formatação', () => {
  expect(fmtUSD(120)).toMatch(/US\$\s?120,00/)
  expect(fmtBRL(642)).toMatch(/R\$\s?642,00/)
})

// ---------- correções da revisão ----------
test('restaurante sem ingresso (nao_se_aplica) não é "sem preço"', () => {
  const det = { 'NYC-01-02': { precos: { status: 'nao_se_aplica', obs: 'Restaurante sem ingresso' } } }
  expect(custoDaParada(dia([loc('NYC-01-02')]), 0, byId, det, G)).toMatchObject({ estado: 'sem_ingresso', usd: 0 })
  expect(custoDoDia(dia([loc('NYC-01-02')]), byId, det, G)).toMatchObject({ estimadas: 1, semPreco: 0 })
})

test('"pode estar incluído" só quando o principal tem ingresso pago', () => {
  const rel = { relacao: { parte_de: 'NYC-01-02', tipo: 'subatracao', ingresso: 'desconhecido' } }
  const semPai = { 'NYC-01-02': preco({ tipo: 'gratuito' }), 'NYC-01-03': { ...preco({ adulto: 40, crianca: 40 }), ...rel } }
  expect(custoDaParada(dia([loc('NYC-01-02'), loc('NYC-01-03')]), 1, byId, semPai, G).notas.join()).not.toContain('pode estar incluído')
})

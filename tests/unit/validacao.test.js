import { test, expect } from 'vitest'
import fs from 'node:fs'
import Ajv2020 from 'ajv/dist/2020.js'
import catalogo from '../../src/data/locais.json'
import referencia from '../fixtures/proposta-referencia.json'
import { proposal } from '../../src/data/proposta.js'
import { normalizarPlano } from '../../src/lib/plano.js'
import { VERSAO_PLANO, migrarPlano } from '../../src/lib/versao.js'
import { lerPlano, novosAvisos, mensagensDeAvisos } from '../../src/lib/validacao.js'

const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const ler = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'))
const EXEMPLO = ler('../../docs/contrato-dados/plano.exemplo.json')
const SCHEMA = ler('../../docs/contrato-dados/plano.schema.json')
// strictRequired desligado: o oneOf "local ou atividade" usa required sem repetir as propriedades
const validar = new Ajv2020({ allErrors: true, strict: true, strictRequired: false }).compile(SCHEMA)
const texto = o => JSON.stringify(o)

test('erros compreensíveis: não é JSON, não é plano, versão mais nova', () => {
  expect(lerPlano('{ "days": [', byId).erro).toContain('não é um JSON válido')
  expect(lerPlano('[1,2]', byId).erro).toContain('falta a lista de dias')
  expect(lerPlano(texto({ dias: [] }), byId).erro).toContain('falta a lista de dias')
  expect(lerPlano(texto({ version: VERSAO_PLANO + 1, days: [] }), byId).erro).toContain(`versão mais nova do app (v${VERSAO_PLANO + 1})`)
})

test('arquivo v1 antigo (sem version) importa sem aviso; version inválida vira aviso', () => {
  const r = lerPlano(texto({ days: referencia.days }), byId)
  expect(r.erro).toBeUndefined()
  expect(r.plano.version).toBe(1)
  expect(r.avisos).toEqual([])
  expect(lerPlano(texto({ version: 'abc', days: [] }), byId).avisos).toContain('Versão do arquivo inválida: lido como versão 1')
})

test('migração em sequência preserva ids, uids e notas', () => {
  const migracoes = { 1: p => ({ ...p, days: p.days.map(d => ({ ...d, migrado: true })) }) }
  const { plano, de, migrado } = migrarPlano({ version: 1, days: [{ uid: 'd1', note: 'nota', stops: [{ uid: 's1', id: 'NYC-01-02', note: 'n' }] }] }, { migracoes, atual: 2 })
  expect([de, migrado, plano.version]).toEqual([1, true, 2])
  expect(plano.days[0]).toMatchObject({ uid: 'd1', note: 'nota', migrado: true, stops: [{ uid: 's1', id: 'NYC-01-02', note: 'n' }] })
  expect(() => migrarPlano({ version: 1, days: [] }, { migracoes: {}, atual: 2 })).toThrow()
  expect(migrarPlano({ version: 1, days: [] }).migrado).toBe(false)
})

test('avisos do que foi ignorado (nada some em silêncio)', () => {
  const bruto = {
    version: 1,
    days: [
      null,
      { uid: 'd1', date: '17/05 seg', folga: 999, stops: [
        { uid: 's1', id: 'NYC-99-99', dur: 30 },
        { uid: 's2', id: 'NYC-98-01', dur: 30 },
        { uid: 's3', atividade: { tipo: 'mergulho' }, dur: 30 },
        null,
        { uid: 's4', id: 'NYC-01-02', dur: 30, fixo: '25:00', prioridade: 'urgente', planoB: { chuva: 'NYC-99-99' }, reserva: { status: 'talvez' }, evento: 'sumiu' },
        { uid: 's4', id: 'NYC-01-04', dur: 30 },
        { uid: 's5', atividade: { tipo: 'jantar', onde: 'local', pos: { lat: 10, lng: 10 } }, dur: 30 },
      ] },
    ],
    covers: { 'NYC-99-99': { thumb: 'x', big: 'y' }, 'NYC-01-02': { thumb: 'a' } },
    curadoria: { 'NYC-99-99': { c: 'quero' }, 'NYC-01-02': { c: 'muito' } },
    limitesEsforco: { leve: 20, moderado: 5 },
    grupo: { pessoas: [{ uid: 'a', faixa: 'adulto' }, { uid: 'b', faixa: 'bebê' }] },
    cambio: { brlPorUsd: 0 },
    eventos: [{ uid: 'e', nome: '', inicio: '2027-05-17', status: 'previsao' }],
    lancamentos: [{ uid: 'l', categoria: 'xyz', valor: 1, moeda: 'USD', situacao: 'pago' }],
  }
  const r = lerPlano(texto(bruto), byId)
  expect(r.erro).toBeUndefined()
  expect(r.avisos).toEqual([
    '1 dia ignorado (inválido)',
    '2 paradas ignoradas: local desconhecido no catálogo (NYC-99-99, NYC-98-01)',
    '1 atividade ignorada (tipo desconhecido)',
    '1 parada ignorada (inválida)',
    'Campos inválidos ignorados: folga do dia (1), horário fixo (1), prioridade (1), plano B (1), reserva (1), ligação com evento (1)',
    '1 posição fora da área do destino ignorada',
    '1 identificador repetido refeito (a marcação de "Feito" dessa parada pode se perder)',
    '2 capas ignoradas',
    '2 avaliações da curadoria ignoradas (local desconhecido ou valor inválido)',
    'Limites do esforço inválidos ignorados (valem os padrões)',
    '1 pessoa do grupo ignorada (faixa inválida)',
    'Câmbio inválido ignorado',
    '1 evento ignorado (inválido)',
    '1 lançamento de custos ignorado (inválido)',
  ])
  expect(r.plano.days).toHaveLength(1)
  expect(r.plano.days[0].stops.map(s => s.id || s.atividade.tipo)).toEqual(['NYC-01-02', 'NYC-01-04', 'jantar'])
})

test('plano limpo: nenhum aviso; normalizarPlano sem coletor segue igual', () => {
  expect(lerPlano(texto(EXEMPLO), byId).avisos).toEqual([])
  expect(mensagensDeAvisos(novosAvisos())).toEqual([])
  expect(normalizarPlano(EXEMPLO, byId)).toEqual(lerPlano(texto(EXEMPLO), byId).plano)
})

test('exportar e reimportar preserva tudo (normalizar é idempotente)', () => {
  for (const p of [EXEMPLO, { version: 1, days: referencia.days }, proposal()]) {
    const um = normalizarPlano(JSON.parse(texto(p)), byId)
    const exportado = texto({ ...um, exported: '2026-12-11T00:00:00.000Z' })
    const dois = lerPlano(exportado, byId).plano
    expect(dois).toEqual({ ...um, exported: '2026-12-11T00:00:00.000Z' })
  }
  expect(normalizarPlano(EXEMPLO, byId)).toEqual(EXEMPLO) // o exemplo já está normalizado
})

test('esquema aceita o plano normalizado (exemplo, proposta, referência e até lixo normalizado)', () => {
  const lixo = { days: [{ stops: [{ id: 'NYC-01-02', fixo: 'x', reserva: { status: 'paga', valor: 'caro' } }, { atividade: { tipo: 'almoco', titulo: 5 } }] }],
    covers: 3, curadoria: [], grupo: { pessoas: 'x' }, lancamentos: {}, eventos: [{}], cambio: 'y', alertasDispensados: [1, 'a'] }
  for (const p of [EXEMPLO, { days: referencia.days }, proposal(), lixo]) {
    const n = normalizarPlano(JSON.parse(texto(p)), byId)
    expect(validar(n), JSON.stringify(validar.errors)).toBe(true)
  }
})

test('esquema recusa o que o app não aceita', () => {
  const ruim = structuredClone(EXEMPLO)
  ruim.days[0].stops[0].fixo = '25:00'
  expect(validar(ruim)).toBe(false)
  const semStatus = structuredClone(EXEMPLO)
  delete semStatus.eventos[0].status
  expect(validar(semStatus)).toBe(false)
})

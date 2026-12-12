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
        { uid: 's4', id: 'NYC-01-02', dur: 30, fixo: '25:00', prioridade: 'urgente', planoB: { chuva: 'NYC-99-99' }, reserva: { status: 'talvez' }, evento: 'e' }, // evento presente mas inválido (o que some do arquivo sai em silêncio)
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
    '1 posição inválida ou fora da área do destino ignorada',
    '1 identificador repetido refeito (marcações de "Feito" podem se perder)',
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

// ---------- correções da revisão ----------
import { prepararPlano } from '../../src/lib/plano.js'
import { ErroPlano } from '../../src/lib/versao.js'

test('campos do tipo errado são corrigidos e avisados (o app não quebra)', () => {
  const bruto = { days: [
    { uid: 7, date: 5, title: 7, start: 9, back: 'no', note: 3, stops: [
      { uid: 's1', id: 'NYC-01-02', dur: '60', mode: 'teleport', note: 5 },
      { uid: 's2', id: 'NYC-01-04', dur: 'abc', mode: null },
    ] },
    { uid: 'd2', start: 'abc', stops: 'x' },
  ], covers: { 'NYC-01-02': { thumb: 1, big: 2 } }, exported: 5 }
  const r = lerPlano(texto(bruto), byId)
  const [d1, d2] = r.plano.days
  expect(d1).toMatchObject({ date: '', title: '', start: '09:00', back: true, note: '' })
  expect(typeof d1.uid).toBe('string')
  expect(d1.stops.map(s => [s.dur, s.mode, s.note])).toEqual([[byId['NYC-01-02'] && d1.stops[0].dur, 'auto', ''], [d1.stops[1].dur, 'auto', '']])
  expect(d1.stops.every(s => Number.isFinite(s.dur) && s.dur >= 0)).toBe(true)
  expect(d2).toMatchObject({ start: '09:00', stops: [] })
  expect(validar(r.plano), JSON.stringify(validar.errors)).toBe(true)
  const campos = r.avisos.find(m => m.startsWith('Campos inválidos ignorados'))
  for (const s of ['data do dia (1)', 'tema do dia (1)', 'início do dia (2)', 'volta ao hotel (1)', 'nota do dia (1)', 'lista de paradas (1)', 'duração (2)', 'modo de chegada (2)', 'nota da parada (1)'])
    expect(campos).toContain(s)
  expect(r.avisos.join('\n')).toContain('1 identificador inválido refeito')
  expect(r.avisos.join('\n')).toContain('1 capa ignorada')
})

test('campos ignorados dentro de reservas, atividades, eventos, lançamentos, pessoas e avaliações são avisados', () => {
  const bruto = {
    days: [{ uid: 'd1', date: '17/05 seg', stops: [
      { uid: 's1', id: 'NYC-01-02', dur: 30, reserva: { status: 'paga', codigo: 'ABC', link: 'http://x.com', valor: 'caro' } },
      { uid: 's2', atividade: { tipo: 'jantar', titulo: 'y'.repeat(61), endereco: 'z'.repeat(201) }, dur: 30 },
      { uid: 's3', id: 'NYC-01-04', dur: 30, planoB: 'NYC-07-01' },
    ] }],
    grupo: { pessoas: [{ uid: 'p1', faixa: 'adulto', idade: 200 }] },
    curadoria: { 'NYC-01-02': { c: 'muito', nota: 'ok' } },
    eventos: [{ uid: 'e1', nome: 'Evento', inicio: '2027-05-17', status: 'previsao', local: 'w'.repeat(121), link: 'http://x' }],
    lancamentos: [{ uid: 'l1', categoria: 'outros', descricao: 'x', valor: 10, moeda: 'USD', situacao: 'pago', desconto: 20 }],
  }
  const avisos = lerPlano(texto(bruto), byId).avisos.join('\n')
  expect(avisos).toContain('Campos ignorados em: 1 reserva, 1 atividade, 1 evento, 1 lançamento, 1 pessoa do grupo, 1 avaliação da curadoria')
  expect(avisos).toContain('plano B (1)')
})

test('blocos no formato errado são avisados', () => {
  const avisos = lerPlano(texto({ days: [], eventos: {}, lancamentos: 'x', grupo: {}, curadoria: [], covers: 3, cambio: 'y' }), byId).avisos.join('\n')
  expect(avisos).toContain('Blocos no formato errado ignorados: capas, curadoria, grupo, eventos, lançamentos')
  expect(avisos).toContain('Câmbio inválido ignorado')
})

test('nomes que coincidem com propriedades do JavaScript não quebram a leitura', () => {
  const bruto = { days: [{ uid: 'd1', stops: [
    { uid: 's1', atividade: { tipo: 'constructor' }, dur: 30 },
    { uid: 's2', id: 'constructor', dur: 30 },
    { uid: 's3', id: 'toString', dur: 30 },
  ] }], grupo: { pessoas: [{ uid: 'p', faixa: 'toString' }] }, curadoria: { constructor: { c: 'quero' } } }
  const r = lerPlano(texto(bruto), byId)
  expect(r.erro).toBeUndefined()
  expect(r.plano.days[0].stops).toEqual([])
  expect(r.avisos.join('\n')).toContain('local desconhecido no catálogo (constructor, toString)')
  expect(lerPlano('{"days":[{"stops":[{"__proto__":{"x":1}}]}]}', byId).erro).toBeUndefined()
})

test('prepararPlano: migra e recusa versão mais nova em todos os caminhos', () => {
  expect(() => prepararPlano({ version: 2, days: [] }, byId)).toThrow(ErroPlano)
  expect(prepararPlano({ days: [] }, byId).version).toBe(1)
  const migracoes = { 1: p => ({ ...p, days: p.days.map(d => ({ ...d, note: 'migrado' })) }) }
  const r = lerPlano(texto({ version: 1, days: [{ uid: 'd1', stops: [] }] }), byId, { migracoes, atual: 2 })
  expect(r.migrado).toBe(true)
  expect(r.plano.days[0].note).toBe('migrado')
})

// ---------- revisão da documentação (#18) ----------
test('versão mais nova é reconhecida mesmo se o formato dos dias mudou', () => {
  expect(lerPlano(texto({ version: 2, dias: [] }), byId).erro).toContain('versão mais nova do app (v2)')
  expect(lerPlano(texto({ version: 2, days: 'outro formato' }), byId).erro).toContain('versão mais nova do app (v2)')
})

test('exportar e reimportar preserva campos extras no topo, nos dias e nas paradas, sem aviso', () => {
  const p = structuredClone(EXEMPLO)
  p.extraTopo = { a: 1 }
  p.days[0].clima = 'sol'
  p.days[0].stops[0].extraParada = 'x'
  const r = lerPlano(texto(p), byId)
  expect(r.avisos).toEqual([])
  expect(r.plano.extraTopo).toEqual({ a: 1 })
  expect(r.plano.days[0].clima).toBe('sol')
  expect(r.plano.days[0].stops[0].extraParada).toBe('x')
  expect(normalizarPlano(r.plano, byId)).toEqual(r.plano)
  expect(validar(r.plano), JSON.stringify(validar.errors)).toBe(true)
})

// ---------- rodada 4 ----------
test('acima dos limites o aviso diz o limite (não "inválidos"); fotos escondidas malformadas são avisadas', () => {
  const p = structuredClone(referencia)
  p.grupo = { pessoas: Array.from({ length: 25 }, (_, i) => ({ uid: 'p' + i, faixa: 'adulto' })) }
  p.eventos = Array.from({ length: 103 }, (_, i) => ({ uid: 'e' + i, nome: 'Festival ' + i, inicio: '2027-05-16', fim: '2027-05-18', status: 'previsao' }))
  p.lancamentos = Array.from({ length: 302 }, (_, i) => ({ uid: 'l' + i, categoria: 'hospedagem', descricao: 'Hotel', valor: 10, moeda: 'USD', situacao: 'pago' }))
  p.fotosOcultas = { 'NYC-01-01': 'nao-e-lista', 'NYC-99-99': ['a.jpg'], 'NYC-01-02': ['b.jpg'] }
  const a = novosAvisos()
  const n = normalizarPlano(p, byId, a)
  expect(n.fotosOcultas).toEqual({ 'NYC-01-02': ['b.jpg'] })
  const m = mensagensDeAvisos(a).join(' | ')
  expect(m).toContain('5 pessoas do grupo ignoradas (acima do limite de 20)')
  expect(m).toContain('3 eventos ignorados (acima do limite de 100)')
  expect(m).toContain('2 lançamentos de custos ignorados (acima do limite de 300)')
  expect(m).toContain('2 locais com fotos escondidas ignorados')
  expect(m).not.toContain('faixa inválida')
})
test('inválidos misturados não viram "acima do limite" (o limite vale só para os válidos)', () => {
  const p = structuredClone(referencia)
  p.grupo = { pessoas: [...Array.from({ length: 19 }, (_, i) => ({ uid: 'p' + i, faixa: 'adulto' })), ...Array.from({ length: 3 }, (_, i) => ({ uid: 'x' + i, faixa: 'alien' }))] }
  p.eventos = [...Array.from({ length: 94 }, (_, i) => ({ uid: 'e' + i, nome: 'Festival ' + i, inicio: '2027-05-16', status: 'previsao' })), ...Array.from({ length: 11 }, (_, i) => ({ uid: 'z' + i, nome: '', inicio: 'x', status: '?' }))]
  const a = novosAvisos()
  normalizarPlano(p, byId, a)
  const m = mensagensDeAvisos(a).join(' | ')
  expect(m).toContain('3 pessoas do grupo ignoradas (faixa inválida)')
  expect(m).toContain('11 eventos ignorados (inválidos)')
  expect(m).not.toContain('acima do limite')
})

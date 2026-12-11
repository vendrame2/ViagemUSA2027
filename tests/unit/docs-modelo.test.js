import { test, expect } from 'vitest'
import fs from 'node:fs'
import Ajv2020 from 'ajv/dist/2020.js'
import catalogo from '../../src/data/locais.json'
import { normalizarPlano } from '../../src/lib/plano.js'
import { montarContexto } from '../../src/lib/contextoIA.js'
import { lerPlano } from '../../src/lib/validacao.js'

// Coerência da documentação do modelo (#18) com o código: esquemas, exemplos, campos e chaves.
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const raiz = new URL('../../', import.meta.url)
const ler = f => fs.readFileSync(new URL(f, raiz), 'utf8')
const json = f => JSON.parse(ler(f))
const PLANO_MD = ler('docs/contrato-dados/PLANO.md')
const S_PLANO = json('docs/contrato-dados/plano.schema.json')
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false })
ajv.addSchema(S_PLANO)
const validarContexto = ajv.compile(json('docs/contrato-dados/contexto-ia.schema.json'))
const validarResposta = ajv.compile(json('docs/contrato-dados/resposta-ia.schema.json'))

test('exemplos do contexto e da resposta valem pelos esquemas', () => {
  expect(validarContexto(json('docs/contrato-dados/contexto-ia.exemplo.json')), JSON.stringify(validarContexto.errors)).toBe(true)
  expect(validarResposta(json('docs/contrato-dados/resposta-ia.exemplo.json')), JSON.stringify(validarResposta.errors)).toBe(true)
})

test('o contexto real (catálogo inteiro e esquema embutido) vale pelo esquema', () => {
  const plano = normalizarPlano(json('docs/contrato-dados/plano.exemplo.json'), byId)
  for (const opcoes of [{ grupo: true, notas: true }, { grupo: false, notas: false }]) {
    const c = montarContexto({ plano, catalogo, esquema: S_PLANO, opcoes, resumoDosDias: [{ uid: 'd1', alertas: [] }], custos: null })
    expect(validarContexto(c), JSON.stringify(validarContexto.errors)).toBe(true)
  }
})

test('a resposta de exemplo importa sem avisos no modo "só o roteiro"', () => {
  const base = normalizarPlano(json('docs/contrato-dados/plano.exemplo.json'), byId)
  const r = lerPlano(ler('docs/contrato-dados/resposta-ia.exemplo.json'), byId, { base })
  expect(r.erro).toBeUndefined()
  expect(r).toMatchObject({ ia: true, avisos: [] })
  expect(r.plano.days[0].stops[1].reserva.link).toBe('https://exemplo.com/reserva') // o link volta do plano atual
})

test('PLANO.md descreve todos os campos do esquema do plano', () => {
  const nomes = new Set()
  const coletar = s => {
    if (!s || typeof s !== 'object') return
    for (const k of Object.keys(s.properties || {})) nomes.add(k)
    for (const v of Object.values(s)) if (v && typeof v === 'object') coletar(v)
  }
  coletar(S_PLANO)
  const faltam = [...nomes].filter(n => !PLANO_MD.includes('`' + n + '`'))
  expect(faltam).toEqual([])
})

test('PLANO.md lista todas as chaves de armazenamento usadas no código', () => {
  const arquivos = fs.readdirSync(new URL('src/', raiz), { recursive: true }).filter(f => /\.(js|vue)$/.test(f))
  const chaves = new Set()
  for (const f of arquivos) for (const m of ler('src/' + f).matchAll(/'(nyc2027-[a-z0-9-]+-v\d+)'/g)) chaves.add(m[1])
  expect(chaves.size).toBeGreaterThan(5)
  expect([...chaves].filter(k => !PLANO_MD.includes('`' + k + '`'))).toEqual([])
})

test('campos extras do dia são preservados (compatibilidade com versões futuras)', () => {
  const p = normalizarPlano({ days: [{ uid: 'd1', date: '17/05 seg', stops: [], clima: 'sol' }] }, byId)
  expect(p.days[0].clima).toBe('sol')
})

test('CHANGELOG cita as issues entregues e README aponta a documentação do modelo', () => {
  const changelog = ler('CHANGELOG.md')
  for (const n of [5, 6, 7, 8, 9, 10, 11, 12, 13, 16, 17, 18]) expect(changelog).toContain(`#${n}`)
  expect(ler('README.md')).toContain('docs/contrato-dados/PLANO.md')
})

import { MSG_JSON, MSG_FORMATO, MSG_INESPERADO } from '../../src/lib/validacao.js'
test('PLANO.md cita todos os valores permitidos (enum) e as mensagens de erro, ao pé da letra', () => {
  const valores = new Set()
  const coletar = s => {
    if (!s || typeof s !== 'object') return
    if (Array.isArray(s.enum)) for (const v of s.enum) valores.add(String(v))
    for (const v of Object.values(s)) if (v && typeof v === 'object') coletar(v)
  }
  coletar(S_PLANO)
  expect([...valores].filter(v => !PLANO_MD.includes('`' + v + '`'))).toEqual([])
  for (const m of [MSG_JSON, MSG_FORMATO, MSG_INESPERADO]) expect(PLANO_MD).toContain(m)
})

test('esquema da resposta recusa parada com id e atividade ao mesmo tempo', () => {
  const r = json('docs/contrato-dados/resposta-ia.exemplo.json')
  r.plano.days[0].stops[0].id = 'NYC-01-02' // a 1ª parada do exemplo é uma atividade
  expect(validarResposta(r)).toBe(false)
})

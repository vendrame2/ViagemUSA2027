import { test, expect } from 'vitest'
import fs from 'node:fs'
import catalogo from '../../src/data/locais.json'
import { mesclarRodada } from '../../scripts/detalhes/mesclar.mjs'

const exemplo = JSON.parse(fs.readFileSync(new URL('../../docs/contrato-dados/locais-detalhes.exemplo.json', import.meta.url), 'utf8'))
const HOJE = '2026-12-20'
const vazio = () => ({ schema: 'nyc2027-locais-detalhes', versao: 1, gerado_em: '2026-12-15', fontes: {}, locais: {} })
const rodada = () => { const r = structuredClone(exemplo); delete r.exemplo; return r }
const mesclar = (c, r) => mesclarRodada(c, r, catalogo, { hoje: HOJE })

test('mescla uma rodada num consolidado vazio', () => {
  const { resultado, erros } = mesclar(vazio(), rodada())
  expect(erros).toEqual([])
  expect(Object.keys(resultado.locais).sort()).toEqual(Object.keys(exemplo.locais).sort())
  expect(resultado.gerado_em).toBe(HOJE)
  expect(resultado).not.toHaveProperty('rodada')
  expect(resultado).not.toHaveProperty('exemplo')
  expect(resultado.fontes['ex-topofrock'].url).toBe(exemplo.fontes['ex-topofrock'].url)
})

test('registro do mesmo ID substitui o inteiro e avisa os campos removidos', () => {
  const c = mesclar(vazio(), rodada()).resultado
  const r = rodada()
  r.gerado_em = '2026-12-20'
  delete r.locais['NYC-01-03'].dicas_foto
  delete r.locais['NYC-01-03'].horarios
  r.locais['NYC-01-03'].verificado_em = '2026-12-20'
  const { resultado, avisos, erros } = mesclar(c, r)
  expect(erros).toEqual([])
  expect(resultado.locais['NYC-01-03']).toEqual(r.locais['NYC-01-03'])
  expect(avisos.some(a => a.startsWith('NYC-01-03') && a.includes('remove') && a.includes('dicas_foto') && a.includes('horarios'))).toBe(true)
})

test('verificado_em mais antigo mantém o consolidado e avisa', () => {
  const c = mesclar(vazio(), rodada()).resultado
  const r = rodada()
  r.locais['NYC-01-03'].verificado_em = '2026-11-01'
  r.locais['NYC-01-03'].descricao = 'Texto antigo que não deve substituir o consolidado, porque é de antes.'
  const { resultado, avisos } = mesclar(c, r)
  expect(resultado.locais['NYC-01-03'].descricao).toBe(c.locais['NYC-01-03'].descricao)
  expect(avisos.some(a => a.startsWith('NYC-01-03') && a.includes('mais antigo'))).toBe(true)
})

test('mesma chave de fonte com URL diferente é conflito', () => {
  const c = mesclar(vazio(), rodada()).resultado
  const r = rodada()
  r.fontes['ex-topofrock'].url = 'https://www.example.org/outra-url'
  const { resultado, erros } = mesclar(c, r)
  expect(resultado).toBeNull()
  expect(erros.some(e => e.includes('conflito de fonte') && e.includes('ex-topofrock'))).toBe(true)
})

test('correções sem duplicatas', () => {
  const c = mesclar(vazio(), rodada()).resultado
  const { resultado } = mesclar(c, rodada())
  expect(resultado.correcoes_sugeridas).toHaveLength(1)
})

test('fonte sem uso sai; fonte usada só por correção fica', () => {
  const r = rodada()
  r.fontes['ex-sobrando'] = { titulo: 'Fonte que ninguém usa', url: 'https://www.example.org/sobrando', consultado_em: '2026-12-15' }
  r.fontes['ex-so-correcao'] = { titulo: 'Fonte só da correção', url: 'https://www.example.org/correcao', consultado_em: '2026-12-15' }
  r.correcoes_sugeridas[0].fonte = 'ex-so-correcao'
  const { resultado, erros } = mesclar(vazio(), r)
  expect(erros).toEqual([])
  expect(resultado.fontes).not.toHaveProperty('ex-sobrando')
  expect(resultado.fontes).toHaveProperty('ex-so-correcao')
})

test('arquivo de exemplo é recusado', () => {
  const { resultado, erros } = mesclar(vazio(), structuredClone(exemplo))
  expect(resultado).toBeNull()
  expect(erros.some(e => e.includes('exemplo'))).toBe(true)
})

test('rodada inválida é recusada sem alterar nada', () => {
  const r = rodada()
  r.locais['NYC-01-03'].precos.status = 'talvez'
  const { resultado, erros } = mesclar(vazio(), r)
  expect(resultado).toBeNull()
  expect(erros.length).toBeGreaterThan(0)
})

test('ciclo formado entre rodada e consolidado é recusado', () => {
  const c = mesclar(vazio(), rodada()).resultado // já tem NYC-06-18 → NYC-06-16
  const r = { schema: 'nyc2027-locais-detalhes', versao: 1, gerado_em: HOJE, fontes: {}, locais: {
    'NYC-06-16': { verificado_em: HOJE, categoria: 'museu', relacao: { parte_de: 'NYC-06-18', tipo: 'subatracao', ingresso: 'desconhecido' } },
  } }
  const { resultado, erros } = mesclar(c, r)
  expect(resultado).toBeNull()
  expect(erros.some(e => e.includes('ciclo'))).toBe(true)
})

test('campo preenchido que volta como desconhecido também gera aviso', () => {
  const c = mesclar(vazio(), rodada()).resultado
  const r = rodada()
  r.gerado_em = '2026-12-20'
  r.locais['NYC-01-03'].verificado_em = '2026-12-20'
  r.locais['NYC-01-03'].precos = { status: 'desconhecido' }
  const { avisos, erros } = mesclar(c, r)
  expect(erros).toEqual([])
  expect(avisos.some(a => a.startsWith('NYC-01-03:') && a.includes('precos'))).toBe(true)
})

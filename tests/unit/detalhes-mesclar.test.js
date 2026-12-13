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

// ---------- #21: rodada complementar e mensagens claras ----------
import { normalizarUrl, dataLocal } from '../../scripts/detalhes/mesclar.mjs'
const fonteNova = { titulo: 'Página oficial', url: 'https://www.example.org/top/precos', consultado_em: '2026-12-20' }
const complemento = locais => ({ schema: 'nyc2027-locais-detalhes', versao: 1, gerado_em: '2026-12-20', modo: 'complemento', fontes: { 'top-precos': fonteNova }, locais })
const precoGratis = { valor: { tipo: 'gratuito', moeda: 'USD' }, status: 'confirmado', fonte: 'top-precos', referencia: '2026-12' }

test('complemento troca só os campos trazidos e mantém o resto do registro', () => {
  const c = mesclar(vazio(), rodada()).resultado
  const antes = c.locais['NYC-01-03']
  const { resultado, erros, resumo } = mesclar(c, complemento({ 'NYC-01-03': { categoria: 'observatorio', verificado_em: '2026-12-20', precos: precoGratis } }))
  expect(erros).toEqual([])
  const depois = resultado.locais['NYC-01-03']
  expect(depois.precos).toEqual(precoGratis)
  expect(depois.descricao).toEqual(antes.descricao)
  expect(depois.horarios).toEqual(antes.horarios)
  expect(depois.verificado_em).toBe('2026-12-20')
  expect(resumo.join('\n')).toContain('precos: 1 substituído')
})

test('complemento com local novo entra como registro novo', () => {
  const { resultado, erros, resumo } = mesclar(vazio(), complemento({ 'NYC-01-01': { categoria: 'curiosidade_turistica', verificado_em: '2026-12-20', precos: precoGratis } }))
  expect(erros).toEqual([])
  expect(resultado.locais['NYC-01-01']).toMatchObject({ categoria: 'curiosidade_turistica', precos: precoGratis })
  expect(resumo.join('\n')).toContain('1 local novo')
})

test('complemento mais antigo que o consolidado não troca nada e avisa', () => {
  const c = mesclar(vazio(), rodada()).resultado
  const { resultado, avisos } = mesclar(c, complemento({ 'NYC-01-03': { categoria: 'observatorio', verificado_em: '2026-01-01', precos: precoGratis } }))
  expect(resultado.locais['NYC-01-03'].precos).toEqual(c.locais['NYC-01-03'].precos)
  expect(avisos.join('\n')).toContain('NYC-01-03: verificado_em mais antigo')
})

test('complemento não apaga valor: campo que volta sem valor fica como estava, com aviso', () => {
  const c = mesclar(vazio(), rodada()).resultado
  const { resultado, avisos } = mesclar(c, complemento({ 'NYC-01-03': { categoria: 'observatorio', verificado_em: '2026-12-20', precos: { status: 'desconhecido' } } }))
  expect(resultado.locais['NYC-01-03'].precos).toEqual(c.locais['NYC-01-03'].precos)
  expect(avisos.join('\n')).toContain('NYC-01-03: precos voltou sem valor; mantido o consolidado')
})

test('mesma fonte com barra final ou maiúsculas no host não é conflito', () => {
  const c = mesclar(vazio(), rodada()).resultado
  const r = complemento({ 'NYC-01-03': { categoria: 'observatorio', verificado_em: '2026-12-20', precos: { ...precoGratis, fonte: 'ex-topofrock' } } })
  const url = c.fontes['ex-topofrock'].url
  r.fontes = { 'ex-topofrock': { ...c.fontes['ex-topofrock'], url: url.replace('https://www.', 'https://WWW.') + '/' } }
  expect(mesclar(c, r).erros).toEqual([])
  expect(normalizarUrl('https://WWW.Example.org/a/#x')).toBe('https://example.org/a')
})

test('erro do schema diz o local e o campo', () => {
  const { erros } = mesclar(vazio(), complemento({ 'NYC-01-03': { categoria: 'observatorio', verificado_em: '2026-12-20', precos: { valor: { tipo: 'barato' }, status: 'confirmado', fonte: 'top-precos' } } }))
  expect(erros.join('\n')).toContain('NYC-01-03 › precos')
})

test('dataLocal usa o dia do relógio local, não o UTC', () => {
  expect(dataLocal(new Date(2026, 11, 12, 23, 30))).toBe('2026-12-12')
})

// ---------- revisão do #21 ----------
test('parâmetros de rastreio (utm_*, fbclid, gclid) não fazem a mesma fonte virar conflito', () => {
  expect(normalizarUrl('https://www.example.org/a/?utm_source=x&b=1&fbclid=z')).toBe('https://example.org/a?b=1')
})
test('resumo conta campos removidos na rodada completa e "acrescentado" quando o campo era desconhecido', () => {
  const c = mesclar(vazio(), rodada()).resultado
  c.locais['NYC-01-03'].endereco = { status: 'desconhecido' }
  const r = rodada()
  r.gerado_em = '2026-12-20'
  delete r.locais['NYC-01-03'].dicas_foto
  r.locais['NYC-01-03'].verificado_em = '2026-12-20'
  r.locais['NYC-01-03'].endereco = { valor: '30 Rockefeller Plaza, New York, NY', status: 'confirmado', fonte: 'ex-topofrock' }
  const { resumo } = mesclar(c, r)
  expect(resumo.join('\n')).toContain('NYC-01-03: removidos dicas_foto')
  expect(resumo.join('\n')).toContain('endereco: 1 acrescentado')
})

// ---------- rodada 4 (#23) ----------
import { normalizarUrl } from '../../scripts/detalhes/mesclar.mjs'
test('www. e o host sem www. são a mesma fonte', () => {
  expect(normalizarUrl('https://www.site.com/a/')).toBe(normalizarUrl('https://site.com/a'))
})
test('complemento: "não se aplica" não vira "desconhecido"; categoria diferente e nada aceito são avisados', () => {
  const c = mesclar(vazio(), rodada()).resultado
  expect(c.locais['NYC-06-16'].restricoes).toEqual({ status: 'nao_se_aplica' })
  const r = complemento({ 'NYC-06-16': { categoria: 'parque', verificado_em: '2026-12-20', restricoes: { status: 'desconhecido' } } })
  const { resultado, avisos } = mesclar(c, r)
  expect(resultado.locais['NYC-06-16'].restricoes).toEqual({ status: 'nao_se_aplica' })
  expect(resultado.locais['NYC-06-16'].categoria).toBe('museu')
  expect(resultado.locais['NYC-06-16'].verificado_em).toBe(c.locais['NYC-06-16'].verificado_em) // nada aceito: a data não avança
  const txt = avisos.join('\n')
  expect(txt).toContain('NYC-06-16: restricoes era "não se aplica" e voltou "desconhecido"; mantido o consolidado')
  expect(txt).toContain('NYC-06-16: categoria "parque" diferente da consolidada ("museu"); ignorada')
  expect(txt).toContain('NYC-06-16: nenhum campo aceito; verificado_em mantido')
})
test('resumo lista as fontes acrescentadas e removidas', () => {
  const c = mesclar(vazio(), rodada()).resultado
  const { resumo } = mesclar(c, complemento({ 'NYC-01-03': { categoria: 'observatorio', verificado_em: '2026-12-20', precos: precoGratis } }))
  expect(resumo.join('\n')).toContain('fontes acrescentadas: top-precos')
  c.fontes.orfa = { titulo: 'Sem uso', url: 'https://site.com/x', consultado_em: '2026-12-15' } // nenhum registro a usa: a limpeza tira
  const removida = mesclar(c, complemento({ 'NYC-01-03': { categoria: 'observatorio', verificado_em: '2026-12-20', precos: precoGratis } }))
  expect(removida.resumo.join('\n')).toContain('fontes removidas: orfa')
})
test('rodada em que todo local foi pulado (mais antigo) não muda nada: inalterado', () => {
  const c = mesclar(vazio(), rodada()).resultado
  const r = mesclar(c, complemento({ 'NYC-01-03': { categoria: 'observatorio', verificado_em: '2026-01-01', precos: precoGratis } }))
  expect(r.inalterado).toBe(true)
  expect(mesclar(c, complemento({ 'NYC-01-03': { categoria: 'observatorio', verificado_em: '2026-12-20', precos: precoGratis } })).inalterado).toBeFalsy()
})
test('com rejeitarExemplo (a linha de comando), rodada com example.org ou "[EXEMPLO]" é recusada', () => {
  const r = mesclarRodada(vazio(), rodada(), catalogo, { hoje: HOJE, rejeitarExemplo: true })
  expect(r.resultado).toBeNull()
  expect(r.erros.join('\n')).toMatch(/example\.org|\[EXEMPLO\]/)
})
test('rodada com mais de 20 locais é recusada', () => {
  const r = rodada()
  const modelo = r.locais['NYC-01-03']
  const ids = catalogo.items.map(i => i.id).filter(id => !r.locais[id]).slice(0, 21)
  for (const id of ids) r.locais[id] = { ...structuredClone(modelo), categoria: modelo.categoria }
  const { erros } = mesclar(vazio(), r)
  expect(erros.join('\n')).toContain('locais na rodada (máx. 20)')
})
test('mesclar de novo a mesma rodada não muda nada: inalterado (a linha de comando não regrava)', () => {
  const c = mesclar(vazio(), rodada()).resultado
  const r = mesclar(c, rodada())
  expect(r.erros).toEqual([])
  expect(r.inalterado).toBe(true)
  expect(r.resumo).toEqual(['nada mudou'])
})

// ---------- rodada 5 (#23) ----------
import { validarDetalhes, contarFontesDistintas, LIMITES } from '../../scripts/detalhes/validar.mjs'
import { TAMANHO_LOTE } from '../../scripts/detalhes/pedido.mjs'
test('duas chaves com a mesma URL contam como uma fonte no limite de 4', () => {
  const fontes = { a: { url: 'https://www.site.com/x' }, b: { url: 'https://site.com/x/' }, c: { url: 'https://outro.com' } }
  expect(contarFontesDistintas(new Set(['a', 'b', 'c']), fontes)).toBe(2)
})
test('correção repetida: fica a que tem fonte', () => {
  const c = mesclar(vazio(), rodada()).resultado
  const semFonte = { ...c.correcoes_sugeridas[0] }
  delete semFonte.fonte
  c.correcoes_sugeridas = [semFonte]
  const r = rodada()
  r.correcoes_sugeridas = [{ ...semFonte, fonte: Object.keys(r.fontes)[0] }]
  const { resultado, erros } = mesclar(c, r)
  expect(erros).toEqual([])
  expect(resultado.correcoes_sugeridas).toHaveLength(1)
  expect(resultado.correcoes_sugeridas[0].fonte).toBe(Object.keys(r.fontes)[0])
})
test('datas que não existem (30/02) são recusadas; "modo" na raiz do consolidado é erro', () => {
  const r = rodada()
  const k = Object.keys(r.fontes)[0]
  r.fontes[k].consultado_em = '2026-02-30'
  expect(validarDetalhes(r, catalogo).erros.join('\n')).toContain('data que não existe')
  const c = mesclar(vazio(), rodada()).resultado
  expect(validarDetalhes({ ...c, modo: 'complemento' }, catalogo, { modo: 'consolidado' }).erros.join('\n')).toContain('"modo" só vale numa rodada')
})
test('dataLocal difere do UTC à noite (fuso de São Paulo)', () => {
  const antes = process.env.TZ
  process.env.TZ = 'America/Sao_Paulo'
  try {
    const d = new Date('2026-12-13T01:30:00Z') // 12/12 22:30 em São Paulo
    expect(d.toISOString().slice(0, 10)).toBe('2026-12-13')
    expect(dataLocal(d)).toBe('2026-12-12')
  } finally { if (antes === undefined) delete process.env.TZ; else process.env.TZ = antes }
})
test('o tamanho do lote do pedido é o limite da rodada', () => {
  expect(TAMANHO_LOTE).toBe(LIMITES.locaisPorRodada)
})
test('datas com mês ou dia impossível (13, 32, 00) são listadas como erro, sem quebrar o validador', () => {
  for (const data of ['2026-13-01', '2026-01-32', '2026-00-10', '2026-02-00']) {
    const r = rodada()
    r.gerado_em = data
    expect(() => validarDetalhes(r, catalogo)).not.toThrow()
    expect(validarDetalhes(r, catalogo).erros.join('\n')).toContain('data que não existe')
  }
})

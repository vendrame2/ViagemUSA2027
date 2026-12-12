import { test, expect, describe } from 'vitest'
import fs from 'node:fs'
import catalogo from '../../src/data/locais.json'
import { validarDetalhes } from '../../scripts/detalhes/validar.mjs'

const exemplo = JSON.parse(fs.readFileSync(new URL('../../docs/contrato-dados/locais-detalhes.exemplo.json', import.meta.url), 'utf8'))
const copia = () => structuredClone(exemplo)
const bytes = o => Buffer.byteLength(JSON.stringify(o), 'utf8')
const erros = (dados, modo = 'rodada') => validarDetalhes(dados, catalogo, { modo }).erros
const comErro = (dados, trecho, modo) => {
  const e = erros(dados, modo)
  expect(e.some(x => x.includes(trecho)), `esperava erro com "${trecho}", veio: ${JSON.stringify(e.slice(0, 5))}`).toBe(true)
}

// aumenta um registro até `alvo` bytes, usando obs (≤ 200) dos envelopes que já existem
function inflar(registro, alvo) {
  const envelopes = Object.values(registro).filter(v => v && typeof v === 'object' && !Array.isArray(v) && 'status' in v)
  for (const env of envelopes) {
    if (bytes(registro) >= alvo) break
    env.obs = ''
    const falta = alvo - bytes(registro)
    env.obs = 'x'.repeat(Math.max(1, Math.min(200, falta)))
  }
  // registros com poucos envelopes: completa com os campos editoriais (dentro dos limites do schema)
  const extras = [
    r => { r.descricao = 'd'.repeat(600) },
    r => { r.destaques = ['a'.repeat(60), 'b'.repeat(60), 'c'.repeat(60), 'e'.repeat(60)] },
    r => { r.recomendacoes = ['r'.repeat(140), 's'.repeat(140)] },
    r => { r.dicas_foto = ['f'.repeat(100), 'g'.repeat(100)] },
  ]
  for (const extra of extras) { if (bytes(registro) >= alvo) break; extra(registro) }
  if (bytes(registro) < alvo) throw new Error('não deu para inflar até ' + alvo)
  // passou do alvo: apara a última obs/descrição até chegar perto (o teste exato de 3001 ajusta por fora)
  while (bytes(registro) > alvo && registro.descricao?.length > 40) registro.descricao = registro.descricao.slice(0, -1)
  return registro
}

describe('exemplo do contrato', () => {
  test('é válido como rodada e como consolidado', () => {
    expect(erros(copia(), 'rodada')).toEqual([])
    expect(erros(copia(), 'consolidado')).toEqual([])
  })
  test('marca exemplo=true como aviso', () => {
    expect(validarDetalhes(copia(), catalogo).avisos.some(a => a.includes('exemplo'))).toBe(true)
  })
})

describe('recusas', () => {
  const casos = {
    'ID inexistente': [d => { d.locais['NYC-99-99'] = d.locais['NYC-08-01']; delete d.locais['NYC-08-01'] }, 'não existe no catálogo'],
    'status inválido': [d => { d.locais['NYC-01-03'].site_oficial.status = 'talvez' }, 'site_oficial'],
    'curadoria com confirmado': [d => { d.locais['NYC-06-16'].publico.status = 'confirmado' }, 'publico'],
    'desconhecido com valor': [d => { d.locais['NYC-03-06'].acessibilidade.valor = { cadeira_rodas: 'nao' } }, 'acessibilidade'],
    'campo extra no envelope': [d => { d.locais['NYC-06-16'].endereco.cep = '10024' }, 'endereco'],
    'fonte inexistente': [d => { d.locais['NYC-04-07'].reserva.fonte = 'ex-nao-existe' }, 'fonte "ex-nao-existe"'],
    'preço sem referencia': [d => { delete d.locais['NYC-06-16'].precos.referencia }, 'referencia'],
    'incluido sem fonte': [d => { d.locais['NYC-06-18'].relacao = { parte_de: 'NYC-06-16', tipo: 'subatracao', ingresso: 'incluido' } }, 'relacao'],
    'duração fora de ordem': [d => { d.locais['NYC-01-03'].duracao_min.valor = { minima: 120, recomendada: 60 } }, 'duracao_min fora de ordem'],
    'descrição com 601 caracteres': [d => { d.locais['NYC-08-01'].descricao = 'x'.repeat(601) }, 'descricao'],
    'URL http': [d => { d.locais['NYC-01-03'].site_oficial.valor = 'http://inseguro.example.org' }, 'site_oficial'],
    'relação consigo mesmo': [d => { d.locais['NYC-06-18'].relacao.parte_de = 'NYC-06-18' }, 'para si mesmo'],
    'null em preço': [d => { d.locais['NYC-01-03'].precos.valor.idoso = null }, 'idoso'],
    'preço com status variavel': [d => { d.locais['NYC-01-03'].precos.status = 'variavel' }, 'precos'],
    'fontes_editoriais com curadoria': [d => { d.locais['NYC-06-16'].fontes_editoriais = ['curadoria'] }, 'fontes_editoriais'],
    'intervalo invertido em semana': [d => { d.locais['NYC-06-16'].horarios.valor.semana = { seg: ['18:00-10:00'] } }, 'intervalo'],
    'dia inválido em semana': [d => { d.locais['NYC-06-16'].horarios.valor.semana = { sabado: ['10:00-17:00'] } }, 'semana'],
    'ciclo de relações': [d => { d.locais['NYC-06-16'].relacao = { parte_de: 'NYC-06-18', tipo: 'subatracao', ingresso: 'desconhecido' } }, 'ciclo'],
    '5 fontes contando fontes_editoriais': [d => {
      for (const k of ['ed1', 'ed2']) d.fontes['ex-' + k] = { titulo: 'Fonte editorial', url: 'https://www.example.org/' + k, consultado_em: '2026-12-15' }
      // museu já usa 3 fontes publicadas (visita, ingressos, acessibilidade) + mta = 4
      d.locais['NYC-06-16'].fontes_editoriais = ['ex-ed1', 'ex-ed2']
    }, 'fontes (máx. 4)'],
  }
  for (const [nome, [mudar, trecho]] of Object.entries(casos)) {
    test(nome, () => { const d = copia(); mudar(d); comErro(d, trecho) })
  }
})

describe('limites de tamanho (bytes UTF-8)', () => {
  test('registro com 3.001 bytes é recusado; com 3.000 passa', () => {
    const d = copia()
    inflar(d.locais['NYC-06-16'], 3001)
    const r = d.locais['NYC-06-16']
    while (bytes(r) > 3001) r.endereco.obs = r.endereco.obs.slice(0, -1)
    expect(bytes(r)).toBe(3001)
    comErro(d, '(máx. 3000)')
    r.endereco.obs = r.endereco.obs.slice(0, -1)
    expect(erros(d).filter(e => e.includes('máx. 3000'))).toEqual([])
  })

  test('média acima de 2.750 bytes só é recusada como rodada', () => {
    const d = copia()
    for (const r of Object.values(d.locais)) inflar(r, 2800)
    comErro(d, 'média', 'rodada')
    expect(erros(d, 'consolidado').filter(e => e.includes('média'))).toEqual([])
  })

  test('consolidado acima de 573.440 bytes é recusado', () => {
    const base = copia().locais['NYC-01-03']
    const d = { ...copia(), locais: {}, correcoes_sugeridas: [] }
    for (const { id } of catalogo.items) d.locais[id] = inflar(structuredClone(base), 2990)
    for (let i = 0; i < 300; i++) d.fontes['fonte-extra-' + i] = { titulo: 'Fonte extra para teste de tamanho', url: 'https://www.example.org/fonte-extra/' + i, consultado_em: '2026-12-15' }
    expect(bytes(d)).toBeGreaterThan(573440)
    comErro(d, 'máx. 573440', 'consolidado')
  })
})

// ---------- revisão do #21 ----------
test('campo desconhecido ou valor fora da lista: a mensagem diz qual', async () => {
  const { validarDetalhes } = await import('../../scripts/detalhes/validar.mjs')
  const cat = (await import('../../src/data/locais.json')).default
  const r = { schema: 'nyc2027-locais-detalhes', versao: 1, gerado_em: '2026-12-20', fontes: {},
    locais: { 'NYC-03-04': { categoria: 'observatorio', verificado_em: '2026-12-20', preco: 1 } } }
  const erros = validarDetalhes(r, cat, { modo: 'rodada' }).erros.join('\n')
  expect(erros).toContain('NYC-03-04')
  expect(erros).toContain('preco')
})

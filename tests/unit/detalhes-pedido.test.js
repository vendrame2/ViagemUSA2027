import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import consolidado from '../../public/dados/locais-detalhes.json'
import { lacunas, montarPedido, prefixoDaRodada, CAMPOS_RODADA_2 } from '../../scripts/detalhes/pedido.mjs'
import { validarDetalhes, fontesDoRegistro } from '../../scripts/detalhes/validar.mjs'
import { mesclarRodada } from '../../scripts/detalhes/mesclar.mjs'

// Pedido da rodada complementar (#21), sobre o catálogo e o consolidado reais.
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const falta = (id, campo) => { const r = consolidado.locais[id]?.[campo]; return !r || r.status === 'desconhecido' }
const RODADA = '2026-12-20-r1'
const pedido = (extra = {}) => montarPedido({ catalogo, consolidado, campos: CAMPOS_RODADA_2, hoje: '2026-12-20', rodada: RODADA, ...extra })

test('lacunas: só os campos que faltam; museus e observatórios sem preço primeiro, depois prioridade alta', () => {
  const l = lacunas(catalogo, consolidado, CAMPOS_RODADA_2)
  expect(CAMPOS_RODADA_2).toEqual(['precos', 'reserva', 'horarios', 'endereco'])
  for (const x of l) expect(x.faltam.every(c => falta(x.id, c))).toBe(true)
  const grupo = x => (['museu', 'observatorio'].includes(x.categoria) && x.faltam.includes('precos') ? 0 : byId[x.id].prio === 'Alta' ? 1 : 2)
  const grupos = l.map(grupo)
  expect(grupos).toEqual([...grupos].sort((a, b) => a - b))
  expect(grupos[0]).toBe(0)
})

test('próximo lote: os 20 primeiros ainda não pedidos; os já pedidos (rodadas complemento guardadas) saem da fila', () => {
  const l = lacunas(catalogo, consolidado, CAMPOS_RODADA_2)
  const p1 = pedido()
  expect(p1.ids).toEqual(l.slice(0, 20).map(x => x.id))
  expect(p1.restantes).toBe(l.length - 20)
  const p2 = pedido({ jaPedidos: new Set(p1.ids) })
  expect(p2.ids).toEqual(l.slice(20, 40).map(x => x.id))
  expect(p2.texto).toContain(`faltam ${l.length - 40} locais depois deste lote`)
})

test('o texto traz o id da rodada, as regras e os formatos dos 4 campos (sem depender de link)', () => {
  const p = pedido()
  expect(p.texto).toContain(`"rodada": "${RODADA}"`)
  expect(p.texto).toContain('"modo": "complemento"')
  for (const t of ['gratuito', 'nao_necessaria', 'nao_se_aplica', '"moeda": "USD"', '"resumo"', 'exige `referencia`', 'Nunca em `precos`', 'HH:MM-HH:MM']) expect(p.texto, t).toContain(t)
  for (const id of p.ids) expect(p.texto).toContain(`${id} | ${byId[id].name} | ${consolidado.locais[id].categoria}`)
})

test('fontes já usadas pelo lote vêm prontas para copiar; o limite de 4 fontes por local aparece em cada linha', () => {
  const p = pedido()
  for (const id of p.ids) {
    const atuais = fontesDoRegistro(consolidado.locais[id]).size
    expect(p.texto).toContain(`| ${id} | ${byId[id].name} |`)
    expect(p.texto).toMatch(new RegExp(`\\| ${id} \\|[^\\n]*\\| ${atuais} \\(${Math.max(0, 4 - atuais)} nova`))
  }
  const k = [...fontesDoRegistro(consolidado.locais[p.ids[0]])].find(x => consolidado.fontes[x])
  if (k) expect(p.texto).toContain(`"${k}": ${JSON.stringify(consolidado.fontes[k])}`)
  expect(p.texto).toContain(prefixoDaRodada(RODADA))
})

test('prefixo das fontes novas é único por rodada e segue o padrão de chave', () => {
  expect(prefixoDaRodada('2026-12-20-r1')).toBe('n1220r1-')
  expect(prefixoDaRodada('2026-12-20-r2')).not.toBe(prefixoDaRodada('2026-12-20-r1'))
  expect(/^[a-z0-9][a-z0-9-]{1,47}$/.test(prefixoDaRodada('2026-12-20-r12') + 'nycparks')).toBe(true)
})

test('ida e volta: uma rodada montada como o texto pede valida e mescla sem erro', () => {
  const p = pedido()
  const id = p.ids.find(x => fontesDoRegistro(consolidado.locais[x]).size < 4)
  const reaproveitada = [...fontesDoRegistro(consolidado.locais[id])].find(x => consolidado.fontes[x])
  const nova = prefixoDaRodada(RODADA) + 'oficial'
  const rodada = {
    schema: 'nyc2027-locais-detalhes', versao: 1, gerado_em: '2026-12-20', rodada: RODADA, modo: 'complemento',
    fontes: { [nova]: { titulo: 'Página oficial', url: 'https://www.example.org/oficial', consultado_em: '2026-12-20' },
      ...(reaproveitada && { [reaproveitada]: consolidado.fontes[reaproveitada] }) },
    locais: { [id]: { categoria: consolidado.locais[id].categoria, verificado_em: '2026-12-20',
      precos: { valor: { tipo: 'gratuito', moeda: 'USD' }, status: 'estimado', fonte: nova, referencia: '2026-12' } } },
  }
  expect(validarDetalhes(rodada, catalogo, { modo: 'rodada' }).erros).toEqual([])
  expect(mesclarRodada(consolidado, rodada, catalogo, { hoje: '2026-12-20' }).erros).toEqual([])
})

test('sem nada a pedir: pedido vazio', () => {
  const todos = new Set(lacunas(catalogo, consolidado, CAMPOS_RODADA_2).map(x => x.id))
  const p = pedido({ jaPedidos: todos })
  expect([p.ids, p.texto, p.restantes]).toEqual([[], '', 0])
})

test('próximo id de rodada livre no dia e locais já pedidos nas rodadas complemento guardadas', async () => {
  const { proximaRodada, pedidosAnteriores } = await import('../../scripts/detalhes/pedido.mjs')
  expect(proximaRodada('2026-12-20', ['2026-12-10-r1.json', '2026-12-20-r1.json', '2026-12-20-r2.json', 'x.json'])).toBe('2026-12-20-r3')
  expect(proximaRodada('2026-12-21', ['2026-12-20-r1.json'])).toBe('2026-12-21-r1')
  const rodadas = [{ modo: 'complemento', locais: { 'NYC-01-01': {}, 'NYC-01-02': {} } }, { locais: { 'NYC-09-09': {} } }]
  expect([...pedidosAnteriores(rodadas)].sort()).toEqual(['NYC-01-01', 'NYC-01-02'])
})

test('local do catálogo sem registro: a tabela pede para escolher a categoria (com a lista do contrato)', () => {
  const id = catalogo.items[0].id
  const semRegistro = { ...consolidado, locais: Object.fromEntries(Object.entries(consolidado.locais).filter(([k]) => k !== id)) }
  const p = montarPedido({ catalogo, consolidado: semRegistro, hoje: '2026-12-12', rodada: '2026-12-12-r9', tamanho: 500 })
  const linha = p.texto.split('\n').find(l => l.startsWith(`| ${id} |`))
  expect(linha).toContain('(escolha)')
  expect(p.texto).toContain('museu, parque, jardim')
})

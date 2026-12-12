import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import consolidado from '../../public/dados/locais-detalhes.json'
import { lacunas, montarPedido, CAMPOS_RODADA_2 } from '../../scripts/detalhes/pedido.mjs'

// Pedido da rodada complementar (#21), sobre o catálogo e o consolidado reais.
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const falta = (id, campo) => { const r = consolidado.locais[id]?.[campo]; return !r || r.status === 'desconhecido' }

test('lacunas: só os campos que faltam; museus e observatórios sem preço primeiro, depois prioridade alta', () => {
  const l = lacunas(catalogo, consolidado, CAMPOS_RODADA_2)
  expect(CAMPOS_RODADA_2).toEqual(['precos', 'reserva', 'horarios', 'endereco'])
  for (const x of l) expect(x.faltam.every(c => falta(x.id, c))).toBe(true)
  const grupo = x => (['museu', 'observatorio'].includes(x.categoria) && x.faltam.includes('precos') ? 0 : byId[x.id].prio === 'Alta' ? 1 : 2)
  const grupos = l.map(grupo)
  expect(grupos).toEqual([...grupos].sort((a, b) => a - b))
  expect(grupos[0]).toBe(0)
  expect(l.every(x => x.faltam.length > 0)).toBe(true)
})

test('pedido do lote 1: até 20 locais, regras do complemento, campos de cada local e lotes que faltam', () => {
  const l = lacunas(catalogo, consolidado, CAMPOS_RODADA_2)
  const p = montarPedido({ catalogo, consolidado, campos: CAMPOS_RODADA_2, lote: 1, hoje: '2026-12-20' })
  expect(p.ids).toEqual(l.slice(0, 20).map(x => x.id))
  expect(p.totalLotes).toBe(Math.ceil(l.length / 20))
  expect(p.texto).toContain(`lote 1 de ${p.totalLotes}`)
  expect(p.texto).toContain('"modo": "complemento"')
  expect(p.texto).toContain('"rodada": "2026-12-20-c1"')
  expect(p.texto).toContain('gratuito')
  expect(p.texto).toContain('nao_necessaria')
  for (const x of l.slice(0, 20)) expect(p.texto).toContain(`${x.id} | ${byId[x.id].name} | ${x.categoria}`)
  expect(p.texto).toContain(`| ${l[0].faltam.join(', ')} |`)
})

test('pedido lista as fontes que os locais do lote já usam e manda prefixar as novas', () => {
  const p = montarPedido({ catalogo, consolidado, campos: CAMPOS_RODADA_2, lote: 1, hoje: '2026-12-20' })
  const usadas = new Set(p.ids.flatMap(id => Object.values(consolidado.locais[id] || {}).map(e => e?.fonte).filter(k => k && consolidado.fontes[k]))) // "curadoria" não é chave de fonte
  for (const k of usadas) expect(p.texto).toContain(`${k} — ${consolidado.fontes[k].url}`)
  expect(p.texto).toContain('r2-')
})

test('lote além do último: pedido vazio', () => {
  const p = montarPedido({ catalogo, consolidado, campos: CAMPOS_RODADA_2, lote: 99, hoje: '2026-12-20' })
  expect(p.ids).toEqual([])
  expect(p.texto).toBe('')
})

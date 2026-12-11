import { test, expect } from 'vitest'
import { textoIngresso, blocoCusto } from '../../src/lib/custosTexto.js'

const CAMBIO = { brlPorUsd: 5.4, data: '2026-12-11' }

test('valor em R$ sempre com a data do câmbio', () => {
  const t = textoIngresso({ estado: 'estimado', usd: 10, pessoasSemPreco: 0, notas: [], status: 'estimado' }, CAMBIO, 'ok')
  expect(t).toContain('R$')
  expect(t).toContain('câmbio de 11/12/2026')
  expect(blocoCusto({ usd: 10, estimadas: 1, semPreco: 0, parcial: false, semGrupo: false }, CAMBIO, 'ok').fonte).toContain('câmbio de 11/12/2026')
})

test('parcial ou com preço faltando: o valor é "pelo menos" (≥), nunca certo', () => {
  expect(blocoCusto({ usd: 77, estimadas: 1, semPreco: 2, parcial: false, semGrupo: false }, undefined, 'ok').valor).toMatch(/^≥ US\$/)
  expect(blocoCusto({ usd: 77, estimadas: 1, semPreco: 0, parcial: true, semGrupo: false }, undefined, 'ok').valor).toMatch(/^≥ US\$/)
  expect(blocoCusto({ usd: 77, estimadas: 2, semPreco: 0, parcial: false, semGrupo: false }, undefined, 'ok').valor).toMatch(/^US\$/)
  // parte conhecida zero com preços faltando: não estimado (não "US$ 0,00")
  expect(blocoCusto({ usd: 0, estimadas: 1, semPreco: 3, parcial: false, semGrupo: false }, undefined, 'ok').valor).toBe('—')
  expect(textoIngresso({ estado: 'parcial', usd: 0, pessoasSemPreco: 3, notas: [], status: 'estimado' }, undefined, 'ok')).toMatch(/^não estimado/)
  expect(textoIngresso({ estado: 'parcial', usd: 60, pessoasSemPreco: 1, notas: [], status: 'estimado' }, undefined, 'ok')).toMatch(/^≥ US\$/)
})

test('detalhes ainda carregando ou indisponíveis não viram "sem preço"', () => {
  const r = { usd: 0, estimadas: 0, semPreco: 3, parcial: false, semGrupo: false }
  expect(blocoCusto(r, undefined, 'carregando')).toEqual({ valor: '…', fonte: 'carregando os detalhes turísticos' })
  expect(blocoCusto(r, undefined, 'indisponivel').fonte).toContain('indisponível')
  expect(textoIngresso({ estado: 'nao_estimado', usd: null, notas: [] }, undefined, 'carregando')).toBe('carregando…')
})

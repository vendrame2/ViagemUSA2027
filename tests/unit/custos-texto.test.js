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

// ---------- com lançamentos (#11 parte 2) ----------
import { textoIngresso as tiBruto, blocoCusto as bcBruto } from '../../src/lib/custosTexto.js'
// o Intl usa espaço inquebrável entre o símbolo e o número
const ns = s => s.replace(/\u00a0/g, ' ')
const ti = (...a) => ns(tiBruto(...a))
const bc = (...a) => { const b = bcBruto(...a); return { valor: ns(b.valor), fonte: ns(b.fonte) } }
const R = extra => ({ usd: 0, estimadas: 0, semPreco: 0, parcial: false, semGrupo: false, ...extra })

test('bloco soma estimativa e lançamentos e diz de onde vem', () => {
  const b = bc(R({ usd: 47, estimadas: 1 }), undefined, 'ok', { usd: 100, brlSemCambio: 0, n: 2 })
  expect(b.valor).toBe('US$ 147,00')
  expect(b.fonte).toContain('2 lançamentos')
  expect(b.fonte).toContain('ingressos estimados')
  // sem lançamentos: igual a antes
  expect(bc(R({ usd: 47, estimadas: 1 }), undefined, 'ok', { usd: 0, brlSemCambio: 0, n: 0 })).toEqual(bc(R({ usd: 47, estimadas: 1 }), undefined, 'ok'))
})

test('bloco com lançamentos e estimativa incompleta, sem grupo ou carregando: "≥"', () => {
  const l = { usd: 60, brlSemCambio: 0, n: 1 }
  expect(bc(R({ semPreco: 2 }), undefined, 'ok', l)).toMatchObject({ valor: '≥ US$ 60,00' })
  expect(bc(R({ semPreco: 2 }), undefined, 'ok', l).fonte).toContain('2 sem preço')
  expect(bc(R({ semGrupo: true }), undefined, 'ok', l).valor).toBe('≥ US$ 60,00')
  expect(bc(R({ semGrupo: true }), undefined, 'ok', l).fonte).toContain('configure o grupo')
  expect(bc(R({ semPreco: 3 }), undefined, 'carregando', l).fonte).toContain('carregando')
  // dia sem locais e só lançamentos: valor certo do que foi lançado
  expect(bc(R(), undefined, 'carregando', l).valor).toBe('US$ 60,00')
})

test('real sem câmbio no bloco fica à parte', () => {
  expect(bc(R(), undefined, 'ok', { usd: 0, brlSemCambio: 540, n: 1 })).toMatchObject({ valor: 'R$ 540,00' })
  const b = bc(R(), undefined, 'ok', { usd: 100, brlSemCambio: 540, n: 2 })
  expect(b.valor).toBe('US$ 100,00')
  expect(b.fonte).toContain('+ R$ 540,00 sem câmbio')
})

test('ingresso lançado: valor real e situação, mesmo com os detalhes carregando', () => {
  const c = { estado: 'lancado', usd: 0, notas: [] }
  expect(ti(c, undefined, 'carregando', [{ valor: 60, moeda: 'USD', situacao: 'pago' }])).toBe('US$ 60,00 · pago (lançado)')
  expect(ti(c, undefined, 'ok', [{ valor: 60, desconto: 10, moeda: 'USD', situacao: 'pendente' }, { valor: 100, moeda: 'BRL', situacao: 'pago' }]))
    .toBe('US$ 50,00 + R$ 100,00 · pendente/pago (lançado)')
})

test('ingresso que veio da reserva diz "pela reserva"', () => {
  const c = { estado: 'lancado', usd: 0, notas: [] }
  expect(ti(c, undefined, 'ok', [{ valor: 120, moeda: 'USD', situacao: 'confirmado', origem: 'reserva' }])).toBe('US$ 120,00 · confirmado (pela reserva)')
})

// ---------- câmbio visível (#41) ----------
test('toda conversão mostra a taxa usada, não só a data', () => {
  const c = { brlPorUsd: 5.5, data: '2026-12-11' }
  const reserva = [{ valor: 50, moeda: 'USD', situacao: 'pendente', origem: 'reserva' }]
  expect(ti({ estado: 'lancado', usd: 0, notas: [] }, c, 'ok', reserva))
    .toBe('US$ 50,00 (R$ 275,00, câmbio de 11/12/2026 a R$ 5,50) · pendente (pela reserva)')
  expect(bc(R({ usd: 50, estimadas: 1 }), c, 'ok').fonte).toContain('R$ 275,00, câmbio de 11/12/2026 a R$ 5,50')
  expect(bc(R(), c, 'ok', { usd: 50, brlSemCambio: 0, n: 1 }).fonte).toContain('R$ 275,00, câmbio de 11/12/2026 a R$ 5,50')
  // taxa com 4 casas (PTAX) aparece inteira
  expect(bc(R({ usd: 50, estimadas: 1 }), { ...c, brlPorUsd: 5.4321 }, 'ok').fonte).toContain('a R$ 5,4321')
})

import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

// Lançamentos de custos (#11 parte 2). Grupo, preços e valores FICTÍCIOS de teste.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
const preco = valor => ({ valor: { moeda: 'USD', tipo: 'fixo', ...valor }, status: 'estimado', fonte: 'f', referencia: '2026-12' })
const DETALHES = { schema: 'nyc2027-locais-detalhes', versao: 1, gerado_em: '2026-12-15', fontes: {}, locais: {
  'NYC-01-02': { verificado_em: '2026-12-10', categoria: 'praca', precos: preco({ adulto: 30, crianca: 17 }) },
} }
const GRUPO = { pessoas: [{ uid: 'a', faixa: 'adulto' }, { uid: 'b', faixa: 'adulto' }, { uid: 'c', faixa: 'crianca' }] }
const LANC = extra => ({ uid: 'l1', categoria: 'hospedagem', descricao: 'Hotel', valor: 1000, moeda: 'USD', situacao: 'pago', ...extra })
const plano = extra => ({ ...structuredClone(REFERENCIA), ...extra })
const modal = page => page.locator('.custos-viagem')
const form = page => modal(page).locator('.custos-form')
const linhaDe = (page, secao, rotulo) => modal(page).locator(`.custos-${secao} tr`, { hasText: rotulo })

async function abrirCustos(page, isMobile) {
  if (isMobile) {
    await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
    await page.locator('.menu-lista').getByRole('button', { name: 'Custos da viagem' }).click()
  } else await page.locator('header').getByRole('button', { name: 'Custos' }).click()
  await expect(modal(page).locator('h3')).toHaveText('Custos da viagem')
}

test('lançar hospedagem e persistir', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await abrirCustos(page, false)
  await modal(page).getByRole('button', { name: 'Adicionar lançamento' }).click()
  await form(page).getByLabel('Categoria').selectOption('hospedagem')
  await form(page).getByLabel('Descrição').fill('Hotel')
  await form(page).getByLabel('Valor', { exact: true }).fill('1000')
  await form(page).getByLabel('Situação').selectOption('pago')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  await expect(form(page)).toHaveCount(0)
  await expect(modal(page).locator('.custos-total')).toContainText('US$ 1.000,00')
  await expect(linhaDe(page, 'categoria', 'Hospedagem')).toContainText('US$ 1.000,00')
  await expect(linhaDe(page, 'dia', 'Viagem inteira')).toContainText('US$ 1.000,00')
  const l = (await planoSalvo(page)).lancamentos
  expect(l).toHaveLength(1)
  expect(l[0]).toMatchObject({ categoria: 'hospedagem', descricao: 'Hotel', valor: 1000, moeda: 'USD', situacao: 'pago' })
  await page.reload()
  await abrirCustos(page, false)
  await expect(modal(page).locator('.custos-lista')).toContainText('Hotel')
})

test('editar e tirar um lançamento', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: plano({ lancamentos: [LANC()] }) })
  await abrirCustos(page, false)
  await modal(page).getByRole('button', { name: 'Editar Hotel' }).click()
  await form(page).getByLabel('Valor', { exact: true }).fill('1200')
  await form(page).getByLabel('Desconto').fill('200')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  expect((await planoSalvo(page)).lancamentos[0]).toMatchObject({ valor: 1200, desconto: 200 })
  await expect(modal(page).locator('.custos-total')).toContainText('US$ 1.000,00')
  await modal(page).getByRole('button', { name: 'Tirar Hotel' }).click()
  expect('lancamentos' in (await planoSalvo(page))).toBe(false)
  await expect(modal(page).locator('.custos-lista')).toHaveCount(0)
})

test('real sem câmbio fica à parte; com câmbio converte', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: plano({ lancamentos: [LANC({ moeda: 'BRL', valor: 540, descricao: 'Seguro' })] }) })
  await abrirCustos(page, false)
  await expect(modal(page).locator('.custos-total .custos-val')).toHaveText('≥ R$ 540,00 sem câmbio') // sem grupo: estimativa dos ingressos incompleta
  await expect(modal(page).locator('.custos-lista')).toContainText('R$ 540,00')
  await modal(page).getByRole('button', { name: 'Fechar' }).click()
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('nyc2027-plan-v1')); p.cambio = { brlPorUsd: 5.4, data: '2026-12-11' }; localStorage.setItem('nyc2027-plan-v1', JSON.stringify(p)) })
  await page.reload()
  await abrirCustos(page, false)
  await expect(modal(page).locator('.custos-total')).toContainText('US$ 100,00')
  await expect(modal(page).locator('.custos-total')).not.toContainText('sem câmbio')
  await expect(modal(page).locator('.custos-total')).toContainText('câmbio de 11/12/2026')
})

test('lançamento de ingresso substitui a estimativa da parada', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: plano({ grupo: GRUPO }), detalhes: DETALHES })
  await abrirCustos(page, false)
  await expect(linhaDe(page, 'categoria', 'Ingressos')).toContainText('US$ 77,00')
  await expect(linhaDe(page, 'categoria', 'Ingressos')).toContainText('(estimado)')
  await modal(page).getByRole('button', { name: 'Adicionar lançamento' }).click()
  await form(page).getByLabel('Categoria').selectOption('ingressos')
  await form(page).getByLabel('Descrição').fill('Rockefeller')
  await form(page).getByLabel('Valor', { exact: true }).fill('60')
  await form(page).getByLabel('Situação').selectOption('pago')
  await form(page).getByLabel('Dia').selectOption({ label: '17/05 seg' })
  await form(page).getByLabel('Parada').selectOption({ label: 'Rockefeller Center' })
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  await expect(linhaDe(page, 'categoria', 'Ingressos')).toContainText('US$ 60,00')
  await expect(linhaDe(page, 'categoria', 'Ingressos')).not.toContainText('(estimado)')
  expect((await planoSalvo(page)).lancamentos[0]).toMatchObject({ dia: 'ref-d1', parada: 'ref-d1-s0' })
  await modal(page).getByRole('button', { name: 'Fechar' }).click()
  await page.locator('.day').nth(1).locator('.stop', { hasText: 'Rockefeller' }).locator('.t').click()
  await expect(page.locator('.ficha .neste-dia .ingresso')).toContainText('US$ 60,00 · pago (lançado)')
  await page.locator('.day').nth(1).getByRole('button', { name: 'Indicadores do dia' }).click()
  await expect(page.locator('.indicadores:not(.ind-viagem) .ind-tile', { hasText: 'Custo familiar' }).locator('.ind-val')).toContainText('US$ 60,00')
})

test('por pessoa: dividido entre os participantes', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: plano({ grupo: GRUPO, lancamentos: [LANC({ valor: 300 }), LANC({ uid: 'l2', categoria: 'compras', descricao: 'Brinquedo', valor: 30, participantes: ['c'] })] }), detalhes: DETALHES })
  await abrirCustos(page, false)
  await expect(linhaDe(page, 'pessoa', 'Pessoa 1')).toContainText('US$ 130,00')
  await expect(linhaDe(page, 'pessoa', 'Pessoa 3')).toContainText('US$ 147,00')
  await modal(page).getByRole('button', { name: 'Editar Brinquedo' }).click()
  await expect(form(page).getByLabel('Pessoa 3')).toBeChecked()
  await expect(form(page).getByLabel('Pessoa 1')).not.toBeChecked()
})

test('formulário inválido não grava', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await abrirCustos(page, false)
  await modal(page).getByRole('button', { name: 'Adicionar lançamento' }).click()
  await form(page).getByLabel('Valor', { exact: true }).fill('10')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  await expect(form(page).locator('.custos-erro')).toContainText('descrição')
  await form(page).getByLabel('Descrição').fill('Táxi')
  await form(page).getByLabel('Valor', { exact: true }).fill('-5')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  await expect(form(page).locator('.custos-erro')).toContainText('valor')
  await form(page).getByLabel('Valor', { exact: true }).fill('10')
  await form(page).getByLabel('Desconto').fill('20')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  await expect(form(page).locator('.custos-erro')).toContainText('desconto')
  expect('lancamentos' in (await planoSalvo(page))).toBe(false)
  await form(page).getByRole('button', { name: 'Cancelar' }).click()
  await expect(form(page)).toHaveCount(0)
})

test('celular: campos com 44 px e 16 px, sem rolar para o lado', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'celular')
  await abrirApp(page, { plano: plano({ grupo: GRUPO, lancamentos: [LANC()] }) })
  await abrirCustos(page, true)
  await modal(page).getByRole('button', { name: 'Adicionar lançamento' }).click()
  const campos = form(page).locator('input:not([type=checkbox]), select')
  expect(await campos.count()).toBeGreaterThanOrEqual(7)
  for (const campo of await campos.all()) {
    if (!(await campo.isVisible())) continue
    expect((await campo.boundingBox()).height).toBeGreaterThanOrEqual(43.5)
    expect(await campo.evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16)
  }
  for (const b of await modal(page).locator('button:visible').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(43.5)
  for (const c of await form(page).locator('label:has(input[type=checkbox])').all()) expect((await c.boundingBox()).height).toBeGreaterThanOrEqual(43.5)
  const [sw, cw] = await modal(page).evaluate(e => [e.scrollWidth, e.clientWidth])
  expect(sw).toBeLessThanOrEqual(cw + 1)
})

// ---------- correções da revisão ----------
test('participante que saiu do grupo não faz o lançamento virar "de todos" ao editar', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: plano({ grupo: GRUPO, lancamentos: [LANC({ categoria: 'compras', descricao: 'Lojinha', valor: 90, participantes: ['a', 'c'] })] }) })
  await page.locator('header').getByRole('button', { name: 'Grupo' }).click()
  await page.locator('.grupo-viagem').getByRole('button', { name: 'Tirar Pessoa 3' }).click()
  await page.locator('.grupo-viagem').getByRole('button', { name: 'Fechar' }).click()
  await abrirCustos(page, false)
  await expect(modal(page).locator('.custos-lista')).toContainText('1 pessoa')
  await modal(page).getByRole('button', { name: 'Editar Lojinha' }).click()
  await form(page).getByLabel('Descrição').fill('Lojinha 2')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  expect((await planoSalvo(page)).lancamentos[0].participantes).toEqual(['a'])
})

test('valor em pt-BR: milhar com ponto e centavos com vírgula; ambíguo recusa', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await abrirCustos(page, false)
  await modal(page).getByRole('button', { name: 'Adicionar lançamento' }).click()
  await form(page).getByLabel('Descrição').fill('Hotel')
  await form(page).getByLabel('Valor', { exact: true }).fill('1,000')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  await expect(form(page).locator('.custos-erro')).toContainText('valor')
  await form(page).getByLabel('Valor', { exact: true }).fill('1.000,50')
  await expect(form(page).locator('.custos-previa')).toContainText('US$ 1.000,50')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  expect((await planoSalvo(page)).lancamentos[0].valor).toBe(1000.5)
})

test('R$ sem câmbio aparece na situação; por dia marca a estimativa incompleta', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: plano({ grupo: GRUPO, lancamentos: [LANC({ moeda: 'BRL', valor: 3000 })] }), detalhes: DETALHES })
  await abrirCustos(page, false)
  await expect(modal(page).locator('.custos-sit')).toContainText('Pago R$ 3.000,00 sem câmbio')
  await expect(linhaDe(page, 'dia', '17/05 seg')).toContainText('≥ US$ 77,00') // FAO e Top of the Rock sem preço
  await expect(linhaDe(page, 'pessoa', 'Pessoa 1')).toContainText('≥')
})

test('tirar um lançamento tem Desfazer', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: plano({ lancamentos: [LANC()] }) })
  await abrirCustos(page, false)
  await modal(page).getByRole('button', { name: 'Tirar Hotel' }).click()
  await expect(page.locator('.toast')).toContainText('Lançamento tirado')
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  expect((await planoSalvo(page)).lancamentos).toHaveLength(1)
})

test('celular: editar abre o formulário à vista, com o foco nele', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'celular')
  const muitos = Array.from({ length: 12 }, (_, i) => LANC({ uid: `l${i}`, descricao: `Item ${i}`, valor: 10 + i }))
  await abrirApp(page, { plano: plano({ lancamentos: muitos }) })
  await abrirCustos(page, true)
  await modal(page).getByRole('button', { name: 'Editar Item 11' }).click()
  await expect(form(page)).toBeInViewport()
  await expect(form(page).getByLabel('Descrição')).toBeFocused()
  await form(page).getByRole('button', { name: 'Cancelar' }).click()
  await expect(modal(page).getByRole('button', { name: 'Editar Item 11' })).toBeFocused()
})

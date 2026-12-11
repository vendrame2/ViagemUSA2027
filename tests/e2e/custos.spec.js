import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

// Custos estimados dos ingressos (#11). Grupo e preços FICTÍCIOS de teste.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
const preco = valor => ({ valor: { moeda: 'USD', tipo: 'fixo', ...valor }, status: 'estimado', fonte: 'f', referencia: '2026-12' })
const DETALHES = { schema: 'nyc2027-locais-detalhes', versao: 1, gerado_em: '2026-12-15', fontes: {}, locais: {
  'NYC-01-02': { verificado_em: '2026-12-10', categoria: 'praca', precos: preco({ adulto: 30, crianca: 17 }) },
  'NYC-01-04': { verificado_em: '2026-12-10', categoria: 'igreja', precos: preco({ tipo: 'gratuito' }) },
} }
const comGrupo = () => ({ ...structuredClone(REFERENCIA), grupo: { pessoas: [{ uid: 'a', faixa: 'adulto' }, { uid: 'b', faixa: 'adulto' }, { uid: 'c', faixa: 'crianca' }] } })
const tileDia = (page, r) => page.locator('.indicadores:not(.ind-viagem) .ind-tile').filter({ has: page.locator('.ind-rot', { hasText: new RegExp(`^${r}$`) }) })

async function abrirFichaRockefeller(page, isMobile) {
  if (isMobile) { await page.locator('.seletor-dia button').nth(2).click(); await page.locator('.folha .stop', { hasText: 'Rockefeller' }).locator('.t').click() }
  else await page.locator('.day').nth(1).locator('.stop', { hasText: 'Rockefeller' }).locator('.t').click()
  return page.locator('.ficha .neste-dia .ingresso')
}

test('ingresso estimado na ficha', async ({ page, isMobile }) => {
  await abrirApp(page, { plano: comGrupo(), detalhes: DETALHES })
  const ingresso = await abrirFichaRockefeller(page, isMobile)
  await expect(ingresso).toContainText('US$ 77,00')
  await expect(ingresso).toContainText('estimado')
})

test('custo no painel do dia e da viagem', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: comGrupo(), detalhes: DETALHES })
  await page.locator('.day').nth(1).getByRole('button', { name: 'Indicadores do dia' }).click()
  await expect(tileDia(page, 'Custo familiar').locator('.ind-val')).toHaveText(/US\$\s?77,00/)
  await expect(tileDia(page, 'Custo familiar')).toContainText('sem preço') // FAO e Top of the Rock sem preço no teste
  await page.locator('.indicadores').getByRole('button', { name: 'Fechar' }).click()
  await page.locator('header').getByRole('button', { name: 'Indicadores' }).click()
  await expect(page.locator('.ind-viagem .ind-dias tbody tr').nth(1)).toContainText('US$ 77,00')
})

test('câmbio mostra reais e inválido não grava', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: comGrupo(), detalhes: DETALHES })
  await page.locator('header').getByRole('button', { name: 'Indicadores' }).click()
  const cambio = page.locator('.ind-viagem .ind-cambio')
  await cambio.getByLabel('R$ por US$').fill('0')
  await cambio.getByLabel('R$ por US$').press('Tab')
  await expect(cambio.locator('.ind-erro')).toContainText('de 0,50 a 20')
  expect('cambio' in (await planoSalvo(page))).toBe(false)
  await cambio.getByLabel('R$ por US$').fill('5.4')
  await cambio.getByLabel('Data do câmbio').fill('2026-12-11')
  await cambio.getByLabel('Data do câmbio').press('Tab')
  expect((await planoSalvo(page)).cambio).toEqual({ brlPorUsd: 5.4, data: '2026-12-11' })
  await page.locator('.ind-viagem').getByRole('button', { name: 'Fechar' }).click()
  const ingresso = await abrirFichaRockefeller(page, false)
  await expect(ingresso).toContainText('R$ 415,80')
  await expect(ingresso).toContainText('câmbio de 11/12/2026')
})

test('o campo do câmbio acompanha o plano e limpar volta a só US$', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: { ...comGrupo(), cambio: { brlPorUsd: 5.4, data: '2026-12-01' } }, detalhes: DETALHES })
  await page.locator('header').getByRole('button', { name: 'Indicadores' }).click()
  const cambio = page.locator('.ind-viagem .ind-cambio')
  await expect(cambio.getByLabel('R$ por US$')).toHaveValue('5.4')
  const data = await cambio.getByLabel('Data do câmbio').boundingBox()
  expect(data.width, 'data do câmbio visível inteira').toBeGreaterThan(110)
  await cambio.getByLabel('R$ por US$').fill('')
  await cambio.getByLabel('R$ por US$').press('Tab')
  expect('cambio' in (await planoSalvo(page))).toBe(false)
  await expect(cambio).toContainText('Informe o câmbio para ver em R$')
  await page.locator('.ind-viagem').getByRole('button', { name: 'Fechar' }).click()
  const ingresso = await abrirFichaRockefeller(page, false)
  await expect(ingresso).not.toContainText('R$')
})

test('sem grupo: configure o grupo', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { detalhes: DETALHES })
  const ingresso = await abrirFichaRockefeller(page, false)
  await expect(ingresso).toContainText('configure o grupo')
  await expect(page.locator('.ficha .neste-dia')).toContainText('adulto US$ 30,00')
})

test('celular: campos do câmbio com 44 px e 16 px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'celular')
  await abrirApp(page)
  await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
  await page.locator('.menu-lista').getByRole('button', { name: 'Indicadores da viagem' }).click()
  await expect(page.locator('.ind-cambio input')).toHaveCount(2)
  // a janela da viagem não rola para o lado (a tabela dia a dia rola dentro dela)
  const [sw, cw] = await page.locator('.ind-viagem').evaluate(e => [e.scrollWidth, e.clientWidth])
  expect(sw).toBeLessThanOrEqual(cw + 1)
  for (const campo of await page.locator('.ind-cambio input').all()) {
    const b = await campo.boundingBox()
    expect(b.height).toBeGreaterThanOrEqual(43.5)
    expect(await campo.evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16)
  }
})

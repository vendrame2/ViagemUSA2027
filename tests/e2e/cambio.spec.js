import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp, diaPc, selecionarDia } from './helpers.js'

// Câmbio visível, fácil de achar e difícil de errar (#41). Valores FICTÍCIOS de teste.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
// reserva de US$ 50 no Rockefeller (dia 2), com ou sem câmbio
function plano(cambio) {
  const p = structuredClone(REFERENCIA)
  p.days[1].stops.find(s => s.id === 'NYC-01-02').reserva = { status: 'pendente', local: 'NYC-01-02', valor: 50, moeda: 'USD' }
  if (cambio) p.cambio = cambio
  return p
}
async function abrirFicha(page, isMobile) {
  if (isMobile) { await selecionarDia(page, 1); await page.locator('.folha .stop', { hasText: 'Rockefeller' }).locator('.t').click() }
  else await (await diaPc(page, 1)).locator('.stop', { hasText: 'Rockefeller' }).locator('.t').click()
  return page.locator('.ficha .neste-dia')
}
const custos = page => page.locator('.custos-viagem')

test('da ficha ao câmbio: informar em Custos muda a ficha e os Indicadores', async ({ page, isMobile }) => {
  await abrirApp(page, { plano: plano() })
  const ficha = await abrirFicha(page, isMobile)
  await expect(ficha.locator('.ingresso')).toContainText('US$ 50,00')
  await ficha.getByRole('button', { name: 'Informar câmbio' }).click()
  const campo = custos(page).getByLabel('R$ por US$')
  await expect(campo).toBeFocused()
  await campo.fill('5,50')
  await expect(custos(page).locator('.ind-cambio')).toContainText('US$ 100,00 = R$ 550,00') // antes de gravar
  await campo.press('Tab')
  expect((await planoSalvo(page)).cambio.brlPorUsd).toBe(5.5)
  await expect(custos(page).locator('.cambio-aviso')).toHaveCount(0)
  await custos(page).getByRole('button', { name: 'Fechar' }).click()
  await expect(ficha.locator('.ingresso')).toContainText('R$ 275,00')
  await expect(ficha.locator('.ingresso')).toContainText('a R$ 5,50')
  await expect(ficha.getByRole('button', { name: 'Editar câmbio' })).toBeFocused()
  if (isMobile) return
  await page.locator('header').getByRole('button', { name: 'Indicadores' }).click()
  await expect(page.locator('.ind-viagem .ind-cambio').getByLabel('R$ por US$')).toHaveValue('5,5')
})

test('câmbio guardado com a vírgula no lugar errado: nada se perde e o aviso aparece', async ({ page, isMobile }) => {
  await abrirApp(page, { plano: plano({ brlPorUsd: 0.55, data: '2026-12-11' }) })
  await expect(page.locator('.toast')).toHaveCount(0) // não é "item inválido"
  const ficha = await abrirFicha(page, isMobile)
  await expect(ficha.locator('.ingresso')).toContainText('a R$ 0,55')
  await expect(ficha.locator('.cambio-aviso')).toContainText('confira a vírgula')
  await ficha.getByRole('button', { name: 'Editar câmbio' }).click()
  const aviso = custos(page).locator('.cambio-aviso')
  await expect(aviso).toContainText('R$ 0,55')
  await custos(page).getByLabel('R$ por US$').fill('5,50')
  await expect(aviso).toHaveCount(0)
  await custos(page).getByLabel('R$ por US$').press('Tab')
  await custos(page).getByRole('button', { name: 'Fechar' }).click()
  await expect(ficha.locator('.cambio-aviso')).toHaveCount(0)
  await expect(ficha.locator('.ingresso')).toContainText('R$ 275,00')
})

test('sem valor em dólar a ficha não oferece o câmbio; Custos pelo menu abre no começo', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  const ficha = await abrirFicha(page, false)
  await expect(ficha.locator('.ingresso')).toBeVisible()
  await expect(ficha.getByRole('button', { name: /câmbio/ })).toHaveCount(0)
  await page.locator('header').getByRole('button', { name: 'Custos' }).click()
  await expect(custos(page).getByRole('button', { name: 'Fechar' })).toBeFocused()
  await expect(custos(page).locator('.ind-cambio')).toContainText('Informe o câmbio para ver em R$')
})

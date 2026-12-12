import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp, diaPc } from './helpers.js'

const URL_17 = '?hoje=2027-05-17&hora=10:30'
const fixturePath = new URL('../fixtures/plano-exemplo.json', import.meta.url)
const fixture = JSON.parse(fs.readFileSync(fixturePath))

test('abre no dia 17 e destaca agora/próxima', async ({ page, isMobile }) => {
  await abrirApp(page, { url: URL_17 })
  if (isMobile) await expect(page.locator('.tabbar .on')).toHaveText(/Roteiro/)
  await expect(page.locator('.stop.agora')).toContainText("St. Patrick's")
  await expect(page.locator('.stop.proxima')).toContainText('FAO Schwarz')
  await expect(page.locator('.cartao-agora')).toContainText('FAO Schwarz')
})

test('Feito avança, ajusta horário e persiste', async ({ page }) => {
  await abrirApp(page, { url: URL_17 })
  await page.locator('.cartao-agora').getByRole('button', { name: 'Feito' }).click()
  await expect(page.locator('.stop.agora')).toContainText('FAO Schwarz')
  await expect(page.locator('.stop.agora')).toContainText('10:36') // 10:30 + 6 min a pé
  await expect(page.locator('.stop.feita')).toHaveCount(2) // Rockefeller (anterior) + St. Patrick's
  await page.reload()
  await expect(page.locator('.stop.agora')).toContainText('FAO Schwarz')
})

test('importar o mesmo plano mantém os Feito', async ({ page, isMobile }) => {
  test.skip(isMobile, 'importação coberta no PC')
  await abrirApp(page, { url: URL_17, plano: fixture })
  await page.locator('.cartao-agora').getByRole('button', { name: 'Feito' }).click()
  await expect(page.locator('.stop.feita')).toHaveCount(2)
  await page.getByRole('button', { name: 'Importar' }).click()
  await page.setInputFiles('.modal input[type=file]', fixturePath.pathname)
  await expect(page.locator('.modal textarea')).not.toHaveValue('')
  await page.locator('.modal').getByRole('button', { name: 'Importar' }).click()
  await expect(page.locator('.stop.feita')).toHaveCount(2)
})

test('fora da viagem não há modo Agora', async ({ page }) => {
  await abrirApp(page, { url: '?hoje=2027-06-01&hora=10:30' })
  await expect(page.locator('.day').first()).toBeVisible()
  await expect(page.locator('.stop.agora, .cartao-agora')).toHaveCount(0)
})

test('volta ao hotel ajustada aparece no resumo do dia', async ({ page, isMobile }) => {
  await abrirApp(page, { url: '?hoje=2027-05-17&hora=10:50' })
  await page.locator('.cartao-agora').getByRole('button', { name: 'Feito' }).click()
  // FAO feita às 10:50 → Top of the Rock 10:51–12:06 → volta 12:23
  const resumo = isMobile ? page.locator('.folha-resumo') : (await diaPc(page, 1)).locator('.stats')
  await expect(resumo).toContainText('12:23')
})


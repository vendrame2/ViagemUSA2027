import { test, expect } from './fixtures.js'
import { abrirApp } from './helpers.js'

// window.print vira um marcador: o teste confere quando ele é chamado
async function abrirComPrintFalso(page) {
  await page.addInitScript(() => { window.__imprimiu = 0; window.print = () => { window.__imprimiu++ } })
  await abrirApp(page)
}
async function abrirImprimir(page, isMobile) {
  if (isMobile) await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
  await page.getByRole('button', { name: 'Imprimir' }).click()
  await expect(page.locator('.imprimir-box')).toBeVisible()
}
const imprimiu = page => page.evaluate(() => window.__imprimiu)

test('Ctrl+P direto imprime o roteiro de todos os dias, sem a tela do app', async ({ page }) => {
  await abrirApp(page)
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.impressao .imp-dia')).toHaveCount(6)
  await expect(page.locator('.impressao .imp-dia').first()).toBeVisible()
  await expect(page.locator('#app')).toBeHidden()
  await expect(page.locator('.impressao .imp-mapa')).toHaveCount(0)
  // começa no topo da 1ª página (sem página em branco antes)
  expect((await page.locator('.impressao').boundingBox()).y).toBeLessThan(40)
})

test('imprimir um dia só, sem mapa', async ({ page, isMobile }) => {
  await abrirComPrintFalso(page)
  await abrirImprimir(page, isMobile)
  await page.locator('.imprimir-box').getByLabel('Um dia', { exact: true }).check()
  await page.locator('.imprimir-box').getByLabel('Qual dia').selectOption({ label: '17/05 seg · Rockefeller e Top of the Rock' })
  await page.locator('.imprimir-box').getByLabel('Mapa do trajeto').uncheck()
  await page.locator('.imprimir-box').getByRole('button', { name: 'Imprimir' }).click()
  await expect.poll(() => imprimiu(page)).toBe(1)
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.impressao .imp-dia')).toHaveCount(1)
  await expect(page.locator('.impressao .imp-dia')).toContainText('Rockefeller Center')
  await expect(page.locator('.impressao .imp-dia')).toContainText('St. Patrick')
})

test('um dia com o mapa entre os locais: imprime só depois do mapa carregar', async ({ page, isMobile }) => {
  await abrirComPrintFalso(page)
  await abrirImprimir(page, isMobile)
  await page.locator('.imprimir-box').getByLabel('Um dia', { exact: true }).check()
  await page.locator('.imprimir-box').getByLabel('Qual dia').selectOption({ label: '17/05 seg · Rockefeller e Top of the Rock' })
  await page.locator('.imprimir-box').getByLabel('Mapa do trajeto').check()
  await page.locator('.imprimir-box').getByRole('button', { name: 'Imprimir' }).click()
  await expect.poll(() => imprimiu(page)).toBe(1)
  const mapa = page.locator('.impressao .imp-mapa')
  await expect(mapa).toHaveCount(1)
  await expect(mapa.locator('.pin')).toHaveCount(4)
  expect(await mapa.locator('img.leaflet-tile').evaluateAll(is => is.length > 0 && is.every(i => i.complete && i.naturalWidth > 0))).toBe(true)
})

test('sem notas: observações e notas ficam de fora', async ({ page, isMobile }) => {
  await abrirComPrintFalso(page)
  await abrirImprimir(page, isMobile)
  await page.locator('.imprimir-box').getByLabel('Notas e observações').uncheck()
  await page.locator('.imprimir-box').getByLabel('Mapa do trajeto').uncheck()
  await page.locator('.imprimir-box').getByRole('button', { name: 'Imprimir' }).click()
  await expect.poll(() => imprimiu(page)).toBe(1)
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.impressao .imp-dia')).toHaveCount(6)
  await expect(page.locator('.impressao')).not.toContainText('Chegada 07h30')
})

test('celular: impressão sai completa também da aba Locais', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'só celular')
  await abrirApp(page)
  await page.locator('.tabbar button', { hasText: 'Locais' }).click()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.impressao .imp-dia')).toHaveCount(6)
  await expect(page.locator('.tabbar')).toBeHidden()
})

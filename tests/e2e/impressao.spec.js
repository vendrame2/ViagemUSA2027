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

test('mapa impresso com o trajeto a pé pelas ruas', async ({ page, isMobile }) => {
  const rotas = []
  page.on('request', r => { if (r.url().includes('routing.openstreetmap.de')) rotas.push(r.url()) })
  await abrirComPrintFalso(page)
  await abrirImprimir(page, isMobile)
  const box = page.locator('.imprimir-box')
  await box.getByLabel('Um dia', { exact: true }).check()
  await box.getByLabel('Qual dia').selectOption({ label: '17/05 seg · Rockefeller e Top of the Rock' })
  await box.getByLabel('Mapa do trajeto').check()
  await box.getByLabel('Trajeto a pé pelas ruas').check()
  await box.getByRole('button', { name: 'Imprimir' }).click()
  await expect.poll(() => imprimiu(page)).toBe(1)
  expect(rotas).toHaveLength(3) // dia 17: três trechos a pé
  // as linhas a pé seguem a rota (3 pontos), não a reta (2)
  const vertices = await page.locator('.impressao .imp-mapa path.trecho-ape').evaluateAll(ps => ps.map(p => (p.getAttribute('d').match(/L/g) || []).length + 1))
  expect(vertices).toEqual([3, 3, 3])
})

test('trajeto pelas ruas só fica disponível com o mapa marcado', async ({ page, isMobile }) => {
  await abrirComPrintFalso(page)
  await abrirImprimir(page, isMobile)
  const box = page.locator('.imprimir-box')
  await box.getByLabel('Mapa do trajeto').uncheck()
  await expect(box.getByLabel('Trajeto a pé pelas ruas')).toBeDisabled()
})

test('todos os dias com trajeto a pé: todos os dias saem pelas ruas', async ({ page, isMobile }) => {
  test.setTimeout(90_000)
  await abrirComPrintFalso(page)
  await abrirImprimir(page, isMobile)
  const box = page.locator('.imprimir-box')
  await box.getByLabel('Mapa do trajeto').check()
  await box.getByLabel('Trajeto a pé pelas ruas').check()
  await box.getByRole('button', { name: 'Imprimir' }).click()
  await expect.poll(() => imprimiu(page), { timeout: 60_000 }).toBe(1)
  const porDia = await page.locator('.imp-dia').evaluateAll(ds => ds.map(d => [...d.querySelectorAll('path.trecho-ape')].map(p => (p.getAttribute('d').match(/L/g) || []).length + 1)))
  // todo trecho a pé de todos os dias segue a rota (3 pontos na rota simulada), nenhum em linha reta (2)
  expect(porDia.flat().length).toBeGreaterThan(10)
  expect(porDia.flat().every(n => n === 3), JSON.stringify(porDia)).toBe(true)
})

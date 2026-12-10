import { test, expect } from './fixtures.js'
import { abrirApp } from './helpers.js'

test.skip(({ isMobile }) => !isMobile, 'só no projeto celular')

// Toque real (touchStart/Move/End) via CDP; "segurar" simula o toque longo que inicia o arraste
async function arrastarToque(page, de, para, { segurar = 0, passos = 15 } = {}) {
  const cdp = await page.context().newCDPSession(page)
  const ponto = (x, y) => [{ x: Math.round(x), y: Math.round(y), id: 1 }]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: ponto(de.x, de.y) })
  if (segurar) await page.waitForTimeout(segurar)
  for (let k = 1; k <= passos; k++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: ponto(de.x + (para.x - de.x) * k / passos, de.y + (para.y - de.y) * k / passos) })
    await page.waitForTimeout(25)
  }
  await page.waitForTimeout(150)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForTimeout(300)
}
const centro = async loc => { const b = await loc.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }

test('duas abas embaixo e nada de rolagem horizontal', async ({ page }) => {
  await abrirApp(page)
  await expect(page.locator('.tabbar button')).toHaveText(['Locais', 'Roteiro'])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize().width)
})

test('folha muda de altura pela alça', async ({ page }) => {
  await abrirApp(page)
  const folha = page.locator('.folha')
  await expect(folha).toHaveAttribute('data-snap', 'meio')
  const alca = await centro(page.locator('.folha-alca'))
  await arrastarToque(page, alca, { x: alca.x, y: 80 })
  await expect(folha).toHaveAttribute('data-snap', 'cheia')
  const alca2 = await centro(page.locator('.folha-alca'))
  await arrastarToque(page, alca2, { x: alca2.x, y: page.viewportSize().height - 20 })
  await expect(folha).toHaveAttribute('data-snap', 'recolhida')
})

test('ficha dentro da folha com voltar para o dia', async ({ page }) => {
  await abrirApp(page)
  await page.locator('.seletor-dia button').nth(2).tap() // Todos, 16, 17…
  await page.locator('.folha .stop', { hasText: "St. Patrick's" }).locator('.t').tap()
  await expect(page.locator('.folha .ficha')).toBeVisible()
  await expect(page.locator('.folha')).toContainText('17/05 seg · parada 2 de 4')
  await page.getByRole('button', { name: 'Voltar' }).tap()
  await expect(page.locator('.folha .ficha')).toHaveCount(0)
  await expect(page.locator('.folha .stop').first()).toBeVisible()
})

test('reordenar por toque sem mexer na folha', async ({ page }) => {
  await abrirApp(page)
  const nomes = () => page.locator('.folha .stop .t').allInnerTexts()
  const antes = await nomes()
  const de = await centro(page.locator('.folha .stop').nth(0))
  const ate = await page.locator('.folha .stop').nth(2).boundingBox()
  await arrastarToque(page, de, { x: de.x, y: ate.y + ate.height - 4 }, { segurar: 350 })
  const depois = await nomes()
  expect(depois).toHaveLength(antes.length)
  expect(depois[0]).not.toBe(antes[0])
  await expect(page.locator('.folha')).toHaveAttribute('data-snap', 'meio')
})

test('em Todos dá para arrastar uma parada para outro dia', async ({ page }) => {
  await abrirApp(page)
  await page.locator('.seletor-dia button').first().tap()
  const alca = await centro(page.locator('.folha-alca'))
  await arrastarToque(page, alca, { x: alca.x, y: 80 }) // folha cheia
  const contagens = () => page.locator('.folha .day').evaluateAll(ds => ds.map(d => d.querySelectorAll('.stop').length))
  const antes = await contagens()
  const de = await centro(page.locator('.folha .day').nth(0).locator('.stop').nth(0))
  const alvo = await page.locator('.folha .day').nth(1).locator('.stop').nth(0).boundingBox()
  await arrastarToque(page, de, { x: de.x, y: alvo.y + alvo.height / 2 }, { segurar: 350, passos: 25 })
  const depois = await contagens()
  expect(depois.slice(0, 2)).toEqual([antes[0] - 1, antes[1] + 1])
})

test('Locais: ficha por cima e Adicionar a um dia', async ({ page }) => {
  await abrirApp(page)
  await page.locator('.tabbar button', { hasText: 'Locais' }).tap()
  await page.locator('.item-local', { hasText: 'Nintendo NY' }).locator('.il-nome').tap()
  await expect(page.locator('.folha.sobreposta .ficha')).toBeVisible()
  await page.locator('.ficha').getByRole('button', { name: 'Adicionar a um dia' }).tap()
  await page.locator('.pickday').nth(1).tap()
  await expect(page.locator('.toast')).toContainText('17/05')
})

test('menu de ações tem Exportar', async ({ page }) => {
  await abrirApp(page)
  await page.getByRole('button', { name: 'Mais ações' }).first().tap()
  await expect(page.getByRole('button', { name: 'Exportar' })).toBeVisible()
})

test('Roteiro mostra o mapa com tiles', async ({ page }) => {
  await abrirApp(page)
  await page.locator('.tabbar button', { hasText: 'Locais' }).tap()
  await page.locator('.tabbar button', { hasText: 'Roteiro' }).tap()
  await expect.poll(() => page.locator('img.leaflet-tile').evaluateAll(is => is.filter(i => i.complete && i.naturalWidth > 0).length)).toBeGreaterThan(0)
})

test('mapa enquadra o dia acima da folha já na abertura', async ({ page }) => {
  await abrirApp(page, { url: '?hoje=2027-05-17&hora=10:50' }) // abre direto no dia 17
  await page.waitForTimeout(800)
  const topoFolha = (await page.locator('.folha').boundingBox()).y
  const pins = await page.locator('.pin, .pin-hotel').evaluateAll(ps => ps.map(p => p.getBoundingClientRect().bottom))
  expect(pins.length).toBeGreaterThan(0)
  for (const b of pins) expect(b).toBeLessThan(topoFolha)
})

test('a folha já abre na altura final, sem animar a partir do zero', async ({ page }) => {
  await abrirApp(page)
  const h0 = (await page.locator('.folha').boundingBox()).height
  await page.waitForTimeout(400)
  const h1 = (await page.locator('.folha').boundingBox()).height
  expect(h0).toBeGreaterThan(200)
  expect(Math.abs(h1 - h0)).toBeLessThan(2)
})

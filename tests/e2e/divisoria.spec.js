import { test, expect } from './fixtures.js'
import { abrirApp } from './helpers.js'

// Divisão ajustável entre os dias e o mapa (PC acima de 1100 px, #40)
test.skip(({ isMobile }) => isMobile, 'só PC')
test.use({ viewport: { width: 1600, height: 900 } })

const alca = page => page.getByRole('separator', { name: 'Largura do mapa' })
const larguraMapa = async page => (await page.locator('.main .mapwrap').boundingBox()).width
async function arrastarAlca(page, dx) {
  const b = await alca(page).boundingBox()
  const x = b.x + b.width / 2, y = b.y + b.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let k = 1; k <= 10; k++) await page.mouse.move(x + dx * k / 10, y)
  await page.mouse.up()
}

test('arrastar a alça alarga o mapa e a largura fica guardada', async ({ page }) => {
  await abrirApp(page)
  const antes = await larguraMapa(page)
  await arrastarAlca(page, -200)
  const depois = await larguraMapa(page)
  expect(Math.abs(depois - antes - 200)).toBeLessThanOrEqual(6)
  await page.reload()
  await expect.poll(() => larguraMapa(page)).toBeGreaterThan(depois - 6)
  expect(Math.abs(await larguraMapa(page) - depois)).toBeLessThanOrEqual(6)
})

test('duplo clique volta ao padrão', async ({ page }) => {
  await abrirApp(page)
  await arrastarAlca(page, -150)
  await alca(page).dblclick()
  await expect.poll(async () => Math.abs(await larguraMapa(page) - 0.42 * 1600)).toBeLessThanOrEqual(8)
})

test('teclado: setas, Home, End e Enter', async ({ page }) => {
  await abrirApp(page)
  const a = alca(page)
  await expect(a).toHaveAttribute('aria-valuenow', '42')
  await a.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(a).toHaveAttribute('aria-valuenow', '44')
  await page.keyboard.press('ArrowRight')
  await expect(a).toHaveAttribute('aria-valuenow', '42')
  await page.keyboard.press('Home')
  await expect(a).toHaveAttribute('aria-valuenow', String(Math.round(400 / 1600 * 100)))
  await page.keyboard.press('End')
  await expect(a).toHaveAttribute('aria-valuenow', String(Math.round((1600 - 712) / 1600 * 100)))
  await page.keyboard.press('Enter')
  await expect(a).toHaveAttribute('aria-valuenow', '42')
})

test('largura guardada grande demais numa janela menor é recortada', async ({ page }) => {
  await page.setViewportSize({ width: 1300, height: 900 })
  await abrirApp(page)
  await page.evaluate(() => localStorage.setItem('nyc2027-prefs-v1', JSON.stringify({ larguraMapa: 0.8 })))
  await page.reload()
  await expect(alca(page)).toBeVisible()
  expect((await page.locator('.main .days').boundingBox()).width).toBeGreaterThanOrEqual(379)
  expect(await larguraMapa(page)).toBeGreaterThanOrEqual(399)
})

test('sem alça na faixa média', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 })
  await abrirApp(page)
  await expect(page.locator('.main .days')).toBeVisible()
  await expect(page.getByRole('separator')).toHaveCount(0)
})

test('o mapa redesenha ao alargar', async ({ page }) => {
  await abrirApp(page)
  await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible()
  await arrastarAlca(page, -300)
  const m = await page.locator('.main .mapwrap').boundingBox()
  // sem recalcular o tamanho, o Leaflet só cobre a largura antiga: a faixa nova à direita fica cinza
  const px = m.x + m.width - 20, py = m.y + m.height / 2
  await expect.poll(() => page.locator('.leaflet-tile-loaded').evaluateAll((ts, [x, y]) => ts.some(t => {
    const r = t.getBoundingClientRect(); return r.left <= x && r.right >= x && r.top <= y && r.bottom >= y
  }), [px, py])).toBe(true)
})

test('logo acima de 1100 px a grade não transborda e o mapa nunca cai na faixa da alça', async ({ page }) => {
  for (const w of [1101, 1105, 1111, 1112, 1116]) {
    await page.setViewportSize({ width: w, height: 800 })
    await abrirApp(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `sem rolagem lateral em ${w}`).toBe(true)
    expect(await larguraMapa(page), `mapa em ${w}`).toBeGreaterThanOrEqual(280)
  }
})

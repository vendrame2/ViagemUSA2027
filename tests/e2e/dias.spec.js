import { test, expect } from './fixtures.js'
import { abrirApp, EMOJIS_MARCAS } from './helpers.js'

test.skip(({ isMobile }) => isMobile, 'layout de celular coberto em celular.spec.js')

async function arrastar(page, de, para) {
  const a = await de.boundingBox(), b = await para.boundingBox()
  await page.mouse.move(a.x + a.width / 2, a.y + Math.min(14, a.height / 2))
  await page.mouse.down()
  // ritmo humano (~1,2 s): arrastes rápidos escondiam o autoscroll das colunas
  const passos = 40
  for (let k = 1; k <= passos; k++) {
    await page.mouse.move(a.x + a.width / 2 + (b.x + b.width / 2 - a.x - a.width / 2) * k / passos,
      a.y + 14 + (b.y + b.height - 6 - a.y - 14) * k / passos)
    await page.waitForTimeout(30)
  }
  // parar sobre o alvo antes de soltar (sob carga o Sortable processa o último movimento com atraso)
  const fx = b.x + b.width / 2, fy = b.y + b.height - 6
  await page.mouse.move(fx, fy - 2)
  await page.waitForTimeout(120)
  await page.mouse.move(fx, fy)
  await page.waitForTimeout(120)
  await page.mouse.up()
  await page.waitForTimeout(250)
}

test('arrastar da lista para o dia 6 vazio', async ({ page }) => {
  await abrirApp(page)
  const alvo = page.locator('.day').nth(5).locator('.droplist')
  await alvo.scrollIntoViewIfNeeded()
  await arrastar(page, page.locator('.item-local').first(), alvo)
  await expect(page.locator('.day').nth(5).locator('.stop')).toHaveCount(1)
})

test('reordenar com o mouse no dia 1', async ({ page }) => {
  await abrirApp(page)
  const dia = page.locator('.day').nth(0)
  const nomes = () => dia.locator('.stop .t').allInnerTexts()
  const antes = await nomes()
  await arrastar(page, dia.locator('.stop').nth(0), dia.locator('.stop').nth(2))
  const depois = await nomes()
  expect(depois).toHaveLength(antes.length)
  expect(depois[0]).not.toBe(antes[0])
})

test('clicar na duração abre a ficha com o ajuste focado', async ({ page }) => {
  await abrirApp(page)
  await page.locator('.day').nth(1).locator('.stop', { hasText: "St. Patrick's" }).getByRole('button', { name: '30 min' }).click()
  await expect(page.locator('.ficha').getByLabel('Duração (min)')).toBeFocused()
})

test('título do dia persiste após recarregar', async ({ page }) => {
  await abrirApp(page)
  await page.locator('.day').nth(0).getByLabel('Tema do dia').fill('Chegada tranquila')
  await page.reload()
  await expect(page.locator('.day').nth(0).getByLabel('Tema do dia')).toHaveValue('Chegada tranquila')
})

test('linha do tempo sem emoji', async ({ page }) => {
  await abrirApp(page)
  await expect(page.locator('.day').first()).toBeVisible()
  expect(await page.locator('.days').innerText()).not.toMatch(EMOJIS_MARCAS)
  expect(await page.locator('.days').innerText()).not.toMatch(/🏨|🚶|🚇|🚕|⛴️|🗺/u)
})

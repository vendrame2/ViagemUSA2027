import { test, expect } from './fixtures.js'
import { abrirApp, arrastar, EMOJIS_MARCAS } from './helpers.js'

test.skip(({ isMobile }) => isMobile, 'layout de celular coberto em celular.spec.js')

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

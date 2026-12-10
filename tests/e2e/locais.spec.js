import { test, expect } from './fixtures.js'
import { abrirApp, EMOJIS_MARCAS } from './helpers.js'

// Navegação de celular (abas Locais/Roteiro) chega na Task 8
test.skip(({ isMobile }) => isMobile, 'layout de celular coberto em celular.spec.js')

test('lista: 186 locais com miniatura lazy e sem emoji', async ({ page }) => {
  await abrirApp(page)
  await expect(page.locator('.item-local')).toHaveCount(186)
  expect(await page.locator('.item-local img.capa').count()).toBeLessThan(186) // lazy
  expect(await page.locator('.catalogo').innerText()).not.toMatch(EMOJIS_MARCAS)
})

test('chip Criança filtra só locais 🧒', async ({ page }) => {
  await abrirApp(page)
  await page.getByRole('button', { name: 'Criança', exact: true }).click()
  await expect(page.locator('.item-local')).toHaveCount(48) // itens com 🧒 em locais.json
})

test('"+" adiciona ao dia escolhido', async ({ page }) => {
  await abrirApp(page)
  await page.locator('.item-local').nth(3).getByRole('button', { name: 'Adicionar a um dia' }).click()
  await page.locator('.pickday').nth(1).click()
  await expect(page.locator('.toast')).toContainText('17/05')
})

// Plano real da família: nunca vai para o repositório (público). Uso: PLANO_REAL=/caminho.json npm run test:e2e
test('importa o plano real exportado', async ({ page }) => {
  test.skip(!process.env.PLANO_REAL, 'defina PLANO_REAL para rodar')
  const fs = await import('node:fs')
  const real = JSON.parse(fs.readFileSync(process.env.PLANO_REAL, 'utf8'))
  await abrirApp(page)
  await page.getByRole('button', { name: 'Importar' }).click()
  await page.setInputFiles('.modal input[type=file]', process.env.PLANO_REAL)
  await expect(page.locator('.modal textarea')).not.toHaveValue('')
  await page.locator('.modal').getByRole('button', { name: 'Importar' }).click()
  const contagens = await page.locator('.day').evaluateAll(ds => ds.map(d => d.querySelectorAll('.stop').length))
  expect(contagens).toEqual(real.days.map(d => d.stops.length))
})

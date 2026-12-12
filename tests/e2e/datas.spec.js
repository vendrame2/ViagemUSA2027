import { test, expect } from './fixtures.js'
import { abrirApp, diaEmFoco, abrirAjustes } from './helpers.js'

const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))

test('"+ dia" cria o dia seguinte no padrão (22/05 sáb)', async ({ page }) => {
  await abrirApp(page)
  await page.getByRole('button', { name: 'Adicionar dia' }).click()
  await expect(diaEmFoco(page)).toContainText('22')
  expect((await planoSalvo(page)).days.at(-1).date).toBe('22/05 sáb')
})

test('PC: escolher a data do dia pelo calendário', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no celular a data fica em Editar dia')
  await abrirApp(page)
  await page.getByRole('button', { name: 'Adicionar dia' }).click()
  const dia = page.locator('.day').last()
  await abrirAjustes(dia)
  await dia.getByLabel('Data do dia').fill('2027-05-25')
  await expect(dia.locator('.dh .r1 b')).toHaveText('25/05 ter')
  expect((await planoSalvo(page)).days.at(-1).date).toBe('25/05 ter')
})

test('celular: escolher a data em Editar dia', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'só celular')
  await abrirApp(page)
  await page.getByRole('button', { name: 'Adicionar dia' }).click()
  await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
  await page.getByRole('button', { name: 'Editar dia' }).click()
  await page.getByLabel('Data do dia').fill('2027-05-25')
  await page.getByRole('button', { name: 'Pronto' }).click()
  await expect(page.locator('.folha-titulo b')).toHaveText('25/05 ter')
})

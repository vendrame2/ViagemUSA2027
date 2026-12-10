import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

test.skip(({ isMobile }) => isMobile, 'layout de celular coberto em celular.spec.js')

const fixture = JSON.parse(fs.readFileSync(new URL('../fixtures/plano-exemplo.json', import.meta.url)))

const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))

test('ficha pela lista: capa, marcas com nome e Adicionar', async ({ page }) => {
  await abrirApp(page)
  await page.locator('.item-local').filter({ has: page.locator('.il-nome', { hasText: /^St\. Patrick's Cathedral$/ }) }).click()
  const f = page.locator('.ficha')
  await expect(f).toContainText('Prioridade')
  await expect(f).toContainText('Bom com chuva')
  await expect(f.getByRole('button', { name: 'Adicionar a um dia' })).toBeVisible()
  await expect(f.locator('.neste-dia')).toHaveCount(0)
})

test('ficha pela parada: Neste dia altera duração e Como chegar tem walking', async ({ page }) => {
  await abrirApp(page)
  await page.locator('.day').nth(1).locator('.stop', { hasText: "St. Patrick's" }).locator('.t').click()
  const f = page.locator('.ficha')
  await f.getByRole('button', { name: '+15 min' }).click()
  await expect(f.getByLabel('Duração (min)')).toHaveValue('45')
  expect((await planoSalvo(page)).days[1].stops[1].dur).toBe(45)
  await expect(f.getByRole('link', { name: 'Como chegar' })).toHaveAttribute('href', /travelmode=walking/)
})

test('mesmo local duas vezes no dia: edita só a ocorrência aberta', async ({ page }) => {
  const plano = structuredClone(fixture)
  plano.days[0].stops = [
    { uid: 'dup1', id: 'NYC-01-01', dur: 40, note: '', mode: 'auto' },
    { uid: 'dup2', id: 'NYC-01-01', dur: 40, note: '', mode: 'auto' },
  ]
  await abrirApp(page, { plano })
  await page.locator('.day').nth(0).locator('.stop', { hasText: 'Times Square' }).nth(1).locator('.t').click()
  await page.locator('.ficha').getByRole('button', { name: '+15 min' }).click()
  expect((await planoSalvo(page)).days[0].stops.map(s => s.dur)).toEqual([40, 55])
})

test('Tirar do dia remove a parada e fecha a ficha', async ({ page }) => {
  await abrirApp(page)
  const dia = page.locator('.day').nth(1)
  await dia.locator('.stop', { hasText: 'FAO Schwarz' }).locator('.t').click()
  await page.locator('.ficha').getByRole('button', { name: 'Tirar do dia' }).click()
  await expect(dia.locator('.stop')).toHaveCount(3)
  await expect(page.locator('.ficha')).toHaveCount(0)
})

test('Usar como capa persiste e sai no Exportar', async ({ page }) => {
  await abrirApp(page, { wiki: 'fixture' }) // respostas gravadas das APIs, sem rede
  await page.locator('.item-local', { hasText: 'Times Square' }).click()
  await page.locator('.ficha').getByRole('button', { name: 'Fotos' }).click()
  await page.locator('.phgrid img').nth(2).click()
  await page.getByRole('button', { name: 'Usar como capa' }).click()
  await page.keyboard.press('Escape')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar' }).click()])
  const json = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
  expect(json.covers['NYC-01-01'].thumb).toMatch(/\/250px-/)
  await page.reload()
  await expect(page.locator('.item-local', { hasText: 'Times Square' }).locator('img.capa')).toHaveAttribute('src', /250px-/)
})

test('abrir a ficha por uma parada ativa o dia dela no mapa', async ({ page }) => {
  await abrirApp(page)
  await page.locator('.day').nth(1).locator('.stop', { hasText: "St. Patrick's" }).locator('.t').click()
  await expect(page.locator('.seletor-dia [aria-selected="true"]')).toContainText('17/05')
  await expect(page.locator('.pin.sel')).toHaveText('2')
  await expect(page.locator('.pin-local')).toHaveCount(0)
})

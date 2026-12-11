import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

// Duplicar um dia (#7): cópia independente logo depois do original, com Desfazer
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
const titulo17 = REFERENCIA.days[1].title

test('duplicar dia no PC', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await page.locator('.day').nth(1).getByRole('button', { name: 'Duplicar dia' }).click()
  await expect(page.locator('.day')).toHaveCount(7)
  const nomes = d => page.locator('.day').nth(d).locator('.stop .t').allInnerTexts()
  expect(await nomes(2)).toEqual(await nomes(1))
  const tema = page.locator('.day').nth(2).getByLabel('Tema do dia')
  await expect(tema).toHaveValue(`Cópia · ${titulo17}`)
  await expect(tema).toHaveAttribute('title', `Cópia · ${titulo17}`) // tema inteiro ao passar o mouse
  await expect(page.locator('.toast')).toContainText('Dia duplicado')
})

test('editar a cópia não muda o original', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await page.locator('.day').nth(1).getByRole('button', { name: 'Duplicar dia' }).click()
  await page.locator('.day').nth(2).locator('.stop').first().getByRole('button', { name: 'Tirar do dia' }).click()
  await expect(page.locator('.day').nth(2).locator('.stop')).toHaveCount(3)
  await expect(page.locator('.day').nth(1).locator('.stop')).toHaveCount(4)
  expect((await planoSalvo(page)).days[1]).toEqual(REFERENCIA.days[1])
})

test('Desfazer remove a cópia', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await page.locator('.day').nth(1).getByRole('button', { name: 'Duplicar dia' }).click()
  await expect(page.locator('.day')).toHaveCount(7)
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  await expect(page.locator('.day')).toHaveCount(6)
  await expect(page.locator('.day.on')).toContainText('17/05') // volta ao dia em que estava
  expect((await planoSalvo(page)).days.map(d => d.uid)).toEqual(REFERENCIA.days.map(d => d.uid))
})

test('duplicar dia no celular', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'celular')
  await abrirApp(page)
  await page.locator('.seletor-dia button').nth(2).click()
  await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
  const item = page.getByRole('button', { name: 'Duplicar dia' })
  const b = await item.boundingBox()
  expect(b.height, 'altura do item').toBeGreaterThanOrEqual(43.5)
  await item.click()
  const p = await planoSalvo(page)
  expect(p.days).toHaveLength(7)
  expect(p.days[2].title).toBe(`Cópia · ${titulo17}`)
  await expect(page.locator('.folha-titulo')).toContainText('Cópia ·')
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  await expect(page.locator('.folha-titulo')).toContainText(titulo17)
  await expect(page.locator('.folha-titulo')).not.toContainText('Cópia')
})

async function duplicarComFicha(page, isMobile) {
  if (isMobile) {
    await page.locator('.seletor-dia button').nth(2).click()
    await page.locator('.folha .stop', { hasText: "St. Patrick's" }).locator('.t').click()
    await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
    await page.getByRole('button', { name: 'Duplicar dia' }).click()
  } else {
    await page.locator('.day').nth(1).locator('.stop', { hasText: "St. Patrick's" }).locator('.t').click()
    await page.locator('.day').nth(1).getByRole('button', { name: 'Duplicar dia' }).click()
  }
}

test('ficha aberta passa para a cópia ao duplicar', async ({ page, isMobile }) => {
  await abrirApp(page)
  await duplicarComFicha(page, isMobile)
  if (!isMobile) await expect(page.locator('.day').nth(2).locator('.stop.sel')).toContainText("St. Patrick's")
  await page.locator('.ficha').getByRole('button', { name: '+15 min' }).click()
  const p = await planoSalvo(page)
  expect([p.days[1].stops[1].dur, p.days[2].stops[1].dur]).toEqual([30, 45]) // o original não muda
})

test('Desfazer devolve a ficha à parada do original', async ({ page, isMobile }) => {
  await abrirApp(page)
  await duplicarComFicha(page, isMobile)
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click() // o aviso dura 6 s: logo em seguida
  await page.locator('.ficha').getByRole('button', { name: '+15 min' }).click()
  const p = await planoSalvo(page)
  expect(p.days).toHaveLength(6)
  expect(p.days[1].stops[1].dur).toBe(45)
})

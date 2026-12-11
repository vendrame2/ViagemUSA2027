import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

// Importação com erros compreensíveis e aviso do que será ignorado (#16). Dados FICTÍCIOS.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const modal = page => page.locator('.modal').filter({ has: page.locator('h3', { hasText: 'Importar plano' }) })
async function abrirImportar(page) {
  await page.locator('header').getByRole('button', { name: 'Importar' }).click()
  await expect(modal(page).locator('h3')).toHaveText('Importar plano')
}

test('JSON inválido: o erro aparece no lugar e nada é importado', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  let dialogos = 0
  page.on('dialog', d => { dialogos++; d.dismiss() })
  await abrirApp(page)
  await abrirImportar(page)
  await modal(page).locator('textarea').fill('{"days": [')
  await expect(modal(page).locator('.import-erro')).toContainText('não é um JSON válido')
  await modal(page).getByRole('button', { name: 'Importar' }).click()
  await expect(modal(page)).toBeVisible()
  expect(dialogos).toBe(0)
  expect(await page.evaluate(() => localStorage.getItem('nyc2027-versoes-v1'))).toBeNull()
})

test('plano de versão mais nova é recusado com a mensagem', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await abrirImportar(page)
  await modal(page).locator('textarea').fill(JSON.stringify({ version: 2, days: [] }))
  await expect(modal(page).locator('.import-erro')).toContainText('versão mais nova do app (v2)')
  await expect(modal(page).locator('.comparacao')).toHaveCount(0)
})

test('local desconhecido: avisa o que será ignorado e importa o resto', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  const p = structuredClone(REFERENCIA)
  p.days[0].stops.push({ uid: 'x1', id: 'NYC-99-99', dur: 30, note: '', mode: 'auto' })
  await abrirApp(page)
  await abrirImportar(page)
  await modal(page).locator('textarea').fill(JSON.stringify(p))
  await expect(modal(page).locator('.import-avisos')).toContainText('Ao importar, será ignorado')
  await expect(modal(page).locator('.import-avisos')).toContainText('1 parada ignorada: local desconhecido no catálogo (NYC-99-99)')
  await modal(page).getByRole('button', { name: 'Importar' }).click()
  await expect(modal(page)).toHaveCount(0)
  const salvo = await page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
  expect(salvo.days[0].stops.map(s => s.id)).not.toContain('NYC-99-99')
  expect(salvo.days[0].stops).toHaveLength(REFERENCIA.days[0].stops.length)
})

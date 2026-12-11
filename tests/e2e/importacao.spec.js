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
  await expect(modal(page).locator('.import-avisos')).toContainText('Ao importar:')
  await expect(modal(page).locator('.import-avisos')).toContainText('1 parada ignorada: local desconhecido no catálogo (NYC-99-99)')
  await modal(page).getByRole('button', { name: 'Importar' }).click()
  await expect(modal(page)).toHaveCount(0)
  const salvo = await page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
  expect(salvo.days[0].stops.map(s => s.id)).not.toContain('NYC-99-99')
  expect(salvo.days[0].stops).toHaveLength(REFERENCIA.days[0].stops.length)
})

// ---------- correções da revisão ----------
test('aparelho com plano de versão mais nova: avisa e não sobrescreve nada', async ({ page, isMobile }) => {
  const novo = { version: 2, days: [{ uid: 'd1', date: '17/05 seg', paradas: [] }] }
  await abrirApp(page, { plano: novo })
  await expect(page.locator('.aviso-bloqueio')).toContainText('versão mais nova do app (v2)')
  await page.waitForTimeout(400)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))).toEqual(novo)
})

test('erro de "vazio" some ao escolher o arquivo', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await abrirImportar(page)
  await modal(page).getByRole('button', { name: 'Importar' }).click()
  await expect(modal(page).locator('.import-erro')).toContainText('Escolha um arquivo')
  await modal(page).locator('input[type=file]').setInputFiles({ name: 'plano.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(REFERENCIA)) })
  await expect(modal(page).locator('.comparacao')).toBeVisible()
  await expect(modal(page).locator('.import-erro')).toHaveCount(0)
})

test('importar "Tudo" mantém campos que esta versão não conhece (topo, dia e parada), sem o "exported" do arquivo', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  const p = structuredClone(REFERENCIA)
  p.extraTopo = { a: 1 }
  p.days[0].clima = 'sol'
  p.days[0].stops[0].extraParada = 'x'
  p.exported = '2020-01-01T00:00:00.000Z'
  await abrirApp(page)
  await abrirImportar(page)
  await modal(page).locator('textarea').fill(JSON.stringify(p))
  await modal(page).getByRole('button', { name: 'Importar' }).click()
  await expect(modal(page)).toHaveCount(0)
  const salvo = await page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
  expect(salvo.extraTopo).toEqual({ a: 1 })
  expect(salvo.days[0].clima).toBe('sol')
  expect(salvo.days[0].stops[0].extraParada).toBe('x')
  expect('exported' in salvo).toBe(false)
})

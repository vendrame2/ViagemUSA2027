import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp, diaPc } from './helpers.js'

// Nome do lugar ao colar link do Google Maps (#39). Dados FICTÍCIOS.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const ELLEN = 'https://www.google.com/maps/place/Ellen%E2%80%99s+Stardust+Diner/@40.7617835,-73.9834774,1436m/data=!3m1!1e3!4m6!3m5!1s0x89c25856265dceff:0x1e8167222d4fd3db!8m2!3d40.7618723!4d-73.9834356!16s%2Fm%2F03wd_38?hl=pt-PT'
const comJantar = titulo => {
  const p = structuredClone(REFERENCIA)
  p.days[1].stops.push({ uid: 'jantar1', atividade: { tipo: 'jantar', titulo, onde: 'aqui' }, dur: 60, note: '', mode: 'auto' })
  return p
}
async function abrirJantar(page, titulo) {
  await abrirApp(page, { plano: comJantar(titulo) })
  await (await diaPc(page, 1)).locator('.stop', { hasText: titulo }).locator('.t').click()
  const painel = page.locator('.painel-atividade')
  await painel.getByLabel('Num endereço').check()
  return painel
}

test.skip(({ isMobile }) => isMobile, 'coberto no PC')

test('título ainda padrão: colar o link e Localizar traz o nome do lugar', async ({ page }) => {
  const painel = await abrirJantar(page, 'Jantar')
  await painel.getByLabel('Endereço ou link').fill(ELLEN)
  await painel.getByRole('button', { name: 'Localizar' }).click()
  await expect(painel.getByLabel('Título')).toHaveValue('Ellen’s Stardust Diner')
  await expect(painel.locator('.pa-posicao')).toContainText('40.76187')
})

test('título já escrito: não muda sozinho; "Usar o nome do link" troca quando a pessoa quer', async ({ page }) => {
  const painel = await abrirJantar(page, 'Jantar de aniversário')
  await painel.getByLabel('Endereço ou link').fill(ELLEN)
  await painel.getByRole('button', { name: 'Localizar' }).click()
  await expect(painel.getByLabel('Título')).toHaveValue('Jantar de aniversário')
  await painel.getByRole('button', { name: 'Usar o nome do link: Ellen’s Stardust Diner' }).click()
  await expect(painel.getByLabel('Título')).toHaveValue('Ellen’s Stardust Diner')
})

test('texto compartilhado pelo app: Localizar, escolher o resultado e o título vem da 1ª linha', async ({ page }) => {
  const painel = await abrirJantar(page, 'Jantar')
  await page.route(/^https:\/\/nominatim\.openstreetmap\.org\//, r => r.fulfill({ contentType: 'application/json',
    body: JSON.stringify([{ lat: '40.7618723', lon: '-73.9834356', display_name: '1650 Broadway, Manhattan, New York' }]) }))
  await painel.getByLabel('Endereço ou link').fill('Ellen’s Stardust Diner\n1650 Broadway, New York, NY 10019\nhttps://maps.app.goo.gl/AbCdEf')
  await painel.getByRole('button', { name: 'Localizar' }).click()
  await painel.locator('.pa-resultados button').first().click()
  await expect(painel.getByLabel('Título')).toHaveValue('Ellen’s Stardust Diner')
})

test('editar o texto depois de Localizar não mistura: o nome é o do texto da busca escolhida', async ({ page }) => {
  const painel = await abrirJantar(page, 'Jantar')
  await page.route(/^https:\/\/nominatim\.openstreetmap\.org\//, r => r.fulfill({ contentType: 'application/json',
    body: JSON.stringify([{ lat: '40.7618723', lon: '-73.9834356', display_name: '1650 Broadway, Manhattan, New York' }]) }))
  await painel.getByLabel('Endereço ou link').fill('Ellen’s Stardust Diner\n1650 Broadway, New York, NY 10019\nhttps://maps.app.goo.gl/AbCdEf')
  await painel.getByRole('button', { name: 'Localizar' }).click()
  await expect(painel.locator('.pa-resultados button').first()).toBeVisible()
  await painel.getByLabel('Endereço ou link').fill('1650 Broadway')
  await painel.locator('.pa-resultados button').first().click()
  await expect(painel.getByLabel('Título')).toHaveValue('Ellen’s Stardust Diner')
})

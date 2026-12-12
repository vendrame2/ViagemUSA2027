import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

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
  await page.locator('.day').nth(1).locator('.stop', { hasText: titulo }).locator('.t').click()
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

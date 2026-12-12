import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp, diaPc } from './helpers.js'

// Distância a pé pelas ruas (#8). Dia 17/05 da proposta de referência: Rockefeller → St. Patrick's →
// FAO Schwarz → Top of the Rock a pé. Dados FICTÍCIOS.
const CAT = JSON.parse(fs.readFileSync(new URL('../../src/data/locais.json', import.meta.url), 'utf8')).items
const P = id => CAT.find(i => i.id === id)
const chave = (a, b) => [a.lat, a.lng, b.lat, b.lng].join()
const rota = (a, b) => [[a.lat, a.lng], [(a.lat + b.lat) / 2 + 0.002, (a.lng + b.lng) / 2], [b.lat, b.lng]]
const caminhada = page => page.locator('.indicadores .ind-tile', { hasText: 'Caminhada' })
async function comRotaDoPrimeiroTrecho(page) {
  const a = P('NYC-01-02'), b = P('NYC-01-04')
  await page.evaluate(([k, r]) => localStorage.setItem('nyc2027-rotas-v1', JSON.stringify({ [k]: r })), [chave(a, b), rota(a, b)])
  await page.reload()
  await page.waitForSelector('.app')
}
const abrirIndicadores17 = async page => (await diaPc(page, 1)).getByRole('button', { name: 'Indicadores do dia' }).click()

test.skip(({ isMobile }) => isMobile, 'painéis cobertos no PC')

test('com a rota de um trecho guardada, a caminhada é "parcial" pelas ruas', async ({ page }) => {
  await abrirApp(page)
  await comRotaDoPrimeiroTrecho(page)
  await abrirIndicadores17(page)
  await expect(caminhada(page)).toContainText(/parcial: 1 de \d+ trechos pelas ruas/)
})

test('"Calcular pelas ruas" busca as rotas que faltam e o número passa a ser pelas ruas', async ({ page }) => {
  await abrirApp(page)
  await abrirIndicadores17(page)
  await expect(caminhada(page)).toContainText('estimado (linha reta × 1,3)')
  await page.locator('.indicadores').getByRole('button', { name: 'Calcular pelas ruas' }).click()
  await expect(caminhada(page)).toContainText('pelas ruas', { timeout: 10000 })
  await expect(caminhada(page)).not.toContainText('parcial')
  await expect(page.locator('.indicadores').getByRole('button', { name: 'Calcular pelas ruas' })).toHaveCount(0)
})

test('sem conexão com o serviço de rotas: fica a estimativa, com aviso', async ({ page }) => {
  await abrirApp(page)
  await page.route(/^https:\/\/routing\.openstreetmap\.de\//, r => r.abort())
  await abrirIndicadores17(page)
  await page.locator('.indicadores').getByRole('button', { name: 'Calcular pelas ruas' }).click()
  await expect(page.locator('.indicadores')).toContainText('Sem conexão com o serviço de rotas: fica a estimativa')
  await expect(caminhada(page)).toContainText('estimado (linha reta × 1,3)')
})

test('painel da viagem diz de onde vem a caminhada total', async ({ page }) => {
  await abrirApp(page)
  await comRotaDoPrimeiroTrecho(page)
  await page.locator('header').getByRole('button', { name: 'Indicadores' }).click()
  await expect(page.locator('.ind-tile', { hasText: 'Caminhada' })).toContainText(/parcial/)
})

// ---------- revisão final do #8 ----------
const painel = page => page.locator('.indicadores')
test('busca em andamento num dia não aparece em outro dia, e reabrir o dia mostra a mesma busca', async ({ page }) => {
  await abrirApp(page)
  await page.route(/^https:\/\/routing\.openstreetmap\.de\//, async r => { await new Promise(res => setTimeout(res, 3000)); r.abort() })
  await abrirIndicadores17(page)
  await painel(page).getByRole('button', { name: 'Calcular pelas ruas' }).click()
  await expect(painel(page).locator('.ind-rotas-status')).toContainText('calculando 1 de')
  await page.keyboard.press('Escape')
  await (await diaPc(page, 3)).getByRole('button', { name: 'Indicadores do dia' }).click()
  await expect(painel(page)).not.toContainText('calculando')
  await expect(painel(page)).not.toContainText('Sem conexão')
  await page.keyboard.press('Escape')
  await abrirIndicadores17(page)
  await expect(painel(page).locator('.ind-rotas-status')).toContainText('calculando')
  await expect(painel(page).getByRole('button', { name: 'Calcular pelas ruas' })).toBeDisabled()
})

test('falha no meio da busca: o que chegou fica, o resto segue estimado, com aviso', async ({ page }) => {
  await abrirApp(page)
  let n = 0
  await page.route(/^https:\/\/routing\.openstreetmap\.de\//, r => {
    if (n++ > 0) return r.abort()
    const [a, b] = r.request().url().split('/foot/')[1].split('?')[0].split(';').map(p => p.split(',').map(Number))
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ routes: [{ geometry: { coordinates: [a, b] } }] }) })
  })
  await abrirIndicadores17(page)
  await painel(page).getByRole('button', { name: 'Calcular pelas ruas' }).click()
  await expect(caminhada(page)).toContainText(/parcial: 1 de \d+ trechos pelas ruas/)
  await expect(painel(page).locator('.ind-rotas-status')).toContainText('Sem conexão com o serviço de rotas: fica a estimativa')
})

test('ao terminar, a busca avisa no mesmo lugar (leitor de tela) e o esforço diz que usa a estimativa', async ({ page }) => {
  await abrirApp(page)
  await abrirIndicadores17(page)
  await painel(page).getByRole('button', { name: 'Calcular pelas ruas' }).click()
  await expect(painel(page).locator('.ind-rotas-status')).toContainText('Caminhada calculada pelas ruas.', { timeout: 10000 })
  await expect(painel(page).locator('.ind-rotas-status')).toBeFocused()
  await expect(painel(page)).toContainText('Caminhada estimada (linha reta × 1,3)')
})

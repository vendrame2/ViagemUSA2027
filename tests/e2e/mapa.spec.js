import { test, expect } from './fixtures.js'
import { abrirApp } from './helpers.js'

test.skip(({ isMobile }) => isMobile, 'mapa no celular coberto em celular.spec.js')

test('fundo colorido por padrão (como no AIS); neutro é opcional e persiste', async ({ page }) => {
  await abrirApp(page)
  await expect(page.locator('.mapwrap')).not.toHaveClass(/mapa-neutro/)
  await page.getByRole('button', { name: 'Camadas' }).click()
  await page.getByLabel('Fundo neutro').check()
  await page.reload()
  await expect(page.locator('.mapwrap')).toHaveClass(/mapa-neutro/)
})

test('catálogo escondido até pedir', async ({ page }) => {
  await abrirApp(page)
  await expect(page.locator('.leaflet-interactive.cat-dot')).toHaveCount(0)
  await page.getByRole('button', { name: 'Mostrar outros locais' }).click()
  expect(await page.locator('.leaflet-interactive.cat-dot').count()).toBeGreaterThan(100)
})

test('tiles só do OSM', async ({ page }) => {
  const hosts = new Set()
  page.on('request', r => { if (/\/\d+\/\d+\/\d+\.png/.test(r.url())) hosts.add(new URL(r.url()).host) })
  await abrirApp(page)
  await expect(page.locator('img.leaflet-tile').first()).toBeVisible()
  expect(hosts.size).toBeGreaterThan(0)
  for (const h of hosts) expect(h).toMatch(/^[abc]\.tile\.openstreetmap\.org$/)
})

test('pins no estilo B: número na cor do dia e hotel com ícone', async ({ page }) => {
  await abrirApp(page)
  await expect(page.locator('.pin')).toHaveCount(3) // dia 16/05 tem 3 paradas
  await expect(page.locator('.pin-hotel svg')).toHaveCount(1)
  expect(await page.locator('.leaflet-marker-pane').innerText()).not.toMatch(/🏨/u)
})

test('local fora do plano aberto na ficha aparece no mapa, fora do painel', async ({ page }) => {
  await abrirApp(page)
  await page.locator('.item-local', { hasText: 'Nintendo NY' }).click()
  const pin = page.locator('.pin-local')
  await expect(pin).toBeVisible()
  await page.waitForTimeout(600) // animação do pan
  const painel = await page.locator('.ficha').boundingBox()
  const p = await pin.boundingBox()
  expect(p.x).toBeGreaterThan(painel.x + painel.width)
})

test('localização concedida mostra o ponto azul', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 40.7527, longitude: -73.9935 })
  await abrirApp(page)
  await page.getByRole('button', { name: 'Minha localização' }).click()
  await expect(page.locator('.eu-ponto')).toBeVisible()
})

test('localização negada: aviso e mapa segue', async ({ page, context }) => {
  await context.clearPermissions()
  await abrirApp(page)
  await page.getByRole('button', { name: 'Minha localização' }).click()
  await expect(page.locator('.toast')).toContainText('Localização indisponível')
  await expect(page.locator('img.leaflet-tile').first()).toBeVisible()
})

test('trajeto pelas ruas na tela segue a rota a pé', async ({ page }) => {
  await abrirApp(page)
  await page.getByRole('button', { name: 'Camadas' }).click()
  await page.getByLabel('Trajeto pelas ruas (a pé)').check()
  // dia 16/05: hotel → 3 paradas → hotel, tudo a pé (4 trechos), cada um com 3 pontos na rota simulada
  await expect.poll(() => page.locator('.mapwrap path.leaflet-interactive').evaluateAll(ps => ps.filter(p => !p.getAttribute('stroke-dasharray')).map(p => (p.getAttribute('d').match(/L/g) || []).length + 1))).toEqual([3, 3, 3, 3])
})

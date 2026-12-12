import { test, expect } from './fixtures.js'
import { abrirApp } from './helpers.js'

test.skip(({ isMobile }) => isMobile, 'offline coberto no PC')
test.use({ serviceWorkers: 'allow' })

test('abre offline depois da 1ª visita', async ({ page, context }) => {
  await abrirApp(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await context.setOffline(true)
  // a conexão caiu: aparece a faixa
  await expect(page.locator('.faixa-offline')).toContainText('Sem internet — mapa só das áreas já vistas; fotos indisponíveis')
  // e o app abre sem rede (service worker). Obs.: no emulador navigator.onLine volta a true após o reload
  await page.reload()
  await expect(page.locator('.day')).toHaveCount(6)
  await expect(page.locator('.item-local')).toHaveCount(186)
  // o mapa (carregado sob demanda) também vem do cache do service worker
  await expect(page.locator('.leaflet-container')).toBeVisible()
  await context.setOffline(false)
  await expect(page.locator('.faixa-offline')).toHaveCount(0)
})

test('manifest instalável', async ({ request }) => {
  const r = await request.get('manifest.webmanifest')
  expect(r.ok()).toBe(true)
  const m = await r.json()
  expect(m).toMatchObject({ display: 'standalone', start_url: '/ViagemUSA2027/', scope: '/ViagemUSA2027/', theme_color: '#111827' })
  expect(m.icons.map(i => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']))
})

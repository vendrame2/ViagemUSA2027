import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

const exemplo = JSON.parse(fs.readFileSync(new URL('../../docs/contrato-dados/locais-detalhes.exemplo.json', import.meta.url), 'utf8'))
const catalogo = JSON.parse(fs.readFileSync(new URL('../../src/data/locais.json', import.meta.url), 'utf8'))
const nome = id => catalogo.items.find(i => i.id === id).name
const desc = id => catalogo.items.find(i => i.id === id).desc
const comMudanca = fn => { const d = structuredClone(exemplo); fn(d); return d }

// abre a ficha a partir da lista de locais (no celular, pela aba Locais)
async function abrirFicha(page, isMobile, id) {
  if (isMobile) await page.locator('.tabbar button', { hasText: 'Locais' }).click()
  await page.locator('.item-local').filter({ has: page.locator('.il-nome', { hasText: new RegExp('^' + nome(id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }) }).locator('.il-nome').click()
  const ficha = page.locator('.ficha:visible')
  await expect(ficha.locator('.ficha-nome')).toHaveText(nome(id))
  return ficha
}

test('museu com detalhes: seções, descrição enriquecida, selo e subatração', async ({ page, isMobile }) => {
  await abrirApp(page, { detalhes: exemplo })
  const ficha = await abrirFicha(page, isMobile, 'NYC-06-16')
  await expect(ficha).toContainText('[EXEMPLO] Museu de história natural')
  for (const secao of ['Visão geral', 'Planejamento', 'Preços', 'Acessibilidade e conforto', 'Como chegar', 'Fontes e atualização']) {
    await expect(ficha.locator('summary', { hasText: secao })).toHaveCount(1)
  }
  await expect(ficha.locator('.selo-estimado').first()).toContainText('estimado')
  await expect(ficha).toContainText('Idoso US$ 24 (60+ anos)')
  await ficha.getByRole('button', { name: nome('NYC-06-18') }).click()
  await expect(page.locator('.ficha:visible .ficha-nome')).toHaveText(nome('NYC-06-18'))
  await expect(page.locator('.ficha:visible')).toContainText('Parte de')
})

test('local sem registro: aviso e descrição do catálogo', async ({ page, isMobile }) => {
  await abrirApp(page, { detalhes: exemplo })
  const ficha = await abrirFicha(page, isMobile, 'NYC-01-07')
  await expect(ficha).toContainText('Detalhes ainda não pesquisados')
  await expect(ficha).toContainText(desc('NYC-01-07'))
})

for (const caso of ['404', 'malformado']) {
  test(`consolidado ${caso}: ficha funciona só com o catálogo`, async ({ page, isMobile }) => {
    await abrirApp(page, { detalhes: caso })
    const ficha = await abrirFicha(page, isMobile, 'NYC-06-16')
    await expect(ficha).toContainText(desc('NYC-06-16'))
    await expect(ficha.locator('details.secao')).toHaveCount(0)
  })
}

test('registro mínimo: "não verificado" e nenhuma seção vazia', async ({ page, isMobile }) => {
  const minimo = { schema: 'nyc2027-locais-detalhes', versao: 1, gerado_em: '2026-12-15', fontes: {}, locais: { 'NYC-01-07': { verificado_em: '2026-12-15', categoria: 'compras' } } }
  await abrirApp(page, { detalhes: minimo })
  const ficha = await abrirFicha(page, isMobile, 'NYC-01-07')
  await expect(ficha.locator('.nao-verificado')).toContainText('não verificado')
  await expect(ficha.locator('summary', { hasText: 'Preços' })).toHaveCount(0)
  const vazios = await ficha.locator('details.secao').evaluateAll(ds => ds.filter(d => !d.querySelector('.secao-corpo')?.textContent.trim()).length)
  expect(vazios).toBe(0)
})

test('link que não é https não é exibido', async ({ page, isMobile }) => {
  await abrirApp(page, { detalhes: comMudanca(d => { d.locais['NYC-01-03'].site_oficial.valor = 'http://inseguro.example.org' }) })
  const ficha = await abrirFicha(page, isMobile, 'NYC-01-03')
  await expect(ficha.locator('summary', { hasText: 'Planejamento' })).toHaveCount(1)
  await expect(ficha.getByRole('link', { name: 'Site oficial' })).toHaveCount(0)
  await expect(ficha.locator('a[href^="http://"]')).toHaveCount(0)
})

test('relacionado fora do catálogo é ignorado', async ({ page, isMobile }) => {
  await abrirApp(page, { detalhes: comMudanca(d => { d.locais['NYC-06-18'].relacionados = ['NYC-99-99', 'NYC-06-17'] }) })
  const ficha = await abrirFicha(page, isMobile, 'NYC-06-18')
  await expect(ficha.getByRole('button', { name: nome('NYC-06-17') })).toHaveCount(1)
  await expect(ficha).not.toContainText('NYC-99-99')
})

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' })
  test('detalhes continuam na ficha sem internet', async ({ page, context, isMobile }) => {
    test.skip(isMobile, 'coberto no PC')
    await abrirApp(page, { detalhes: 'real' })
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    let ficha = await abrirFicha(page, isMobile, 'NYC-01-03')
    await expect(ficha.locator('summary', { hasText: 'Planejamento' })).toHaveCount(1)
    await context.setOffline(true)
    await page.reload()
    ficha = await abrirFicha(page, isMobile, 'NYC-01-03')
    await expect(ficha.locator('summary', { hasText: 'Planejamento' })).toHaveCount(1)
    await context.setOffline(false)
  })
})

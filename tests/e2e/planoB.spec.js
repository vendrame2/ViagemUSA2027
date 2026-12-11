import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

// Plano B (#7): alternativa para chuva ou cansaço ligada a uma parada (local do catálogo)
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const CATALOGO = JSON.parse(fs.readFileSync(new URL('../../src/data/locais.json', import.meta.url), 'utf8'))
const byId = Object.fromEntries(CATALOGO.items.map(i => [i.id, i]))
const DUR = { Baixo: 45, Moderado: 120, Alto: 180, 'Variável': 90 }
const MET = 'NYC-07-01'
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))

async function abrirParada(page, isMobile, texto) {
  if (isMobile) await page.locator('.seletor-dia button').nth(2).click()
  const dia = isMobile ? page.locator('.folha .day') : page.locator('.day').nth(1)
  await dia.locator('.stop', { hasText: texto }).locator('.t').click()
  return page.locator('.ficha .plano-b')
}
const linha = (pb, rotulo) => pb.locator('.pb-linha', { hasText: rotulo })

test('escolher o plano B de chuva pelas sugestões', async ({ page, isMobile }) => {
  await abrirApp(page)
  const pb = await abrirParada(page, isMobile, "St. Patrick's")
  await expect(pb).toContainText('Plano B')
  const chuva = linha(pb, 'Com chuva')
  await chuva.getByRole('button', { name: 'Escolher' }).click()
  const primeira = chuva.locator('.pb-escolha button').first()
  const nome = (await primeira.innerText()).trim()
  await primeira.click()
  await expect(chuva.locator('.pb-nome')).toHaveText(nome)
  const id = (await planoSalvo(page)).days[1].stops[1].planoB.chuva
  expect(byId[id].name).toBe(nome)
  expect(byId[id].flags).toContain('🌧️')
  if (!isMobile) await expect(page.locator('.day').nth(1).locator('.stop', { hasText: "St. Patrick's" }).locator('[aria-label="tem plano B para chuva"]')).toHaveCount(1)
})

test('buscar local para o plano B', async ({ page, isMobile }) => {
  await abrirApp(page)
  const pb = await abrirParada(page, isMobile, "St. Patrick's")
  const cansaco = linha(pb, 'Com cansaço')
  await cansaco.getByRole('button', { name: 'Escolher' }).click()
  await cansaco.getByLabel('Buscar local').fill('metropolitan')
  await cansaco.locator('.pb-escolha button', { hasText: 'Metropolitan' }).click()
  expect((await planoSalvo(page)).days[1].stops[1].planoB).toEqual({ cansaco: MET })
  await cansaco.getByRole('button', { name: 'Tirar' }).click()
  expect('planoB' in (await planoSalvo(page)).days[1].stops[1]).toBe(false)
})

test('usar o plano B e desfazer', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  const p = structuredClone(REFERENCIA)
  p.days[1].stops[0].planoB = { chuva: MET }
  await abrirApp(page, { plano: p })
  const pb = await abrirParada(page, false, 'Rockefeller')
  await linha(pb, 'Com chuva').getByRole('button', { name: 'Usar' }).click()
  await expect(page.locator('.day').nth(1).locator('.stop').first()).toContainText('Metropolitan')
  await expect(page.locator('.toast')).toContainText('Plano B: Metropolitan')
  await expect(page.locator('.ficha .ficha-nome')).toContainText('Metropolitan')
  const s = (await planoSalvo(page)).days[1].stops
  expect(s[0]).toEqual({ ...p.days[1].stops[0], id: MET, dur: DUR[byId[MET].effort], planoB: { chuva: 'NYC-01-02' }, durPlanoB: { 'NYC-01-02': p.days[1].stops[0].dur } })
  expect(s.slice(1)).toEqual(p.days[1].stops.slice(1))
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  expect((await planoSalvo(page)).days[1].stops[0]).toEqual(p.days[1].stops[0])
})

test('impressão mostra o plano B', async ({ page }) => {
  const p = structuredClone(REFERENCIA)
  p.days[1].stops[0].planoB = { chuva: MET, cansaco: 'NYC-01-04' }
  await abrirApp(page, { plano: p })
  await page.emulateMedia({ media: 'print' })
  const li = page.locator('.impressao .imp-dia').nth(1).locator('.imp-paradas li', { hasText: 'Rockefeller' })
  await expect(li).toContainText(`Plano B — chuva: ${byId[MET].name} · cansaço: ${byId['NYC-01-04'].name}`)
})

test('alvos do plano B com 44 px e busca com 16 px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'celular')
  const p = structuredClone(REFERENCIA)
  p.days[1].stops[1].planoB = { chuva: MET }
  await abrirApp(page, { plano: p })
  const pb = await abrirParada(page, true, "St. Patrick's")
  await linha(pb, 'Com cansaço').getByRole('button', { name: 'Escolher' }).click()
  const ruins = []
  for (const a of await pb.locator('button, input').all()) {
    if (!(await a.isVisible())) continue
    const b = await a.boundingBox()
    if (b.width < 43.5 || b.height < 43.5) ruins.push(`${(await a.innerText()).slice(0, 20)} ${b.width}x${b.height}`)
    if (await a.evaluate(e => e.tagName === 'INPUT' && parseFloat(getComputedStyle(e).fontSize) < 16)) ruins.push('busca < 16px')
  }
  expect(ruins).toEqual([])
})

test('usar o plano B duas vezes volta à duração planejada', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  const p = structuredClone(REFERENCIA)
  p.days[1].stops[1].planoB = { chuva: MET } // St. Patrick's, 30 min
  await abrirApp(page, { plano: p })
  const pb = await abrirParada(page, false, "St. Patrick's")
  await linha(pb, 'Com chuva').getByRole('button', { name: 'Usar' }).click()
  await linha(pb, 'Com chuva').getByRole('button', { name: 'Usar' }).click()
  const s = (await planoSalvo(page)).days[1].stops[1]
  expect([s.id, s.dur, s.planoB]).toEqual(['NYC-01-04', 30, { chuva: MET }])
})

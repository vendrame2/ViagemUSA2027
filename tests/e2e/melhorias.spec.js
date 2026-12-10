import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

const fixture = JSON.parse(fs.readFileSync(new URL('../fixtures/plano-exemplo.json', import.meta.url)))
const locais = JSON.parse(fs.readFileSync(new URL('../../src/data/locais.json', import.meta.url))).items
const daRegiao = r => locais.filter(i => i.region === r).length
const planoDuplicado = () => {
  const p = structuredClone(fixture)
  p.days[0].stops = [
    { uid: 'dup1', id: 'NYC-01-01', dur: 40, note: '', mode: 'auto' },
    { uid: 'dup2', id: 'NYC-01-01', dur: 40, note: '', mode: 'auto' },
  ]
  return p
}
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))

// ---------- lixeira em cada parada ----------
test('lixeira tira só a parada escolhida (mesmo local repetido)', async ({ page, isMobile }) => {
  await abrirApp(page, { plano: planoDuplicado() })
  const dia = isMobile ? page.locator('.folha') : page.locator('.day').nth(0)
  const lixeira = dia.locator('.stop').nth(1).getByRole('button', { name: 'Tirar do dia' })
  isMobile ? await lixeira.tap() : await lixeira.click()
  await expect(dia.locator('.stop')).toHaveCount(1)
  expect((await planoSalvo(page)).days[0].stops.map(s => s.uid)).toEqual(['dup1'])
})

test('Desfazer devolve a parada no mesmo lugar', async ({ page, isMobile }) => {
  await abrirApp(page)
  const dia = isMobile ? page.locator('.folha') : page.locator('.day').nth(0)
  const antes = await dia.locator('.stop .t').allInnerTexts()
  await dia.locator('.stop').nth(1).getByRole('button', { name: 'Tirar do dia' }).click()
  await expect(dia.locator('.stop')).toHaveCount(antes.length - 1)
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  await expect(dia.locator('.stop .t')).toHaveText(antes)
})

// ---------- filtros: regiões (multisseleção) e grupos recolhíveis ----------
test.describe('lista de locais', () => {
  test.beforeEach(async ({ page, isMobile }) => {
    await abrirApp(page)
    if (isMobile) await page.locator('.tabbar button', { hasText: 'Locais' }).click()
  })

  test('regiões com multisseleção dentro de Filtros', async ({ page }) => {
    await page.getByRole('button', { name: 'Filtros' }).click()
    await page.getByRole('button', { name: /Todas as regiões/ }).click()
    await page.getByRole('checkbox', { name: /^01\./ }).check()
    await page.getByRole('checkbox', { name: /^05\./ }).check()
    await expect(page.locator('.item-local')).toHaveCount(daRegiao('01') + daRegiao('05'))
    await expect(page.locator('.reg')).toHaveCount(2)
    await expect(page.getByRole('button', { name: /2 regiões/ })).toBeVisible()
  })

  test('grupo de região recolhe e expande', async ({ page }) => {
    const grupo = page.locator('.reg', { hasText: /^01/ })
    await expect(grupo).toHaveAttribute('aria-expanded', 'true')
    await grupo.click()
    await expect(grupo).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('.item-local')).toHaveCount(locais.length - daRegiao('01'))
    await expect(grupo).toContainText(String(daRegiao('01')))
    await grupo.click()
    await expect(page.locator('.item-local')).toHaveCount(locais.length)
  })

  test('na busca os grupos recolhidos aparecem abertos', async ({ page }) => {
    await page.locator('.reg', { hasText: /^01/ }).click()
    await page.getByLabel('Buscar local').fill('Times Square')
    await expect(page.locator('.item-local', { hasText: 'Times Square' }).first()).toBeVisible()
  })
})

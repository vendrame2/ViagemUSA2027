import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp, diaPc, selecionarDia, abrirAjustes } from './helpers.js'

// Folga entre atividades (#7): somada a cada trecho real a partir do 2º
// Proposta de referência, 17/05: Rockefeller 09:18, St. Patrick's 10:08 (com folga 10 → 10:18)
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))

test('folga no cabeçalho do dia muda os horários', async ({ page, isMobile }) => {
  test.skip(isMobile, 'cabeçalho do PC')
  await abrirApp(page)
  const dia = (await diaPc(page, 1))
  await abrirAjustes(dia)
  await dia.getByLabel('Folga entre atividades (min)').selectOption('10')
  const stp = dia.locator('.tl-item', { hasText: "St. Patrick's" })
  await expect(stp.locator('.stop .m')).toContainText('10:18')
  await expect(stp.locator('.leg')).toContainText('+ folga 10 min')
  await expect(dia.locator('.tl-item').first().locator('.leg')).not.toContainText('folga')
  expect((await planoSalvo(page)).days[1].folga).toBe(10)
})

test('folga no Editar dia', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'celular')
  await abrirApp(page)
  await selecionarDia(page, 1)
  await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
  await page.getByRole('button', { name: 'Editar dia' }).click()
  const campo = page.locator('.editar-dia').getByLabel('Folga entre atividades')
  await campo.selectOption('15')
  expect((await planoSalvo(page)).days[1].folga).toBe(15)
  const b = await campo.boundingBox()
  expect(b.height, 'altura do campo').toBeGreaterThanOrEqual(43.5)
  await campo.selectOption('0') // zero tira o campo (dia como antes)
  expect('folga' in (await planoSalvo(page)).days[1]).toBe(false)
})

test('cabeçalho do dia com a folga continua em até duas linhas', async ({ page, isMobile }) => {
  test.skip(isMobile, 'cabeçalho do PC')
  await abrirApp(page)
  const dia1 = await diaPc(page, 1)
  await abrirAjustes(dia1)
  const ctl = dia1.locator('.dh .ctl')
  expect((await ctl.boundingBox()).height, 'no máximo duas linhas').toBeLessThan(50)
  // cada controle numa linha só (antes: "folga / 0 / min" empilhados e "volta ao hotel" quebrado)
  for (const rotulo of ['volta ao hotel', 'folga']) {
    const h = (await ctl.locator('label', { hasText: rotulo }).boundingBox()).height
    expect(h, rotulo).toBeLessThan(26)
  }
  const sel = await (await diaPc(page, 1)).getByLabel('Folga entre atividades (min)').boundingBox()
  expect(sel.width, 'lista estreita').toBeLessThan(70)
})

test('impressão mostra a folga', async ({ page }) => {
  const p = structuredClone(REFERENCIA)
  p.days[1].folga = 10
  await abrirApp(page, { plano: p })
  await page.emulateMedia({ media: 'print' })
  const stp = page.locator('.impressao .imp-dia').nth(1).locator('.imp-paradas li', { hasText: "St. Patrick" })
  await expect(stp.locator('.imp-trecho')).toContainText('· folga 10 min')
})

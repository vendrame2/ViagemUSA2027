import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp, diaPc, selecionarDia } from './helpers.js'

// Indicadores da viagem e limites do esforço (#8, parte 2)
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
const tile = (page, r) => page.locator('.ind-viagem .ind-tile').filter({ has: page.locator('.ind-rot', { hasText: new RegExp(`^${r}$`) }) })
const selo17 = page => page.locator('.day').nth(1).locator('.esf').first() // no cabeçalho do dia aberto ou na linha recolhida

async function abrirViagem(page, isMobile) {
  if (isMobile) {
    await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
    await page.locator('.menu-lista').getByRole('button', { name: 'Indicadores da viagem' }).click()
  } else await page.locator('header').getByRole('button', { name: 'Indicadores' }).click()
  await expect(page.locator('.ind-viagem h3')).toHaveText('Indicadores da viagem')
}

test('painel da viagem no PC', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await abrirViagem(page, false)
  await expect(tile(page, 'Dias').locator('.ind-val')).toHaveText('5 de 6')
  await expect(tile(page, 'Custo familiar')).toContainText('configure o grupo')
  await expect(page.locator('.ind-viagem .ind-dias tbody tr')).toHaveCount(6)
  const pcts = (await page.locator('.ind-viagem .ind-tabela .ind-pct').allInnerTexts()).map(t => parseInt(t, 10))
  expect(pcts.reduce((a, b) => a + b, 0)).toBe(100)
})

test('limites mudam o rótulo do dia', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await expect(selo17(page)).toHaveText('moderado') // 5,04 pontos
  await abrirViagem(page, false)
  const lim = page.locator('.ind-viagem .ind-limites')
  // grava ao confirmar o campo (sair dele/Enter), não a cada tecla
  await lim.getByLabel('Leve até').fill('3')
  await lim.getByLabel('Leve até').press('Tab')
  await lim.getByLabel('Moderado até').fill('5')
  await lim.getByLabel('Moderado até').press('Tab')
  await expect(page.locator('.ind-viagem .ind-dias tbody tr').nth(1)).toContainText('pesado')
  expect((await planoSalvo(page)).limitesEsforco).toEqual({ leve: 3, moderado: 5 })
  await lim.getByRole('button', { name: 'Restaurar padrão' }).click()
  expect('limitesEsforco' in (await planoSalvo(page))).toBe(false)
  await page.locator('.ind-viagem').getByRole('button', { name: 'Fechar' }).click()
  await expect(selo17(page)).toHaveText('moderado')
})

test('digitar não grava valores intermediários', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await abrirViagem(page, false)
  const lim = page.locator('.ind-viagem .ind-limites')
  const moderado = lim.getByLabel('Moderado até')
  await moderado.selectText()
  await moderado.pressSequentially('60') // passa por "6", que seria válido
  expect('limitesEsforco' in (await planoSalvo(page))).toBe(false)
  await moderado.press('Tab')
  await expect(lim.locator('.ind-erro')).toContainText('Use números inteiros de 1 a 50')
  expect('limitesEsforco' in (await planoSalvo(page))).toBe(false)
  const leve = lim.getByLabel('Leve até')
  await moderado.fill('9')
  await leve.selectText() // confirma o moderado (5 e 9 válidos)
  const antes = (await planoSalvo(page)).limitesEsforco
  await leve.pressSequentially('12') // passa por "1", que seria válido
  await leve.press('Tab')
  expect((await planoSalvo(page)).limitesEsforco).toEqual(antes) // nem o "1" nem o "12" gravados
  await expect(lim.locator('.ind-erro')).toHaveText('O limite do leve precisa ser menor que o do moderado')
  await expect(selo17(page)).toHaveText('moderado')
})

test('dia sem paradas mostra traço e cabeçalho separado', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await abrirViagem(page, false)
  const linha21 = page.locator('.ind-viagem .ind-dias tbody tr').nth(5)
  await expect(linha21.locator('td').nth(1)).toHaveText('—')
  const [pdFim, pdEsf] = await page.locator('.ind-viagem .ind-dias th').evaluateAll(ths => [parseFloat(getComputedStyle(ths[3]).paddingRight), parseFloat(getComputedStyle(ths[4]).paddingLeft)])
  expect(pdFim + pdEsf, 'espaço entre "Fim" e "Esforço"').toBeGreaterThanOrEqual(8)
  await expect(tile(page, 'Caminhada')).toContainText('por dia com paradas')
})

test('topo do PC não rola para o lado em janela estreita', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await page.setViewportSize({ width: 820, height: 800 })
  await abrirApp(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(820)
})

test('limites inválidos não gravam', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await abrirViagem(page, false)
  const lim = page.locator('.ind-viagem .ind-limites')
  await lim.getByLabel('Leve até').fill('9')
  await expect(lim.locator('.ind-erro')).toHaveText('O limite do leve precisa ser menor que o do moderado')
  expect('limitesEsforco' in (await planoSalvo(page))).toBe(false)
})

test('importar traz os limites', async ({ page, isMobile }, testInfo) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  const arquivo = testInfo.outputPath('com-limites.json')
  fs.writeFileSync(arquivo, JSON.stringify({ ...REFERENCIA, limitesEsforco: { leve: 3, moderado: 5 } }))
  await page.getByRole('button', { name: 'Importar' }).click()
  await page.setInputFiles('.modal input[type=file]', arquivo)
  await expect(page.locator('.modal textarea')).not.toHaveValue('')
  await page.locator('.modal').getByRole('button', { name: 'Importar' }).click()
  await expect(selo17(page)).toHaveText('pesado')
})

test('celular: menu abre a viagem', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'celular')
  await abrirApp(page)
  await selecionarDia(page, 1)
  await abrirViagem(page, true)
  const ruins = []
  for (const a of await page.locator('.ind-viagem').locator('button, input').all()) {
    if (!(await a.isVisible())) continue
    const b = await a.boundingBox()
    if (b.width < 43.5 || b.height < 43.5) ruins.push(`${await a.evaluate(e => e.outerHTML.slice(0, 50))} ${b.width}x${b.height}`)
    if (await a.evaluate(e => e.tagName === 'INPUT' && parseFloat(getComputedStyle(e).fontSize) < 16)) ruins.push('campo < 16px')
  }
  expect(ruins).toEqual([])
})

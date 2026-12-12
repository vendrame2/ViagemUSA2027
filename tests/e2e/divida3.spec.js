import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp, diaPc } from './helpers.js'

// Dívida, rodada 3 (itens de alto risco de #24, #25 e #38). Dados FICTÍCIOS.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const MET = 'NYC-07-01'
const LANC = extra => ({ uid: 'l1', categoria: 'ingressos', descricao: 'Ingresso', valor: 30, moeda: 'USD', situacao: 'pago', ...extra })

test('parada já feita não oferece "Usar" o plano B (o Feito passaria para o outro local)', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  const p = structuredClone(REFERENCIA)
  p.days[1].stops[0].planoB = { chuva: MET }
  await abrirApp(page, { plano: p })
  await page.evaluate(uid => localStorage.setItem('nyc2027-andamento-v1', JSON.stringify({ [uid]: { fim: '10:00' } })), p.days[1].stops[0].uid)
  await page.reload()
  await page.waitForSelector('.app')
  await (await diaPc(page, 1)).locator('.stop', { hasText: 'Rockefeller' }).locator('.t').click()
  const chuva = page.locator('.ficha .plano-b .pb-linha', { hasText: 'Com chuva' })
  await expect(chuva).toContainText('parada já feita')
  await expect(chuva.getByRole('button', { name: 'Usar' })).toHaveCount(0)
  await expect(chuva.getByRole('button', { name: /^Tirar/ })).toBeVisible()
})

test('"Proposta inicial" avisa antes quando um ingresso ligado a uma parada vai valer para a viagem inteira', async ({ page, isMobile }) => {
  test.skip(isMobile, 'botões do cabeçalho do PC')
  const p = structuredClone(REFERENCIA)
  p.lancamentos = [LANC({ parada: p.days[1].stops[0].uid })]
  await abrirApp(page, { plano: p })
  let mensagem = ''
  page.once('dialog', d => { mensagem = d.message(); d.dismiss() })
  await page.getByRole('button', { name: 'Proposta inicial' }).click()
  await expect.poll(() => mensagem).toContain('1 lançamento de custo ligado a um dia ou parada passa a valer para a viagem inteira')
})

test('exportar põe a data desta exportação por cima de um "exported" antigo do plano', async ({ page, isMobile }) => {
  test.skip(isMobile, 'exportação coberta no PC')
  await abrirApp(page, { plano: { ...structuredClone(REFERENCIA), exported: '2020-01-01T00:00:00.000Z' } })
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar' }).click()])
  const json = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
  expect(Date.parse(json.exported)).toBeGreaterThan(Date.parse('2026-01-01'))
})

test('sem espaço para salvar: faixa com Exportar, que some quando volta a salvar', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  await abrirApp(page)
  // o navegador recusa gravar o plano (cota cheia), como num aparelho sem espaço
  await page.evaluate(() => {
    const original = Storage.prototype.setItem
    window.__cheio = true
    Storage.prototype.setItem = function (k, v) {
      if (window.__cheio && k === 'nyc2027-plan-v1') throw new DOMException('cheio', 'QuotaExceededError')
      return original.call(this, k, v)
    }
  })
  const n0 = (await page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))).days.flatMap(d => d.stops).length
  await page.locator('.day').first().locator('.stop').first().getByRole('button', { name: 'Tirar do dia' }).click()
  const faixa = page.locator('.aviso-bloqueio')
  await expect(faixa).toContainText('Sem espaço no navegador')
  await expect(faixa.getByRole('button', { name: 'Exportar' })).toBeVisible()
  await page.evaluate(() => { window.__cheio = false })
  await page.locator('.day').first().locator('.stop').first().getByRole('button', { name: 'Tirar do dia' }).click()
  await expect(faixa).toHaveCount(0)
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))).days.flatMap(d => d.stops)).toHaveLength(n0 - 2)
})

test('mapa que chega depois do "Ver no mapa" (carregado sob demanda) vai até o local pedido', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'no celular o mapa fica numa aba')
  // o arquivo do mapa demora: o pedido chega antes de o mapa existir
  let liberar
  const segurando = new Promise(r => { liberar = r })
  await page.route(/\/assets\/Mapa-[\w-]+\.js$/, async r => { await segurando; await r.continue() })
  await abrirApp(page)
  await page.locator('.tabbar button', { hasText: 'Locais' }).tap()
  await page.locator('.item-local', { hasText: 'Coney Island' }).locator('.il-nome').tap()
  await page.getByRole('button', { name: 'Ver no mapa' }).tap()
  liberar()
  await expect(page.locator('.pin-local')).toBeVisible()
  await page.waitForTimeout(800)
  const pin = await page.locator('.pin-local').boundingBox()
  const folha = await page.locator('.folha').boundingBox()
  expect(pin.x).toBeGreaterThan(0)
  expect(pin.x + pin.width).toBeLessThan(page.viewportSize().width)
  expect(pin.y + pin.height).toBeLessThan(folha.y)
})

test.describe('arquivo sob demanda que não baixa', () => {
  test.use({ importFalhaEsperada: true })

  test('arquivo do mapa não carrega (PC): a ficha do local abre mesmo assim, e o app avisa', async ({ page, isMobile }) => {
    test.skip(isMobile, 'no celular a ficha fica na folha, fora do mapa')
    await page.route(/\/assets\/Mapa-[\w-]+\.js$/, r => r.abort())
    await abrirApp(page)
    await expect(page.locator('.toast')).toContainText('Não foi possível carregar o mapa')
    await page.locator('.day').first().locator('.stop').first().locator('.t').click()
    await expect(page.locator('.ficha-painel .ficha-nome')).toBeVisible()
  })

  test('arquivo do mapa da impressão não carrega: imprime sem os mapas, avisando', async ({ page, isMobile }) => {
    test.skip(isMobile, 'impressão coberta no PC')
    await page.addInitScript(() => { window.__imprimiu = 0; window.print = () => { window.__imprimiu++ } })
    await page.route(/\/assets\/MapaImpressao-[\w-]+\.js$/, r => r.abort())
    await abrirApp(page)
    await page.getByRole('button', { name: 'Imprimir' }).click()
    await page.locator('.imprimir-box').getByLabel('Mapa do trajeto').check()
    await page.locator('.imprimir-box').getByRole('button', { name: 'Imprimir' }).click()
    await expect.poll(() => page.evaluate(() => window.__imprimiu)).toBe(1)
    await expect(page.locator('.toast')).toContainText('a impressão sai sem eles')
  })
})

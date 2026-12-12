import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp, diaPc } from './helpers.js'

// Dívida, rodada 4 (#23, #24, #25, #38). Dados FICTÍCIOS.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const U = REFERENCIA.days[1].stops.map(s => s.uid)
const AS_1005 = '?hoje=2027-05-17&hora=10:05' // no trecho Rockefeller → St. Patrick's
const MET = 'NYC-07-01'
const cartao = page => page.locator('.cartao-agora')
const andamento = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-andamento-sim-v1')))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
async function fichaDaParada(page, texto) {
  await (await diaPc(page, 1)).locator('.stop', { hasText: texto }).locator('.t').click()
  return page.locator('.ficha')
}
const linhaPb = (page, rotulo) => page.locator('.ficha .plano-b .pb-linha', { hasText: rotulo })

// ---------- Modo Agora e plano B ----------
test.describe('Agora e plano B (PC)', () => {
  test.skip(({ isMobile }) => isMobile, 'coberto no PC')

  test('−15/+15 do cartão têm nome acessível descritivo', async ({ page }) => {
    await abrirApp(page, { url: '?hoje=2027-05-17&hora=10:20' }) // St. Patrick's agora, pelo horário
    await expect(cartao(page).getByRole('button', { name: '15 min a menos' })).toHaveText('−15')
    await expect(cartao(page).getByRole('button', { name: '15 min a mais' })).toHaveText('+15')
  })

  test('Corrigir: hora apagada pela metade é recusada e não apaga o horário', async ({ page }) => {
    await abrirApp(page, { url: AS_1005 })
    await cartao(page).getByRole('button', { name: 'Cheguei', exact: true }).click()
    await cartao(page).getByRole('button', { name: 'Corrigir', exact: true }).click()
    const janela = page.getByRole('dialog', { name: /Corrigir horário/ })
    await janela.getByLabel('Chegou às').click()
    await page.keyboard.press('Backspace')
    await janela.getByRole('button', { name: 'Salvar' }).click()
    await expect(janela).toContainText('Hora inválida')
    expect((await andamento(page))[U[1]]).toEqual({ inicio: '10:05' })
  })

  test('ficha de parada dada como feita automaticamente não mostra "Saiu às" como fato', async ({ page }) => {
    await abrirApp(page, { url: '?hoje=2027-05-17&hora=10:50' }) // FAO Schwarz pelo horário
    await cartao(page).getByRole('button', { name: 'Cheguei', exact: true }).click()
    const ficha = await fichaDaParada(page, 'Rockefeller')
    await expect(ficha).toContainText('Dada como feita às 10:50')
    await expect(ficha).not.toContainText('Saiu às')
  })

  test('plano B: com o grupo só tendo chegado, diz "o grupo já chegou" (não "parada já feita")', async ({ page }) => {
    const p = structuredClone(REFERENCIA)
    p.days[1].stops[1].planoB = { chuva: MET }
    await abrirApp(page, { url: AS_1005, plano: p })
    await cartao(page).getByRole('button', { name: 'Cheguei', exact: true }).click()
    await fichaDaParada(page, "St. Patrick's")
    await expect(linhaPb(page, 'Com chuva')).toContainText('o grupo já chegou')
    await expect(linhaPb(page, 'Com chuva')).not.toContainText('parada já feita')
    await expect(linhaPb(page, 'Com chuva').getByRole('button', { name: /Usar/ })).toHaveCount(0)
  })

  test('plano B: Usar leva o mapa até o novo local e volta o transporte ao automático (Desfazer devolve)', async ({ page }) => {
    const p = structuredClone(REFERENCIA)
    p.days[1].stops[0].planoB = { chuva: 'NYC-05-01' } // Statue of Liberty, longe de Midtown
    p.days[1].stops[0].mode = 'subway'
    await abrirApp(page, { plano: p })
    await fichaDaParada(page, 'Rockefeller')
    await linhaPb(page, 'Com chuva').getByRole('button', { name: /Usar/ }).click()
    expect((await planoSalvo(page)).days[1].stops[0].mode).toBe('auto')
    const m = await page.locator('.main .mapwrap').boundingBox()
    await expect.poll(async () => {
      const b = await page.locator('.leaflet-marker-pane .pin.sel').boundingBox()
      return Boolean(b) && b.x >= m.x && b.x + b.width <= m.x + m.width && b.y >= m.y && b.y + b.height <= m.y + m.height
    }).toBe(true)
    await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
    expect((await planoSalvo(page)).days[1].stops[0].mode).toBe('subway')
  })

  test('no trecho até a parada, a linha do tempo diz "a caminho", como o cartão', async ({ page }) => {
    await abrirApp(page, { url: AS_1005 })
    const stp = (await diaPc(page, 1)).locator('.stop', { hasText: "St. Patrick's" })
    await expect(stp.locator('.selo-proxima')).toHaveText('a caminho')
    await expect(cartao(page)).toContainText('St. Patrick')
  })

  test('plano B: escolher uma sugestão devolve o foco ao botão "Usar"', async ({ page }) => {
    await abrirApp(page)
    await fichaDaParada(page, "St. Patrick's")
    const chuva = linhaPb(page, 'Com chuva')
    await chuva.getByRole('button', { name: /Escolher/ }).click()
    await chuva.locator('.pb-escolha button').first().click()
    expect(await page.evaluate(() => {
      const a = document.activeElement
      return a?.textContent.trim() === 'Usar' && a.closest('.pb-linha')?.textContent.includes('Com chuva')
    })).toBe(true)
  })
})

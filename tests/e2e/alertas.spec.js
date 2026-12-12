import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp, diaPc, selecionarDia } from './helpers.js'

// Alertas do roteiro (#9)
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
const comAtraso = () => { const p = structuredClone(REFERENCIA); p.days[1].stops[1].fixo = '10:00'; return p } // St. Patrick's chega 10:08
const secao = page => page.locator('.indicadores section.alertas')

async function abrirAlertas(page, isMobile) {
  if (isMobile) {
    await selecionarDia(page, 1)
    await page.locator('.folha-cab .selo-alertas').click()
  } else await (await diaPc(page, 1)).locator('.selo-alertas').click()
  await expect(secao(page)).toBeVisible()
}

test('selo do dia abre os alertas com nível e motivo', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: comAtraso() })
  await expect((await diaPc(page, 1)).locator('.selo-alertas')).toContainText(/\d+ alertas?/)
  await abrirAlertas(page, false)
  const conflito = secao(page).locator('.alerta', { hasText: 'Conflito de horário' })
  await expect(conflito).toContainText('Conflito')
  await expect(conflito).toContainText("St. Patrick")
  await expect(conflito).toContainText('roteiro')
  await expect(conflito.locator('svg')).toHaveCount(2) // ícone do nível + ícone do botão
})

test('dispensar e restaurar', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  const p = comAtraso()
  await abrirApp(page, { plano: p })
  const selo = (await diaPc(page, 1)).locator('.selo-alertas')
  const antes = parseInt(await selo.innerText(), 10)
  await abrirAlertas(page, false)
  await secao(page).locator('.alerta', { hasText: 'Conflito de horário' }).getByRole('button', { name: /Dispensar alerta/ }).click()
  await expect(secao(page).locator('.alertas-ativos .alerta', { hasText: 'Conflito de horário' })).toHaveCount(0)
  const chave = `fixo:${p.days[1].uid}:${p.days[1].stops[1].uid}`
  expect((await planoSalvo(page)).alertasDispensados).toContain(chave)
  await page.reload()
  await diaPc(page, 1) // ao recarregar, o dia aberto volta a ser o primeiro
  await expect(selo).toContainText(String(antes - 1))
  await abrirAlertas(page, false)
  await secao(page).locator('summary', { hasText: 'Dispensados (1)' }).click()
  // dispensado sem transparência (contraste AA mantido)
  expect(await secao(page).locator('.alerta.dispensado').first().evaluate(e => getComputedStyle(e).opacity)).toBe('1')
  await secao(page).getByRole('button', { name: /Restaurar alerta/ }).click()
  await expect(secao(page).locator('.alertas-ativos .alerta', { hasText: 'Conflito de horário' })).toHaveCount(1)
  expect((await planoSalvo(page)).alertasDispensados ?? []).not.toContain(chave)
})

test('reserva obrigatória vem dos detalhes', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  const detalhes = { schema: 'nyc2027-locais-detalhes', versao: 1, gerado_em: '2026-12-15', fontes: {},
    locais: { 'NYC-01-02': { verificado_em: '2026-12-10', categoria: 'praca', reserva: { valor: { tipo: 'obrigatoria' }, status: 'confirmado', fonte: 'f' } } } }
  await abrirApp(page, { detalhes })
  await abrirAlertas(page, false)
  await expect(secao(page).locator('.alerta', { hasText: 'Atenção à reserva' })).toContainText('Rockefeller')
})

test('painel da viagem mostra os alertas', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: comAtraso() })
  await page.locator('header').getByRole('button', { name: 'Indicadores' }).click()
  await expect(page.locator('.ind-viagem .ind-tile', { hasText: 'Alertas' })).toBeVisible()
  await expect(page.locator('.ind-viagem .ind-dias th', { hasText: 'Alertas' })).toHaveCount(1)
})

test('celular: selo no topo da folha e textos legíveis', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'celular')
  await abrirApp(page, { plano: comAtraso() })
  await selecionarDia(page, 1)
  const b = await page.locator('.folha-cab .selo-alertas').boundingBox()
  expect(b.height >= 43.5 && b.width >= 43.5, `${b.width}x${b.height}`).toBe(true)
  // a área de toque é de verdade do selo (nada por cima): centro e ±15 px na vertical
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2
  const acertos = await page.evaluate(pts => pts.map(([x, y]) => Boolean(document.elementFromPoint(x, y)?.closest('.selo-alertas'))), [[cx, cy], [cx, cy - 15], [cx, cy + 15]])
  expect(acertos).toEqual([true, true, true])
  await expect(page.locator('.folha-resumo')).toBeVisible()
  expect((await page.locator('.folha-resumo').boundingBox()).height).toBeLessThan(32)
  await abrirAlertas(page, true)
  const pequenos = await secao(page).evaluate(el => [...el.querySelectorAll('*')]
    .filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
    .filter(e => parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.className))
  expect(pequenos).toEqual([])
})

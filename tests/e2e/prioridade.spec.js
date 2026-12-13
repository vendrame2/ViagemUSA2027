import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp, diaPc, selecionarDia } from './helpers.js'

// Prioridade da parada (#7): essencial, complementar ou opcional, marcada no "Neste dia"
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))

async function abrirParada(page, isMobile, diaIdx, texto, n = 0) {
  if (isMobile) await selecionarDia(page, diaIdx)
  const dia = isMobile ? page.locator('.folha .day') : (await diaPc(page, diaIdx))
  await dia.locator('.stop', { hasText: texto }).nth(n).locator('.t').click()
}

test('classificar parada: selo e impressão', async ({ page, isMobile }) => {
  await abrirApp(page)
  await abrirParada(page, isMobile, 1, "St. Patrick's")
  const neste = page.locator('.neste-dia').getByRole('group', { name: 'Prioridade no dia' })
  await expect(page.locator('.neste-dia')).toContainText('Prioridade no dia')
  await neste.getByRole('button', { name: 'Opcional' }).click()
  await expect(neste.getByRole('button', { name: 'Opcional' })).toHaveAttribute('aria-pressed', 'true')
  await expect(neste.getByRole('button', { name: 'Essencial' })).toHaveAttribute('aria-pressed', 'false')
  expect((await planoSalvo(page)).days[1].stops[1].prioridade).toBe('opcional')
  if (isMobile) await page.locator('button.voltar').click() // no celular a ficha ocupa a folha: volta à linha do tempo
  const linhaDoTempo = isMobile ? page.locator('.folha .day') : await diaPc(page, 1)
  await expect(linhaDoTempo.locator('.stop', { hasText: "St. Patrick's" }).locator('.selo-prio.prio-opcional')).toHaveText('opcional')
  if (isMobile) await abrirParada(page, isMobile, 1, "St. Patrick's")
  await page.emulateMedia({ media: 'print' })
  // não confundir com a marca "Prioridade" (⭐) do catálogo, que vem na mesma linha
  const linha = page.locator('.impressao .imp-dia').nth(1).locator('.imp-paradas li', { hasText: "St. Patrick" })
  await expect(linha).toContainText('· opcional no dia')
  await expect(page.locator('.impressao .imp-dia').nth(1).locator('.imp-paradas li', { hasText: 'FAO' })).not.toContainText('no dia')
  await page.emulateMedia({ media: 'screen' })
  await neste.getByRole('button', { name: 'Opcional' }).click()
  await expect(neste.getByRole('button', { name: 'Opcional' })).toHaveAttribute('aria-pressed', 'false')
  expect('prioridade' in (await planoSalvo(page)).days[1].stops[1]).toBe(false)
})

test('prioridade numa atividade', async ({ page, isMobile }) => {
  const p = structuredClone(REFERENCIA)
  p.days[1].stops.push({ uid: 'at1', atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'aqui' }, dur: 60, note: '', mode: 'auto' })
  await abrirApp(page, { plano: p })
  await abrirParada(page, isMobile, 1, 'Almoço')
  await page.locator('.painel-atividade .neste-dia').getByRole('button', { name: 'Essencial' }).click()
  expect((await planoSalvo(page)).days[1].stops[4].prioridade).toBe('essencial')
})

test('mesmo local duas vezes: prioridade de cada parada', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  const p = structuredClone(REFERENCIA)
  p.days[0].stops = [
    { uid: 'dup1', id: 'NYC-01-01', dur: 40, note: '', mode: 'auto' },
    { uid: 'dup2', id: 'NYC-01-01', dur: 40, note: '', mode: 'auto' },
  ]
  await abrirApp(page, { plano: p })
  await abrirParada(page, false, 0, 'Times Square', 1)
  await page.locator('.neste-dia').getByRole('button', { name: 'Essencial' }).click()
  expect((await planoSalvo(page)).days[0].stops.map(s => s.prioridade)).toEqual([undefined, 'essencial'])
})

test('impressão sem volta ao hotel mostra fim', async ({ page }) => {
  const p = structuredClone(REFERENCIA)
  p.days[0].back = false
  await abrirApp(page, { plano: p })
  await page.emulateMedia({ media: 'print' })
  const resumo = page.locator('.impressao .imp-dia').nth(0).locator('.imp-resumo')
  await expect(resumo).toContainText('fim ~')
  await expect(resumo).not.toContainText('volta ~')
  await expect(page.locator('.impressao .imp-dia').nth(1).locator('.imp-resumo')).toContainText('volta ~')
})

test('alvos da prioridade com 44 px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'celular')
  await abrirApp(page)
  await abrirParada(page, true, 1, "St. Patrick's")
  for (const nome of ['Essencial', 'Complementar', 'Opcional']) {
    const b = await page.locator('.neste-dia').getByRole('button', { name: nome }).boundingBox()
    expect(b.width >= 43.5 && b.height >= 43.5, `${nome} ${b.width}x${b.height}`).toBe(true)
  }
})

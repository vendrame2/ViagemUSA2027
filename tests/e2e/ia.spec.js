import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

// Contexto para IA e importação da resposta (#17). Grupo e valores FICTÍCIOS.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
const modal = page => page.locator('.modal').filter({ has: page.locator('h3', { hasText: 'Importar plano' }) })
const PLANO = () => {
  const p = structuredClone(REFERENCIA)
  p.grupo = { pessoas: [{ uid: 'a', faixa: 'adulto' }, { uid: 'b', faixa: 'adulto' }] }
  p.lancamentos = [{ uid: 'l1', categoria: 'hospedagem', descricao: 'Hotel fictício', valor: 1000, moeda: 'USD', situacao: 'pago', obs: 'obs fictícia' }]
  p.days[0].note = 'nota fictícia do dia'
  return p
}
async function abrirImportar(page) {
  await page.locator('header').getByRole('button', { name: 'Importar' }).click()
  await expect(modal(page).locator('h3')).toHaveText('Importar plano')
}
function respostaIA(p, texto = 'Troquei a ordem do primeiro dia.') {
  const days = structuredClone(p.days)
  days[0].stops.reverse()
  days[0].title = 'Ordem sugerida pela IA'
  return JSON.stringify({ formato: 'nyc2027-plano-ia', versao: 1, explicacao: texto, plano: { version: 1, days } })
}

test('baixar o contexto para IA sem notas e sem o grupo', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: PLANO() })
  await abrirImportar(page)
  const ia = modal(page).locator('.import-ia')
  await expect(ia).toContainText('Nenhum dado é enviado')
  await expect(ia.getByLabel('Incluir o perfil do grupo')).not.toBeChecked() // o grupo não marcou "Incluir no contexto para IA"
  await ia.getByLabel('Incluir notas e observações').uncheck()
  const [baixado] = await Promise.all([page.waitForEvent('download'), ia.getByRole('button', { name: 'Baixar contexto para IA' }).click()])
  expect(baixado.suggestedFilename()).toMatch(/^nyc2027-contexto-ia-\d{4}-\d{2}-\d{2}\.json$/)
  const c = JSON.parse(fs.readFileSync(await baixado.path(), 'utf8'))
  expect(c).toMatchObject({ formato: 'nyc2027-contexto-ia', versao: 1, privacidade: { grupo: 'omitido', notas: 'omitidas' } })
  expect('grupo' in c.plano).toBe(false)
  expect(JSON.stringify(c)).not.toContain('nota fictícia do dia')
  expect(JSON.stringify(c)).not.toContain('obs fictícia')
  expect(c.resumoDosDias).toHaveLength(REFERENCIA.days.length)
  expect(c.catalogo.length).toBeGreaterThan(100)
})

test('importar a resposta da IA: explicação, "só o roteiro" e Desfazer', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  const p = PLANO()
  await abrirApp(page, { plano: p })
  await abrirImportar(page)
  await modal(page).locator('textarea').fill(respostaIA(p, 'Troquei a ordem <b>do</b> primeiro dia.'))
  await expect(modal(page).locator('.import-explicacao')).toContainText('Troquei a ordem <b>do</b> primeiro dia.') // texto puro
  await expect(modal(page).getByLabel(/Só o roteiro/)).toBeChecked()
  await expect(modal(page).locator('.comparacao tr', { hasText: 'Grupo (pessoas)' })).not.toContainText('serão perdidas')
  await modal(page).getByRole('button', { name: 'Importar' }).click()
  await expect(modal(page)).toHaveCount(0)
  let s = await planoSalvo(page)
  expect(s.days[0].title).toBe('Ordem sugerida pela IA')
  expect(s.days[0].stops.map(x => x.uid)).toEqual(p.days[0].stops.map(x => x.uid).reverse())
  expect(s.grupo.pessoas).toHaveLength(2)
  expect(s.lancamentos).toHaveLength(1)
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  s = await planoSalvo(page)
  expect(s.days[0].title).toBe(p.days[0].title)
})

test('resposta dentro de bloco de código e a escolha "Tudo"', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  const p = PLANO()
  await abrirApp(page, { plano: p })
  await abrirImportar(page)
  await modal(page).locator('textarea').fill('Aqui está:\n```json\n' + respostaIA(p) + '\n```')
  await expect(modal(page).locator('.import-explicacao')).toBeVisible()
  await modal(page).getByLabel(/Tudo \(substitui/).check()
  await expect(modal(page).locator('.comparacao tr', { hasText: 'Grupo (pessoas)' })).toContainText('serão perdidas')
})

test('celular: bloco da IA e opções com alvos de 44 px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'celular')
  const p = PLANO()
  await abrirApp(page, { plano: p })
  await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
  await page.locator('.menu-lista').getByRole('button', { name: 'Importar' }).click()
  await expect(modal(page).locator('h3')).toHaveText('Importar plano')
  await modal(page).locator('textarea').fill(respostaIA(p))
  await expect(modal(page).locator('.import-modo')).toBeVisible()
  for (const el of await modal(page).locator('.import-ia label, .import-ia button, .import-modo label').all())
    expect((await el.boundingBox()).height).toBeGreaterThanOrEqual(43.5)
  const [sw, cw] = await modal(page).locator('.box').evaluate(e => [e.scrollWidth, e.clientWidth])
  expect(sw).toBeLessThanOrEqual(cw + 1)
})

// ---------- correções da revisão ----------
test('sem o grupo marcado, nem os alertas levam idade ou altura das pessoas', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  const p = PLANO()
  p.grupo = { pessoas: [{ uid: 'a', faixa: 'adulto' }, { uid: 'c', faixa: 'crianca', idade: 4, alturaCm: 95 }] }
  const detalhes = { schema: 'nyc2027-locais-detalhes', versao: 1, gerado_em: '2026-12-15', fontes: {}, locais: {
    [p.days[0].stops.find(s => s.id).id]: { verificado_em: '2026-12-10', categoria: 'atracao', restricoes: { valor: { altura_minima_cm: 102 }, status: 'estimado', fonte: 'f' } },
  } }
  await abrirApp(page, { plano: p, detalhes })
  await page.waitForTimeout(1800) // detalhes carregam 1,5 s depois de abrir
  await abrirImportar(page)
  const ia = modal(page).locator('.import-ia')
  await expect(ia.getByLabel('Incluir o perfil do grupo')).not.toBeChecked()
  const [baixado] = await Promise.all([page.waitForEvent('download'), ia.getByRole('button', { name: 'Baixar contexto para IA' }).click()])
  const c = fs.readFileSync(await baixado.path(), 'utf8')
  expect(c).toContain('Restrição de idade ou altura') // o alerta vai, sem os dados das pessoas
  expect(c).not.toContain('95 cm')
  expect(c).not.toContain('4 anos')
  expect(JSON.stringify(JSON.parse(c).plano)).not.toContain('alturaCm') // (o esquema embutido só descreve o campo)
})

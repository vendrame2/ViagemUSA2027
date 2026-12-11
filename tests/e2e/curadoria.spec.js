import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

const catalogo = JSON.parse(fs.readFileSync(new URL('../../src/data/locais.json', import.meta.url), 'utf8'))
const nome = id => catalogo.items.find(i => i.id === id).name
const escapar = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const itemDe = (page, id) => page.locator('.item-local').filter({ has: page.locator('.il-nome', { hasText: new RegExp('^' + escapar(nome(id)) + '$') }) })

// abre a ficha pela lista (no celular, pela aba Locais) e devolve a ficha visível
async function abrirFicha(page, isMobile, id) {
  if (isMobile && !(await page.locator('.catalogo').isVisible())) await page.locator('.tabbar button', { hasText: 'Locais' }).click()
  await itemDe(page, id).locator('.il-nome').click()
  const ficha = page.locator('.ficha:visible')
  await expect(ficha.locator('.ficha-nome')).toHaveText(nome(id))
  return ficha
}
const botaoClasse = (ficha, rotulo) => ficha.locator('.avaliacao').getByRole('button', { name: rotulo, exact: true })

test('classificar na ficha mostra o selo na lista e tocar de novo desfaz', async ({ page, isMobile }) => {
  await abrirApp(page)
  const ficha = await abrirFicha(page, isMobile, 'NYC-01-03')
  await botaoClasse(ficha, 'Imperdível').click()
  await expect(botaoClasse(ficha, 'Imperdível')).toHaveAttribute('aria-pressed', 'true')
  await expect(itemDe(page, 'NYC-01-03').locator('.selo-cur.cur-imperdivel')).toHaveText('Imperdível')
  await botaoClasse(ficha, 'Imperdível').click()
  await expect(page.locator('.selo-cur')).toHaveCount(0)
})

test('nota e classe sobrevivem ao recarregar e saem no Exportar', async ({ page, isMobile }) => {
  test.skip(isMobile, 'exportação coberta no PC')
  await abrirApp(page)
  let ficha = await abrirFicha(page, isMobile, 'NYC-01-04')
  await botaoClasse(ficha, 'Talvez').click()
  const nota = ficha.locator('.avaliacao').getByRole('textbox', { name: 'Nota' })
  await expect(nota).toHaveAttribute('maxlength', '500')
  await nota.fill('ver o interior')
  await page.reload()
  ficha = await abrirFicha(page, isMobile, 'NYC-01-04')
  await expect(botaoClasse(ficha, 'Talvez')).toHaveAttribute('aria-pressed', 'true')
  await expect(ficha.locator('.avaliacao').getByRole('textbox', { name: 'Nota' })).toHaveValue('ver o interior')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar' }).click()])
  const json = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
  expect(json.curadoria['NYC-01-04']).toEqual({ c: 'talvez', nota: 'ver o interior' })
})

test('importar substitui a curadoria; JSON antigo sem curadoria abre limpo', async ({ page, isMobile }, testInfo) => {
  test.skip(isMobile, 'importação coberta no PC')
  await abrirApp(page, { plano: { version: 1, days: [], covers: {}, curadoria: { 'NYC-01-01': { c: 'quero' } } } })
  await expect(itemDe(page, 'NYC-01-01').locator('.selo-cur.cur-quero')).toHaveText('Quero')
  const arquivo = testInfo.outputPath('antigo.json')
  fs.writeFileSync(arquivo, JSON.stringify({ version: 1, days: [] }))
  await page.getByRole('button', { name: 'Importar' }).click()
  await page.setInputFiles('.modal input[type=file]', arquivo)
  await expect(page.locator('.modal textarea')).not.toHaveValue('')
  await page.locator('.modal').getByRole('button', { name: 'Importar' }).click()
  await expect(page.locator('.selo-cur')).toHaveCount(0)
})

test('Proposta inicial mantém a curadoria', async ({ page, isMobile }) => {
  test.skip(isMobile, 'botão do cabeçalho do PC')
  await abrirApp(page)
  const ficha = await abrirFicha(page, isMobile, 'NYC-01-01')
  await botaoClasse(ficha, 'Quero conhecer').click()
  page.once('dialog', d => d.accept())
  await page.getByRole('button', { name: 'Proposta inicial' }).click()
  await expect(itemDe(page, 'NYC-01-01').locator('.selo-cur.cur-quero')).toHaveCount(1)
})

test('descartado fica apagado e continua no dia', async ({ page, isMobile }) => {
  await abrirApp(page)
  const ficha = await abrirFicha(page, isMobile, 'NYC-01-01')
  await botaoClasse(ficha, 'Descartado').click()
  await expect(itemDe(page, 'NYC-01-01')).toHaveClass(/descartado/)
  if (isMobile) { // no celular a ficha ocupa a folha do Roteiro: volta para ver o dia
    await page.locator('.tabbar button', { hasText: 'Roteiro' }).click()
    await page.locator('.folha').getByRole('button', { name: 'Voltar' }).click()
  }
  await expect(page.locator('.stop', { hasText: nome('NYC-01-01') }).first()).toBeAttached()
})

test('próximo não avaliado abre o local seguinte da lista', async ({ page, isMobile }) => {
  await abrirApp(page)
  const ficha = await abrirFicha(page, isMobile, 'NYC-01-01')
  await botaoClasse(ficha, 'Talvez').click()
  await ficha.locator('.avaliacao').getByRole('button', { name: 'Próximo não avaliado' }).click()
  await expect(page.locator('.ficha:visible .ficha-nome')).toHaveText(nome('NYC-01-02'))
})

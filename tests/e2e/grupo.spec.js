import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp, diaPc } from './helpers.js'

// Perfil do grupo (#10). Grupo FICTÍCIO de teste — nunca a composição real de ninguém.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
const modal = page => page.locator('.grupo-viagem')

async function abrirGrupo(page, isMobile) {
  if (isMobile) {
    await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
    await page.locator('.menu-lista').getByRole('button', { name: 'Grupo da viagem' }).click()
  } else await page.locator('header').getByRole('button', { name: 'Grupo' }).click()
  await expect(modal(page).locator('h3')).toHaveText('Grupo da viagem')
}

test('montar o grupo e persistir', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await abrirGrupo(page, false)
  await expect(modal(page)).toContainText('Fica só neste aparelho')
  await modal(page).getByRole('button', { name: 'Adicionar pessoa' }).click()
  await modal(page).getByRole('button', { name: 'Adicionar pessoa' }).click()
  await modal(page).getByLabel('Faixa da Pessoa 2').selectOption('crianca')
  await modal(page).getByLabel('Idade da Pessoa 2').fill('5')
  await modal(page).getByLabel('Idade da Pessoa 2').press('Tab')
  await expect(modal(page).locator('.grupo-resumo')).toHaveText('2 pessoas: 1 adulto, 1 criança')
  const g = (await planoSalvo(page)).grupo
  expect(g.pessoas.map(p => [p.faixa, p.idade])).toEqual([['adulto', undefined], ['crianca', 5]])
  await page.reload()
  await abrirGrupo(page, false)
  await expect(modal(page).getByLabel('Idade da Pessoa 2')).toHaveValue('5')
  await modal(page).getByRole('button', { name: 'Tirar Pessoa 1' }).click()
  await modal(page).getByRole('button', { name: 'Tirar Pessoa 1' }).click()
  expect('grupo' in (await planoSalvo(page))).toBe(false)
})

test('idade inválida não grava', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await abrirGrupo(page, false)
  await modal(page).getByRole('button', { name: 'Adicionar pessoa' }).click()
  await modal(page).getByLabel('Idade da Pessoa 1').fill('200')
  await modal(page).getByLabel('Idade da Pessoa 1').press('Tab')
  await expect(modal(page).locator('.grupo-erro')).toHaveText('Pessoa 1: idade de 0 a 120 anos (número inteiro)')
  await expect(modal(page).getByLabel('Idade da Pessoa 1')).toHaveValue('') // o campo volta ao que está salvo
  await expect(modal(page).getByLabel('Idade da Pessoa 1')).toHaveAttribute('aria-invalid', 'true')
  expect((await planoSalvo(page)).grupo.pessoas[0].idade).toBeUndefined()
  // valor salvo não some com texto inválido ("-" no campo numérico)
  const altura = modal(page).getByLabel('Altura (cm) da Pessoa 1')
  await altura.fill('120')
  await altura.press('Tab')
  await altura.focus()
  await altura.press('Control+a')
  await altura.pressSequentially('-')
  await altura.press('Tab')
  expect((await planoSalvo(page)).grupo.pessoas[0].alturaCm).toBe(120)
  await expect(altura).toHaveValue('120')
})

test('alerta de restrição compara com o grupo', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  const plano = structuredClone(REFERENCIA)
  plano.grupo = { pessoas: [{ uid: 'g1', faixa: 'adulto' }, { uid: 'g2', faixa: 'crianca', idade: 5 }] }
  const detalhes = { schema: 'nyc2027-locais-detalhes', versao: 1, gerado_em: '2026-12-15', fontes: {},
    locais: { 'NYC-01-02': { verificado_em: '2026-12-10', categoria: 'praca', restricoes: { valor: { idade_minima: 6 }, status: 'confirmado', fonte: 'f' } } } }
  await abrirApp(page, { plano, detalhes })
  await (await diaPc(page, 1)).locator('.selo-alertas').click()
  const alerta = page.locator('.indicadores section.alertas .alerta', { hasText: 'Restrição de idade ou altura' })
  await expect(alerta).toContainText('Atenção')
  await expect(alerta).toContainText('Pessoa 2 (5 anos) abaixo da idade mínima de 6 anos')
})

test('importar traz o grupo', async ({ page, isMobile }, testInfo) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  const arquivo = testInfo.outputPath('com-grupo.json')
  fs.writeFileSync(arquivo, JSON.stringify({ ...REFERENCIA, grupo: { pessoas: [{ uid: 'x1', faixa: 'idoso', idade: 70 }, { uid: 'x2', faixa: 'adulto' }] } }))
  await page.getByRole('button', { name: 'Importar' }).click()
  await page.setInputFiles('.modal input[type=file]', arquivo)
  await expect(page.locator('.modal textarea')).not.toHaveValue('')
  await page.locator('.modal').getByRole('button', { name: 'Importar' }).click()
  await abrirGrupo(page, false)
  await expect(modal(page).locator('.grupo-resumo')).toHaveText('2 pessoas: 1 adulto, 1 idoso')
  await modal(page).getByRole('button', { name: 'Fechar' }).click()
  await page.locator('header').getByRole('button', { name: 'Indicadores' }).click()
  const tile = page.locator('.ind-viagem .ind-tile').filter({ has: page.locator('.ind-rot', { hasText: /^Grupo$/ }) })
  await expect(tile.locator('.ind-val')).toHaveText('2')
  await expect(tile).toContainText('1 adulto, 1 idoso')
})

test('celular: menu abre o grupo com alvos de 44 px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'celular')
  await abrirApp(page)
  await abrirGrupo(page, true)
  await modal(page).getByRole('button', { name: 'Adicionar pessoa' }).click()
  const ruins = []
  for (const a of await modal(page).locator('button, input, select').all()) {
    if (!(await a.isVisible())) continue
    const b = await a.boundingBox()
    const tipo = await a.evaluate(e => e.type)
    if (tipo !== 'checkbox' && (b.width < 43.5 || b.height < 43.5)) ruins.push(`${await a.evaluate(e => e.outerHTML.slice(0, 60))} ${b.width}x${b.height}`)
    if (await a.evaluate(e => ['INPUT', 'SELECT'].includes(e.tagName) && e.type !== 'checkbox' && parseFloat(getComputedStyle(e).fontSize) < 16)) ruins.push('campo < 16px')
  }
  expect(ruins).toEqual([])
})

test('importar plano sem grupo avisa a perda das pessoas', async ({ page, isMobile }, testInfo) => {
  test.skip(isMobile, 'PC')
  const plano = structuredClone(REFERENCIA)
  plano.grupo = { pessoas: [{ uid: 'g1', faixa: 'adulto' }, { uid: 'g2', faixa: 'crianca', idade: 9 }] }
  await abrirApp(page, { plano })
  const arquivo = testInfo.outputPath('sem-grupo.json')
  fs.writeFileSync(arquivo, JSON.stringify(REFERENCIA))
  await page.getByRole('button', { name: 'Importar' }).click()
  await page.setInputFiles('.modal input[type=file]', arquivo)
  const linha = page.locator('table.comparacao tr').filter({ has: page.locator('td', { hasText: /^Grupo/ }) })
  await expect(linha).toHaveClass(/perde/)
})

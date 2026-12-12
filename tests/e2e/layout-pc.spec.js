import { test, expect } from './fixtures.js'
import { abrirApp, arrastar } from './helpers.js'
import fs from 'node:fs'

const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))

// Layout do PC (#40): dias empilhados, um aberto por vez; os outros numa linha cada.
test.skip(({ isMobile }) => isMobile, 'layout do PC; o celular não muda')

const dias = page => page.locator('.days .day')
const linha = (page, i) => dias(page).nth(i).locator('.dia-linha')
const contagem = async loc => Number((await loc.innerText()).match(/(\d+) parada/)[1])

test('só um dia aberto; tocar na linha abre aquele e recolhe o anterior', async ({ page }) => {
  await abrirApp(page)
  const total = await dias(page).count()
  await expect(page.locator('.days .day.on')).toHaveCount(1)
  await expect(dias(page).nth(0)).toHaveClass(/\bon\b/)
  await expect(page.locator('.days .day.recolhido')).toHaveCount(total - 1)
  await linha(page, 2).click()
  await expect(dias(page).nth(2)).toHaveClass(/\bon\b/)
  await expect(dias(page).nth(0)).toHaveClass(/recolhido/)
  await page.getByRole('button', { name: 'Camadas' }).click()
  await expect(page.locator('.mapa-camadas b')).toContainText('18/05')
})

test('linha recolhida mostra paradas, horário, esforço e alertas', async ({ page }) => {
  await abrirApp(page)
  const l = linha(page, 1)
  await expect(l).toHaveAttribute('aria-label', /^Abrir 17\/05/)
  await expect(l).toContainText(/\d+ paradas/)
  await expect(l).toContainText('09:00')
  await expect(l.locator('.esf')).toHaveText(/leve|moderado|pesado/)
})

test('sem abas de dias no PC; "+ dia" no fim da pilha', async ({ page }) => {
  await abrirApp(page)
  await expect(page.locator('.days .seletor-dia')).toHaveCount(0)
  const ultimo = await dias(page).last().boundingBox()
  const mais = await page.locator('.days').getByRole('button', { name: 'Adicionar dia' }).boundingBox()
  expect(mais.y).toBeGreaterThan(ultimo.y)
})

test('"Todos os dias no mapa" não fecha o dia aberto; abrir outro dia desliga', async ({ page }) => {
  await abrirApp(page)
  const todos = page.locator('.mapa-todos')
  await expect(todos).toHaveAttribute('aria-pressed', 'false')
  await todos.click()
  await expect(todos).toHaveAttribute('aria-pressed', 'true')
  await expect(dias(page).nth(0)).toHaveClass(/\bon\b/)
  await expect.poll(() => page.locator('.leaflet-marker-pane .pin').evaluateAll(ps => new Set(ps.map(p => getComputedStyle(p).backgroundColor)).size)).toBeGreaterThan(1)
  await linha(page, 1).click()
  await expect(todos).toHaveAttribute('aria-pressed', 'false')
})

test('com Todos no mapa, o pino de outro dia abre a ficha sem trocar o dia', async ({ page }) => {
  await abrirApp(page)
  await page.locator('.mapa-todos').click()
  const cor1 = await dias(page).nth(1).locator('.dot').first().evaluate(e => getComputedStyle(e).backgroundColor)
  const idx = await page.locator('.leaflet-marker-pane .pin').evaluateAll((ps, c) => ps.findIndex(p => getComputedStyle(p).backgroundColor === c), cor1)
  expect(idx).toBeGreaterThanOrEqual(0)
  await page.locator('.leaflet-marker-pane .pin').nth(idx).click()
  await expect(page.locator('.ficha-painel')).toBeVisible()
  await expect(dias(page).nth(0)).toHaveClass(/\bon\b/)
  await expect(page.locator('.mapa-todos')).toHaveAttribute('aria-pressed', 'true')
})

test('"+ Adicionar a um dia" para outro dia não troca o dia aberto', async ({ page }) => {
  await abrirApp(page)
  const antes = await contagem(linha(page, 1))
  await page.locator('.item-local', { hasText: 'Times Square' }).getByRole('button', { name: 'Adicionar a um dia' }).click()
  await page.locator('.pickday', { hasText: '17/05' }).click()
  await expect(page.locator('.toast')).toContainText('17/05')
  await expect(dias(page).nth(0)).toHaveClass(/\bon\b/)
  expect(await contagem(linha(page, 1))).toBe(antes + 1)
})

test('teclado: Enter na linha abre o dia', async ({ page }) => {
  await abrirApp(page)
  await linha(page, 1).focus()
  await page.keyboard.press('Enter')
  await expect(dias(page).nth(1)).toHaveClass(/\bon\b/)
})

test('"Todos" vindo do celular: nenhum dia aberto e o mapa com todos', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await abrirApp(page)
  await page.locator('.seletor-dia button').first().click()
  await page.setViewportSize({ width: 1400, height: 900 })
  await expect(page.locator('.days .day.on')).toHaveCount(0)
  await expect(page.locator('.mapa-todos')).toHaveAttribute('aria-pressed', 'true')
  await linha(page, 3).click()
  await expect(dias(page).nth(3)).toHaveClass(/\bon\b/)
})

test('11 dias numa tela baixa: o dia aberto mantém altura mínima', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 768 })
  await abrirApp(page)
  for (let k = 0; k < 5; k++) await page.locator('.days').getByRole('button', { name: 'Adicionar dia' }).click()
  await expect(dias(page)).toHaveCount(11)
  await linha(page, 2).click()
  expect((await page.locator('.days .day.on').boundingBox()).height).toBeGreaterThanOrEqual(320)
})

// ---------- soltar numa linha recolhida ----------
test('soltar um local da lista na linha de outro dia: vai para o fim, o dia aberto não troca', async ({ page }) => {
  await abrirApp(page)
  await arrastar(page, page.locator('.item-local', { hasText: 'Top of the Rock' }), linha(page, 2))
  await expect(page.locator('.toast')).toContainText('Top of the Rock levado para o fim de 18/05')
  await expect(dias(page).nth(0)).toHaveClass(/\bon\b/)
  await linha(page, 2).click()
  await expect(dias(page).nth(2).locator('.stop').last()).toContainText('Top of the Rock')
})

test('soltar uma parada do dia aberto na linha de outro dia: sai daqui e vai para o fim de lá', async ({ page }) => {
  await abrirApp(page)
  const aberto = dias(page).nth(0)
  const n = await aberto.locator('.stop').count()
  const nome = (await aberto.locator('.stop .t').first().innerText()).split('\n')[0].trim()
  await arrastar(page, aberto.locator('.stop').first(), linha(page, 1))
  await expect(aberto.locator('.stop')).toHaveCount(n - 1)
  await expect(aberto).toHaveClass(/\bon\b/)
  await expect(page.locator('.toast')).toContainText(`${nome} levado para o fim de 17/05`)
  await linha(page, 1).click()
  await expect(dias(page).nth(1).locator('.stop').last()).toContainText(nome)
})

// ---------- "Ajustes do dia" ----------
test('Ajustes do dia começa fechado e abre; o tema fica no cabeçalho', async ({ page }) => {
  await abrirApp(page)
  const aberto = dias(page).nth(0)
  await expect(aberto.getByLabel('Saída do hotel')).toBeHidden()
  await expect(aberto.getByLabel('Tema do dia')).toBeVisible()
  await aberto.locator('summary', { hasText: 'Ajustes do dia' }).click()
  await expect(aberto.getByLabel('Saída do hotel')).toBeVisible()
  await expect(aberto.getByLabel('Data do dia')).toBeVisible()
  await expect(aberto.getByLabel('Observações do dia')).toBeVisible()
})

test('Ajustes aberto continua aberto ao trocar de dia', async ({ page }) => {
  await abrirApp(page)
  await dias(page).nth(0).locator('summary', { hasText: 'Ajustes do dia' }).click()
  await linha(page, 1).click()
  await expect(dias(page).nth(1).getByLabel('Saída do hotel')).toBeVisible()
})

test('observação preenchida aparece no resumo com Ajustes fechado', async ({ page }) => {
  await abrirApp(page)
  const aberto = dias(page).nth(0)
  const resumo = aberto.locator('details.ajustes > summary')
  await resumo.click()
  await aberto.getByLabel('Observações do dia').fill('')
  await resumo.click()
  await expect(resumo).toHaveText('Ajustes do dia')
  await resumo.click()
  await aberto.getByLabel('Observações do dia').fill('Chegada 07h30 (confirmar)\nimigração')
  await resumo.click()
  await expect(resumo).toContainText('Chegada 07h30 (confirmar)')
  await expect(resumo).not.toContainText('imigração')
})

// ---------- revisão final ----------
test('teclado: abrir o dia leva o foco para o dia aberto', async ({ page }) => {
  await abrirApp(page)
  await linha(page, 1).focus()
  await page.keyboard.press('Enter')
  await expect(dias(page).nth(1)).toHaveClass(/\bon\b/)
  expect(await page.evaluate(() => document.activeElement?.matches('.days .day.on'))).toBe(true)
})

test('arrastando sobre uma linha: ela diz que recebe ("solte para levar a 18/05")', async ({ page }) => {
  await abrirApp(page)
  const de = await page.locator('.item-local', { hasText: 'Top of the Rock' }).boundingBox()
  const para = await linha(page, 2).boundingBox()
  await page.mouse.move(de.x + de.width / 2, de.y + 14)
  await page.mouse.down()
  for (let k = 1; k <= 30; k++) {
    await page.mouse.move(de.x + de.width / 2 + (para.x + para.width / 2 - de.x - de.width / 2) * k / 30, de.y + 14 + (para.y + para.height / 2 - de.y - 14) * k / 30)
    await page.waitForTimeout(25)
  }
  await page.waitForTimeout(150)
  await expect(dias(page).nth(2).locator('.dl-solte')).toBeVisible()
  await expect(dias(page).nth(2).locator('.dl-solte')).toContainText('solte para levar a 18/05')
  await expect(dias(page).nth(3).locator('.dl-solte')).toBeHidden()
  await page.mouse.up()
})

test('soltar numa linha tem Desfazer: a parada volta ao lugar de onde saiu', async ({ page }) => {
  await abrirApp(page)
  const aberto = dias(page).nth(0)
  const nomes = await aberto.locator('.stop .t').allInnerTexts()
  const antes1 = await contagem(linha(page, 1))
  await arrastar(page, aberto.locator('.stop').nth(1), linha(page, 1))
  await expect(aberto.locator('.stop')).toHaveCount(nomes.length - 1)
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  await expect(aberto.locator('.stop')).toHaveCount(nomes.length)
  expect(await aberto.locator('.stop .t').allInnerTexts()).toEqual(nomes)
  expect(await contagem(linha(page, 1))).toBe(antes1)
})

test('soltar um local da lista numa linha tem Desfazer: o local sai daquele dia', async ({ page }) => {
  await abrirApp(page)
  const antes = await contagem(linha(page, 2))
  await arrastar(page, page.locator('.item-local', { hasText: 'Top of the Rock' }), linha(page, 2))
  await expect.poll(() => contagem(linha(page, 2))).toBe(antes + 1)
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  await expect.poll(() => contagem(linha(page, 2))).toBe(antes)
})

test('dia recolhido com observação mostra a pista (a primeira linha no título)', async ({ page }) => {
  const p = structuredClone(REFERENCIA)
  p.days[1].note = 'Reservar o jantar\nsegunda linha'
  p.days[2].note = ''
  await abrirApp(page, { plano: p })
  const nota = dias(page).nth(1).locator('.dl-nota')
  await expect(nota).toBeVisible()
  await expect(nota).toHaveAttribute('title', 'Reservar o jantar')
  await expect(dias(page).nth(2).locator('.dl-nota')).toHaveCount(0)
})

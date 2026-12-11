import { test, expect } from './fixtures.js'
import { abrirApp } from './helpers.js'

// Painel de indicadores do dia (#8)
const tile = (page, rotulo) => page.locator('.indicadores .ind-tile', { hasText: rotulo })
const secao = (page, titulo) => page.locator('.indicadores section', { hasText: titulo })

test('painel do dia no PC', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { detalhes: 'real' })
  await page.locator('.day').nth(1).getByRole('button', { name: 'Indicadores do dia' }).click()
  await expect(page.locator('.indicadores h3')).toHaveText('Indicadores · 17/05 seg')
  await expect(tile(page, 'Atrações').locator('.ind-val')).toHaveText('4')
  await expect(tile(page, 'Caminhada')).toContainText('estimado')
  await expect(tile(page, 'Custo familiar')).toContainText('configure o grupo')
  await expect(page.locator('.ind-tabela tr', { hasText: 'Visitas' })).toHaveCount(1)
  const pcts = (await page.locator('.ind-tabela .ind-pct').allInnerTexts()).map(t => parseInt(t, 10))
  expect(pcts.reduce((a, b) => a + b, 0)).toBe(100)
  await expect(page.locator('.ind-barra .ind-parte')).toHaveCount(pcts.length)
  const esforco = secao(page, 'Esforço físico')
  await expect(esforco).toContainText(/leve|moderado|pesado/)
  await expect(esforco).toContainText('Estimativa para planejar o dia, não avaliação médica.')
  await expect(esforco).toContainText('Atrações:')
  await expect(secao(page, 'Ambiente')).not.toContainText('indisponível')
  await page.locator('.indicadores').getByRole('button', { name: 'Fechar' }).click()
  await expect(page.locator('.indicadores')).toHaveCount(0)
})

test('sem detalhes: indisponível', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { detalhes: '404' })
  await page.locator('.day').nth(1).getByRole('button', { name: 'Indicadores do dia' }).click()
  await expect(secao(page, 'Ambiente')).toContainText('indisponível')
  await expect(tile(page, 'Reservas')).toContainText('indisponível')
})

test('dia vazio abre sem erro', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  const dia = page.locator('.day').nth(5)
  await dia.scrollIntoViewIfNeeded()
  await dia.getByRole('button', { name: 'Indicadores do dia' }).click()
  await expect(tile(page, 'Atrações').locator('.ind-val')).toHaveText('0')
  await expect(page.locator('.ind-barra .ind-parte')).toHaveCount(0)
})

test('celular: abre pelo topo da folha e pelo menu', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'celular')
  await abrirApp(page)
  await page.locator('.seletor-dia button').nth(2).click()
  // com alertas no dia, o selo de alertas ocupa o lugar do botão de indicadores (abrem o mesmo painel)
  const botao = page.locator('.folha-resumo .ind-abrir, .folha-resumo .selo-alertas').first()
  const b = await botao.boundingBox()
  expect(b.width >= 43.5 && b.height >= 43.5, `abrir ${b.width}x${b.height}`).toBe(true)
  await botao.click()
  await expect(page.locator('.indicadores h3')).toHaveText('Indicadores · 17/05 seg')
  const pequenos = await page.locator('.indicadores').evaluate(el => [...el.querySelectorAll('*')]
    .filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
    .filter(e => parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.className + ' ' + e.textContent.trim().slice(0, 20)))
  expect(pequenos, 'textos < 12px').toEqual([])
  const fechar = page.locator('.indicadores').getByRole('button', { name: 'Fechar' })
  const f = await fechar.boundingBox()
  expect(f.width >= 43.5 && f.height >= 43.5, `fechar ${f.width}x${f.height}`).toBe(true)
  await fechar.click()
  await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
  await page.locator('.menu-lista').getByRole('button', { name: 'Indicadores do dia' }).click()
  await expect(page.locator('.indicadores')).toBeVisible()
})

test('barra proporcional ao tempo e total coerente com o nível', async ({ page, isMobile }) => {
  await abrirApp(page, { detalhes: 'real' })
  if (isMobile) { await page.locator('.seletor-dia button').nth(2).click(); await page.locator('.folha-resumo .ind-abrir, .folha-resumo .selo-alertas').first().click() }
  else await page.locator('.day').nth(1).getByRole('button', { name: 'Indicadores do dia' }).click()
  const partes = await page.locator('.ind-barra .ind-parte').evaluateAll(ps => ps.map(p => p.getBoundingClientRect().width))
  const barra = (await page.locator('.ind-barra').boundingBox()).width - 2 * (partes.length - 1)
  const pcts = (await page.locator('.ind-tabela .ind-pct').allInnerTexts()).map(t => parseInt(t, 10))
  partes.forEach((w, i) => expect(Math.abs((w / barra) * 100 - pcts[i]), `parte ${i}`).toBeLessThan(1.6))
  // o total impresso não pode contradizer o nível (17/05: 5,04 pontos → moderado)
  const esforco = page.locator('.indicadores section', { hasText: 'Esforço físico' })
  const nivel = (await esforco.locator('.esf').innerText()).trim().toLowerCase()
  const total = Number((await esforco.innerText()).match(/Total: ([\d,]+) ponto/)[1].replace(',', '.'))
  expect(nivel === 'leve' ? total <= 5 : nivel === 'moderado' ? total > 5 && total <= 9 : total > 9, `${total} ${nivel}`).toBe(true)
  await expect(esforco).not.toContainText(/\b1 pontos|\b1 locais/)
  await expect(page.locator('.indicadores section', { hasText: 'Ambiente' })).not.toContainText(/\b1 (internos|externos|mistos)/)
  await expect(esforco).not.toContainText('em 0')
})

test('botões de abrir sem atrapalhar o cabeçalho', async ({ page, isMobile }) => {
  await abrirApp(page)
  if (isMobile) {
    await page.locator('.seletor-dia button').nth(2).click()
    const resumo = await page.locator('.folha-resumo').boundingBox()
    expect(resumo.height, 'linha de resumo da folha').toBeLessThan(32)
  } else {
    const b = await page.locator('.day').nth(1).getByRole('button', { name: 'Indicadores do dia' }).boundingBox()
    expect(b.width >= 24 && b.height >= 24, `${b.width}x${b.height}`).toBe(true)
  }
})

import { test, expect } from './fixtures.js'
import { abrirApp } from './helpers.js'

// Card resumido da lista (#19): linha dos detalhes turísticos. Dados FICTÍCIOS.
const env = valor => ({ valor, status: 'estimado', fonte: 'x', referencia: '2026-12' })
const DETALHES = { schema: 'nyc2027-locais-detalhes', versao: 1, gerado_em: '2026-12-15', fontes: {}, locais: {
  'NYC-01-03': { categoria: 'observatorio', verificado_em: '2026-12-10', duracao_min: env({ minima: 60, recomendada: 90, maxima: 120 }),
    precos: env({ tipo: 'a_partir_de', moeda: 'USD', adulto: 42 }), reserva: env({ tipo: 'recomendada' }) },
  'NYC-01-12': { categoria: 'teatro', verificado_em: '2026-12-10', reserva: env({ tipo: 'obrigatoria' }) },
} }
const card = (page, nome) => page.locator('.item-local', { hasText: nome })

test('card mostra a linha dos detalhes só com o que se sabe; reserva obrigatória em destaque', async ({ page, isMobile }) => {
  await abrirApp(page, { detalhes: DETALHES })
  if (isMobile) await page.locator('.tabbar button', { hasText: 'Locais' }).tap()
  await expect(card(page, 'Top of the Rock').locator('.il-resumo')).toHaveText('Observatório · 1h30 · a partir de US$ 42 · reserva recomendada')
  await expect(card(page, 'Broadway – Aladdin').locator('.il-resumo .il-destaque')).toHaveText('reserva obrigatória')
  await expect(card(page, 'Times Square').locator('.il-resumo')).toHaveCount(0) // sem detalhes desse local
})

test('sem os detalhes turísticos, o card fica como antes', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  await abrirApp(page, { detalhes: '404' })
  await expect(page.locator('.item-local').first()).toBeVisible()
  await expect(page.locator('.item-local .il-resumo')).toHaveCount(0)
})

test('celular: a linha do card com pelo menos 12 px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'só celular')
  await abrirApp(page, { detalhes: DETALHES })
  await page.locator('.tabbar button', { hasText: 'Locais' }).tap()
  const linha = card(page, 'Top of the Rock').locator('.il-resumo')
  await expect(linha).toBeVisible()
  expect(await linha.evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(12)
})

test('leitor de tela lê as partes separadas, e a linha completa fica no title', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  await abrirApp(page, { detalhes: DETALHES })
  const linha = card(page, 'Top of the Rock').locator('.il-resumo')
  await expect(linha).toHaveAttribute('title', 'Observatório · 1h30 · a partir de US$ 42 · reserva recomendada')
  const lido = await linha.evaluate(e => [...e.childNodes].filter(n => !(n.nodeType === 1 && n.getAttribute('aria-hidden'))).map(n => n.textContent).join('').replace(/\s+/g, ' ').trim())
  expect(lido).toBe('Observatório 1h30 a partir de US$ 42 reserva recomendada')
})

test('celular: linha com "reserva obrigatória" quebra em vez de cortar o destaque', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'só celular')
  await abrirApp(page, { detalhes: DETALHES })
  await page.locator('.tabbar button', { hasText: 'Locais' }).tap()
  const linha = card(page, 'Broadway – Aladdin').locator('.il-resumo')
  expect(await linha.evaluate(e => getComputedStyle(e).whiteSpace)).toBe('normal')
})

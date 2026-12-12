import { test, expect } from './fixtures.js'
import { abrirApp } from './helpers.js'
import fs from 'node:fs'

// Ficha do local (#20). Dados FICTÍCIOS.
const env = valor => ({ valor, status: 'estimado', fonte: 'x', referencia: '2026-12' })
const DETALHES = { schema: 'nyc2027-locais-detalhes', versao: 1, gerado_em: '2026-12-15', fontes: {}, locais: {
  'NYC-01-03': { categoria: 'observatorio', verificado_em: '2026-12-10',
    endereco: { valor: '50 West 50th Street, New York, NY 10112', status: 'confirmado', fonte: 'x' },
    horarios: env({ resumo: 'Diariamente 8h–0h.' }), duracao_min: env({ minima: 60, recomendada: 90, maxima: 120 }),
    precos: env({ tipo: 'a_partir_de', moeda: 'USD', adulto: 42 }), reserva: env({ tipo: 'recomendada' }) },
} }
async function abrirFichaTop(page, isMobile) {
  if (isMobile) await page.locator('.tabbar button', { hasText: 'Locais' }).tap()
  await page.locator('.item-local', { hasText: 'Top of the Rock' }).locator('.il-nome').click()
  await expect(page.locator('.ficha:visible .ficha-nome')).toHaveText('Top of the Rock')
}

test('Copiar leva nome, endereço, horário e link do mapa para a área de transferência', async ({ page, context, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await abrirApp(page, { detalhes: DETALHES })
  await abrirFichaTop(page, false)
  await expect(page.locator('.ficha:visible .ficha-grade')).toBeVisible() // detalhes carregados
  await page.locator('.ficha:visible').getByRole('button', { name: 'Copiar' }).click()
  await expect(page.locator('.toast')).toContainText('Copiado')
  const texto = await page.evaluate(() => navigator.clipboard.readText())
  expect(texto).toContain('Top of the Rock\n50 West 50th Street, New York, NY 10112\nHorário: Diariamente 8h–0h.\nMapa: https://www.google.com/maps/')
})

test('resumo de relance no alto dos detalhes, com "a verificar" no que não se sabe', async ({ page, isMobile }) => {
  await abrirApp(page, { detalhes: DETALHES })
  await abrirFichaTop(page, isMobile)
  const grade = page.locator('.ficha:visible .ficha-grade')
  await expect(grade).toContainText('Duração sugerida')
  await expect(grade).toContainText('1h–2h')
  await expect(grade).toContainText('A partir de US$ 42')
  await expect(grade.locator('.fg-item', { hasText: 'Acessibilidade' })).toContainText('a verificar')
})

test('Perto daqui lista 5 locais próximos e tocar abre a ficha deles', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  await abrirApp(page)
  await abrirFichaTop(page, false)
  const perto = page.locator('.ficha:visible .ficha-perto li')
  await expect(perto).toHaveCount(5)
  const nome = (await perto.first().locator('b').textContent()).trim()
  await perto.first().locator('button').click()
  await expect(page.locator('.ficha:visible .ficha-nome')).toHaveText(nome)
})

test('celular: botões da ficha e de Perto daqui com 44 px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'só celular')
  await abrirApp(page)
  await abrirFichaTop(page, true)
  for (const b of await page.locator('.ficha:visible .ficha-acoes button, .ficha:visible .ficha-perto button').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44)
})

// ---------- fotos ----------
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
const galeria = page => page.getByRole('dialog', { name: 'Top of the Rock' })

test('galeria: autor e licença; "Foto não é deste local" esconde, guarda no plano e o Desfazer devolve', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  await abrirApp(page, { wiki: 'fixture' })
  await abrirFichaTop(page, false)
  await page.locator('.ficha:visible').getByRole('button', { name: 'Fotos' }).click()
  await galeria(page).locator('.phgrid img').nth(1).click() // a 1ª é a da Wikipédia (sem licença nos dados); as da Commons têm
  await expect(galeria(page).locator('.phcap')).toContainText('CC BY-SA 4.0')
  const total = await galeria(page).locator('.phgrid img').count()
  await galeria(page).getByRole('button', { name: 'Foto não é deste local' }).click()
  await expect(galeria(page).locator('.phgrid img')).toHaveCount(total - 1)
  expect((await planoSalvo(page)).fotosOcultas['NYC-01-03']).toHaveLength(1)
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  await expect(galeria(page).locator('.phgrid img')).toHaveCount(total)
})

test('capa escolhida guarda o crédito, a ficha mostra "foto: autor · licença", e dá para voltar à automática', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  await abrirApp(page, { wiki: 'fixture' })
  await abrirFichaTop(page, false)
  await page.locator('.ficha:visible').getByRole('button', { name: 'Fotos' }).click()
  await galeria(page).locator('.phgrid img').nth(1).click()
  await galeria(page).getByRole('button', { name: 'Usar como capa' }).click()
  expect((await planoSalvo(page)).covers['NYC-01-03']).toMatchObject({ licenca: 'CC BY-SA 4.0' })
  await galeria(page).getByRole('button', { name: 'Fechar' }).click()
  await expect(page.locator('.ficha:visible .capa-credito')).toContainText('CC BY-SA 4.0')
  await page.locator('.ficha:visible').getByRole('button', { name: 'Fotos' }).click()
  await galeria(page).getByRole('button', { name: 'Voltar à capa automática' }).click()
  expect((await planoSalvo(page)).covers['NYC-01-03']).toBeUndefined()
})

test('capa escolhida que não carrega cai na automática, sem travar a ficha', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  const p = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
  p.covers = { 'NYC-01-03': { big: 'https://upload.wikimedia.org/falha/960px-Falha.jpg', thumb: 'https://upload.wikimedia.org/falha/250px-Falha.jpg' } }
  await abrirApp(page, { wiki: 'fixture', plano: p })
  await page.route(/Falha\.jpg/, r => r.abort())
  await abrirFichaTop(page, false)
  await expect(page.locator('.ficha:visible .capa-hero img.capa')).toHaveAttribute('src', /^(?!.*Falha).+/)
  await expect(page.locator('.ficha:visible').getByRole('button', { name: 'Copiar' })).toBeVisible()
})

// ---------- revisão final do #20 ----------
test('o crédito da foto não cobre o contador "N fotos", e Copiar fica na linha dos outros botões', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  await abrirApp(page, { wiki: 'fixture' })
  await abrirFichaTop(page, false)
  const contador = page.locator('.ficha:visible .contador-fotos'), credito = page.locator('.ficha:visible .capa-credito')
  await expect(contador).toBeVisible()
  await expect(credito).toBeVisible()
  const a = await contador.boundingBox(), b = await credito.boundingBox()
  expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true)
  const fotos = await page.locator('.ficha:visible .ficha-acoes').getByRole('button', { name: 'Fotos' }).boundingBox()
  const copiar = await page.locator('.ficha:visible .ficha-acoes').getByRole('button', { name: 'Copiar' }).boundingBox()
  expect(Math.abs(fotos.y - copiar.y)).toBeLessThan(2)
})

test('sem acesso à Wikimedia, a ficha abre inteira: resumo, Copiar e Perto daqui', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  await abrirApp(page, { detalhes: DETALHES })
  await page.route(/wikimedia\.org|wikipedia\.org/, r => r.abort())
  await abrirFichaTop(page, false)
  await expect(page.locator('.ficha:visible .ficha-grade')).toBeVisible()
  await expect(page.locator('.ficha:visible .ficha-perto li')).toHaveCount(5)
  await expect(page.locator('.ficha:visible').getByRole('button', { name: 'Copiar' })).toBeVisible()
})

test('esconder a foto da capa troca a capa; a contagem desconta as escondidas; "Reexibir" devolve', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  await abrirApp(page, { wiki: 'fixture' })
  await abrirFichaTop(page, false)
  const hero = page.locator('.ficha:visible .capa-hero img.capa')
  await expect(hero).toHaveAttribute('src', /.+/)
  const antes = await hero.getAttribute('src')
  const contador = page.locator('.ficha:visible .contador-fotos')
  const n0 = Number((await contador.textContent()).match(/\d+/)[0])
  await page.locator('.ficha:visible').getByRole('button', { name: 'Fotos' }).click()
  // a foto da galeria que é a capa automática (mesmo arquivo, qualquer largura)
  const arquivo = decodeURIComponent(antes.split('?')[0].split('/').pop()).replace(/^\d+px-/, '')
  const thumbs = galeria(page).locator('.phgrid img')
  const srcs = await thumbs.evaluateAll(els => els.map(e => e.getAttribute('src')))
  const k = srcs.findIndex(s => decodeURIComponent(s.split('?')[0].split('/').pop()).replace(/^\d+px-/, '') === arquivo)
  expect(k).toBeGreaterThanOrEqual(0)
  await thumbs.nth(k).click()
  await galeria(page).getByRole('button', { name: 'Foto não é deste local' }).click()
  await galeria(page).getByRole('button', { name: 'Fechar' }).click()
  await expect(hero).not.toHaveAttribute('src', antes)
  await expect(contador).toContainText(String(n0 - 1))
  await page.locator('.ficha:visible').getByRole('button', { name: 'Fotos' }).click()
  await galeria(page).getByRole('button', { name: /Reexibir fotos escondidas \(1\)/ }).click()
  await expect(galeria(page).locator('.phgrid img')).toHaveCount(n0)
  expect((await planoSalvo(page)).fotosOcultas).toBeUndefined()
})

import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

// Comparação detalhada na importação (#15). Dados FICTÍCIOS.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const ler = (page, k) => page.evaluate(c => JSON.parse(localStorage.getItem(c)), k)
const lerTexto = (page, k) => page.evaluate(c => localStorage.getItem(c), k)
async function gravarChaves(page, chaves) {
  await page.evaluate(c => { for (const [k, v] of Object.entries(c)) v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v) }, chaves)
  await page.reload()
  await page.waitForSelector('.app')
}
async function escolherArquivo(page, testInfo, conteudo, nome = 'plano.json') {
  const arquivo = testInfo.outputPath(nome)
  fs.writeFileSync(arquivo, JSON.stringify(conteudo))
  if (!(await page.locator('.modal').isVisible())) await page.getByRole('button', { name: 'Importar' }).click()
  await page.setInputFiles('.modal input[type=file]', arquivo)
  await expect(page.locator('.modal textarea')).not.toHaveValue('')
}
const importar = page => page.locator('.modal').getByRole('button', { name: 'Importar' }).click()
// contraste do texto com o fundo branco da janela (WCAG)
const contraste = (page, sel) => page.locator(sel).first().evaluate(e => {
  const lum = c => { const [r, g, b] = c.match(/\d+/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
  return 1.05 / (lum(getComputedStyle(e).color) + 0.05)
})

test.use({ timezoneId: 'America/Sao_Paulo' })
const soPC = isMobile => test.skip(isMobile, 'importação coberta no PC')

test('importar grava a última importação; Desfazer devolve as datas e reimportar não acusa "mais antigo"', async ({ page, isMobile }, testInfo) => {
  soPC(isMobile)
  page.on('dialog', d => d.accept())
  await abrirApp(page)
  await gravarChaves(page, { 'nyc2027-editado-v1': '2026-12-10T10:00:00.000Z', 'nyc2027-importado-v1': null })
  const arquivo = { ...structuredClone(REFERENCIA), exported: '2026-12-11T23:58:00.000Z' }
  await escolherArquivo(page, testInfo, arquivo)
  await expect(page.locator('.aviso-antigo')).toHaveCount(0)
  await importar(page)
  await expect.poll(() => ler(page, 'nyc2027-importado-v1')).toMatchObject({ arquivo: '2026-12-11T23:58:00.000Z' })
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  await expect.poll(() => ler(page, 'nyc2027-importado-v1')).toBeNull()
  await expect.poll(() => lerTexto(page, 'nyc2027-editado-v1')).toBe('2026-12-10T10:00:00.000Z')
  await escolherArquivo(page, testInfo, arquivo, 'de-novo.json')
  await expect(page.locator('.modal textarea')).not.toHaveValue('')
  await expect(page.locator('.aviso-antigo')).toHaveCount(0)
})

// plano deste aparelho já editado (não é mais a proposta inicial): a observação do 1º dia
const editado = () => { const p = structuredClone(REFERENCIA); p.days[0].note = 'combinado com a família'; return p }
const dif = page => page.locator('.modal .import-dif')
const secao = (page, rotulo) => dif(page).locator('.dif-secao', { has: page.locator('summary', { hasText: rotulo }) })

test('importar arquivo com mudanças mostra as seções, os textos e as perdas marcadas', async ({ page, isMobile }, testInfo) => {
  soPC(isMobile)
  await abrirApp(page, { plano: editado() })
  const arq = editado()
  arq.days[1].stops.splice(2, 1) // FAO Schwarz sai
  arq.days[1].stops.find(s => s.id === 'NYC-01-03').dur = 90
  await escolherArquivo(page, testInfo, arq)
  await expect(secao(page, 'Paradas').locator('summary')).toContainText('Paradas (2)')
  const perda = secao(page, 'Paradas').locator('li.dif-perda')
  await expect(perda).toHaveCount(1)
  await expect(perda).toContainText('17/05: − FAO Schwarz')
  await expect(perda).toContainText('só neste aparelho')
  await expect(secao(page, 'Paradas')).toContainText('Top of the Rock (17/05): duração 75 → 90 min')
  await expect(secao(page, 'Paradas')).toHaveAttribute('open', '')
})

test('arquivo mais novo sem coisas deste aparelho: aviso com o que falta por tipo', async ({ page, isMobile }, testInfo) => {
  soPC(isMobile)
  await abrirApp(page, { plano: editado() })
  await gravarChaves(page, { 'nyc2027-editado-v1': '2026-12-10T15:00:00.000Z' })
  const arq = { ...editado(), exported: '2026-12-12T15:00:00.000Z' }
  arq.days[1].stops.splice(2, 1)
  await escolherArquivo(page, testInfo, arq)
  await expect(page.locator('.modal .aviso-novo')).toContainText('O arquivo é mais novo, mas não tem coisas deste aparelho: 1 parada')
  await expect(page.locator('.modal .aviso-antigo')).toHaveCount(0)
})

test('datas: alterado em, última importação e arquivo exportado em; arquivo sem exported diz "sem data de exportação"', async ({ page, isMobile }, testInfo) => {
  soPC(isMobile)
  await abrirApp(page, { plano: editado() })
  await gravarChaves(page, { 'nyc2027-editado-v1': '2026-12-10T15:00:00.000Z',
    'nyc2027-importado-v1': JSON.stringify({ em: '2026-12-11T15:05:00.000Z', arquivo: '2026-12-11T14:58:00.000Z' }) })
  await escolherArquivo(page, testInfo, { ...editado(), exported: '2026-12-12T15:00:00.000Z' })
  const datas = page.locator('.modal .import-datas')
  await expect(datas).toContainText('Este aparelho: alterado em 10/12 12:00 · última importação 11/12 12:05 (arquivo de 11/12 11:58)')
  await expect(datas).toContainText('Arquivo: exportado em 12/12 12:00')
  expect(await contraste(page, '.modal .import-datas p')).toBeGreaterThanOrEqual(4.5)
  await escolherArquivo(page, testInfo, editado(), 'sem-data.json')
  await expect(datas).toContainText('Arquivo: sem data de exportação')
  await expect(page.locator('.modal .aviso-novo, .modal .aviso-antigo')).toHaveCount(0)
})

test('mesmo plano: "O roteiro e as avaliações do arquivo são iguais aos deste aparelho."', async ({ page, isMobile }, testInfo) => {
  soPC(isMobile)
  await abrirApp(page, { plano: editado() })
  await escolherArquivo(page, testInfo, editado())
  await expect(dif(page)).toContainText('O roteiro e as avaliações do arquivo são iguais aos deste aparelho.')
  await expect(dif(page).locator('.dif-secao')).toHaveCount(0)
})

test('mais de 30 linhas: perdas primeiro e "e mais N"', async ({ page, isMobile }, testInfo) => {
  soPC(isMobile)
  const atual = { ...editado(), curadoria: { 'NYC-01-01': { c: 'talvez' } } }
  await abrirApp(page, { plano: atual })
  const CAT = JSON.parse(fs.readFileSync(new URL('../../src/data/locais.json', import.meta.url), 'utf8')).items
  const arq = { ...editado(), curadoria: Object.fromEntries(CAT.slice(10, 45).map(i => [i.id, { c: 'quero' }])) }
  await escolherArquivo(page, testInfo, arq)
  const av = secao(page, 'Avaliações')
  await expect(av.locator('summary')).toContainText('Avaliações (36)')
  await expect(av.locator('li')).toHaveCount(30)
  await expect(av.locator('li').first()).toHaveClass(/dif-perda/)
  await expect(av.locator('.dif-resto')).toHaveText('e mais 6')
  expect(await contraste(page, '.modal .dif-resto')).toBeGreaterThanOrEqual(4.5)
  await expect(av.locator('summary svg')).toHaveCount(1) // sinal de que a seção abre e fecha
})

test('celular: textos ≥ 12 px e resumos das seções com 44 px', async ({ page, isMobile }, testInfo) => {
  test.skip(!isMobile, 'só celular')
  await abrirApp(page, { plano: editado() })
  await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
  await page.getByRole('button', { name: 'Importar' }).click()
  const arq = editado()
  arq.days[1].stops.splice(2, 1)
  const arquivo = testInfo.outputPath('cel.json')
  fs.writeFileSync(arquivo, JSON.stringify(arq))
  await page.setInputFiles('.modal input[type=file]', arquivo)
  await expect(dif(page).locator('.dif-secao').first()).toBeVisible()
  for (const s of await dif(page).locator('summary').all()) expect((await s.boundingBox()).height).toBeGreaterThanOrEqual(44)
  const fontes = await page.evaluate(() => [...document.querySelectorAll('.modal .import-dif *, .modal .import-datas')].filter(e => e.offsetParent).map(e => parseFloat(getComputedStyle(e).fontSize)))
  expect(Math.min(...fontes)).toBeGreaterThanOrEqual(12)
})

test('Versões mostra a última alteração e a última importação', async ({ page, isMobile }) => {
  soPC(isMobile)
  await abrirApp(page, { plano: editado() })
  await gravarChaves(page, { 'nyc2027-editado-v1': '2026-12-10T15:00:00.000Z',
    'nyc2027-importado-v1': JSON.stringify({ em: '2026-12-11T15:05:00.000Z', arquivo: '2026-12-11T14:58:00.000Z' }) })
  await page.getByRole('button', { name: 'Versões' }).click()
  await expect(page.getByRole('dialog', { name: 'Versões', exact: true })).toContainText('Este aparelho: alterado em 10/12 12:00 · última importação 11/12 12:05 (arquivo de 11/12 11:58)')
})

test('exported numérico (JSON feito à mão): sem data de exportação e sem aviso de mais antigo/mais novo', async ({ page, isMobile }, testInfo) => {
  soPC(isMobile)
  await abrirApp(page, { plano: editado() })
  await gravarChaves(page, { 'nyc2027-editado-v1': '2026-12-10T15:00:00.000Z' })
  await escolherArquivo(page, testInfo, { ...editado(), exported: 2026 })
  await expect(page.locator('.modal .import-datas')).toContainText('Arquivo: sem data de exportação')
  await expect(page.locator('.modal .aviso-novo, .modal .aviso-antigo')).toHaveCount(0)
})

test('Desfazer devolve a importação anterior (não só a ausência dela)', async ({ page, isMobile }, testInfo) => {
  soPC(isMobile)
  page.on('dialog', d => d.accept())
  await abrirApp(page, { plano: editado() })
  const anterior = { em: '2026-12-11T15:05:00.000Z', arquivo: '2026-12-11T14:58:00.000Z' }
  await gravarChaves(page, { 'nyc2027-editado-v1': '2026-12-11T15:05:00.000Z', 'nyc2027-importado-v1': JSON.stringify(anterior) })
  await escolherArquivo(page, testInfo, { ...editado(), exported: '2026-12-12T15:00:00.000Z' })
  await importar(page)
  await expect.poll(() => ler(page, 'nyc2027-importado-v1')).toMatchObject({ arquivo: '2026-12-12T15:00:00.000Z' })
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  await expect.poll(() => ler(page, 'nyc2027-importado-v1')).toEqual(anterior)
})

test('evento tirado nesta sessão: importar o próprio arquivo exportado não acusa perda', async ({ page, isMobile }, testInfo) => {
  soPC(isMobile)
  const p = { ...editado(), eventos: [{ uid: 'e1', nome: 'Festival Fictício', inicio: '2027-05-17', status: 'previsao' }] }
  await abrirApp(page, { plano: p })
  await page.locator('header').getByRole('button', { name: 'Eventos' }).click()
  const lista = page.locator('.eventos-viagem .eventos-lista li', { hasText: 'Festival Fictício' })
  await lista.getByRole('button', { name: 'Incluir no dia: Festival Fictício' }).click()
  await lista.getByRole('button', { name: 'Tirar Festival Fictício' }).click()
  await page.locator('.eventos-viagem').getByRole('button', { name: 'Fechar' }).click()
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar' }).click()])
  const exportado = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
  await escolherArquivo(page, testInfo, exportado)
  await expect(page.locator('.modal li.dif-perda')).toHaveCount(0)
})

import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

const CURADORIA = { 'NYC-01-01': { c: 'quero' }, 'NYC-01-02': { c: 'talvez' } }

// mexe direto no localStorage (plano salvo e chaves auxiliares) e recarrega
async function gravar(page, { curadoria, editado } = {}) {
  await page.evaluate(({ c, e }) => {
    if (c) {
      const p = JSON.parse(localStorage.getItem('nyc2027-plan-v1'))
      localStorage.setItem('nyc2027-plan-v1', JSON.stringify({ ...p, curadoria: c }))
    }
    if (e) localStorage.setItem('nyc2027-editado-v1', e)
  }, { c: curadoria, e: editado })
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
const linha = (page, rotulo) => page.locator('table.comparacao tr').filter({ has: page.locator('td', { hasText: new RegExp('^' + rotulo) }) })
const importar = page => page.locator('.modal').getByRole('button', { name: 'Importar' }).click()
const desfazer = page => page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()

test('importar mostra a comparação e avisa a perda de avaliações', async ({ page, isMobile }, testInfo) => {
  test.skip(isMobile, 'importação coberta no PC')
  await abrirApp(page)
  await gravar(page, { curadoria: CURADORIA })
  // plano já editado (deixa de ser a proposta inicial): perder paradas passa a contar
  await page.locator('.day').first().locator('.stop').first().getByRole('button', { name: 'Tirar do dia' }).click()
  await escolherArquivo(page, testInfo, { version: 1, days: [], exported: '2026-12-01T10:00:00Z' })
  await expect(linha(page, 'Avaliações').locator('td').nth(1)).toHaveText('2')
  await expect(linha(page, 'Avaliações').locator('td').nth(2)).toContainText('0')
  await expect(linha(page, 'Avaliações')).toHaveClass(/perde/)
  await expect(linha(page, 'Paradas')).toHaveClass(/perde/)
  await page.locator('.modal').getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.locator('.selo-cur')).toHaveCount(2)
})

test('arquivo mais antigo que a última alteração avisa', async ({ page, isMobile }, testInfo) => {
  test.skip(isMobile, 'importação coberta no PC')
  await abrirApp(page)
  await gravar(page, { editado: '2026-12-09T12:00:00.000Z' })
  await escolherArquivo(page, testInfo, { version: 1, days: [], exported: '2026-12-01T10:00:00Z' }, 'antigo.json')
  await expect(page.locator('.aviso-antigo')).toContainText('09/12')
  // ícone de traço (Lucide), nunca símbolo/emoji de texto
  await expect(page.locator('.aviso-antigo svg')).toHaveCount(1)
  await expect(page.locator('.modal')).not.toContainText('⚠')
  await escolherArquivo(page, testInfo, { version: 1, days: [], exported: '2026-12-10T10:00:00Z' }, 'novo.json')
  await expect(page.locator('.aviso-antigo')).toHaveCount(0)
})

test('Desfazer depois de importar devolve o plano e a curadoria', async ({ page, isMobile }, testInfo) => {
  test.skip(isMobile, 'importação coberta no PC')
  await abrirApp(page)
  await gravar(page, { curadoria: CURADORIA })
  await escolherArquivo(page, testInfo, { version: 1, days: [] })
  await importar(page)
  await expect(page.locator('.stop')).toHaveCount(0)
  await desfazer(page)
  await expect(page.locator('.selo-cur')).toHaveCount(2)
  expect(await page.locator('.stop').count()).toBeGreaterThan(0)
})

test('Limpar e Proposta inicial têm Desfazer', async ({ page, isMobile }) => {
  test.skip(isMobile, 'botões do cabeçalho do PC')
  page.on('dialog', d => d.accept())
  await abrirApp(page)
  const n0 = await page.locator('.stop').count()
  await page.getByRole('button', { name: 'Limpar' }).click()
  await expect(page.locator('.stop')).toHaveCount(0)
  await desfazer(page)
  await expect(page.locator('.stop')).toHaveCount(n0)
  await page.locator('.day').first().locator('.stop').first().getByRole('button', { name: 'Tirar do dia' }).click()
  await expect(page.locator('.stop')).toHaveCount(n0 - 1)
  await page.getByRole('button', { name: 'Proposta inicial' }).click()
  await expect(page.locator('.stop')).not.toHaveCount(n0 - 1)
  await desfazer(page)
  await expect(page.locator('.stop')).toHaveCount(n0 - 1)
})

test('JSON inválido não muda nada nem cria cópia', async ({ page, isMobile }) => {
  test.skip(isMobile, 'importação coberta no PC')
  page.on('dialog', d => d.accept())
  await abrirApp(page)
  const n0 = await page.locator('.stop').count()
  await page.getByRole('button', { name: 'Importar' }).click()
  await page.locator('.modal textarea').fill('{"x":')
  await importar(page)
  await expect(page.locator('.stop')).toHaveCount(n0)
  expect(await page.evaluate(() => localStorage.getItem('nyc2027-versoes-v1'))).toBeNull()
})

test('sem espaço: pergunta e Cancelar não importa', async ({ page, isMobile }, testInfo) => {
  test.skip(isMobile, 'importação coberta no PC')
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (k === 'nyc2027-versoes-v1') throw new DOMException('cheio', 'QuotaExceededError')
      return original.call(this, k, v)
    }
  })
  const mensagens = []
  page.on('dialog', d => { mensagens.push(d.message()); d.dismiss() })
  await abrirApp(page)
  const n0 = await page.locator('.stop').count()
  await escolherArquivo(page, testInfo, { version: 1, days: [] })
  await importar(page)
  await expect.poll(() => mensagens.some(m => m.includes('Não consegui guardar uma cópia'))).toBe(true)
  await expect(page.locator('.stop')).toHaveCount(n0)
  await expect(page.locator('.modal')).toBeVisible()
})

async function abrirVersoes(page, isMobile) {
  if (isMobile) {
    await page.getByRole('button', { name: 'Mais ações' }).click()
    await page.getByRole('menu').getByRole('button', { name: 'Versões anteriores' }).click()
  } else {
    await page.getByRole('button', { name: 'Versões', exact: true }).click()
  }
  return page.locator('.modal .versoes')
}
async function limpar(page, isMobile) {
  if (isMobile) {
    await page.getByRole('button', { name: 'Mais ações' }).click()
    await page.getByRole('menu').getByRole('button', { name: 'Limpar' }).click()
  } else {
    await page.getByRole('button', { name: 'Limpar' }).click()
  }
}
const primeiraParada = page => page.locator('.day:visible').first().locator('.stop .t').first()

test('restaurar uma versão anterior', async ({ page, isMobile }) => {
  page.on('dialog', d => d.accept())
  await abrirApp(page)
  const nome = await primeiraParada(page).innerText()
  const total = await page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')).days.reduce((n, d) => n + d.stops.length, 0))
  await limpar(page, isMobile)
  await expect(page.locator('.day:visible .stop')).toHaveCount(0)
  let lista = await abrirVersoes(page, isMobile)
  await expect(lista.locator('li.versao')).toHaveCount(1)
  await expect(lista.locator('.versoes-ajuda')).toHaveText('1 cópia, guardada só neste aparelho.')
  await expect(lista.locator('li.versao').first()).toContainText('antes de limpar')
  await expect(lista.locator('li.versao').first()).toContainText(`${total} paradas`)
  await lista.locator('li.versao').first().getByRole('button', { name: 'Restaurar' }).click()
  await expect(primeiraParada(page)).toHaveText(nome)
  lista = await abrirVersoes(page, isMobile)
  await expect(lista.locator('li.versao')).toHaveCount(2)
  await expect(lista.locator('li.versao').first()).toContainText('antes de restaurar')
})

test('sem cópias mostra a explicação', async ({ page, isMobile }) => {
  await abrirApp(page)
  const lista = await abrirVersoes(page, isMobile)
  await expect(lista).toContainText('Nenhuma cópia ainda. Elas são criadas antes de importar, usar a proposta inicial, limpar ou restaurar.')
})

// ---------- correções da revisão ----------
test('JSON no formato errado (days com null) mostra o alerta e não cria cópia', async ({ page, isMobile }) => {
  test.skip(isMobile, 'importação coberta no PC')
  const mensagens = []
  page.on('dialog', d => { mensagens.push(d.message()); d.accept() })
  await abrirApp(page)
  await page.getByRole('button', { name: 'Importar' }).click()
  await page.locator('.modal textarea').fill('{"days":[null]}')
  await expect(page.locator('.modal')).toBeVisible()
  await importar(page)
  await expect.poll(() => mensagens.some(m => m.includes('JSON inválido'))).toBe(true)
  await expect(page.locator('.modal')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('nyc2027-versoes-v1'))).toBeNull()
})

test('primeira importação sobre a proposta intacta não acusa perda de paradas', async ({ page, isMobile }, testInfo) => {
  test.skip(isMobile, 'importação coberta no PC')
  await abrirApp(page, { plano: 'proposta' })
  await escolherArquivo(page, testInfo, { version: 1, days: [] })
  await expect(page.locator('.modal')).toContainText('O plano atual ainda é a proposta inicial')
  await expect(page.locator('table.comparacao tr.perde')).toHaveCount(0)
})

test('Desfazer no celular tem alvo de toque de 44 px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'alvo de toque do celular')
  page.on('dialog', d => d.accept())
  await abrirApp(page)
  await limpar(page, isMobile)
  const caixa = await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).boundingBox()
  expect(caixa.height).toBeGreaterThanOrEqual(44)
})

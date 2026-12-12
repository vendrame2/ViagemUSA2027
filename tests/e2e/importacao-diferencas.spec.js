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

test.skip(({ isMobile }) => isMobile, 'importação coberta no PC')

test('importar grava a última importação; Desfazer devolve as datas e reimportar não acusa "mais antigo"', async ({ page }, testInfo) => {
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

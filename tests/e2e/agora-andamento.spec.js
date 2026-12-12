import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

// Modo Agora (#14): andamento só no aparelho. Simulação ?hoje= usa as chaves "-sim-". Dados FICTÍCIOS.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const URL_17 = '?hoje=2027-05-17&hora=10:30'
const U = REFERENCIA.days[1].stops.map(s => s.uid) // Rockefeller, St. Patrick's, FAO Schwarz, Top of the Rock
const MET = 'NYC-07-01'
const ler = (page, chave) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), chave)
// sem: chaves apagadas antes (ex.: a chave nova, que a versão anterior do app não tinha)
async function comAndamento(page, chave, valor, { sem = [] } = {}) {
  await page.evaluate(([k, v, s]) => { s.forEach(x => localStorage.removeItem(x)); localStorage.setItem(k, JSON.stringify(v)) }, [chave, valor, sem])
  await page.reload()
  await page.waitForSelector('.app')
}

test.skip(({ isMobile }) => isMobile, 'andamento coberto no PC')

test('"Feito" marcado na versão anterior continua depois da atualização', async ({ page }) => {
  await abrirApp(page, { url: URL_17 })
  await comAndamento(page, 'nyc2027-progress-sim-v1', { [U[0]]: '09:50' }, { sem: ['nyc2027-andamento-sim-v1'] })
  await expect(page.locator('.day').nth(1).locator('.stop.feita')).toHaveCount(1)
  await expect(page.locator('.day').nth(1).locator('.stop.feita')).toContainText('Rockefeller')
  expect(await ler(page, 'nyc2027-andamento-sim-v1')).toEqual({ [U[0]]: { fim: '09:50' } })
  expect(await ler(page, 'nyc2027-progress-sim-v1')).toEqual({ [U[0]]: '09:50' })
})

test('andamento não vai para o arquivo exportado', async ({ page }) => {
  await abrirApp(page, { url: URL_17 })
  await comAndamento(page, 'nyc2027-andamento-sim-v1', { [U[0]]: { inicio: '09:20', fim: '10:00' }, [U[2]]: { pulada: true, ajuste: 15 } })
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar' }).click()])
  const json = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
  expect('andamento' in json).toBe(false)
  for (const s of json.days.flatMap(d => d.stops)) for (const k of ['inicio', 'fim', 'pulada', 'ajuste']) expect(k in s, k).toBe(false)
})

test('plano B: recusado com chegada registrada; numa parada pulada troca, limpa o pulo e o Desfazer devolve', async ({ page }) => {
  const p = structuredClone(REFERENCIA)
  p.days[1].stops[1].planoB = { chuva: MET }
  p.days[1].stops[3].planoB = { chuva: MET }
  await abrirApp(page, { url: URL_17, plano: p })
  await comAndamento(page, 'nyc2027-andamento-sim-v1', { [U[1]]: { inicio: '10:20' }, [U[3]]: { pulada: true } })
  const linha = page.locator('.ficha .plano-b .pb-linha', { hasText: 'Com chuva' })
  await page.locator('.day').nth(1).locator('.stop', { hasText: "St. Patrick" }).locator('.t').click()
  await expect(linha).toContainText('parada já feita')
  await expect(linha.getByRole('button', { name: 'Usar' })).toHaveCount(0)
  await page.locator('.day').nth(1).locator('.stop', { hasText: 'Top of the Rock' }).locator('.t').click()
  await linha.getByRole('button', { name: 'Usar' }).click()
  expect((await ler(page, 'nyc2027-plan-v1')).days[1].stops[3].id).toBe(MET)
  expect((await ler(page, 'nyc2027-andamento-sim-v1'))[U[3]]).toBeUndefined()
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  await expect.poll(async () => (await ler(page, 'nyc2027-andamento-sim-v1'))[U[3]]).toEqual({ pulada: true })
})

import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

// Cartão do modo Agora (#14). Dia 17/05 da proposta de referência: Rockefeller 09:18–10:03, St. Patrick's
// 10:08–10:38, FAO Schwarz 10:44–11:44, Top of the Rock 11:45–13:00. Dados FICTÍCIOS.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const U = REFERENCIA.days[1].stops.map(s => s.uid)
const AS_1005 = '?hoje=2027-05-17&hora=10:05' // no trecho Rockefeller → St. Patrick's
const cartao = page => page.locator('.cartao-agora')
const topo = page => page.locator('.cartao-agora .ca-topo')
const botao = (page, nome) => cartao(page).getByRole('button', { name: nome, exact: true })
const andamento = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-andamento-sim-v1')))

test('pelo horário, no trecho: "A caminho de" com Cheguei e Como chegar para ela', async ({ page }) => {
  await abrirApp(page, { url: AS_1005 })
  await expect(topo(page)).toContainText('A caminho de')
  await expect(topo(page)).toContainText('(pelo horário)')
  await expect(topo(page)).toContainText("St. Patrick's")
  await expect(botao(page, 'Cheguei')).toBeVisible()
  await expect(cartao(page).getByRole('link', { name: 'Como chegar' })).toHaveAttribute('href', /destination=40\.7585,-73\.976/)
})

test('Cheguei → "Agora" com chegou/prev./faltam; Feito → "A caminho de" a seguinte; Desfazer volta', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  await abrirApp(page, { url: AS_1005 })
  await botao(page, 'Cheguei').click()
  await expect(topo(page)).toContainText('Agora')
  await expect(topo(page)).not.toContainText('(pelo horário)')
  await expect(cartao(page)).toContainText('chegou 10:05 (prev. 10:08)')
  await expect(cartao(page)).toContainText('faltam 30 min')
  await botao(page, 'Feito').click()
  await expect(topo(page)).toContainText('A caminho de')
  await expect(topo(page)).toContainText('FAO Schwarz')
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  await expect(topo(page)).toContainText('Agora')
  await expect(topo(page)).toContainText("St. Patrick's")
})

test('Pular a parada do alvo: ela fica de fora e o cartão vai para a seguinte', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  await abrirApp(page, { url: AS_1005 })
  await botao(page, 'Pular').click()
  await expect(topo(page)).toContainText('FAO Schwarz')
  expect((await andamento(page))[U[1]]).toEqual({ pulada: true })
})

test('−15/+15 mudam o "faltam" e o horário das seguintes; nunca abaixo de 5 min', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  await abrirApp(page, { url: AS_1005 })
  await botao(page, 'Cheguei').click()
  await botao(page, '+15').click()
  await expect(cartao(page)).toContainText('faltam 45 min')
  await expect(cartao(page).locator('.ca-seguinte')).toContainText('10:56') // 10:05 + 45 min + 6 min a pé
  for (let i = 0; i < 4; i++) await botao(page, '−15').click()
  await expect(cartao(page)).toContainText('faltam 5 min')
})

test('Corrigir: saída antes da chegada é recusada com explicação; horário válido é gravado', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  await abrirApp(page, { url: AS_1005 })
  await botao(page, 'Cheguei').click()
  await botao(page, 'Corrigir').click()
  const janela = page.getByRole('dialog', { name: /Corrigir horário/ })
  await janela.getByLabel('Chegou às').fill('10:10')
  await janela.getByLabel('Saiu às').fill('10:00')
  await janela.getByRole('button', { name: 'Salvar' }).click()
  await expect(janela).toContainText('A saída não pode ser antes da chegada.')
  expect((await andamento(page))[U[1]]).toEqual({ inicio: '10:05' })
  await janela.getByLabel('Saiu às').fill('10:40')
  await janela.getByRole('button', { name: 'Salvar' }).click()
  await expect(janela).toHaveCount(0)
  expect((await andamento(page))[U[1]]).toEqual({ inicio: '10:10', fim: '10:40' })
  await expect(topo(page)).toContainText('FAO Schwarz')
})

test('contexto: endereço, reserva, horário fixo e observação; sem endereço conhecido, nada de endereço', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  const p = structuredClone(REFERENCIA)
  Object.assign(p.days[1].stops[1], { fixo: '10:15', reserva: { status: 'confirmada', horario: '10:15' }, note: 'levar documento' })
  const detalhes = { schema: 'nyc2027-locais-detalhes', versao: 1, gerado_em: '2026-12-15', fontes: {},
    locais: { 'NYC-01-04': { endereco: { valor: '5th Ave, New York, NY 10022', status: 'confirmado', fonte: 'x' } } } }
  await abrirApp(page, { url: AS_1005, plano: p, detalhes })
  const contexto = cartao(page).locator('.ca-contexto')
  await expect(contexto).toContainText('5th Ave, New York, NY 10022')
  await expect(contexto).toContainText('Confirmada')
  await expect(contexto).toContainText('fixo 10:15')
  await expect(cartao(page)).toContainText('levar documento')
  await botao(page, 'Cheguei').click()
  await botao(page, 'Feito').click()
  await expect(topo(page)).toContainText('FAO Schwarz')
  await expect(cartao(page).locator('.ca-contexto')).toHaveCount(0)
})

test('celular: botões do cartão com 44 px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'só celular')
  await abrirApp(page, { url: AS_1005 })
  const alvos = cartao(page).locator('.ca-acoes button, .ca-acoes a')
  await expect(alvos.first()).toBeVisible()
  for (const b of await alvos.all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44)
})

test('"Perto daqui" lista o plano B e locais próximos; tocar abre a ficha do local', async ({ page, isMobile }) => {
  test.skip(isMobile, 'coberto no PC')
  const p = structuredClone(REFERENCIA)
  p.days[1].stops[1].planoB = { chuva: 'NYC-07-01' }
  await abrirApp(page, { url: AS_1005, plano: p })
  await botao(page, 'Perto daqui').click()
  const lista = cartao(page).locator('.ca-perto')
  await expect(lista).toContainText('Plano B')
  await expect(lista).toContainText('Metropolitan')
  await expect(lista.locator('.ca-perto-local')).toHaveCount(5)
  const primeiro = lista.locator('.ca-perto-local').first()
  const nome = (await primeiro.locator('b').textContent()).trim()
  await primeiro.click()
  await expect(page.locator('.ficha .ficha-nome')).toContainText(nome)
})

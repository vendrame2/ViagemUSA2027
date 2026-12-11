import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

// Eventos do período (#13). Eventos FICTÍCIOS de teste.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
const EV = extra => ({ uid: 'e1', nome: 'Festival Fictício', inicio: '2027-05-17', status: 'previsao', ...extra })
const plano = eventos => ({ ...structuredClone(REFERENCIA), eventos })
const modal = page => page.locator('.eventos-viagem')
const form = page => modal(page).locator('.custos-form')
const item = (page, nome = 'Festival Fictício') => modal(page).locator('.eventos-lista li', { hasText: nome })

async function abrirEventos(page, isMobile) {
  if (isMobile) {
    await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
    await page.locator('.menu-lista').getByRole('button', { name: 'Eventos da viagem' }).click()
  } else await page.locator('header').getByRole('button', { name: 'Eventos' }).click()
  await expect(modal(page).locator('h3')).toHaveText('Eventos da viagem')
}
async function indicadores17(page) {
  await page.locator('.day').nth(1).getByRole('button', { name: /Indicadores do dia|alertas neste dia/ }).first().click()
  return page.locator('.indicadores:not(.ind-viagem)')
}

test('cadastrar um evento: começa como previsão e persiste', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await abrirEventos(page, false)
  await modal(page).getByRole('button', { name: 'Adicionar evento' }).click()
  await expect(form(page).getByLabel('Status')).toHaveValue('previsao')
  await form(page).getByLabel('Nome').fill('Festival Fictício')
  await form(page).getByLabel('Início').fill('2027-05-17')
  await form(page).getByLabel('Fim', { exact: true }).fill('2027-05-18')
  await form(page).getByLabel('Lotação').selectOption('alto')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  await expect(form(page)).toHaveCount(0)
  await expect(item(page)).toContainText('Previsão (edições anteriores)')
  await expect(item(page)).toContainText('17/05/2027 a 18/05/2027')
  await expect(item(page)).toContainText('sem data de verificação')
  await expect(item(page)).toContainText('lotação alta')
  expect((await planoSalvo(page)).eventos[0]).toMatchObject({ nome: 'Festival Fictício', inicio: '2027-05-17', fim: '2027-05-18', status: 'previsao', lotacao: 'alto' })
  await page.reload()
  await abrirEventos(page, false)
  await expect(item(page)).toContainText('Previsão (edições anteriores)')
})

test('editar para confirmado, com data da verificação e fonte', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: plano([EV({ link: 'https://exemplo.com/festival' })]) })
  await abrirEventos(page, false)
  await expect(item(page).getByRole('link', { name: 'Link oficial de Festival Fictício' })).toHaveAttribute('rel', 'noopener noreferrer')
  await modal(page).getByRole('button', { name: 'Editar Festival Fictício' }).click()
  await form(page).getByLabel('Status').selectOption('confirmado')
  await form(page).getByLabel('Verificado em').fill('2026-12-10')
  await form(page).getByLabel('Fonte').fill('site oficial')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  await expect(item(page)).toContainText('Confirmado')
  await expect(item(page)).toContainText('verificado em 10/12/2026 · site oficial')
  expect((await planoSalvo(page)).eventos[0]).toMatchObject({ status: 'confirmado', verificadoEm: '2026-12-10', fonte: 'site oficial', link: 'https://exemplo.com/festival' })
})

test('incluir o evento no dia como atividade', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: plano([EV({ horario: '19:00', horarioFim: '21:00', reserva: 'obrigatoria' })]) })
  await abrirEventos(page, false)
  await expect(item(page).getByLabel('Dia para Festival Fictício')).toHaveValue('ref-d1') // o 1º dia dentro das datas
  await item(page).getByRole('button', { name: 'Incluir no dia: Festival Fictício' }).click()
  await expect(page.locator('.toast')).toContainText('Festival Fictício → 17/05 seg')
  const s = (await planoSalvo(page)).days[1].stops.at(-1)
  expect(s).toMatchObject({ evento: 'e1', fixo: '19:00', dur: 120, atividade: { tipo: 'evento', titulo: 'Festival Fictício' }, reserva: { status: 'pendente', necessidade: 'obrigatoria' } })
  await modal(page).getByRole('button', { name: 'Fechar' }).click()
  const ind = await indicadores17(page)
  await expect(ind).toContainText('Evento sem confirmação')
  await expect(ind).toContainText('Reserva pendente')
  await expect(ind.locator('.ind-eventos')).toContainText('Festival Fictício')
  await expect(ind.locator('.ind-eventos')).toContainText('Previsão (edições anteriores)')
  await ind.getByRole('button', { name: 'Fechar' }).click()
  await page.locator('.day').nth(1).locator('.stop', { hasText: 'Festival Fictício' }).locator('.t').click()
  await expect(page.locator('.evento-linha')).toContainText('Previsão (edições anteriores) · 17/05/2027 · 19:00–21:00')
})

test('evento de lotação alta alerta o dia', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: plano([EV({ lotacao: 'alto' })]) })
  await expect(await indicadores17(page)).toContainText('Evento no período')
})

test('tirar um evento tem Desfazer', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: plano([EV()]) })
  await abrirEventos(page, false)
  await modal(page).getByRole('button', { name: 'Tirar Festival Fictício' }).click()
  expect('eventos' in (await planoSalvo(page))).toBe(false)
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  expect((await planoSalvo(page)).eventos).toHaveLength(1)
})

test('formulário inválido não grava', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await abrirEventos(page, false)
  await modal(page).getByRole('button', { name: 'Adicionar evento' }).click()
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  await expect(form(page).locator('.custos-erro')).toContainText('nome')
  await form(page).getByLabel('Nome').fill('Jogo Fictício')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  await expect(form(page).locator('.custos-erro')).toContainText('início')
  await form(page).getByLabel('Início').fill('2027-05-18')
  await form(page).getByLabel('Fim', { exact: true }).fill('2027-05-17')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  await expect(form(page).locator('.custos-erro')).toContainText('fim')
  await form(page).getByLabel('Fim', { exact: true }).fill('')
  await form(page).getByLabel('Link oficial').fill('http://exemplo.com')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  await expect(form(page).locator('.custos-erro')).toContainText('https://')
  expect('eventos' in (await planoSalvo(page))).toBe(false)
})

test('celular: campos com 44 px e 16 px, sem rolar para o lado', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'celular')
  await abrirApp(page, { plano: plano([EV()]) })
  await abrirEventos(page, true)
  for (const b of await modal(page).locator('button:visible, select:visible').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(43.5)
  for (const b of await modal(page).locator('.evento-acoes button').all()) expect((await b.boundingBox()).width).toBeGreaterThanOrEqual(43.5)
  await modal(page).getByRole('button', { name: 'Adicionar evento' }).click()
  expect((await form(page).locator('textarea').boundingBox()).height).toBeLessThan(120)
  const campos = form(page).locator('input, select, textarea')
  expect(await campos.count()).toBeGreaterThanOrEqual(12)
  for (const c of await campos.all()) {
    expect((await c.boundingBox()).height).toBeGreaterThanOrEqual(43.5)
    expect(await c.evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16)
  }
  const [sw, cw] = await modal(page).evaluate(e => [e.scrollWidth, e.clientWidth])
  expect(sw).toBeLessThanOrEqual(cw + 1)
})

// ---------- correções da revisão ----------
test('evento com horário entra na ordem do dia, e a lista mostra que está no roteiro', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: plano([EV({ horario: '10:00', horarioFim: '11:00' })]) })
  await abrirEventos(page, false)
  await item(page).getByRole('button', { name: 'Incluir no dia: Festival Fictício' }).click()
  const stops = (await planoSalvo(page)).days[1].stops
  expect(stops[1].evento).toBe('e1') // depois do Rockefeller (9:00), antes da St. Patrick's
  expect(stops.length).toBe(5)
  await expect(item(page)).toContainText('no roteiro: 17/05 seg')
})

test('editar o horário do evento leva o novo horário à atividade; a impressão marca a previsão', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: plano([EV({ horario: '19:00', horarioFim: '21:00', local: 'Arena Fictícia' })]) })
  await abrirEventos(page, false)
  await item(page).getByRole('button', { name: 'Incluir no dia: Festival Fictício' }).click()
  await expect(page.locator('.impressao')).toContainText('evento previsto (edições anteriores)')
  await expect(page.locator('.impressao')).toContainText('Arena Fictícia')
  await modal(page).getByRole('button', { name: 'Editar Festival Fictício' }).click()
  await form(page).getByLabel('Horário', { exact: true }).fill('20:00')
  await form(page).getByLabel('Horário de fim').fill('22:30')
  await form(page).getByLabel('Status').selectOption('confirmado')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  const s = (await planoSalvo(page)).days[1].stops.at(-1)
  expect(s).toMatchObject({ fixo: '20:00', dur: 150 })
  await expect(page.locator('.impressao')).not.toContainText('evento previsto')
})

test('tirar um evento que está no roteiro avisa que a atividade continua', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: plano([EV()]) })
  await abrirEventos(page, false)
  await item(page).getByRole('button', { name: 'Incluir no dia: Festival Fictício' }).click()
  await modal(page).getByRole('button', { name: 'Tirar Festival Fictício' }).click()
  await expect(page.locator('.toast')).toContainText('1 atividade continua no roteiro')
})

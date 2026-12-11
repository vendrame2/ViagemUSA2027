import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

// Controle de reservas (#12). Grupo, valores e links FICTÍCIOS de teste.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
const DETALHES = { schema: 'nyc2027-locais-detalhes', versao: 1, gerado_em: '2026-12-15', fontes: {}, locais: {
  'NYC-01-03': { verificado_em: '2026-12-10', categoria: 'mirante', reserva: { valor: { tipo: 'obrigatoria' }, status: 'estimado', fonte: 'f' } },
} }
// plano com uma reserva na primeira parada de 17/05 (Rockefeller)
function comReserva(reserva, extraStop = {}) {
  const p = structuredClone(REFERENCIA)
  Object.assign(p.days[1].stops[0], { reserva, ...extraStop })
  return p
}
const form = page => page.locator('.reserva-parada')
const linhaReserva = page => page.locator('.ficha .neste-dia .reserva')

async function abrirFicha(page, isMobile, nome = 'Rockefeller') {
  if (isMobile) { await page.locator('.seletor-dia button').nth(2).click(); await page.locator('.folha .stop', { hasText: nome }).locator('.t').click() }
  else await page.locator('.day').nth(1).locator('.stop', { hasText: nome }).locator('.t').click()
}
async function alertasDoDia(page) {
  await page.locator('.day').nth(1).getByRole('button', { name: /Indicadores do dia|alertas neste dia/ }).first().click()
  return page.locator('.indicadores:not(.ind-viagem)')
}

test('reserva confirmada com horário vira horário fixo e entra no custo', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await abrirFicha(page, false)
  await expect(linhaReserva(page)).toContainText('nenhuma')
  await linhaReserva(page).getByRole('button', { name: 'Registrar reserva' }).click()
  await expect(form(page)).toContainText('Não guarde cartão, documentos ou senhas')
  await form(page).getByLabel('Status').selectOption('confirmada')
  await form(page).getByLabel('Horário').fill('10:30')
  await form(page).getByLabel('Valor', { exact: true }).fill('120')
  await form(page).getByLabel('Link').fill('https://exemplo.com/reserva')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  await expect(form(page)).toHaveCount(0)
  await expect(linhaReserva(page)).toContainText('Confirmada · 10:30 · US$ 120,00')
  await expect(linhaReserva(page).getByRole('link', { name: 'Abrir o link da reserva' })).toHaveAttribute('rel', 'noopener noreferrer')
  const s = (await planoSalvo(page)).days[1].stops[0]
  expect(s.fixo).toBe('10:30')
  expect(s.reserva).toMatchObject({ status: 'confirmada', horario: '10:30', valor: 120, moeda: 'USD', link: 'https://exemplo.com/reserva', data: '2027-05-17' })
  await expect(page.locator('.ficha .neste-dia').getByLabel('Horário fixo')).toBeDisabled()
  await expect(page.locator('.ficha .neste-dia')).toContainText('pela reserva')
  await expect(page.locator('.ficha .neste-dia .ingresso')).toContainText('US$ 120,00 · confirmado (pela reserva)')
})

test('cancelar a reserva tira o horário fixo e avisa nos alertas', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: comReserva({ status: 'confirmada', horario: '10:30' }, { fixo: '10:30' }) })
  await abrirFicha(page, false)
  await linhaReserva(page).getByRole('button', { name: 'Editar reserva' }).click()
  await expect(form(page).getByLabel('Horário')).toHaveValue('10:30')
  await form(page).getByLabel('Status').selectOption('cancelada')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  const s = (await planoSalvo(page)).days[1].stops[0]
  expect('fixo' in s).toBe(false)
  expect(s.reserva.status).toBe('cancelada')
  await expect(page.locator('.ficha .neste-dia').getByLabel('Horário fixo')).toBeEnabled()
  await expect(await alertasDoDia(page)).toContainText('Reserva cancelada')
})

test('reserva pendente aparece nos alertas', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: comReserva({ status: 'pendente' }) })
  await expect(await alertasDoDia(page)).toContainText('Reserva pendente')
})

test('não guarda cartão nem link sem https', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await abrirFicha(page, false)
  await linhaReserva(page).getByRole('button', { name: 'Registrar reserva' }).click()
  await form(page).getByLabel('Observações').fill('pago com 4111 1111 1111 1111')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  await expect(form(page).locator('.custos-erro')).toContainText('cartão')
  await form(page).getByLabel('Observações').fill('mesa perto da janela')
  await form(page).getByLabel('Link').fill('http://exemplo.com')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  await expect(form(page).locator('.custos-erro')).toContainText('https://')
  expect('reserva' in (await planoSalvo(page)).days[1].stops[0]).toBe(false)
})

test('tirar a reserva tem Desfazer', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: comReserva({ status: 'paga', horario: '10:30' }, { fixo: '10:30' }) })
  await abrirFicha(page, false)
  await linhaReserva(page).getByRole('button', { name: 'Editar reserva' }).click()
  await form(page).getByRole('button', { name: 'Tirar reserva' }).click()
  let s = (await planoSalvo(page)).days[1].stops[0]
  expect('reserva' in s || 'fixo' in s).toBe(false)
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  s = (await planoSalvo(page)).days[1].stops[0]
  expect(s.reserva.status).toBe('paga')
  expect(s.fixo).toBe('10:30')
})

test('lista de reservas da viagem, com as que faltam registrar', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: comReserva({ status: 'confirmada', horario: '10:30' }, { fixo: '10:30' }), detalhes: DETALHES })
  await page.locator('header').getByRole('button', { name: 'Reservas' }).click()
  const lista = page.locator('.reservas-viagem')
  await expect(lista.locator('h3')).toHaveText('Reservas da viagem')
  await expect(lista.locator('li', { hasText: 'Rockefeller' })).toContainText('Confirmada · 10:30')
  await expect(lista.locator('li', { hasText: 'Top of the Rock' })).toContainText('sem reserva registrada')
  await expect(lista.locator('.reservas-resumo')).toContainText('1 confirmada')
  await expect(lista.locator('.reservas-resumo')).toContainText('1 sem reserva registrada')
  await lista.getByRole('button', { name: /Registrar reserva de Top of the Rock/ }).click()
  await expect(form(page).getByLabel('Necessidade')).toHaveValue('obrigatoria')
  await form(page).getByLabel('Status').selectOption('pendente')
  await form(page).getByRole('button', { name: 'Salvar' }).click()
  await expect(lista.locator('li', { hasText: 'Top of the Rock' })).toContainText('Necessária e pendente')
})

test('custos mostram o valor "pela reserva" e abrem a reserva', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: comReserva({ status: 'paga', valor: 120 }) })
  await page.locator('header').getByRole('button', { name: 'Custos' }).click()
  const custos = page.locator('.custos-viagem')
  await expect(custos.locator('.custos-lista')).toContainText('pela reserva')
  await expect(custos.locator('.custos-sit')).toContainText('Pago US$ 120,00')
  await custos.getByRole('button', { name: /Abrir reserva de Rockefeller/ }).click()
  await expect(form(page).getByLabel('Valor', { exact: true })).toHaveValue('120')
})

test('celular: formulário e lista com 44 px e 16 px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'celular')
  await abrirApp(page, { plano: comReserva({ status: 'pendente' }) })
  await abrirFicha(page, true)
  const botao = linhaReserva(page).getByRole('button', { name: 'Editar reserva' })
  expect((await botao.boundingBox()).height).toBeGreaterThanOrEqual(43.5)
  await botao.click()
  await expect(form(page).locator('h3')).toContainText('Reserva') // a janela carrega sob demanda
  const campos = form(page).locator('input:not([type=checkbox]), select')
  expect(await campos.count()).toBeGreaterThanOrEqual(8)
  for (const c of await campos.all()) {
    expect((await c.boundingBox()).height).toBeGreaterThanOrEqual(43.5)
    expect(await c.evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16)
  }
  for (const b of await form(page).locator('button:visible').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(43.5)
  const [sw, cw] = await form(page).evaluate(e => [e.scrollWidth, e.clientWidth])
  expect(sw).toBeLessThanOrEqual(cw + 1)
  await form(page).getByRole('button', { name: 'Cancelar' }).click()
  await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
  // o menu "⋯" cabe na tela (o que sobrar rola dentro dele)
  const menu = await page.locator('.menu-lista').boundingBox()
  expect(menu.y + menu.height).toBeLessThanOrEqual(page.viewportSize().height)
  await page.locator('.menu-lista').getByRole('button', { name: 'Reservas da viagem' }).click()
  await expect(page.locator('.reservas-viagem li', { hasText: 'Rockefeller' })).toContainText('Necessária e pendente')
})

// ---------- correções da revisão ----------
test('plano B em uso não leva a reserva do local original; Desfazer devolve', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: comReserva({ status: 'confirmada', horario: '10:30', valor: 120, local: 'NYC-01-02' }, { fixo: '10:30', planoB: { chuva: 'NYC-07-01' } }) })
  await abrirFicha(page, false)
  await page.locator('.ficha').getByRole('button', { name: 'Usar' }).click()
  await expect(linhaReserva(page)).not.toContainText('Confirmada')
  await expect(page.locator('.ficha .neste-dia').getByLabel('Horário fixo')).toBeEnabled()
  await expect(page.locator('.ficha .neste-dia').getByLabel('Horário fixo')).toHaveValue('')
  let s = (await planoSalvo(page)).days[1].stops[0]
  expect(s.id).toBe('NYC-07-01')
  expect('fixo' in s).toBe(false)
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  s = (await planoSalvo(page)).days[1].stops[0]
  expect(s.id).toBe('NYC-01-02')
  expect(s.fixo).toBe('10:30')
  await expect(linhaReserva(page)).toContainText('Confirmada · 10:30')
})

test('lista de reservas não afirma nada quando os detalhes estão indisponíveis', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { detalhes: '404' })
  await page.waitForTimeout(1700) // a carga dos detalhes começa 1,5 s depois de abrir
  await page.locator('header').getByRole('button', { name: 'Reservas' }).click()
  const lista = page.locator('.reservas-viagem')
  await expect(lista).toContainText('Detalhes turísticos indisponíveis')
  await expect(lista).not.toContainText('não apontam reservas exigidas')
})

test('janela que não carrega (app atualizado no servidor) recarrega uma vez e reabre', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  let falhas = 0
  await page.route(/\/assets\/CustosViagem-[^/]+\.js$/, r => (falhas++ === 0 ? r.fulfill({ status: 404, body: 'not found' }) : r.continue()))
  await abrirApp(page)
  await page.locator('header').getByRole('button', { name: 'Custos' }).click()
  await expect(page.locator('.custos-viagem h3')).toHaveText('Custos da viagem', { timeout: 15000 })
  expect(falhas).toBe(2)
})

test('janela que segue sem carregar não recarrega em ciclo: avisa', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await page.route(/\/assets\/CustosViagem-[^/]+\.js$/, r => r.fulfill({ status: 404, body: 'not found' }))
  await abrirApp(page)
  await page.locator('header').getByRole('button', { name: 'Custos' }).click()
  await expect(page.locator('.toast')).toContainText('Não foi possível abrir', { timeout: 15000 })
  await page.locator('header').getByRole('button', { name: 'Custos' }).click() // dá para tentar de novo (sem ficar travado)
  await expect(page.locator('.toast')).toContainText('Não foi possível abrir')
})

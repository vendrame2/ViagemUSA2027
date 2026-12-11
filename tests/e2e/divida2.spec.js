import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

// Dívida #38, rodada 2. Dados FICTÍCIOS.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
const janela = page => page.locator('.modal [role="dialog"]')
const focoNaJanela = page => page.evaluate(() => Boolean(document.activeElement?.closest('.modal [role="dialog"]')))
const focoNo = page => page.evaluate(() => {
  const a = document.activeElement
  return a ? (a.getAttribute('aria-label') || a.textContent || '').trim() : ''
})

// ---------- janelas: Esc, foco e aria-modal ----------
const JANELAS_PC = ['Importar', 'Grupo', 'Indicadores', 'Custos', 'Reservas', 'Eventos', 'Imprimir', 'Versões']
test('janelas do topo: foco entra, Esc fecha e o foco volta ao botão (PC)', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  for (const nome of JANELAS_PC) {
    const botao = page.locator('header .actions').getByRole('button', { name: nome, exact: true })
    await botao.click()
    await expect(janela(page), nome).toHaveAttribute('aria-modal', 'true')
    await expect.poll(() => focoNaJanela(page), nome).toBe(true)
    await page.keyboard.press('Escape')
    await expect(janela(page), nome).toHaveCount(0)
    await expect(botao, nome).toBeFocused()
  }
})

const JANELAS_CELULAR = ['Grupo da viagem', 'Indicadores da viagem', 'Custos da viagem', 'Reservas da viagem', 'Eventos da viagem', 'Importar', 'Versões anteriores', 'Editar dia', 'Indicadores do dia']
test('janelas do menu: Esc fecha e o foco volta ao "Mais ações" (celular)', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'celular')
  await abrirApp(page)
  await page.locator('.seletor-dia button').nth(2).click()
  const menu = page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' })
  for (const nome of JANELAS_CELULAR) {
    await menu.click()
    await page.locator('.menu-lista').getByRole('button', { name: nome }).click()
    await expect(janela(page), nome).toHaveAttribute('aria-modal', 'true')
    await expect.poll(() => focoNaJanela(page), nome).toBe(true)
    await page.keyboard.press('Escape')
    await expect(janela(page), nome).toHaveCount(0)
    await expect(menu, nome).toBeFocused()
  }
})

test('Tab fica preso na janela', async ({ page, isMobile }) => {
  test.skip(isMobile, 'teclado: PC')
  await abrirApp(page)
  await page.locator('header .actions').getByRole('button', { name: 'Grupo', exact: true }).click()
  await expect(janela(page)).toBeVisible()
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press(i % 3 === 2 ? 'Shift+Tab' : 'Tab')
    expect(await focoNaJanela(page), `Tab ${i}`).toBe(true)
  }
})

test('janela sobre janela: Esc fecha só a de cima, e o foco volta a cada botão', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  const p = structuredClone(REFERENCIA)
  p.days[1].stops[0].reserva = { status: 'pendente' }
  await abrirApp(page, { plano: p })
  const botaoReservas = page.locator('header .actions').getByRole('button', { name: 'Reservas', exact: true })
  await botaoReservas.click()
  const abrir = janela(page).getByRole('button', { name: /^Abrir reserva de / })
  await abrir.click()
  await expect(janela(page)).toHaveCount(2)
  await page.keyboard.press('Escape')
  await expect(janela(page)).toHaveCount(1)
  await expect(page.locator('.reservas-viagem')).toBeVisible()
  await expect(abrir).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(janela(page)).toHaveCount(0)
  await expect(botaoReservas).toBeFocused()
})

test('Esc com rascunho alterado pergunta antes de descartar (eventos, reserva, importar)', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  const p = structuredClone(REFERENCIA)
  p.days[1].stops[0].reserva = { status: 'pendente' }
  await abrirApp(page, { plano: p })
  const perguntas = []
  let aceitar = false
  page.on('dialog', d => { perguntas.push(d.message()); aceitar ? d.accept() : d.dismiss() })
  const topo = nome => page.locator('header .actions').getByRole('button', { name: nome, exact: true })

  await topo('Eventos').click()
  await janela(page).getByRole('button', { name: 'Adicionar evento' }).click()
  await janela(page).getByLabel('Nome').fill('Feira Fictícia')
  await page.keyboard.press('Escape')
  await expect(janela(page)).toBeVisible() // recusou: continua aberta, com o texto
  await expect(janela(page).getByLabel('Nome')).toHaveValue('Feira Fictícia')
  aceitar = true
  await page.keyboard.press('Escape')
  await expect(janela(page)).toHaveCount(0)

  aceitar = false
  await topo('Reservas').click()
  await janela(page).getByRole('button', { name: /^Abrir reserva de / }).click()
  await page.locator('.reserva-parada').getByLabel('Horário').fill('10:30')
  await page.keyboard.press('Escape')
  await expect(page.locator('.reserva-parada')).toBeVisible()
  aceitar = true
  await page.keyboard.press('Escape')
  await expect(page.locator('.reserva-parada')).toHaveCount(0)
  await page.keyboard.press('Escape') // Reservas, sem rascunho: fecha sem perguntar
  await expect(janela(page)).toHaveCount(0)

  aceitar = false
  await topo('Importar').click()
  await janela(page).locator('textarea').first().fill('{"days": []}')
  await page.keyboard.press('Escape')
  await expect(janela(page)).toBeVisible()
  expect(perguntas).toEqual(['Descartar o evento em edição?', 'Descartar o evento em edição?', 'Descartar as mudanças da reserva?', 'Descartar as mudanças da reserva?', 'Descartar o texto colado?'])
})

test('janelas sem mudança fecham sem perguntar', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  const p = structuredClone(REFERENCIA)
  p.days[1].stops[0].reserva = { status: 'pendente' }
  await abrirApp(page, { plano: p })
  const perguntas = []
  page.on('dialog', d => { perguntas.push(d.message()); d.dismiss() })
  await page.locator('header .actions').getByRole('button', { name: 'Reservas', exact: true }).click()
  await janela(page).getByRole('button', { name: /^Abrir reserva de / }).click()
  await expect(page.locator('.reserva-parada')).toBeVisible() // janela carregada sob demanda
  await page.keyboard.press('Escape')
  await expect(janela(page)).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(janela(page)).toHaveCount(0)
  await page.locator('header .actions').getByRole('button', { name: 'Eventos', exact: true }).click()
  await janela(page).getByRole('button', { name: 'Adicionar evento' }).click()
  await expect(janela(page).getByLabel('Nome')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(janela(page)).toHaveCount(0)
  expect(perguntas).toEqual([])
})

// ---------- mapa: atividade num endereço ----------
const ALMOCO = { uid: 'at1', atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'aqui' }, dur: 60, note: '', mode: 'auto' }
async function abrirAlmoco(page, isMobile) {
  const p = structuredClone(REFERENCIA)
  p.days[1].stops.push(structuredClone(ALMOCO))
  await abrirApp(page, { plano: p })
  if (isMobile) await page.locator('.seletor-dia button').nth(2).click()
  const dia = isMobile ? page.locator('.folha .day') : page.locator('.day').nth(1)
  await dia.locator('.stop', { hasText: 'Almoço' }).locator('.t').click()
  const painel = page.locator('.painel-atividade')
  await expect(painel).toBeVisible()
  return painel
}

test('posição em graus/minutos/segundos; o mapa vai até o pino', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mapa visível ao lado do painel: PC')
  const painel = await abrirAlmoco(page, isMobile)
  await painel.getByLabel('Num endereço').check()
  // Coney Island: fora do enquadramento de Midtown
  await painel.getByLabel('Endereço ou link').fill('40°34\'31.8"N 73°58\'44.5"W')
  await painel.getByRole('button', { name: 'Localizar' }).click()
  await expect(painel.locator('.pa-posicao')).toContainText('Posição: 40.57550, -73.97903')
  expect((await planoSalvo(page)).days[1].stops[4].atividade.pos).toEqual({ lat: 40.5755, lng: -73.979028 })
  const mapa = await page.locator('.map').boundingBox()
  await expect.poll(async () => {
    const b = await page.locator('.pin-atividade').boundingBox()
    if (!b) return false
    const x = b.x + b.width / 2, y = b.y + b.height / 2
    return x > mapa.x + 370 && x < mapa.x + mapa.width && y > mapa.y && y < mapa.y + mapa.height // fora do painel
  }).toBe(true)
})

// ---------- modo Agora ----------
test('parada feita sem o chip de espera do horário fixo', async ({ page }) => {
  const p = structuredClone(REFERENCIA)
  p.days[1].stops[0].fixo = '09:30' // Rockefeller: chega 09:18, espera 12 min
  await abrirApp(page, { url: '?hoje=2027-05-17&hora=10:30', plano: p })
  await expect(page.locator('.stop .chip-espera').first()).toBeVisible()
  await page.locator('.cartao-agora').getByRole('button', { name: 'Feito' }).click()
  await expect(page.locator('.stop.feita')).toHaveCount(2)
  await expect(page.locator('.stop.feita .chip-espera')).toHaveCount(0)
})

test('no Agora, duplicar um dia anterior mostra a cópia (não pula para hoje)', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { url: '?hoje=2027-05-17&hora=10:30' })
  await expect(page.locator('.day.on')).toContainText('17/05')
  await page.locator('.day').nth(0).getByRole('button', { name: 'Duplicar dia' }).click()
  await expect(page.locator('.day')).toHaveCount(7)
  await expect(page.locator('.day').nth(1)).toHaveClass(/\bon\b/)
  await expect(page.locator('.day.on').getByLabel('Tema do dia')).toHaveValue('Cópia · Chegada e descanso')
})

test('no Agora, remover um dia anterior mantém o dia que estava na tela', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  page.on('dialog', d => d.accept())
  await abrirApp(page, { url: '?hoje=2027-05-17&hora=10:30' })
  await page.locator('.day').nth(3).locator('.dh').click() // 19/05
  await expect(page.locator('.day.on')).toContainText('19/05')
  await page.locator('.day').nth(0).getByRole('button', { name: 'Remover dia' }).click()
  await expect(page.locator('.day')).toHaveCount(5)
  await expect(page.locator('.day.on')).toContainText('19/05')
})

test('"Como chegar" não aparece para atividade no hotel já estando no hotel', async ({ page }) => {
  const p = structuredClone(REFERENCIA)
  p.days[1].stops.unshift({ uid: 'desc1', atividade: { tipo: 'descanso', titulo: 'Descanso', onde: 'hotel' }, dur: 60, note: '', mode: 'auto' })
  await abrirApp(page, { url: '?hoje=2027-05-17&hora=08:30', plano: p })
  const cartao = page.locator('.cartao-agora')
  await expect(cartao).toContainText('Descanso')
  await expect(cartao.getByRole('link', { name: 'Como chegar' })).toHaveCount(0)
})

// ---------- alertas ----------
const comAtraso = () => { const p = structuredClone(REFERENCIA); p.days[1].stops[1].fixo = '10:00'; p.days[1].stops[2].fixo = '10:20'; return p }
const secao = page => page.locator('.indicadores section.alertas')
async function abrirAlertas(page, isMobile) {
  if (isMobile) {
    await page.locator('.seletor-dia button').nth(2).click()
    await page.locator('.folha-cab .selo-alertas').click()
  } else await page.locator('.day').nth(1).locator('.selo-alertas').click()
  await expect(secao(page)).toBeVisible()
}

test('Dispensar leva o foco ao próximo alerta; Restaurar, ao alerta de volta', async ({ page, isMobile }) => {
  await abrirApp(page, { plano: comAtraso() })
  await abrirAlertas(page, isMobile)
  const ativos = secao(page).locator('.alertas-ativos .alerta')
  const n = await ativos.count()
  expect(n).toBeGreaterThan(1)
  await ativos.first().getByRole('button', { name: /Dispensar alerta/ }).click()
  await expect(ativos).toHaveCount(n - 1)
  expect(await focoNo(page)).toMatch(/^Dispensar alerta/)
  const resumo = secao(page).locator('.alertas-dispensados summary')
  await expect(resumo.locator('svg.seta')).toBeVisible() // seta de abrir (também no celular)
  await resumo.click()
  const nome = await secao(page).locator('.alerta.dispensado b').first().innerText()
  await secao(page).getByRole('button', { name: /Restaurar alerta/ }).click()
  expect(await focoNo(page)).toBe('Dispensar alerta: ' + nome)
})

test('tabela da viagem: cabeçalhos numéricos alinhados com os números', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await page.locator('header .actions').getByRole('button', { name: 'Indicadores', exact: true }).click()
  const ths = page.locator('.ind-dias thead th')
  for (const nome of ['Caminhada', 'Tempo', 'Fim', 'Alertas', 'Custo']) {
    expect(await ths.filter({ hasText: nome }).evaluate(e => getComputedStyle(e).textAlign), nome).toBe('right')
  }
})

// ---------- plano salvo com data inexistente ----------
test('plano salvo com data inexistente: avisa e guarda o original em Versões', async ({ page }) => {
  const p = structuredClone(REFERENCIA)
  p.eventos = [{ uid: 'ev1', nome: 'Feira Fictícia', inicio: '2027-02-30', status: 'previsao' }]
  await abrirApp(page, { plano: p })
  const toast = page.locator('.toast')
  await expect(toast).toContainText('Itens inválidos do plano salvo foram ignorados')
  await toast.getByRole('button', { name: 'Ver versões' }).click()
  await expect(janela(page)).toContainText('antes de abrir (itens inválidos ignorados)')
  const versoes = await page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-versoes-v1')))
  expect(versoes[0].plano.eventos[0].inicio).toBe('2027-02-30') // o original, como estava
  expect((await planoSalvo(page)).eventos).toBeUndefined()
  // na próxima abertura o plano já está limpo: sem aviso
  await page.reload()
  await page.waitForSelector('.app')
  await page.waitForTimeout(300)
  await expect(page.locator('.toast')).toHaveCount(0)
})

test('plano salvo normal abre sem aviso', async ({ page }) => {
  await abrirApp(page)
  await page.waitForTimeout(300)
  await expect(page.locator('.toast')).toHaveCount(0)
})

// ---------- revisão da rodada 2 ----------
test('Desfazer a remoção de um dia volta ao dia que estava na tela', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  page.on('dialog', d => d.accept())
  await abrirApp(page)
  await page.locator('.day').nth(3).locator('.dh').click() // 19/05
  await page.locator('.day').nth(0).getByRole('button', { name: 'Remover dia' }).click()
  await expect(page.locator('.day.on')).toContainText('19/05')
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  await expect(page.locator('.day')).toHaveCount(6)
  await expect(page.locator('.day.on')).toContainText('19/05')
  // estava no dia removido: o Desfazer volta a ele
  await page.locator('.day').nth(2).locator('.dh').click() // 18/05
  await page.locator('.day').nth(2).getByRole('button', { name: 'Remover dia' }).click()
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  await expect(page.locator('.day.on')).toContainText('18/05')
})

test('Versões: baixar a cópia como estava (a guardada ao abrir com itens inválidos)', async ({ page, isMobile }) => {
  test.skip(isMobile, 'download: PC')
  const p = structuredClone(REFERENCIA)
  p.eventos = [{ uid: 'ev1', nome: 'Feira Fictícia', inicio: '2027-02-30', status: 'previsao' }]
  await abrirApp(page, { plano: p })
  await page.locator('.toast').getByRole('button', { name: 'Ver versões' }).click()
  const [dl] = await Promise.all([page.waitForEvent('download'), janela(page).getByRole('button', { name: /^Baixar a versão de / }).first().click()])
  const json = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
  expect(json.eventos[0].inicio).toBe('2027-02-30')
})

test('atividade ligada a um evento removido: reabrir não acusa itens inválidos', async ({ page }) => {
  const p = structuredClone(REFERENCIA)
  p.days[1].stops.push({ uid: 'at-ev', atividade: { tipo: 'evento', titulo: 'Feira Fictícia', onde: 'aqui' }, dur: 60, note: '', mode: 'auto', evento: 'ev-removido' })
  await abrirApp(page, { plano: p })
  await page.waitForTimeout(300)
  await expect(page.locator('.toast')).toHaveCount(0)
})

import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp, diaPc, selecionarDia, abrirAjustes } from './helpers.js'

// Dívida #38, rodada 1. Dados FICTÍCIOS.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
const comAtividade = () => {
  const p = structuredClone(REFERENCIA)
  p.days[0].stops.push({ uid: 'a-jantar', atividade: { tipo: 'jantar', titulo: 'Jantar fictício', onde: 'aqui' }, dur: 60, note: '', mode: 'auto' })
  return p
}

test('painel da atividade fecha quando a atividade some (dia removido)', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  page.on('dialog', d => d.accept())
  await abrirApp(page, { plano: comAtividade() })
  await (await diaPc(page, 0)).locator('.stop', { hasText: 'Jantar fictício' }).locator('.t').click()
  await expect(page.locator('.painel-atividade')).toBeVisible()
  await (await diaPc(page, 0)).getByRole('button', { name: 'Remover dia' }).click()
  await expect(page.locator('.painel-atividade')).toHaveCount(0)
  await expect(page.locator('.ficha')).toHaveCount(0)
})

test('folga importada fora da lista aparece selecionada', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  const p = structuredClone(REFERENCIA)
  p.days[0].folga = 45
  await abrirApp(page, { plano: p })
  const dia = await diaPc(page, 0)
  await abrirAjustes(dia)
  await expect(dia.getByLabel('Folga entre atividades (min)')).toHaveValue('45')
})

test('ícone de duplicar não fica vermelho como a lixeira', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  const dup = (await diaPc(page, 0)).getByRole('button', { name: 'Duplicar dia' })
  await dup.hover()
  expect(await dup.evaluate(e => getComputedStyle(e).color)).not.toBe('rgb(185, 28, 28)')
})

test('remover dia tem Desfazer', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  page.on('dialog', d => d.accept())
  await abrirApp(page)
  const n = REFERENCIA.days.length
  await (await diaPc(page, 1)).getByRole('button', { name: 'Remover dia' }).click()
  await expect(page.locator('.toast')).toContainText('Dia 17/05 seg removido')
  expect((await planoSalvo(page)).days).toHaveLength(n - 1)
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  const s = await planoSalvo(page)
  expect(s.days).toHaveLength(n)
  expect(s.days[1].uid).toBe(REFERENCIA.days[1].uid)
})

test('plano B: botões com o motivo e o local; avisa alternativa já no roteiro', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  const p = structuredClone(REFERENCIA)
  const outroDia = p.days[2].stops[0].id // local que já está em 18/05
  p.days[1].stops[0].planoB = { chuva: outroDia }
  await abrirApp(page, { plano: p })
  await (await diaPc(page, 1)).locator('.stop').first().locator('.t').click()
  const pb = page.locator('.ficha .plano-b')
  await expect(pb).toContainText('já em 18/05 ter')
  await expect(pb.getByRole('button', { name: /^Usar o plano B \(com chuva\): / })).toBeVisible()
  await expect(pb.getByRole('button', { name: /^Tirar o plano B \(com chuva\): / })).toBeVisible()
})

test('câmbio aceita vírgula e recusa data futura', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await page.locator('header').getByRole('button', { name: 'Indicadores' }).click()
  const cambio = page.locator('.ind-viagem .ind-cambio')
  await cambio.getByLabel('R$ por US$').fill('5,40')
  await cambio.getByLabel('Data do câmbio').fill('2026-12-01')
  await cambio.getByLabel('Data do câmbio').press('Tab')
  expect((await planoSalvo(page)).cambio).toEqual({ brlPorUsd: 5.4, data: '2026-12-01' })
  await cambio.getByLabel('Data do câmbio').fill('2099-01-01')
  await cambio.getByLabel('Data do câmbio').press('Tab')
  await expect(cambio.locator('.ind-erro')).toContainText('futura')
  expect((await planoSalvo(page)).cambio.data).toBe('2026-12-01')
})

test('tocar fora da janela de custos com lançamento em edição pergunta antes de descartar', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  const mensagens = []
  page.on('dialog', d => { mensagens.push(d.message()); d.dismiss() })
  await abrirApp(page)
  await page.locator('header').getByRole('button', { name: 'Custos' }).click()
  await page.locator('.custos-viagem').getByRole('button', { name: 'Adicionar lançamento' }).click()
  await page.locator('.custos-viagem .custos-form').getByLabel('Descrição').fill('Táxi')
  await page.locator('.modal').filter({ has: page.locator('.custos-viagem') }).click({ position: { x: 5, y: 5 } })
  expect(mensagens.join()).toContain('Descartar o lançamento em edição')
  await expect(page.locator('.custos-viagem .custos-form').getByLabel('Descrição')).toHaveValue('Táxi')
})

test('tirar pessoa do grupo tem Desfazer', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: { ...structuredClone(REFERENCIA), grupo: { pessoas: [{ uid: 'a', faixa: 'adulto' }, { uid: 'b', faixa: 'crianca' }] } } })
  await page.locator('header').getByRole('button', { name: 'Grupo' }).click()
  await page.locator('.grupo-viagem').getByRole('button', { name: 'Tirar Pessoa 1' }).click()
  expect((await planoSalvo(page)).grupo.pessoas.map(p => p.uid)).toEqual(['b'])
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  expect((await planoSalvo(page)).grupo.pessoas.map(p => p.uid)).toEqual(['a', 'b'])
})

test('incluir evento tem Desfazer e a linha do dia marca a previsão', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: { ...structuredClone(REFERENCIA), eventos: [{ uid: 'e1', nome: 'Festival Fictício', inicio: '2027-05-17', status: 'previsao' }] } })
  await page.locator('header').getByRole('button', { name: 'Eventos' }).click()
  await page.locator('.eventos-viagem').getByRole('button', { name: 'Incluir no dia: Festival Fictício' }).click()
  await page.locator('.eventos-viagem').getByRole('button', { name: 'Fechar' }).click()
  await expect((await diaPc(page, 1)).locator('.stop', { hasText: 'Festival Fictício' }).locator('.selo-previsao')).toHaveText('previsão')
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  await expect((await diaPc(page, 1)).locator('.stop', { hasText: 'Festival Fictício' })).toHaveCount(0)
})

test('indicadores: tabela da distribuição com cabeçalho; viagem vazia sem tabela vazia', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  await (await diaPc(page, 1)).getByRole('button', { name: /Indicadores do dia/ }).first().click()
  await expect(page.locator('.indicadores:not(.ind-viagem) .ind-tabela thead')).toContainText('Tempo')
  await page.locator('.indicadores').getByRole('button', { name: 'Fechar' }).click()
  await abrirApp(page, { plano: { version: 1, days: [] } })
  await page.locator('header').getByRole('button', { name: 'Indicadores' }).click()
  await expect(page.locator('.ind-viagem')).toContainText('Nenhum dia no roteiro')
  await expect(page.locator('.ind-viagem .ind-dias')).toHaveCount(0)
})

test('celular: remover o dia fecha o painel da atividade aberta (sem folha em branco) e o Desfazer não o reabre vazio', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'celular')
  page.on('dialog', d => d.accept())
  await abrirApp(page, { plano: comAtividade() })
  await selecionarDia(page, 0)
  await page.locator('.folha .stop', { hasText: 'Jantar fictício' }).locator('.t').click()
  await expect(page.locator('.painel-atividade')).toBeVisible()
  await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
  await page.locator('.menu-lista').getByRole('button', { name: 'Editar dia' }).click()
  await page.locator('.modal').getByRole('button', { name: 'Remover dia' }).click()
  await expect(page.locator('button.voltar')).toHaveCount(0)
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  await expect(page.locator('button.voltar')).toHaveCount(0)
})

test('câmbio com 4 casas decimais já salvo segue editável', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page, { plano: { ...structuredClone(REFERENCIA), cambio: { brlPorUsd: 5.4321, data: '2026-12-01' } } })
  await page.locator('header').getByRole('button', { name: 'Indicadores' }).click()
  const cambio = page.locator('.ind-viagem .ind-cambio')
  await expect(cambio.getByLabel('R$ por US$')).toHaveValue('5,4321')
  await cambio.getByLabel('Data do câmbio').fill('2026-12-02')
  await cambio.getByLabel('Data do câmbio').press('Tab')
  expect((await planoSalvo(page)).cambio).toEqual({ brlPorUsd: 5.4321, data: '2026-12-02' })
  await cambio.getByLabel('R$ por US$').fill('abc')
  await cambio.getByLabel('R$ por US$').press('Tab')
  await expect(cambio.locator('.ind-erro')).toContainText('vírgula')
})

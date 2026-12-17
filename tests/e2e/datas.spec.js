import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp, diaEmFoco, abrirAjustes, diaPc, selecionarDia } from './helpers.js'

const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))

test('"+ dia" cria o dia seguinte no padrão (22/05 sáb)', async ({ page }) => {
  await abrirApp(page)
  await page.getByRole('button', { name: 'Adicionar dia' }).click()
  await expect(diaEmFoco(page)).toContainText('22')
  expect((await planoSalvo(page)).days.at(-1).date).toBe('22/05 sáb')
})

test('PC: escolher a data do dia pelo calendário', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no celular a data fica em Editar dia')
  await abrirApp(page)
  await page.getByRole('button', { name: 'Adicionar dia' }).click()
  const dia = page.locator('.day').last()
  await abrirAjustes(dia)
  await dia.getByLabel('Data do dia').fill('2027-05-25')
  await expect(dia.locator('.dh .r1 b')).toHaveText('25/05 ter')
  expect((await planoSalvo(page)).days.at(-1).date).toBe('25/05 ter')
})

test('celular: escolher a data em Editar dia', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'só celular')
  await abrirApp(page)
  await page.getByRole('button', { name: 'Adicionar dia' }).click()
  await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
  await page.getByRole('button', { name: 'Editar dia' }).click()
  await page.getByLabel('Data do dia').fill('2027-05-25')
  await page.getByRole('button', { name: 'Pronto' }).click()
  await expect(page.locator('.folha-titulo b')).toHaveText('25/05 ter')
})

// ---------- ordem dos dias pela data (#42) ----------
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const ordem = async page => (await planoSalvo(page)).days.map(d => [d.date, d.uid])
const datas = async page => (await ordem(page)).map(([data]) => data)

test('PC: trocar as datas de dois dias troca os dias de lugar, e o dia em edição segue aberto', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  const [[, uid16], [, uid17]] = await ordem(page)
  const temas = (await planoSalvo(page)).days.map(d => d.title)
  await abrirAjustes(await diaPc(page, 0))
  const aberto = page.locator('.days .day.on')
  await aberto.getByLabel('Data do dia').fill('2027-05-17') // dois dias 17/05: a ordem entre eles fica
  expect((await ordem(page)).map(o => o[1]).slice(0, 2)).toEqual([uid16, uid17])
  await diaPc(page, 1)
  await aberto.getByLabel('Data do dia').focus()
  await aberto.getByLabel('Data do dia').fill('2027-05-16')
  expect((await ordem(page)).slice(0, 2)).toEqual([['16/05 dom', uid17], ['17/05 seg', uid16]])
  await expect(page.locator('.days .day').first()).toHaveClass(/\bon\b/) // o dia aberto é o mesmo, agora o 1º
  await expect(aberto.getByLabel('Tema do dia')).toHaveValue(temas[1])
  await expect(aberto.getByLabel('Data do dia')).toBeFocused()
  await expect(page.locator('.toast')).toContainText('Dias reordenados pela data')
})

test('PC: digitando a data, o dia só muda de lugar com Enter ou ao sair do campo', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  const antes = (await ordem(page)).map(o => o[1])
  await abrirAjustes(await diaPc(page, 2))
  const campo = page.locator('.days .day.on').getByLabel('Data do dia')
  const uid = antes[2]
  await campo.focus()
  // 1ª parte da data (mês ou dia, conforme o idioma do navegador): o "1" sozinho já seria uma data válida
  await page.keyboard.press('1')
  expect((await ordem(page)).map(o => o[1])).toEqual(antes)
  await expect(campo).toBeFocused()
  await page.keyboard.press('2')
  expect((await ordem(page)).map(o => o[1])).toEqual(antes)
  const nova = (await ordem(page)).find(o => o[1] === uid)[0]
  expect(nova).toMatch(/^(12\/05|18\/12)/)
  await page.keyboard.press('Enter')
  const depois = await ordem(page)
  expect(depois.findIndex(o => o[1] === uid)).toBe(nova.startsWith('12') ? 0 : antes.length - 1)
  await expect(campo).toBeFocused()
  await expect(campo).toHaveValue(nova.startsWith('12') ? '2027-05-12' : '2027-12-18')
})

test('PC: a data digitada também vale ao sair do campo', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC')
  await abrirApp(page)
  const uid = (await ordem(page))[2][1]
  await abrirAjustes(await diaPc(page, 2))
  await page.locator('.days .day.on').getByLabel('Data do dia').focus()
  await page.keyboard.type('12')
  await page.locator('.days .day.on').getByLabel('Saída do hotel').focus()
  expect([0, 5]).toContain((await ordem(page)).findIndex(o => o[1] === uid))
})

test('celular: a data mudada em Editar dia leva o dia para o lugar certo, e a janela segue no mesmo dia', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'só celular')
  await abrirApp(page)
  const uid = (await ordem(page))[0][1]
  await selecionarDia(page, 0)
  await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
  await page.getByRole('button', { name: 'Editar dia' }).click()
  await page.getByLabel('Data do dia').fill('2027-05-19')
  await expect(page.locator('.editar-dia h3')).toHaveText('Editar 19/05 qua')
  await page.getByLabel('Tema do dia').fill('Tema trocado')
  await page.getByRole('button', { name: 'Pronto' }).click()
  const { days } = await planoSalvo(page)
  expect(days.map(d => d.date)).toEqual(['17/05 seg', '18/05 ter', '19/05 qua', '19/05 qua', '20/05 qui', '21/05 sex'])
  expect(days.find(d => d.title === 'Tema trocado').uid).toBe(uid)
  await expect(page.locator('.folha-titulo')).toContainText('19/05 qua Tema trocado')
})

test('plano guardado fora de ordem abre em ordem, sem contar como alteração', async ({ page }) => {
  const plano = structuredClone(REFERENCIA)
  ;[plano.days[0].date, plano.days[1].date] = [plano.days[1].date, plano.days[0].date]
  const temas = plano.days.map(d => d.title)
  await abrirApp(page, { plano })
  expect((await datas(page)).slice(0, 3)).toEqual(['16/05 dom', '17/05 seg', '18/05 ter'])
  expect((await planoSalvo(page)).days.slice(0, 2).map(d => d.title)).toEqual([temas[1], temas[0]])
  expect(await page.evaluate(() => localStorage.getItem('nyc2027-editado-v1'))).toBeNull()
})

test('importar um arquivo fora de ordem põe os dias em ordem', async ({ page, isMobile }, testInfo) => {
  test.skip(isMobile, 'importação coberta no PC')
  await abrirApp(page)
  const plano = { ...structuredClone(REFERENCIA), version: 1 }
  const temas = plano.days.map(d => d.title)
  ;[plano.days[0].date, plano.days[1].date] = [plano.days[1].date, plano.days[0].date]
  const arquivo = testInfo.outputPath('fora-de-ordem.json')
  fs.writeFileSync(arquivo, JSON.stringify(plano))
  await page.locator('header').getByRole('button', { name: 'Importar' }).click()
  await page.locator('.modal input[type="file"]').setInputFiles(arquivo)
  await page.locator('.modal').getByRole('button', { name: 'Importar', exact: true }).click()
  await expect.poll(async () => (await planoSalvo(page)).days.slice(0, 2).map(d => [d.date, d.title]))
    .toEqual([['16/05 dom', temas[1]], ['17/05 seg', temas[0]]])
})

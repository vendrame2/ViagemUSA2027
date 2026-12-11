import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp, arrastar } from './helpers.js'

// Atividades próprias (refeições, descanso, check-in…) e horário fixo.
// Proposta de referência: 17/05 = Rockefeller 09:18, St. Patrick's 10:08, FAO 10:44, Top of the Rock 11:45–13:00.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
const ALMOCO = { uid: 'at1', atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'aqui' }, dur: 60, note: '', mode: 'auto' }
// plano de referência com o almoço no fim de 17/05 (ou na posição pos)
function comAlmoco(pos = null, extra = {}) {
  const p = structuredClone(REFERENCIA)
  const s = { ...structuredClone(ALMOCO), ...extra }
  if (pos === null) p.days[1].stops.push(s)
  else p.days[1].stops.splice(pos, 0, s)
  return p
}

// O dia i na tela: coluna no PC; no celular, escolhe o dia no seletor e usa a folha
async function diaNaTela(page, isMobile, i) {
  if (!isMobile) return page.locator('.day').nth(i)
  await page.locator('.seletor-dia button').nth(i + 1).click()
  return page.locator('.folha .day')
}

test('adicionar almoço: entra no fim, com ícone e sem número', async ({ page, isMobile }) => {
  await abrirApp(page)
  const agendados = isMobile ? null : await page.locator('header .sub').innerText()
  const dia = await diaNaTela(page, isMobile, 1)
  await dia.getByRole('button', { name: 'Adicionar atividade' }).click()
  await expect(page.locator('.modal')).toContainText('Adicionar atividade · 17/05 seg')
  await page.locator('.modal .chip-tipo', { hasText: 'Almoço' }).click()
  await expect(page.locator('.modal')).toHaveCount(0)
  await expect(dia.locator('.stop')).toHaveCount(5)
  await expect(dia.locator('.stop .t').last()).toHaveText('Almoço')
  await expect(dia.locator('.stop .num')).toHaveText(['1', '2', '3', '4', ''])
  await expect(dia.locator('.stop .num-atividade svg')).toHaveCount(1)
  await expect(page.locator('.pin')).toHaveCount(4)
  if (!isMobile) await expect(page.locator('header .sub')).toHaveText(agendados)
  await page.reload()
  const dia2 = await diaNaTela(page, isMobile, 1)
  await expect(dia2.locator('.stop')).toHaveCount(5)
  expect((await planoSalvo(page)).days[1].stops[4]).toMatchObject({ atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'aqui' }, dur: 60 })
})

test('atividade no hotel mostra a marca e o trecho até o hotel', async ({ page, isMobile }) => {
  await abrirApp(page)
  const dia = await diaNaTela(page, isMobile, 1)
  const trechos = await dia.locator('.leg:not(.volta)').count()
  await dia.getByRole('button', { name: 'Adicionar atividade' }).click()
  await page.locator('.modal .chip-tipo', { hasText: 'Descanso' }).click()
  await expect(dia.locator('.stop').last()).toContainText('no hotel')
  await expect(dia.locator('.leg:not(.volta)')).toHaveCount(trechos + 1)
})

test('arrastar a atividade para o meio do dia', async ({ page, isMobile }) => {
  test.skip(isMobile, 'arrastar com toque coberto em celular.spec.js')
  await abrirApp(page, { plano: comAlmoco() })
  const dia = page.locator('.day').nth(1)
  await arrastar(page, dia.locator('.stop').nth(4), dia.locator('.stop').nth(1))
  const nums = await dia.locator('.stop .num').allInnerTexts()
  expect(nums.filter(Boolean)).toEqual(['1', '2', '3', '4'])
  expect(nums.at(-1)).not.toBe('')
})

test('botão e chips de tipo com 44 px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'alvos de toque: celular')
  await abrirApp(page)
  const dia = await diaNaTela(page, isMobile, 1)
  const botao = dia.getByRole('button', { name: 'Adicionar atividade' })
  await botao.scrollIntoViewIfNeeded()
  const b = await botao.boundingBox()
  expect(b.width >= 43.5 && b.height >= 43.5, `+ atividade ${b.width}x${b.height}`).toBe(true)
  await botao.click()
  const chips = page.locator('.chip-tipo')
  await expect(chips).toHaveCount(15)
  for (const c of await chips.all()) {
    const box = await c.boundingBox()
    expect(box.width >= 43.5 && box.height >= 43.5, `${await c.innerText()} ${box.width}x${box.height}`).toBe(true)
  }
})

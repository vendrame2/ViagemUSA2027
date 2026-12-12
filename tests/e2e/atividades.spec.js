import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp, arrastar, diaPc, selecionarDia } from './helpers.js'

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
  if (!isMobile) return (await diaPc(page, i))
  await selecionarDia(page, i)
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
  const dia = (await diaPc(page, 1))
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

// ---------- painel da atividade e horário fixo ----------
async function abrirParada(page, isMobile, diaIdx, texto) {
  const dia = await diaNaTela(page, isMobile, diaIdx)
  await dia.locator('.stop', { hasText: texto }).locator('.t').click()
}

test('painel da atividade: título, horário fixo e onde', async ({ page, isMobile }) => {
  await abrirApp(page, { plano: comAlmoco() })
  await abrirParada(page, isMobile, 1, 'Almoço')
  const painel = page.locator('.painel-atividade')
  await expect(painel).toBeVisible()
  await painel.getByLabel('Título').fill('Almoço no deli')
  await painel.getByLabel('Horário fixo', { exact: true }).fill('13:30')
  await expect(painel.locator('.neste-dia')).toContainText('espera 30 min')
  await painel.getByLabel('No hotel').check()
  if (!isMobile) {
    const stop = (await diaPc(page, 1)).locator('.stop').last()
    await expect(stop.locator('.t')).toContainText('Almoço no deli')
    await expect(stop).toContainText('no hotel')
  }
  expect((await planoSalvo(page)).days[1].stops[4]).toMatchObject({ atividade: { tipo: 'almoco', titulo: 'Almoço no deli', onde: 'hotel' }, fixo: '13:30' })
})

test('trocar o tipo renomeia só o título padrão', async ({ page, isMobile }) => {
  await abrirApp(page, { plano: comAlmoco() })
  await abrirParada(page, isMobile, 1, 'Almoço')
  const painel = page.locator('.painel-atividade')
  await painel.getByLabel('Tipo').selectOption('jantar')
  await expect(painel.getByLabel('Título')).toHaveValue('Jantar')
  await painel.getByLabel('Título').fill('Pizza')
  await painel.getByLabel('Tipo').selectOption('lanche')
  await expect(painel.getByLabel('Título')).toHaveValue('Pizza')
  expect((await planoSalvo(page)).days[1].stops[4]).toMatchObject({ atividade: { tipo: 'lanche', titulo: 'Pizza', onde: 'aqui' }, dur: 60 })
})

test('título vazio volta ao rótulo do tipo', async ({ page, isMobile }) => {
  await abrirApp(page, { plano: comAlmoco() })
  await abrirParada(page, isMobile, 1, 'Almoço')
  const titulo = page.locator('.painel-atividade').getByLabel('Título')
  await titulo.fill('')
  await titulo.blur()
  await expect(titulo).toHaveValue('Almoço')
  expect((await planoSalvo(page)).days[1].stops[4].atividade.titulo).toBe('Almoço')
})

test('horário fixo num local: espera, atraso e tirar', async ({ page, isMobile }) => {
  test.skip(isMobile, 'linha do tempo do PC')
  await abrirApp(page)
  await abrirParada(page, false, 1, "St. Patrick's")
  const ficha = page.locator('.ficha')
  const stop = (await diaPc(page, 1)).locator('.stop', { hasText: "St. Patrick's" })
  await ficha.getByLabel('Horário fixo', { exact: true }).fill('10:30')
  await expect(stop.locator('.chip-espera')).toHaveText('espera 22 min')
  await expect(stop).toContainText('10:30')
  await ficha.getByLabel('Horário fixo', { exact: true }).fill('10:00')
  await expect(stop.locator('.fixo-atraso')).toHaveText('atraso 8 min')
  await expect(stop.locator('.chip-espera')).toHaveCount(0)
  expect((await planoSalvo(page)).days[1].stops[1].fixo).toBe('10:00')
  await ficha.getByRole('button', { name: 'Tirar horário fixo' }).click()
  await expect(stop.locator('.fixo-atraso, .chip-espera')).toHaveCount(0)
  expect((await planoSalvo(page)).days[1].stops[1].fixo).toBeUndefined()
})

test('mover a atividade e tirar com Desfazer', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mover coberto no PC')
  await abrirApp(page, { plano: comAlmoco() })
  await abrirParada(page, false, 1, 'Almoço')
  const d0 = REFERENCIA.days[0]
  await page.locator('.painel-atividade').getByLabel('Mover para outro dia').selectOption({ label: `${d0.date} ${d0.title}` })
  await expect(page.locator('.toast')).toContainText(`Almoço → ${d0.date}`)
  const dia0 = (await diaPc(page, 0))
  await expect(dia0.locator('.stop').last()).toContainText('Almoço')
  await dia0.locator('.stop').last().getByRole('button', { name: 'Tirar do dia' }).click()
  await expect(dia0.locator('.stop', { hasText: 'Almoço' })).toHaveCount(0)
  await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
  await expect(dia0.locator('.stop').last()).toContainText('Almoço')
})

test('tirar a atividade aberta fecha o painel', async ({ page, isMobile }) => {
  await abrirApp(page, { plano: comAlmoco() })
  await abrirParada(page, isMobile, 1, 'Almoço')
  await expect(page.locator('.painel-atividade')).toBeVisible()
  await page.locator('.painel-atividade').getByRole('button', { name: 'Tirar do dia' }).click()
  await expect(page.locator('.painel-atividade')).toHaveCount(0)
  expect((await planoSalvo(page)).days[1].stops).toHaveLength(4)
})

test('painel da atividade com alvos de 44 px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'alvos de toque: celular')
  await abrirApp(page, { plano: comAlmoco(null, { fixo: '13:30' }) })
  await abrirParada(page, isMobile, 1, 'Almoço')
  await expect(page.locator('.painel-atividade')).toBeVisible()
  const alvos = page.locator('.painel-atividade').locator('button, select, input, .onde label')
  for (const a of await alvos.all()) {
    if (!(await a.isVisible())) continue
    const b = await a.boundingBox()
    if (await a.evaluate(e => e.type === 'radio')) continue // o rótulo em volta é o alvo
    expect(b.width >= 43.5 && b.height >= 43.5, `${await a.evaluate(e => e.outerHTML.slice(0, 80))} ${b.width}x${b.height}`).toBe(true)
  }
})

// ---------- mapas, impressão e modo Agora ----------
const desc = { uid: 'at2', atividade: { tipo: 'descanso', titulo: 'Descanso', onde: 'hotel' }, dur: 60, note: '', mode: 'auto' }

test('mapa liga só posições reais', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mapa coberto no PC')
  // Rockefeller, almoço aqui, St. Patrick's, descanso no hotel, FAO, Top of the Rock: 6 trechos reais
  const p = comAlmoco(1)
  p.days[1].stops.splice(3, 0, structuredClone(desc))
  await abrirApp(page, { plano: p })
  await selecionarDia(page, 1)
  await expect(page.locator('.pin')).toHaveText(['1', '2', '3', '4'])
  await expect(page.locator('.leaflet-overlay-pane path')).toHaveCount(6)
})

test('dia só com atividade: sem pino nem linha', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mapa coberto no PC')
  await abrirApp(page)
  const dia = (await diaPc(page, 5))
  await dia.scrollIntoViewIfNeeded()
  await dia.getByRole('button', { name: 'Adicionar atividade' }).click()
  await page.locator('.modal .chip-tipo', { hasText: 'Check-out' }).click()
  await expect(dia.locator('.stop')).toHaveCount(1)
  await selecionarDia(page, 5)
  await expect(page.locator('.pin')).toHaveCount(0)
  await expect(page.locator('.leaflet-overlay-pane path')).toHaveCount(0)
})

test('impressão mostra a atividade e numera só os locais', async ({ page }) => {
  await abrirApp(page, { plano: comAlmoco(2, { fixo: '11:30' }) })
  await page.emulateMedia({ media: 'print' })
  const dia = page.locator('.impressao .imp-dia').nth(1)
  await expect(dia).toContainText('Almoço')
  await expect(dia).toContainText('horário fixo 11:30')
  const nums = await dia.locator('.imp-num').allInnerTexts()
  expect(nums.filter(Boolean)).toEqual(['1', '2', '3', '4'])
  expect(nums).toHaveLength(5)
  await expect(dia.locator('.imp-paradas li').nth(2).locator('.imp-trecho')).toHaveCount(0)
})

test('mapa impresso: pinos só dos locais', async ({ page, isMobile }) => {
  test.skip(isMobile, 'impressão coberta no PC')
  await page.addInitScript(() => { window.print = () => {} })
  await abrirApp(page, { plano: comAlmoco(2) })
  await page.getByRole('button', { name: 'Imprimir' }).click()
  await page.locator('.imprimir-box').getByLabel('Um dia', { exact: true }).check()
  await page.locator('.imprimir-box').getByLabel('Qual dia').selectOption({ index: 1 })
  await page.locator('.imprimir-box').getByLabel('Mapa do trajeto').check()
  await page.locator('.imprimir-box').getByRole('button', { name: 'Imprimir' }).click()
  await page.emulateMedia({ media: 'print' })
  const mapa = page.locator('.impressao .imp-mapa')
  await expect(mapa.locator('.pin')).toHaveText(['1', '2', '3', '4'])
  await expect(mapa.locator('.leaflet-overlay-pane path')).toHaveCount(5)
})

test('Agora: próxima é atividade aqui, sem Como chegar', async ({ page }) => {
  await abrirApp(page, { url: '?hoje=2027-05-17&hora=10:30', plano: comAlmoco(2) })
  const cartao = page.locator('.cartao-agora')
  await expect(cartao).toContainText("St. Patrick's")
  await expect(cartao).toContainText('Almoço')
  await expect(cartao.getByRole('link', { name: 'Como chegar' })).toHaveCount(0)
})

test('Agora: próxima é atividade no hotel, Como chegar leva ao hotel', async ({ page }) => {
  await abrirApp(page, { url: '?hoje=2027-05-17&hora=10:30', plano: comAlmoco(2, { atividade: { tipo: 'descanso', titulo: 'Descanso', onde: 'hotel' } }) })
  const cartao = page.locator('.cartao-agora')
  await expect(cartao).toContainText('Descanso')
  await expect(cartao.getByRole('link', { name: 'Como chegar' })).toHaveAttribute('href', /destination=40\.7527,-73\.9935/)
})

test('exportar e importar mantém atividades e horário fixo', async ({ page, isMobile }) => {
  test.skip(isMobile, 'exportação/importação cobertas no PC')
  await abrirApp(page, { plano: comAlmoco(2, { fixo: '11:30' }) })
  const [baixado] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar' }).click()])
  const arquivo = await baixado.path()
  await page.getByRole('button', { name: 'Importar' }).click()
  await page.setInputFiles('.modal input[type=file]', arquivo)
  await expect(page.locator('.modal textarea')).not.toHaveValue('')
  const paradas = page.locator('table.comparacao tr').filter({ has: page.locator('td', { hasText: /^Paradas/ }) })
  const total = String(REFERENCIA.days.reduce((n, d) => n + d.stops.length, 0) + 1)
  await expect(paradas.locator('td').nth(1)).toHaveText(total)
  await expect(paradas.locator('td').nth(2)).toContainText(total)
  await expect(paradas).not.toHaveClass(/perde/)
  await page.locator('.modal').getByRole('button', { name: 'Importar' }).click()
  await expect(page.locator('.modal')).toHaveCount(0)
  expect((await planoSalvo(page)).days[1].stops[2]).toMatchObject({ atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'aqui' }, fixo: '11:30', dur: 60 })
  await expect((await diaPc(page, 1)).locator('.stop').nth(2)).toContainText('Almoço')
})

// ---------- posição: atividade num endereço (#6) ----------
test.describe('posição', () => {
  const HOUSTON = { lat: '40.7224400', lon: '-73.9873270', display_name: '205, East Houston Street, Manhattan, New York, 10002, United States' }
  const ORLANDO = { lat: '28.5383', lon: '-81.3792', display_name: 'Orlando, Orange County, Florida, United States' }
  const COMPARTILHADO = "Katz's Delicatessen\n205 E Houston St, New York, NY 10002, United States\nhttps://maps.app.goo.gl/AbCdEf"
  async function abrirAlmoco(page, isMobile, plano = comAlmoco()) {
    await abrirApp(page, { plano })
    await abrirParada(page, isMobile, 1, 'Almoço')
    const painel = page.locator('.painel-atividade')
    await expect(painel).toBeVisible()
    return painel
  }
  async function localizar(painel, texto) {
    await painel.getByLabel('Num endereço').check()
    await painel.getByLabel('Endereço ou link').fill(texto)
    await painel.getByRole('button', { name: 'Localizar' }).click()
  }

  test('colar coordenadas grava a posição', async ({ page, isMobile }) => {
    const painel = await abrirAlmoco(page, isMobile)
    const trechos = isMobile ? 0 : await (await diaPc(page, 1)).locator('.leg:not(.volta)').count()
    await localizar(painel, '40.7536, -73.9832')
    await expect(painel.locator('.pa-posicao')).toContainText('Posição: 40.75360, -73.98320')
    expect((await planoSalvo(page)).days[1].stops[4].atividade).toMatchObject({ onde: 'local', pos: { lat: 40.7536, lng: -73.9832 } })
    if (!isMobile) await expect((await diaPc(page, 1)).locator('.leg:not(.volta)')).toHaveCount(trechos + 1)
  })

  test('coordenadas fora da área são recusadas', async ({ page, isMobile }) => {
    const painel = await abrirAlmoco(page, isMobile)
    await localizar(painel, '28.5383, -81.3792')
    await expect(page.locator('.toast')).toContainText('Fora da área de Nova York (destino deste dia)')
    expect((await planoSalvo(page)).days[1].stops[4].atividade.pos).toBeUndefined()
  })

  test('link curto avisa', async ({ page, isMobile }) => {
    const painel = await abrirAlmoco(page, isMobile)
    await localizar(painel, 'https://maps.app.goo.gl/AbCdEf')
    await expect(painel.locator('.pa-aviso')).toHaveText('Este link curto não traz a posição. Cole o endereço ou marque no mapa')
  })

  test('localizar endereço e escolher o resultado', async ({ page, isMobile }) => {
    const painel = await abrirAlmoco(page, isMobile)
    await page.route(/^https:\/\/nominatim\.openstreetmap\.org\//, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify([HOUSTON, ORLANDO]) }))
    await localizar(painel, COMPARTILHADO)
    const lista = painel.locator('.pa-resultados')
    await expect(lista.locator('button')).toHaveCount(1)
    await expect(lista).toContainText('© OpenStreetMap')
    await lista.locator('button').first().click()
    await expect(lista).toHaveCount(0)
    expect((await planoSalvo(page)).days[1].stops[4].atividade).toMatchObject({
      onde: 'local', pos: { lat: 40.72244, lng: -73.987327 }, endereco: "Katz's Delicatessen, 205 E Houston St, New York, NY 10002, United States",
    })
  })

  test('nada encontrado avisa', async ({ page, isMobile }) => {
    const painel = await abrirAlmoco(page, isMobile)
    await localizar(painel, COMPARTILHADO)
    await expect(painel.locator('.pa-aviso')).toHaveText('Nenhum lugar encontrado em Nova York')
    const { pos, endereco } = (await planoSalvo(page)).days[1].stops[4].atividade
    expect([pos, endereco]).toEqual([undefined, undefined]) // sem resultado nada é gravado
  })

  test('sem internet: Localizar desativado', async ({ page, isMobile }) => {
    test.skip(isMobile, 'coberto no PC')
    const painel = await abrirAlmoco(page, isMobile)
    await page.context().setOffline(true)
    await painel.getByLabel('Num endereço').check()
    await expect(painel.getByRole('button', { name: 'Localizar' })).toBeDisabled()
    await expect(painel.locator('.pa-aviso')).toHaveText('Sem internet: cole coordenadas ou marque no mapa')
    await page.context().setOffline(false)
  })

  test('Como chegar e Ver no Google Maps', async ({ page, isMobile }) => {
    test.skip(isMobile, 'coberto no PC')
    const painel = await abrirAlmoco(page, isMobile)
    await localizar(painel, '40.7536, -73.9832')
    await expect(painel.locator('.pa-posicao').getByRole('link', { name: 'Como chegar' })).toHaveAttribute('href', /destination=40\.7536,-73\.9832/)
    await expect(painel.locator('.pa-posicao').getByRole('link', { name: 'Ver no Google Maps' })).toHaveAttribute('href', /query=40\.7536,-73\.9832/)
  })

  test('endereço com alvos de 44 px e campos de 16 px', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'celular')
    const painel = await abrirAlmoco(page, isMobile, comAlmoco(null, { atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'local', pos: { lat: 40.7536, lng: -73.9832 } } }))
    await expect(painel.locator('.pa-endereco')).toBeVisible()
    const alvos = painel.locator('.pa-endereco button, .pa-endereco textarea, .pa-posicao a, .pa-endereco + * select')
    const ruins = []
    for (const a of await alvos.all()) {
      if (!(await a.isVisible())) continue
      const b = await a.boundingBox()
      const fs = await a.evaluate(e => parseFloat(getComputedStyle(e).fontSize))
      if (b.width < 43.5 || b.height < 43.5) ruins.push(`${await a.evaluate(e => e.outerHTML.slice(0, 60))} ${b.width}x${b.height}`)
      if (await a.evaluate(e => ['TEXTAREA', 'SELECT', 'INPUT'].includes(e.tagName)) && fs < 16) ruins.push(`fonte ${fs}`)
    }
    expect(ruins).toEqual([])
  })
})

// ---------- posição: pino e marcar no mapa (#6) ----------
test.describe('posição no mapa', () => {
  const B = { lat: 40.7536, lng: -73.9832 }
  const noLocal = (titulo = 'Almoço') => ({ atividade: { tipo: 'almoco', titulo, onde: 'local', pos: { ...B } } })
  // ponto do mapa sem pino, controle ou painel por cima (o enquadramento muda conforme o dia aberto)
  const pontoLivre = page => page.locator('.leaflet-container').evaluate(el => {
    const b = el.getBoundingClientRect()
    for (const [fx, fy] of [[0.75, 0.4], [0.85, 0.8], [0.6, 0.85], [0.9, 0.55], [0.7, 0.65], [0.8, 0.25], [0.65, 0.3]]) {
      const x = b.width * fx, y = b.height * fy
      const alvo = document.elementFromPoint(b.left + x, b.top + y)
      if (alvo && el.contains(alvo) && !alvo.closest('.leaflet-marker-icon, .leaflet-control, .leaflet-interactive')) return { x, y }
    }
    throw new Error('sem ponto livre no mapa')
  })

  test('pino próprio para atividade com posição', async ({ page, isMobile }) => {
    test.skip(isMobile, 'mapa coberto no PC')
    await abrirApp(page, { plano: comAlmoco(2, noLocal()) })
    await selecionarDia(page, 1)
    await expect(page.locator('.pin')).toHaveText(['1', '2', '3', '4'])
    await expect(page.locator('.pin-atividade')).toHaveCount(1)
    await expect(page.locator('.pin-atividade svg')).toHaveCount(1)
    await expect(page.locator('.leaflet-overlay-pane path')).toHaveCount(6)
    await page.locator('.pin-atividade').click()
    await expect(page.locator('.painel-atividade')).toBeVisible()
  })

  test('tooltip mostra o título como texto', async ({ page, isMobile }) => {
    test.skip(isMobile, 'tooltip coberto no PC')
    const titulo = '<img src=x onerror="window.__xss=1">'
    await abrirApp(page, { plano: comAlmoco(2, noLocal(titulo)) })
    await selecionarDia(page, 1)
    await page.locator('.pin-atividade').hover()
    await expect(page.locator('.leaflet-tooltip')).toContainText(titulo)
    await expect(page.locator('.leaflet-tooltip img')).toHaveCount(0)
    expect(await page.evaluate(() => window.__xss)).toBeUndefined()
  })

  test('marcar no mapa grava a posição', async ({ page, isMobile }) => {
    await abrirApp(page, { plano: comAlmoco() })
    await abrirParada(page, isMobile, 1, 'Almoço')
    const painel = page.locator('.painel-atividade')
    await painel.getByLabel('Num endereço').check()
    await painel.getByRole('button', { name: 'Marcar no mapa' }).click()
    await expect(page.locator('.faixa-marcar')).toContainText('Toque no mapa onde fica')
    await page.locator('.leaflet-container').click({ position: await pontoLivre(page) })
    await expect(page.locator('.faixa-marcar')).toHaveCount(0)
    const { pos, onde } = (await planoSalvo(page)).days[1].stops[4].atividade
    expect(onde).toBe('local')
    expect(pos.lat > 40.45 && pos.lat < 41 && pos.lng > -74.3 && pos.lng < -73.65, JSON.stringify(pos)).toBe(true)
    await expect(page.locator('.painel-atividade .pa-posicao')).toBeVisible()
  })

  test('cancelar a marcação', async ({ page, isMobile }) => {
    await abrirApp(page, { plano: comAlmoco() })
    await abrirParada(page, isMobile, 1, 'Almoço')
    const painel = page.locator('.painel-atividade')
    await painel.getByLabel('Num endereço').check()
    await painel.getByRole('button', { name: 'Marcar no mapa' }).click()
    await page.locator('.faixa-marcar').getByRole('button', { name: 'Cancelar' }).click()
    await expect(page.locator('.faixa-marcar')).toHaveCount(0)
    expect((await planoSalvo(page)).days[1].stops[4].atividade.pos).toBeUndefined()
    await expect(page.locator('.painel-atividade')).toBeVisible()
  })

  test('faixa de marcar com alvo de 44 px', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'celular')
    await abrirApp(page, { plano: comAlmoco() })
    await abrirParada(page, isMobile, 1, 'Almoço')
    await page.locator('.painel-atividade').getByLabel('Num endereço').check()
    await page.locator('.painel-atividade').getByRole('button', { name: 'Marcar no mapa' }).click()
    const b = await page.locator('.faixa-marcar').getByRole('button', { name: 'Cancelar' }).boundingBox()
    expect(b.width >= 43.5 && b.height >= 43.5, `${b.width}x${b.height}`).toBe(true)
  })
})

// ---------- posição: impressão e modo Agora (#6) ----------
test.describe('posição na impressão e no Agora', () => {
  const noLocal = extra => ({ atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'local', pos: { lat: 40.7536, lng: -73.9832 }, ...extra } })

  test('impressão mostra o endereço', async ({ page }) => {
    await abrirApp(page, { plano: comAlmoco(2, noLocal({ endereco: '205 E Houston St, New York' })) })
    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.impressao .imp-dia').nth(1)).toContainText('205 E Houston St, New York')
  })

  test('mapa impresso com pino da atividade', async ({ page, isMobile }) => {
    test.skip(isMobile, 'impressão coberta no PC')
    await page.addInitScript(() => { window.print = () => {} })
    await abrirApp(page, { plano: comAlmoco(2, noLocal()) })
    await page.getByRole('button', { name: 'Imprimir' }).click()
    await page.locator('.imprimir-box').getByLabel('Um dia', { exact: true }).check()
    await page.locator('.imprimir-box').getByLabel('Qual dia').selectOption({ index: 1 })
    await page.locator('.imprimir-box').getByLabel('Mapa do trajeto').check()
    await page.locator('.imprimir-box').getByRole('button', { name: 'Imprimir' }).click()
    await page.emulateMedia({ media: 'print' })
    const mapa = page.locator('.impressao .imp-mapa')
    await expect(mapa.locator('.pin-atividade')).toHaveCount(1)
    await expect(mapa.locator('.pin')).toHaveText(['1', '2', '3', '4'])
    await expect(mapa.locator('.leaflet-overlay-pane path')).toHaveCount(6)
  })

  test('Agora: Como chegar até a atividade com posição', async ({ page }) => {
    await abrirApp(page, { url: '?hoje=2027-05-17&hora=10:30', plano: comAlmoco(2, noLocal()) })
    await expect(page.locator('.cartao-agora')).toContainText('Almoço')
    await expect(page.locator('.cartao-agora').getByRole('link', { name: 'Como chegar' })).toHaveAttribute('href', /destination=40\.7536,-73\.9832/)
  })
})

// ---------- posição: correções da revisão (#6) ----------
test.describe('posição: revisão', () => {
  const B = { lat: 40.7536, lng: -73.9832 }
  const HOUSTON = { lat: '40.7224400', lon: '-73.9873270', display_name: '205, East Houston Street, Manhattan, New York, 10002, United States' }
  const JANTAR = { uid: 'at3', atividade: { tipo: 'jantar', titulo: 'Jantar', onde: 'aqui' }, dur: 75, note: '', mode: 'auto' }
  const comDuas = () => { const p = comAlmoco(); p.days[1].stops.push(structuredClone(JANTAR)); return p }
  // ponto do mapa sem pino, controle ou painel por cima (o enquadramento muda conforme o dia aberto)
  const pontoLivre = page => page.locator('.leaflet-container').evaluate(el => {
    const b = el.getBoundingClientRect()
    for (const [fx, fy] of [[0.75, 0.4], [0.85, 0.8], [0.6, 0.85], [0.9, 0.55], [0.7, 0.65], [0.8, 0.25], [0.65, 0.3]]) {
      const x = b.width * fx, y = b.height * fy
      const alvo = document.elementFromPoint(b.left + x, b.top + y)
      if (alvo && el.contains(alvo) && !alvo.closest('.leaflet-marker-icon, .leaflet-control, .leaflet-interactive')) return { x, y }
    }
    throw new Error('sem ponto livre no mapa')
  })
  async function abrir(page, isMobile, texto = 'Almoço') {
    await abrirParada(page, isMobile, 1, texto)
    const painel = page.locator('.painel-atividade')
    await expect(painel).toContainText('Onde')
    return painel
  }

  test('busca atrasada não aparece em outra atividade', async ({ page, isMobile }) => {
    test.skip(isMobile, 'coberto no PC')
    await abrirApp(page, { plano: comDuas() })
    await page.route(/^https:\/\/nominatim\.openstreetmap\.org\//, async r => {
      await new Promise(res => setTimeout(res, 1500))
      r.fulfill({ contentType: 'application/json', body: JSON.stringify([HOUSTON]) })
    })
    let painel = await abrir(page, false, 'Almoço')
    await painel.getByLabel('Num endereço').check()
    await painel.getByLabel('Endereço ou link').fill('205 E Houston St')
    await painel.getByRole('button', { name: 'Localizar' }).click()
    painel = await abrir(page, false, 'Jantar')
    await expect(painel.getByLabel('Título')).toHaveValue('Jantar')
    await painel.getByLabel('Num endereço').check()
    await page.waitForTimeout(2200)
    await expect(page.locator('.pa-resultados')).toHaveCount(0)
    const [almoco, jantar] = (await planoSalvo(page)).days[1].stops.slice(4)
    expect([almoco.atividade.pos, almoco.atividade.endereco, jantar.atividade.pos]).toEqual([undefined, undefined, undefined])
  })

  test('marcar não passa para outra atividade', async ({ page, isMobile }) => {
    test.skip(isMobile, 'coberto no PC; no celular, o Voltar')
    await abrirApp(page, { plano: comDuas() })
    const painel = await abrir(page, false, 'Almoço')
    await painel.getByLabel('Num endereço').check()
    await painel.getByRole('button', { name: 'Marcar no mapa' }).click()
    await expect(page.locator('.faixa-marcar')).toContainText('Toque no mapa onde fica: Almoço')
    await (await diaPc(page, 1)).locator('.stop', { hasText: 'Jantar' }).locator('.t').click()
    await expect(page.locator('.faixa-marcar')).toHaveCount(0)
  })

  test('voltar no celular cancela a marcação', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'celular')
    await abrirApp(page, { plano: comAlmoco() })
    const painel = await abrir(page, true)
    await painel.getByLabel('Num endereço').check()
    await painel.getByRole('button', { name: 'Marcar no mapa' }).click()
    await expect(page.locator('.faixa-marcar')).toBeVisible()
    await page.getByRole('button', { name: 'Voltar' }).click()
    await expect(page.locator('.faixa-marcar')).toHaveCount(0)
  })

  test('tela estreita: o painel sai da frente enquanto marca e volta depois', async ({ page, isMobile }) => {
    test.skip(isMobile, 'PC estreito / tablet deitado')
    await page.setViewportSize({ width: 1024, height: 768 })
    await abrirApp(page, { plano: comAlmoco() })
    const painel = await abrir(page, false)
    await painel.getByLabel('Num endereço').check()
    await painel.getByRole('button', { name: 'Marcar no mapa' }).click()
    await expect(page.locator('.ficha-painel')).toHaveCount(0)
    const b = await page.locator('.leaflet-container').boundingBox()
    await page.locator('.leaflet-container').click({ position: { x: b.width / 2, y: b.height / 2 } })
    await expect(page.locator('.faixa-marcar')).toHaveCount(0)
    await expect(page.locator('.ficha-painel .pa-posicao')).toBeVisible()
  })

  test('impressão só mostra o endereço com "Num endereço"', async ({ page }) => {
    await abrirApp(page, { plano: comAlmoco(2, { atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'hotel', pos: B, endereco: '205 E Houston St, New York' } }) })
    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.impressao .imp-dia').nth(1)).toContainText('Almoço')
    await expect(page.locator('.impressao .imp-dia').nth(1)).not.toContainText('205 E Houston St')
  })

  test('colar coordenadas apaga o endereço antigo', async ({ page, isMobile }) => {
    await abrirApp(page, { plano: comAlmoco(null, { atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'local', pos: { lat: 40.72244, lng: -73.98733 }, endereco: '205 E Houston St' } }) })
    const painel = await abrir(page, isMobile)
    await painel.getByLabel('Endereço ou link').fill('40.7536, -73.9832')
    await painel.getByRole('button', { name: 'Localizar' }).click()
    await expect(painel.locator('.pa-posicao')).toContainText('40.75360')
    const a = (await planoSalvo(page)).days[1].stops[4].atividade
    expect([a.pos, a.endereco]).toEqual([B, undefined])
  })

  test('marcar no mapa guarda o endereço digitado', async ({ page, isMobile }) => {
    await abrirApp(page, { plano: comAlmoco() })
    const painel = await abrir(page, isMobile)
    await painel.getByLabel('Num endereço').check()
    await painel.getByLabel('Endereço ou link').fill('205 E Houston St')
    await painel.getByRole('button', { name: 'Marcar no mapa' }).click()
    await page.locator('.leaflet-container').click({ position: await pontoLivre(page) })
    await expect(page.locator('.faixa-marcar')).toHaveCount(0)
    expect((await planoSalvo(page)).days[1].stops[4].atividade.endereco).toBe('205 E Houston St')
  })

  test('link sem posição avisa', async ({ page, isMobile }) => {
    await abrirApp(page, { plano: comAlmoco() })
    const painel = await abrir(page, isMobile)
    await painel.getByLabel('Num endereço').check()
    await painel.getByLabel('Endereço ou link').fill('https://www.google.com/maps/search/?api=1&query=Katz%27s')
    await painel.getByRole('button', { name: 'Localizar' }).click()
    await expect(painel.locator('.pa-aviso')).toHaveText('Este link não traz a posição. Cole o endereço ou marque no mapa')
  })
})

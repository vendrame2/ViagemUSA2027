import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp, diaPc, acaoDoTopo, selecionarDia } from './helpers.js'

// Dívida, rodada 4 (#23, #24, #25, #38). Dados FICTÍCIOS.
const REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
const U = REFERENCIA.days[1].stops.map(s => s.uid)
const AS_1005 = '?hoje=2027-05-17&hora=10:05' // no trecho Rockefeller → St. Patrick's
const MET = 'NYC-07-01'
const cartao = page => page.locator('.cartao-agora')
const andamento = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-andamento-sim-v1')))
const planoSalvo = page => page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-plan-v1')))
async function fichaDaParada(page, texto) {
  await (await diaPc(page, 1)).locator('.stop', { hasText: texto }).locator('.t').click()
  return page.locator('.ficha')
}
const linhaPb = (page, rotulo) => page.locator('.ficha .plano-b .pb-linha', { hasText: rotulo })

// ---------- Modo Agora e plano B ----------
test.describe('Agora e plano B (PC)', () => {
  test.skip(({ isMobile }) => isMobile, 'coberto no PC')

  test('−15/+15 do cartão têm nome acessível descritivo', async ({ page }) => {
    await abrirApp(page, { url: '?hoje=2027-05-17&hora=10:20' }) // St. Patrick's agora, pelo horário
    await expect(cartao(page).getByRole('button', { name: '15 min a menos' })).toHaveText('−15')
    await expect(cartao(page).getByRole('button', { name: '15 min a mais' })).toHaveText('+15')
  })

  test('Corrigir: hora apagada pela metade é recusada e não apaga o horário', async ({ page }) => {
    await abrirApp(page, { url: AS_1005 })
    await cartao(page).getByRole('button', { name: 'Cheguei', exact: true }).click()
    await cartao(page).getByRole('button', { name: 'Corrigir', exact: true }).click()
    const janela = page.getByRole('dialog', { name: /Corrigir horário/ })
    await janela.getByLabel('Chegou às').click()
    await page.keyboard.press('Backspace')
    await janela.getByRole('button', { name: 'Salvar' }).click()
    await expect(janela).toContainText('Hora inválida')
    expect((await andamento(page))[U[1]]).toEqual({ inicio: '10:05' })
  })

  test('ficha de parada dada como feita automaticamente não mostra "Saiu às" como fato', async ({ page }) => {
    await abrirApp(page, { url: '?hoje=2027-05-17&hora=10:50' }) // FAO Schwarz pelo horário
    await cartao(page).getByRole('button', { name: 'Cheguei', exact: true }).click()
    const ficha = await fichaDaParada(page, 'Rockefeller')
    await expect(ficha).toContainText('Dada como feita às 10:50')
    await expect(ficha).not.toContainText('Saiu às')
  })

  test('plano B: com o grupo só tendo chegado, diz "o grupo já chegou" (não "parada já feita")', async ({ page }) => {
    const p = structuredClone(REFERENCIA)
    p.days[1].stops[1].planoB = { chuva: MET }
    await abrirApp(page, { url: AS_1005, plano: p })
    await cartao(page).getByRole('button', { name: 'Cheguei', exact: true }).click()
    await fichaDaParada(page, "St. Patrick's")
    await expect(linhaPb(page, 'Com chuva')).toContainText('o grupo já chegou')
    await expect(linhaPb(page, 'Com chuva')).not.toContainText('parada já feita')
    await expect(linhaPb(page, 'Com chuva').getByRole('button', { name: /Usar/ })).toHaveCount(0)
  })

  test('plano B: Usar leva o mapa até o novo local e volta o transporte ao automático (Desfazer devolve)', async ({ page }) => {
    const p = structuredClone(REFERENCIA)
    p.days[1].stops[0].planoB = { chuva: 'NYC-05-01' } // Statue of Liberty, longe de Midtown
    p.days[1].stops[0].mode = 'subway'
    await abrirApp(page, { plano: p })
    await fichaDaParada(page, 'Rockefeller')
    await linhaPb(page, 'Com chuva').getByRole('button', { name: /Usar/ }).click()
    expect((await planoSalvo(page)).days[1].stops[0].mode).toBe('auto')
    const m = await page.locator('.main .mapwrap').boundingBox()
    await expect.poll(async () => {
      const b = await page.locator('.leaflet-marker-pane .pin.sel').boundingBox()
      return Boolean(b) && b.x >= m.x && b.x + b.width <= m.x + m.width && b.y >= m.y && b.y + b.height <= m.y + m.height
    }).toBe(true)
    await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
    expect((await planoSalvo(page)).days[1].stops[0].mode).toBe('subway')
  })

  test('no trecho até a parada, a linha do tempo diz "a caminho", como o cartão', async ({ page }) => {
    await abrirApp(page, { url: AS_1005 })
    const stp = (await diaPc(page, 1)).locator('.stop', { hasText: "St. Patrick's" })
    await expect(stp.locator('.selo-proxima')).toHaveText('a caminho')
    await expect(cartao(page)).toContainText('St. Patrick')
  })

  test('plano B: escolher uma sugestão devolve o foco ao botão "Usar"', async ({ page }) => {
    await abrirApp(page)
    await fichaDaParada(page, "St. Patrick's")
    const chuva = linhaPb(page, 'Com chuva')
    await chuva.getByRole('button', { name: /Escolher/ }).click()
    await chuva.locator('.pb-escolha button').first().click()
    expect(await page.evaluate(() => {
      const a = document.activeElement
      return a?.textContent.trim() === 'Usar' && a.closest('.pb-linha')?.textContent.includes('Com chuva')
    })).toBe(true)
  })
})

// ---------- curadoria: nota ----------
test.describe('nota da avaliação (PC)', () => {
  test.skip(({ isMobile }) => isMobile, 'coberto no PC')
  const abrirTimes = async page => {
    await page.locator('.item-local', { hasText: 'Times Square' }).locator('.il-nome, .nome, b').first().click()
    return page.locator('.ficha .avaliacao textarea')
  }

  test('espaços no começo da nota não somem enquanto digita', async ({ page }) => {
    await abrirApp(page)
    const nota = await abrirTimes(page)
    await nota.click()
    await page.keyboard.type('ab', { delay: 30 })
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('  bom', { delay: 30 }) // a nota vira só espaços no meio do caminho
    await expect(nota).toHaveValue('  bom')
  })

  test('digitar a nota não grava o plano a cada tecla; ao sair do campo fica gravada', async ({ page }) => {
    await abrirApp(page)
    const nota = await abrirTimes(page)
    await page.evaluate(() => {
      window.__gravacoes = 0
      const original = Storage.prototype.setItem
      Storage.prototype.setItem = function (k, v) { if (k === 'nyc2027-plan-v1') window.__gravacoes++; return original.call(this, k, v) }
    })
    await nota.click()
    await page.keyboard.type('fila grande cedo', { delay: 25 })
    expect(await page.evaluate(() => window.__gravacoes)).toBeLessThanOrEqual(2)
    await page.keyboard.press('Tab')
    await expect.poll(async () => (await planoSalvo(page)).curadoria?.['NYC-01-01']?.nota).toBe('fila grande cedo')
  })
})

// ---------- acessibilidade e visual ----------
test.describe('acessibilidade e visual (PC)', () => {
  test.skip(({ isMobile }) => isMobile, 'coberto no PC')
  const contraste = el => {
    const lum = c => { const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
    const s = getComputedStyle(el); const a = lum(s.color), b = lum(s.backgroundColor)
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  }

  test('"Descartado" marcado com contraste AA (≥ 4,5:1); "Sua avaliação" sem rótulo duplicado', async ({ page }) => {
    await abrirApp(page)
    await page.locator('.item-local', { hasText: 'Times Square' }).locator('.il-nome').click()
    const aval = page.locator('.ficha .avaliacao')
    await aval.getByRole('button', { name: 'Descartado' }).click()
    expect(await aval.getByRole('button', { name: 'Descartado' }).evaluate(contraste)).toBeGreaterThanOrEqual(4.5)
    expect(await aval.getAttribute('aria-label')).toBeNull()
    const id = await aval.getAttribute('aria-labelledby')
    await expect(page.locator(`#${id}`)).toHaveText('Sua avaliação')
  })

  test('painel da atividade: os rádios de "Onde" formam um grupo (mesmo name)', async ({ page }) => {
    await abrirApp(page)
    await (await diaPc(page, 0)).getByRole('button', { name: 'Adicionar atividade' }).click()
    await page.locator('.chip-tipo', { hasText: 'Almoço' }).first().click()
    await (await diaPc(page, 0)).locator('.stop', { hasText: 'Almoço' }).locator('.t').click()
    await expect(page.locator('.painel-atividade input[type=radio]')).toHaveCount(3)
    const nomes = await page.locator('.painel-atividade input[type=radio]').evaluateAll(rs => rs.map(r => r.name))
    expect(nomes.length).toBe(3)
    expect(new Set(nomes).size).toBe(1)
    expect(nomes[0]).not.toBe('')
  })

  test('aviso com Desfazer dado com uma janela aberta fica dentro dela (o leitor de tela alcança)', async ({ page }) => {
    const p = { ...structuredClone(REFERENCIA), eventos: [{ uid: 'e1', nome: 'Festival Fictício', inicio: '2027-05-17', status: 'previsao' }] }
    await abrirApp(page, { plano: p })
    await page.locator('header').getByRole('button', { name: 'Eventos' }).click()
    await page.locator('.eventos-viagem').getByRole('button', { name: 'Incluir no dia: Festival Fictício' }).click()
    await expect(page.locator('[role=dialog] .toast')).toContainText('Festival Fictício')
    await page.keyboard.press('Escape')
    await expect(page.locator('[role=dialog]')).toHaveCount(0)
    await expect(page.locator('.toast')).toContainText('Festival Fictício')
  })

  test('Esc enquanto uma janela ainda carrega não fecha a janela de baixo', async ({ page }) => {
    let liberar
    const segurando = new Promise(r => { liberar = r })
    await page.route(/\/assets\/ReservaParada-[\w-]+\.js$/, async r => { await segurando; await r.continue() })
    const p = structuredClone(REFERENCIA)
    p.days[1].stops[0].reserva = { status: 'confirmada', horario: '10:30' } // Rockefeller
    await abrirApp(page, { plano: p })
    await page.locator('header').getByRole('button', { name: 'Reservas' }).click()
    const lista = page.getByRole('dialog', { name: 'Reservas da viagem' })
    await lista.getByRole('button', { name: /Abrir reserva de Rockefeller/ }).click()
    await page.keyboard.press('Escape')
    await expect(lista).toBeVisible()
    liberar()
    await expect(page.getByRole('dialog', { name: /Reserva/ }).last()).toBeVisible()
  })

  test('"Versões" com o mesmo nome no botão, na janela e no aviso da importação', async ({ page }) => {
    await abrirApp(page)
    await acaoDoTopo(page, 'Versões')
    await expect(page.getByRole('dialog', { name: 'Versões', exact: true })).toBeVisible()
  })

  test('linha do dia recolhido: resumo no leitor de tela e sem " · " sobrando sem tema', async ({ page }) => {
    const p = structuredClone(REFERENCIA)
    p.days[2].title = ''
    await abrirApp(page, { plano: p })
    const l = page.locator('.days .day').nth(1).locator('.dia-linha')
    const desc = await l.getAttribute('aria-describedby')
    await expect(page.locator(`#${desc}`)).toContainText('paradas')
    await expect(page.locator('.days .day').nth(2).locator('.dia-linha')).toHaveAttribute('aria-label', 'Abrir 18/05 ter')
  })

  test('alça grava a largura só ao soltar (não a cada movimento)', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 })
    await abrirApp(page)
    await page.evaluate(() => {
      window.__prefs = 0
      const original = Storage.prototype.setItem
      Storage.prototype.setItem = function (k, v) { if (k === 'nyc2027-prefs-v1') window.__prefs++; return original.call(this, k, v) }
    })
    const b = await page.getByRole('separator', { name: 'Largura do mapa' }).boundingBox()
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    await page.mouse.down()
    for (let k = 1; k <= 20; k++) await page.mouse.move(b.x + b.width / 2 - 10 * k, b.y + b.height / 2)
    expect(await page.evaluate(() => window.__prefs)).toBe(0)
    await page.mouse.up()
    await expect.poll(() => page.evaluate(() => window.__prefs)).toBe(1)
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nyc2027-prefs-v1')).larguraMapa)).toBeGreaterThan(0.42)
  })

  test('vindo de "Todos" no celular durante a viagem, desligar "Todos os dias no mapa" abre hoje', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await abrirApp(page, { url: '?hoje=2027-05-17&hora=10:30' })
    await page.locator('.seletor-dia button').first().click()
    await page.setViewportSize({ width: 1400, height: 900 })
    await page.locator('.mapa-todos').click()
    await expect(page.locator('.days .day.on .dh .r1 b')).toHaveText('17/05 seg')
  })
})

// ---------- atividades, eventos e lançamentos ----------
test.describe('atividades, eventos e lançamentos (PC)', () => {
  test.skip(({ isMobile }) => isMobile, 'coberto no PC')

  test('horário fixo: apagar um pedaço da hora não tira o horário (nem o botão pisca)', async ({ page }) => {
    const p = structuredClone(REFERENCIA)
    p.days[1].stops[1].fixo = '10:30'
    await abrirApp(page, { plano: p })
    const ficha = await fichaDaParada(page, "St. Patrick's")
    await ficha.getByLabel('Horário fixo', { exact: true }).click()
    await page.keyboard.press('Backspace')
    await expect(ficha.getByRole('button', { name: 'Tirar horário fixo' })).toBeVisible()
    expect((await planoSalvo(page)).days[1].stops[1].fixo).toBe('10:30')
  })

  test('título da atividade apagado não fica vazio no plano; ao sair do campo volta ao tipo', async ({ page }) => {
    await abrirApp(page)
    await (await diaPc(page, 0)).getByRole('button', { name: 'Adicionar atividade' }).click()
    await page.locator('.chip-tipo', { hasText: 'Almoço' }).first().click()
    await (await diaPc(page, 0)).locator('.stop', { hasText: 'Almoço' }).locator('.t').click()
    const titulo = page.locator('.painel-atividade').getByLabel('Título')
    await titulo.fill('Almoço no deli')
    await titulo.fill('')
    const s = (await planoSalvo(page)).days[0].stops.at(-1)
    expect(s.atividade.titulo).toBe('Almoço no deli')
    await titulo.blur()
    await expect(titulo).toHaveValue('Almoço')
    expect((await planoSalvo(page)).days[0].stops.at(-1).atividade.titulo).toBe('Almoço')
  })

  test('evento novo: o campo Início vazio sugere a 1ª data da viagem ao ser tocado', async ({ page }) => {
    await abrirApp(page)
    await page.locator('header').getByRole('button', { name: 'Eventos' }).click()
    await page.getByRole('button', { name: 'Adicionar evento' }).click()
    const inicio = page.locator('.eventos-viagem').getByLabel('Início')
    await expect(inicio).toHaveValue('')
    await inicio.focus()
    await expect(inicio).toHaveValue('2027-05-16')
  })

  test('incluir o mesmo evento de novo avisa que ele já estava no roteiro', async ({ page }) => {
    const p = { ...structuredClone(REFERENCIA), eventos: [{ uid: 'e1', nome: 'Festival Fictício', inicio: '2027-05-17', status: 'previsao' }] }
    await abrirApp(page, { plano: p })
    await page.locator('header').getByRole('button', { name: 'Eventos' }).click()
    const incluir = page.locator('.eventos-viagem').getByRole('button', { name: 'Incluir no dia: Festival Fictício' })
    await incluir.click()
    await expect(page.locator('.toast')).not.toContainText('já estava')
    await incluir.click()
    await expect(page.locator('.toast')).toContainText('já estava em 17/05 seg')
  })
})

// ---------- correções da revisão final ----------
test('celular: aviso longo quebra a linha e o Desfazer fica na tela', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'só celular')
  const p = { ...structuredClone(REFERENCIA), eventos: [{ uid: 'e1', nome: 'Jazz no parque', inicio: '2027-05-17', horario: '19:00', status: 'previsao' }] }
  await abrirApp(page, { plano: p })
  await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
  await page.locator('.menu-lista').getByRole('button', { name: 'Eventos da viagem' }).click()
  const incluir = page.locator('.eventos-viagem').getByRole('button', { name: 'Incluir no dia: Jazz no parque' })
  await incluir.click()
  await incluir.click()
  const aviso = page.locator('.toast')
  await expect(aviso).toContainText('já estava em')
  const vw = page.viewportSize().width
  const b = await aviso.getByRole('button', { name: 'Desfazer' }).boundingBox()
  expect(b.x + b.width).toBeLessThanOrEqual(vw)
  expect(await aviso.evaluate(e => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
})

test.describe('revisão final (PC)', () => {
  test.skip(({ isMobile }) => isMobile, 'coberto no PC')

  test('evento novo: passar pelo Início sugerido e apertar Esc não pergunta se descarta', async ({ page }) => {
    const perguntas = []
    page.on('dialog', d => { perguntas.push(d.message()); d.dismiss() })
    await abrirApp(page)
    await page.locator('header').getByRole('button', { name: 'Eventos' }).click()
    await page.getByRole('button', { name: 'Adicionar evento' }).click()
    await page.locator('.eventos-viagem').getByLabel('Início').focus()
    await page.keyboard.press('Escape')
    await expect(page.locator('.eventos-viagem .custos-form')).toHaveCount(0)
    expect(perguntas).toEqual([])
  })

  test('Corrigir aberto pelo cartão Agora tem texto legível (não branco no branco)', async ({ page }) => {
    await abrirApp(page, { url: AS_1005 })
    await cartao(page).getByRole('button', { name: 'Cheguei', exact: true }).click()
    await cartao(page).getByRole('button', { name: 'Corrigir', exact: true }).click()
    const janela = page.getByRole('dialog', { name: /Corrigir horário/ })
    for (const el of [janela.locator('h3'), janela.locator('label').first(), janela.locator('.muted')]) {
      expect(await el.evaluate(e => getComputedStyle(e).color)).not.toBe('rgb(255, 255, 255)')
    }
  })
})

// ---------- topo do PC: menu "Mais" (decisão do dono, 12/12) ----------
test.describe('topo do PC', () => {
  test.skip(({ isMobile }) => isMobile, 'só PC')

  test('Versões, Proposta inicial e Limpar ficam no menu "Mais"', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 })
    await abrirApp(page)
    const topo = page.locator('header')
    for (const n of ['Versões', 'Proposta inicial', 'Limpar']) await expect(topo.getByRole('button', { name: n, exact: true })).toHaveCount(0)
    const mais = topo.getByRole('button', { name: 'Mais', exact: true })
    await expect(mais).toHaveAttribute('aria-haspopup', 'menu')
    await mais.click()
    await expect(page.getByRole('menuitem')).toHaveText(['Versões', 'Proposta inicial', 'Limpar'])
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(mais).toBeFocused()
    await mais.click()
    await page.getByRole('menuitem', { name: 'Versões' }).click()
    await expect(page.getByRole('dialog', { name: 'Versões', exact: true })).toBeVisible()
  })

  test('o topo fica numa linha só de 800 a 1600 px', async ({ page }) => {
    for (const w of [1600, 1100, 1024, 900, 800]) {
      await page.setViewportSize({ width: w, height: 800 })
      await abrirApp(page)
      const h = (await page.locator('header:has(h1)').boundingBox()).height
      expect(h, `altura do topo em ${w} px`).toBeLessThan(60)
    }
  })
})

// ---------- rodada 5 ----------
test.describe('rodada 5 (PC)', () => {
  test.skip(({ isMobile }) => isMobile, 'coberto no PC')

  test('restaurar a cópia guardada com itens inválidos avisa que eles continuam fora', async ({ page }) => {
    const p = structuredClone(REFERENCIA)
    p.eventos = [{ uid: 'ev1', nome: 'Feira Fictícia', inicio: '2027-02-30', status: 'previsao' }]
    await abrirApp(page, { plano: p })
    await page.locator('.toast').getByRole('button', { name: 'Ver versões' }).click()
    let pergunta = ''
    page.once('dialog', d => { pergunta = d.message(); d.dismiss() })
    await page.locator('.modal .versoes li.versao').first().getByRole('button', { name: 'Restaurar' }).click()
    await expect.poll(() => pergunta).toContain('continuam fora')
    expect(pergunta).toContain('Baixar')
  })

  test('nota colada com 600 caracteres fica com 500; curadoria malformada importada é avisada', async ({ page }) => {
    await abrirApp(page)
    await page.locator('.item-local', { hasText: 'Times Square' }).locator('.il-nome').click()
    const nota = page.locator('.ficha .avaliacao textarea')
    await nota.fill('x'.repeat(600))
    expect((await nota.inputValue()).length).toBe(500)
    await page.locator('header').getByRole('button', { name: 'Importar' }).click()
    const p = { ...structuredClone(REFERENCIA), curadoria: { 'NYC-01-01': { c: 'xyz' }, 'NYC-01-02': { c: 'quero' } } }
    await page.locator('.modal textarea').fill(JSON.stringify(p))
    await expect(page.locator('.modal')).toContainText('1 avaliação da curadoria ignorada')
  })
})

test.describe('rodada 5: interface (PC)', () => {
  test.skip(({ isMobile }) => isMobile, 'coberto no PC')

  test('Desfazer de "Incluir no dia" volta ao dia em que se estava', async ({ page }) => {
    const p = { ...structuredClone(REFERENCIA), eventos: [{ uid: 'e1', nome: 'Festival Fictício', inicio: '2027-05-17', status: 'previsao' }] }
    await abrirApp(page, { plano: p })
    await expect(page.locator('.days .day.on .dh .r1 b')).toHaveText('16/05 dom')
    await page.locator('header').getByRole('button', { name: 'Eventos' }).click()
    await page.locator('.eventos-viagem').getByRole('button', { name: 'Incluir no dia: Festival Fictício' }).click()
    await expect(page.locator('.days .day.on .dh .r1 b')).toHaveText('17/05 seg')
    await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
    await page.keyboard.press('Escape')
    await expect(page.locator('.days .day.on .dh .r1 b')).toHaveText('16/05 dom')
  })

  test('pelo horário, no trecho até o destino, a parada seguinte a ele é a "próxima"', async ({ page }) => {
    await abrirApp(page, { url: AS_1005 })
    const dia = await diaPc(page, 1)
    await expect(dia.locator('.stop', { hasText: "St. Patrick's" }).locator('.selo-proxima')).toHaveText('a caminho')
    await expect(dia.locator('.stop', { hasText: 'FAO Schwarz' }).locator('.selo-proxima')).toHaveText('próxima')
  })

  test('sem internet, o cartão Agora continua marcando', async ({ page, context }) => {
    await abrirApp(page, { url: AS_1005 })
    await context.setOffline(true)
    await cartao(page).getByRole('button', { name: 'Cheguei', exact: true }).click()
    await expect(cartao(page)).toContainText("St. Patrick's")
    expect((await andamento(page))[U[1]]).toEqual({ inicio: '10:05' })
    await context.setOffline(false)
  })

  test('duplicar o último dia numa tela baixa: a cópia aparece aberta e à vista', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 700 })
    await abrirApp(page)
    const ultimo = await diaPc(page, 5)
    await ultimo.getByRole('button', { name: 'Duplicar dia' }).click()
    const aberto = page.locator('.days .day.on')
    await expect(aberto).toHaveCount(1)
    const a = await aberto.boundingBox(), c = await page.locator('.days .cols').boundingBox()
    expect(a.y).toBeGreaterThanOrEqual(c.y - 1)
    expect(a.y).toBeLessThan(c.y + c.height)
  })

  test('coluna "Custo" do painel da viagem marca o valor estimado', async ({ page }) => {
    const det = JSON.parse(fs.readFileSync(new URL('../../docs/contrato-dados/locais-detalhes.exemplo.json', import.meta.url), 'utf8'))
    delete det.exemplo
    const p = structuredClone(REFERENCIA)
    p.grupo = { pessoas: [{ uid: 'p1', faixa: 'adulto' }] }
    await abrirApp(page, { plano: p, detalhes: det })
    await page.locator('header').getByRole('button', { name: 'Indicadores' }).click()
    const celulas = page.locator('.ind-viagem table tbody tr td:last-child')
    await expect(celulas.filter({ hasText: 'US$' }).first()).toContainText('est.')
  })
})

test.describe('rodada 5: celular', () => {
  test.skip(({ isMobile }) => !isMobile, 'só celular')

  test('ficha no celular sem ids repetidos da avaliação', async ({ page }) => {
    await abrirApp(page)
    // a mesma ficha (Rockefeller) aberta na aba Locais e na aba Roteiro: duas avaliações montadas
    await page.locator('.tabbar').getByRole('button', { name: 'Roteiro' }).click()
    await page.locator('.seletor-dia button').nth(2).click()
    await page.locator('.folha .day .stop', { hasText: 'Rockefeller' }).locator('.t').click()
    await page.locator('.tabbar').getByRole('button', { name: 'Locais' }).click()
    await page.locator('.item-local', { hasText: 'Rockefeller Center' }).locator('.il-nome').click()
    const ids = await page.locator('[id^="aval-tit"], .avaliacao h4[id]').evaluateAll(es => es.map(e => e.id))
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('plano B no celular: nome numa linha própria e lista de sugestões sem rolagem interna', async ({ page }) => {
    const p = structuredClone(REFERENCIA)
    p.days[1].stops[1].planoB = { chuva: MET }
    await abrirApp(page, { plano: p })
    await page.locator('.seletor-dia button').nth(2).click()
    await page.locator('.folha .day .stop', { hasText: "St. Patrick's" }).locator('.t').click()
    const linha = page.locator('.ficha .plano-b .pb-linha', { hasText: 'Com chuva' })
    const nome = await linha.locator('.pb-nome').boundingBox(), l = await linha.boundingBox()
    expect(nome.width).toBeGreaterThan(l.width * 0.6)
    const cansaco = page.locator('.ficha .plano-b .pb-linha', { hasText: 'Com cansaço' })
    await cansaco.getByRole('button', { name: /Escolher/ }).click()
    expect(await cansaco.locator('.pb-escolha ul').evaluate(u => getComputedStyle(u).overflowY)).toBe('visible')
  })

  test('320 px: o bloco Reservas do painel do dia não estoura', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 })
    const det = JSON.parse(fs.readFileSync(new URL('../../docs/contrato-dados/locais-detalhes.exemplo.json', import.meta.url), 'utf8'))
    delete det.exemplo
    await abrirApp(page, { detalhes: det })
    await selecionarDia(page, 1)
    await page.locator('.folha-resumo .ind-abrir, .folha-resumo .selo-alertas').first().click()
    const blocos = page.locator('.indicadores .ind-tiles > *')
    await expect(blocos.first()).toBeVisible()
    expect(await blocos.evaluateAll(es => es.filter(e => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > e.parentElement.getBoundingClientRect().right + 0.5).map(e => e.textContent.slice(0, 30)))).toEqual([])
    expect(await page.locator('.indicadores').evaluate(e => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
  })
})

// ---------- rodada 5: testes que faltavam no celular ----------
test.describe('rodada 5: cobertura no celular', () => {
  test.skip(({ isMobile }) => !isMobile, 'só celular')

  test('plano B no celular: ícone de cansaço na linha do tempo; Usar e Desfazer (a ficha acompanha)', async ({ page }) => {
    const p = structuredClone(REFERENCIA)
    p.days[1].stops[0].planoB = { cansaco: MET }
    await abrirApp(page, { plano: p })
    await selecionarDia(page, 1)
    const parada = page.locator('.folha .day .stop').first()
    await expect(parada.locator('[aria-label="tem plano B para cansaço"]')).toHaveCount(1)
    await parada.locator('.t').click()
    await page.locator('.ficha .plano-b .pb-linha', { hasText: 'Com cansaço' }).getByRole('button', { name: /Usar/ }).click()
    await expect(page.locator('.ficha .ficha-nome')).toContainText('Metropolitan')
    await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
    await expect(page.locator('.ficha .ficha-nome')).toContainText('Rockefeller')
    expect((await planoSalvo(page)).days[1].stops[0].id).toBe(p.days[1].stops[0].id)
  })

  test('incluir evento no celular: selo "previsão" na linha do tempo e Desfazer', async ({ page }) => {
    await abrirApp(page, { plano: { ...structuredClone(REFERENCIA), eventos: [{ uid: 'e1', nome: 'Festival Fictício', inicio: '2027-05-17', status: 'previsao' }] } })
    await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
    await page.locator('.menu-lista').getByRole('button', { name: 'Eventos da viagem' }).click()
    await page.locator('.eventos-viagem').getByRole('button', { name: 'Incluir no dia: Festival Fictício' }).click()
    await page.locator('.eventos-viagem').getByRole('button', { name: 'Fechar' }).click()
    await selecionarDia(page, 1)
    await expect(page.locator('.folha .day .stop', { hasText: 'Festival Fictício' }).locator('.selo-previsao')).toHaveText('previsão')
    await page.locator('.toast').getByRole('button', { name: 'Desfazer' }).click()
    await expect(page.locator('.folha .day .stop', { hasText: 'Festival Fictício' })).toHaveCount(0)
  })

  test('folga no "Editar dia" do celular muda o plano', async ({ page }) => {
    await abrirApp(page)
    await selecionarDia(page, 1)
    await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).click()
    await page.locator('.menu-lista').getByRole('button', { name: 'Editar dia' }).click()
    await page.locator('.editar-dia').getByLabel('Folga entre atividades').selectOption('15')
    await page.getByRole('button', { name: 'Pronto' }).click()
    expect((await planoSalvo(page)).days[1].folga).toBe(15)
  })
})

test.describe('rodada 5: revisão (PC)', () => {
  test.skip(({ isMobile }) => isMobile, 'coberto no PC')

  test('restaurar uma cópia comum (com a atividade de um evento tirado) não acusa itens inválidos', async ({ page }) => {
    // o evento é tirado com a atividade dele no roteiro: a atividade guarda a referência (para o Desfazer)
    const p = { ...structuredClone(REFERENCIA), eventos: [{ uid: 'e1', nome: 'Feira Fictícia', inicio: '2027-05-17', status: 'previsao' }] }
    await abrirApp(page, { plano: p })
    page.on('dialog', d => d.accept())
    await page.locator('header').getByRole('button', { name: 'Eventos' }).click()
    await page.locator('.eventos-viagem').getByRole('button', { name: 'Incluir no dia: Feira Fictícia' }).click()
    await page.locator('.eventos-viagem').getByRole('button', { name: 'Tirar Feira Fictícia' }).click()
    await page.keyboard.press('Escape')
    await acaoDoTopo(page, 'Limpar')
    let pergunta = ''
    await acaoDoTopo(page, 'Versões')
    page.removeAllListeners('dialog')
    page.once('dialog', d => { pergunta = d.message(); d.dismiss() })
    await page.locator('.modal .versoes li.versao').first().getByRole('button', { name: 'Restaurar' }).click()
    await expect.poll(() => pergunta).toContain('Restaurar a versão')
    expect(pergunta).not.toContain('continuam fora')
  })

  test('a tela de Versões mostra quando a cópia tem limites do esforço próprios', async ({ page }) => {
    const p = { ...structuredClone(REFERENCIA), limitesEsforco: { leve: 4, moderado: 8 } }
    await abrirApp(page, { plano: p })
    page.on('dialog', d => d.accept())
    await acaoDoTopo(page, 'Limpar')
    await acaoDoTopo(page, 'Versões')
    await expect(page.locator('.modal .versoes li.versao').first()).toContainText('limites do esforço próprios')
  })
})

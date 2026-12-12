// Correções da revisão independente (itens 1–10, exceto o 7, coberto em impressao.spec.js)
import { test, expect } from './fixtures.js'
import fs from 'node:fs'
import { abrirApp } from './helpers.js'

const URL_17 = '?hoje=2027-05-17&hora=10:30'
const fixture = JSON.parse(fs.readFileSync(new URL('../fixtures/plano-exemplo.json', import.meta.url)))

async function arrastarToque(page, de, para, passos = 8) {
  const cdp = await page.context().newCDPSession(page)
  const ponto = (x, y) => [{ x: Math.round(x), y: Math.round(y), id: 1 }]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: ponto(de.x, de.y) })
  for (let k = 1; k <= passos; k++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: ponto(de.x + (para.x - de.x) * k / passos, de.y + (para.y - de.y) * k / passos) })
    await page.waitForTimeout(10)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForTimeout(350)
}
const centro = async loc => { const b = await loc.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
const zoomDoMapa = page => page.locator('img.leaflet-tile').first().getAttribute('src').then(s => Number(s.split('/').slice(-3)[0]))

// 1 — simulação não contamina a viagem real
test('Feito na simulação fica fora das marcações reais', async ({ page }) => {
  await abrirApp(page, { url: URL_17 })
  await page.locator('.cartao-agora').getByRole('button', { name: 'Feito' }).click()
  const chaves = await page.evaluate(() => ({ real: localStorage.getItem('nyc2027-progress-v1'), sim: localStorage.getItem('nyc2027-progress-sim-v1') }))
  expect(chaves.real).toBeNull()
  expect(Object.keys(JSON.parse(chaves.sim))).toHaveLength(2)
})

// 2 — legibilidade e alvos de toque no celular (público com mobilidade ou visão reduzida)
test.describe('celular: legibilidade', () => {
  test.skip(({ isMobile }) => !isMobile, 'só celular')

  const contraste = (fg, bg = [255, 255, 255]) => {
    const L = c => { const v = c.map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] }
    const [a, b] = [L(fg), L(bg)].sort((x, y) => y - x)
    return (a + 0.05) / (b + 0.05)
  }
  const medir = (page, sel) => page.locator(sel).evaluateAll(els => els.filter(e => e.offsetParent || e.getClientRects().length).map(e => {
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e)
    return { sel: e.className?.baseVal ?? e.className, w: r.width, h: r.height, fs: parseFloat(cs.fontSize), cor: cs.color.match(/\d+/g).slice(0, 3).map(Number), txt: (e.innerText || '').trim().slice(0, 20) }
  }))

  // 17/05 com horário fixo (St. Patrick's espera, FAO atraso) e uma atividade no hotel: chips e marcas entram na medida
  const comFixos = () => {
    const p = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url)))
    const st = p.days[1].stops
    st[1].fixo = '10:30'
    st[2].fixo = '10:00'
    st.push({ uid: 'at-leg', atividade: { tipo: 'descanso', titulo: 'Descanso', onde: 'hotel' }, dur: 60, note: '', mode: 'auto' })
    return p
  }

  test('nenhum texto abaixo de 12 px nem conteúdo principal abaixo de 14 px', async ({ page }) => {
    await abrirApp(page, { url: URL_17, plano: comFixos() })
    await expect(page.locator('.folha .chip-espera')).toHaveCount(1)
    await expect(page.locator('.folha .fixo-atraso')).toHaveCount(1)
    await expect(page.locator('.folha .selo-hotel')).toHaveCount(1)
    const telas = []
    telas.push(await page.evaluate(() => [...document.querySelectorAll('.app *')].filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && !e.closest('.leaflet-container')).map(e => ({ fs: parseFloat(getComputedStyle(e).fontSize), txt: e.textContent.trim().slice(0, 25), c: e.className }))))
    await page.locator('.folha .stop', { hasText: 'FAO' }).locator('.t').tap()
    telas.push(await page.evaluate(() => [...document.querySelectorAll('.folha *')].filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => ({ fs: parseFloat(getComputedStyle(e).fontSize), txt: e.textContent.trim().slice(0, 25), c: e.className }))))
    const pequenos = telas.flat().filter(t => t.fs < 12)
    expect(pequenos, 'textos < 12px').toEqual([])
    // campos com menos de 16 px dão zoom automático no iPhone ao tocar
    const camposPequenos = (await medir(page, '.folha input:not([type=checkbox]):not([type=radio]), .folha select, .folha textarea')).filter(m => m.fs < 16)
    expect(camposPequenos.map(m => `${m.sel} ${m.fs}px`), 'campos < 16px').toEqual([])
    for (const sel of ['.folha .ficha-nome', '.folha .ficha-desc']) {
      const [m] = await medir(page, sel)
      expect(m.fs, sel).toBeGreaterThanOrEqual(14)
    }
    await page.getByRole('button', { name: 'Voltar' }).tap()
    for (const m of await medir(page, '.folha .stop .t, .ca-linha')) expect(m.fs, m.sel).toBeGreaterThanOrEqual(14)
  })

  test('alvos de toque com pelo menos 44 px', async ({ page }) => {
    await abrirApp(page, { url: URL_17 })
    const alvos = ['.tabbar button', '.seletor-dia button', '.roteiro-topo .menu-btn', '.mapa-btn', '.leaflet-control-zoom a', '.folha .stop .tirar', '.ca-acoes > *']
    await page.locator('.folha .stop', { hasText: 'FAO' }).locator('.t').tap()
    alvos.push('.voltar', '.stepper button', '.neste-dia button', '.neste-dia select', '.neste-dia input.fixo', '.ficha-acoes > *')
    let medidos = []
    for (const sel of alvos) medidos.push(...(await medir(page, sel)).map(m => ({ ...m, sel })))
    await page.locator('.tabbar button', { hasText: 'Locais' }).tap()
    for (const sel of ['.item-local .add', '.catalogo .chip', '.topo-m .menu-btn']) medidos.push(...(await medir(page, sel)).map(m => ({ ...m, sel })))
    await page.locator('.item-local').first().locator('.il-nome').tap()
    for (const sel of ['.folha.sobreposta .fechar']) medidos.push(...(await medir(page, sel)).map(m => ({ ...m, sel })))
    const pequenos = medidos.filter(m => m.w < 43.5 || m.h < 43.5).map(m => `${m.sel} ${Math.round(m.w)}x${Math.round(m.h)} ${m.txt}`)
    expect(pequenos, 'alvos < 44px').toEqual([])
  })

  test('textos secundários com contraste AA (≥ 4,5:1)', async ({ page }) => {
    await abrirApp(page)
    const sels = ['.folha .leg', '.tabbar button:not(.on)', '.seletor-dia button:not(.on)', '.folha .stop .m']
    let medidos = []
    for (const sel of sels) medidos.push(...(await medir(page, sel)).map(m => ({ ...m, sel })))
    await page.locator('.tabbar button', { hasText: 'Locais' }).tap()
    for (const sel of ['.il-meta', '.reg', '.catalogo .count']) medidos.push(...(await medir(page, sel)).map(m => ({ ...m, sel })))
    const ruins = medidos.filter(m => contraste(m.cor) < 4.5).map(m => `${m.sel} ${contraste(m.cor).toFixed(2)}`)
    expect(ruins, 'contraste < 4,5').toEqual([])
  })
})

// 4 — ponto azul some quando o rastreio para
test('ponto azul some ao sair da aba Roteiro', async ({ page, context, isMobile }) => {
  test.skip(!isMobile, 'abas só no celular')
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 40.7527, longitude: -73.9935 })
  await abrirApp(page)
  await page.getByRole('button', { name: 'Minha localização' }).tap()
  await expect(page.locator('.eu-ponto')).toHaveCount(1)
  await page.locator('.tabbar button', { hasText: 'Locais' }).tap()
  await page.locator('.tabbar button', { hasText: 'Roteiro' }).tap()
  await expect(page.locator('.eu-ponto')).toHaveCount(0)
})

// 5 — trocar de aba não reenquadra o mapa; "Ver no mapa" mostra o local
test.describe('celular: mapa ao trocar de aba', () => {
  test.skip(({ isMobile }) => !isMobile, 'só celular')

  test('zoom escolhido continua depois de ir a Locais e voltar', async ({ page }) => {
    await abrirApp(page)
    await page.waitForTimeout(600)
    const z0 = await zoomDoMapa(page)
    await page.locator('.leaflet-control-zoom-in').tap()
    await expect.poll(() => zoomDoMapa(page)).toBe(z0 + 1)
    await page.locator('.tabbar button', { hasText: 'Locais' }).tap()
    await page.locator('.tabbar button', { hasText: 'Roteiro' }).tap()
    await page.waitForTimeout(600)
    expect(await zoomDoMapa(page)).toBe(z0 + 1)
  })

  test('"Ver no mapa" de um local fora do dia mostra o pin na tela', async ({ page }) => {
    await abrirApp(page)
    await page.locator('.tabbar button', { hasText: 'Locais' }).tap()
    await page.locator('.item-local', { hasText: 'Nintendo NY' }).locator('.il-nome').tap()
    await page.getByRole('button', { name: 'Ver no mapa' }).tap()
    await page.waitForTimeout(800)
    const pin = await page.locator('.pin-local').boundingBox()
    const folha = await page.locator('.folha').boundingBox()
    expect(pin.x).toBeGreaterThan(0)
    expect(pin.x + pin.width).toBeLessThan(page.viewportSize().width)
    expect(pin.y + pin.height).toBeLessThan(folha.y)
  })

  // 6 — gesto rápido para baixo fecha a ficha sobreposta
  test('puxar a ficha para baixo em Locais fecha', async ({ page }) => {
    await abrirApp(page)
    await page.locator('.tabbar button', { hasText: 'Locais' }).tap()
    await page.locator('.item-local').first().locator('.il-nome').tap()
    await expect(page.locator('.folha.sobreposta')).toHaveCount(1)
    await page.waitForTimeout(400) // a folha sobe animada até "cheia"
    const alca = await centro(page.locator('.folha.sobreposta .folha-alca'))
    await arrastarToque(page, alca, { x: alca.x, y: alca.y + 200 }, 5)
    await expect(page.locator('.folha.sobreposta')).toHaveCount(0)
  })

  // 8 — menu "⋯" acessível com a folha cheia
  test('menu ⋯ fica por cima da folha cheia', async ({ page }) => {
    await abrirApp(page)
    const alca = await centro(page.locator('.folha-alca'))
    await arrastarToque(page, alca, { x: alca.x, y: 80 })
    await expect(page.locator('.folha')).toHaveAttribute('data-snap', 'cheia')
    await page.locator('.roteiro-topo').getByRole('button', { name: 'Mais ações' }).tap()
    for (const nome of ['Editar dia', 'Exportar', 'Importar']) await page.getByRole('button', { name: nome }).click({ trial: true, timeout: 2000 })
  })
})

// 9 — modo Agora acompanha a virada do dia com o app aberto
test('à meia-noite o app passa para o dia seguinte', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-05-17T03:58:00Z') }) // 16/05 23:58 em NY
  await abrirApp(page)
  await expect(page.locator('.seletor-dia [aria-selected="true"]')).toContainText('16')
  await page.clock.runFor('05:00')
  await expect(page.locator('.seletor-dia [aria-selected="true"]')).toContainText('17')
})

// 10 — app instalado (tela inicial) com a proposta intocada: lembrar de importar o plano
test.describe('app instalado', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const mm = window.matchMedia.bind(window)
      window.matchMedia = q => (q.includes('display-mode: standalone') ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q))
    })
  })

  test('mostra o aviso para importar quando o plano ainda é a proposta', async ({ page }) => {
    await abrirApp(page, { plano: 'proposta' })
    await expect(page.locator('.aviso-importar')).toContainText('Importe o plano')
    await page.locator('.aviso-importar').getByRole('button', { name: 'Entendi' }).click()
    await page.reload()
    await expect(page.locator('.aviso-importar')).toHaveCount(0)
  })

  test('não mostra o aviso quando o plano já foi editado', async ({ page }) => {
    const plano = structuredClone(fixture)
    plano.days[0].title = 'Chegada (editado)'
    await abrirApp(page, { plano })
    await expect(page.locator('.app')).toBeVisible()
    await expect(page.locator('.aviso-importar')).toHaveCount(0)
  })
})

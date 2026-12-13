import fs from 'node:fs'

const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')
const fixture = nome => fs.readFileSync(new URL('../fixtures/' + nome, import.meta.url), 'utf8')
const imagem = r => r.fulfill({ status: 200, contentType: 'image/png', body: PNG_1PX, headers: { 'access-control-allow-origin': '*' } })

// Rede local: os testes não batem nos servidores do OSM/Wikimedia a cada rodada
// (política de uso dos tiles e limite 429 da Wikimedia). As requisições continuam
// visíveis em page.on('request'), então dá para conferir os hosts usados.
// wiki: 'vazio' (sem fotos) ou 'fixture' (respostas gravadas de Times Square)
// detalhes: objeto (servido como consolidado), '404', 'malformado' ou 'real' (o arquivo publicado, sem interceptar).
// Padrão: consolidado vazio, para os testes não dependerem das rodadas reais.
const DETALHES_VAZIO = { schema: 'nyc2027-locais-detalhes', versao: 1, gerado_em: '2026-12-15', fontes: {}, locais: {} }
export async function redeLocal(page, { wiki = 'vazio', detalhes = DETALHES_VAZIO } = {}) {
  if (detalhes !== 'real') {
    await page.route(/\/dados\/locais-detalhes\.json$/, r => {
      if (detalhes === '404') return r.fulfill({ status: 404, body: 'not found' })
      if (detalhes === 'malformado') return r.fulfill({ contentType: 'application/json', body: '{"schema": "nyc2027-locais-det' })
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify(detalhes) })
    })
  }
  await page.route(/^https:\/\/[abc]\.tile\.openstreetmap\.org\//, imagem)
  await page.route(/^https:\/\/(upload|thumb)\.wikimedia\.org\//, imagem)
  await page.route(/^https:\/\/(commons\.wikimedia|en\.wikipedia)\.org\/w\/api\.php/, r => r.fulfill({
    contentType: 'application/json',
    body: wiki === 'fixture' ? fixture(r.request().url().includes('commons') ? 'wiki-commons.json' : 'wiki-wikipedia.json') : '{}',
  }))
  // busca de endereço (Nominatim): nada encontrado, a não ser que o teste registre a sua rota
  // (uma page.route registrada depois tem prioridade)
  await page.route(/^https:\/\/nominatim\.openstreetmap\.org\//, r => r.fulfill({ contentType: 'application/json', body: '[]' }))
  // rotas a pé (OSRM): uma linha com um ponto no meio, para dar para ver que não é reta.
  // Como o servidor público real, recusa (429) pedidos simultâneos.
  let emVoo = 0
  await page.route(/^https:\/\/routing\.openstreetmap\.de\//, async r => {
    if (emVoo > 0) return r.fulfill({ status: 429, contentType: 'text/html', body: '<html>Too Many Requests</html>' })
    emVoo++
    await new Promise(res => setTimeout(res, 60))
    emVoo--
    const [a, b] = r.request().url().split('/foot/')[1].split('?')[0].split(';').map(p => p.split(',').map(Number))
    const meio = [(a[0] + b[0]) / 2 + 0.004, (a[1] + b[1]) / 2 + 0.004] // desvio visível mesmo no zoom 12 (o Leaflet simplifica < 1 px)
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ routes: [{ geometry: { coordinates: [a, meio, b] } }] }) })
  })
}

// Abre o app com o localStorage limpo (e, opcionalmente, um plano já salvo)
// Os testes não dependem da proposta atual (que o dono revisa): por padrão abrem com a
// proposta de referência congelada em tests/fixtures. plano: 'proposta' usa a proposta atual.
const PROPOSTA_REFERENCIA = JSON.parse(fs.readFileSync(new URL('../fixtures/proposta-referencia.json', import.meta.url), 'utf8'))
export async function abrirApp(page, { url = './', plano = PROPOSTA_REFERENCIA, wiki = 'vazio', detalhes } = {}) {
  if (plano === 'proposta') plano = null
  await redeLocal(page, { wiki, ...(detalhes !== undefined && { detalhes }) })
  await page.goto(url)
  await page.evaluate(pl => {
    localStorage.clear()
    if (pl) localStorage.setItem('nyc2027-plan-v1', JSON.stringify(pl))
  }, plano)
  await page.goto(url)
  await page.waitForSelector('.app')
}

export const EMOJIS_MARCAS = /⭐|🧒|🪑|🌧️|🆕|🔁/u

// Arrasta com o mouse em ritmo humano, de um elemento até o fim de outro (lista ou parada)
export async function arrastar(page, de, para) {
  const a = await de.boundingBox(), b = await para.boundingBox()
  await page.mouse.move(a.x + a.width / 2, a.y + Math.min(14, a.height / 2))
  await page.mouse.down()
  // ritmo humano (~1,2 s): arrastes rápidos escondiam o autoscroll das colunas
  const passos = 40
  for (let k = 1; k <= passos; k++) {
    await page.mouse.move(a.x + a.width / 2 + (b.x + b.width / 2 - a.x - a.width / 2) * k / passos,
      a.y + 14 + (b.y + b.height - 6 - a.y - 14) * k / passos)
    await page.waitForTimeout(30)
  }
  // parar sobre o alvo antes de soltar (sob carga o Sortable processa o último movimento com atraso)
  const fx = b.x + b.width / 2, fy = b.y + b.height - 6
  await page.mouse.move(fx, fy - 2)
  await page.waitForTimeout(120)
  await page.mouse.move(fx, fy)
  await page.waitForTimeout(120)
  await page.mouse.up()
  await page.waitForTimeout(250)
}

// ---------- layout do PC (#40): dias empilhados, um aberto por vez ----------
// Dia N do PC aberto: se estiver recolhido (linha), toca na linha. Devolve o .day N.
export async function diaPc(page, i) {
  const dia = page.locator('.day').nth(i)
  const linha = dia.locator('.dia-linha')
  if (await linha.count()) await linha.click()
  return dia
}
// Escolhe o dia N: pelo seletor de dias quando ele está à vista (celular); no PC, abrindo o dia na pilha.
export async function selecionarDia(page, i) {
  const botao = page.locator('.seletor-dia button').nth(i + 1)
  if (await botao.isVisible()) await botao.click()
  else await diaPc(page, i)
}
// "Ajustes do dia" (data, saída, volta, folga, observação) recolhido: abre se estiver fechado
export async function abrirAjustes(dia) {
  const fechado = dia.locator('details.ajustes:not([open])')
  if (await fechado.count()) await fechado.locator('summary').click()
}
// o dia em foco: a aba marcada do seletor quando ele está à vista (celular); no PC, o cabeçalho do dia aberto
export const diaEmFoco = page => page.locator('.seletor-dia [aria-selected="true"]:visible, .days .day.on .dh .r1 b').first()

// Ações gerais do topo do PC: Versões, Proposta inicial e Limpar ficam no menu "Mais" (12/12)
export async function acaoDoTopo(page, nome) {
  const mais = page.locator('header').getByRole('button', { name: 'Mais', exact: true })
  if (await mais.isVisible()) {
    await mais.click()
    await page.getByRole('menuitem', { name: nome, exact: true }).click()
  } else await page.getByRole('button', { name: nome, exact: true }).click()
}

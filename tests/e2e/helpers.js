import fs from 'node:fs'

const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')
const fixture = nome => fs.readFileSync(new URL('../fixtures/' + nome, import.meta.url), 'utf8')
const imagem = r => r.fulfill({ status: 200, contentType: 'image/png', body: PNG_1PX, headers: { 'access-control-allow-origin': '*' } })

// Rede local: os testes não batem nos servidores do OSM/Wikimedia a cada rodada
// (política de uso dos tiles e limite 429 da Wikimedia). As requisições continuam
// visíveis em page.on('request'), então dá para conferir os hosts usados.
// wiki: 'vazio' (sem fotos) ou 'fixture' (respostas gravadas de Times Square)
export async function redeLocal(page, { wiki = 'vazio' } = {}) {
  await page.route(/^https:\/\/[abc]\.tile\.openstreetmap\.org\//, imagem)
  await page.route(/^https:\/\/(upload|thumb)\.wikimedia\.org\//, imagem)
  await page.route(/^https:\/\/(commons\.wikimedia|en\.wikipedia)\.org\/w\/api\.php/, r => r.fulfill({
    contentType: 'application/json',
    body: wiki === 'fixture' ? fixture(r.request().url().includes('commons') ? 'wiki-commons.json' : 'wiki-wikipedia.json') : '{}',
  }))
  await page.route(/^https:\/\/routing\.openstreetmap\.de\//, r => r.abort())
}

// Abre o app com o localStorage limpo (e, opcionalmente, um plano já salvo)
export async function abrirApp(page, { url = './', plano = null, wiki = 'vazio' } = {}) {
  await redeLocal(page, { wiki })
  await page.goto(url)
  await page.evaluate(pl => {
    localStorage.clear()
    if (pl) localStorage.setItem('nyc2027-plan-v1', JSON.stringify(pl))
  }, plano)
  await page.goto(url)
  await page.waitForSelector('.app')
}

export const EMOJIS_MARCAS = /⭐|🧒|🪑|🌧️|🆕|🔁/u

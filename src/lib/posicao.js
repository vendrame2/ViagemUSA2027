// Lê o que a pessoa colou: coordenadas, link longo do Google Maps, link sem posição (curto ou outro) ou
// endereço (texto compartilhado pelo Google Maps: nome, endereço e link). Função pura.
const N = '([-+]?\\d{1,3}(?:\\.\\d+)?)'
const VAZIO = { tipo: 'vazio' }

function par(lat, lng) {
  const p = { lat: Number(lat), lng: Number(lng) }
  return Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180 ? p : null
}
const comPos = p => (p ? { tipo: 'pos', pos: p } : null)

// Link longo: a posição do lugar (!3d!4d) vence q=/query=/ll=, que vencem o centro da tela (@)
const LINKS = [
  new RegExp(`!3d${N}!4d${N}`),
  new RegExp(`[?&](?:q|query|ll)=${N}(?:,|%2C)\\s*${N}`, 'i'),
  new RegExp(`@${N},${N}`),
]
// "40.7484, -73.9857", "40.7484 -73.9857" ou "40.7484° N, 73.9857° W" (º do teclado brasileiro também)
const COORDENADAS = new RegExp(`^${N}\\s*[°º]?\\s*([NS])?\\s*(?:,\\s*|\\s+)${N}\\s*[°º]?\\s*([EW])?$`, 'i')
// Graus, minutos e segundos, como o Google Maps mostra: 40°44'54.4"N 73°59'08.5"W (ou graus e minutos
// decimais: 40°44.906'N). Aceita º, as aspas "inteligentes" do iPhone (’ ”) e os símbolos ′ ″.
const MIN = "['’′]", SEG = `(?:["”″]|${MIN}{2})`
const GMS = `(\\d{1,3})\\s*[°º]\\s*(\\d{1,2}(?:\\.\\d+)?)\\s*${MIN}\\s*(?:(\\d{1,2}(?:\\.\\d+)?)\\s*${SEG})?\\s*`
const COORDENADAS_GMS = new RegExp(`^${GMS}([NS])\\s*,?\\s*${GMS}([EW])$`, 'i')
function grausDe(g, m, s, hemisferio) {
  const min = Number(m), seg = s === undefined ? 0 : Number(s)
  if (min >= 60 || seg >= 60 || (s !== undefined && !Number.isInteger(min))) return NaN
  return (Number(g) + min / 60 + seg / 3600) * (/[sw]/i.test(hemisferio) ? -1 : 1)
}
const LINK_CURTO = /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps)\//i
const QUALQUER_LINK = /https?:\/\/\S+/g

// Texto de um link com os escapes desfeitos (%2C → ",", "+" → espaço), para achar as coordenadas
function decodificado(link) {
  try { return decodeURIComponent(link.replace(/\+/g, ' ')) } catch { return link }
}

// Nome do lugar num link do Google Maps (#39): o trecho /maps/place/<nome>/ ou, na falta, o !2s<nome> de
// data=. Já vem com os escapes desfeitos. "Nome" que é coordenada ou vazio não conta; cortado no limite
// do título da atividade (60).
const NOME_MAX = 60
const SO_COORDENADAS = /^[-+]?\d{1,3}(?:\.\d+)?\s*,\s*[-+]?\d{1,3}(?:\.\d+)?$/
function nomeDoLink(link) {
  for (const re of [/\/maps\/place\/([^/@?]+)/, /!2s([^!]+)/]) {
    const n = re.exec(link)?.[1]?.trim()
    if (n && !SO_COORDENADAS.test(n)) return n.slice(0, NOME_MAX)
  }
  return ''
}
const comNome = (r, links) => { const nome = links.map(nomeDoLink).find(Boolean); return nome ? { ...r, nome } : r }

export function lerTexto(texto) {
  const t = typeof texto === 'string' ? texto.trim() : ''
  if (!t) return VAZIO
  // coordenadas de link só dentro dos links (um "@12,5" solto no texto não é posição)
  const links = (t.match(QUALQUER_LINK) || []).map(decodificado)
  for (const re of LINKS) {
    for (const link of links) {
      const m = link.match(re)
      const r = m && comPos(par(m[1], m[2]))
      if (r) return comNome(r, links)
    }
  }
  const c = t.match(COORDENADAS)
  if (c) {
    // com a letra do hemisfério, o sinal vem só dela (S e W negativos)
    const lat = c[2] ? Math.abs(Number(c[1])) * (/s/i.test(c[2]) ? -1 : 1) : Number(c[1])
    const lng = c[4] ? Math.abs(Number(c[3])) * (/w/i.test(c[4]) ? -1 : 1) : Number(c[3])
    const r = comPos(par(lat, lng))
    if (r) return r
  }
  const g = t.match(COORDENADAS_GMS)
  if (g) {
    const lat = grausDe(g[1], g[2], g[3], g[4]), lng = grausDe(g[5], g[6], g[7], g[8])
    const r = Number.isFinite(lat) && Number.isFinite(lng) && comPos(par(lat, lng))
    if (r) return r
  }
  const linhas = t.replace(QUALQUER_LINK, '').split('\n').map(l => l.trim()).filter(Boolean)
  if (!linhas.length) return { tipo: LINK_CURTO.test(t) ? 'link-curto' : 'link-sem-posicao' }
  const endereco = linhas.join(', ')
  // o nome do lugar (1ª linha do texto compartilhado) nem sempre é conhecido do OpenStreetMap
  // texto compartilhado pelo Google Maps: a 1ª linha é o nome do lugar (sugestão de título, #39)
  return { tipo: 'endereco', ...(linhas.length > 1 && { nome: linhas[0].slice(0, NOME_MAX) }), endereco, consultas: linhas.length > 1 ? [endereco, linhas.slice(1).join(', ')] : [endereco] }
}

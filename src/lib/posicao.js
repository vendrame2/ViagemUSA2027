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
// "40.7484, -73.9857", "40.7484 -73.9857" ou "40.7484° N, 73.9857° W"
const COORDENADAS = new RegExp(`^${N}\\s*°?\\s*([NS])?\\s*(?:,\\s*|\\s+)${N}\\s*°?\\s*([EW])?$`, 'i')
const LINK_CURTO = /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps)\//i
const QUALQUER_LINK = /https?:\/\/\S+/g

// Texto de um link com os escapes desfeitos (%2C → ",", "+" → espaço), para achar as coordenadas
function decodificado(link) {
  try { return decodeURIComponent(link.replace(/\+/g, ' ')) } catch { return link }
}

export function lerTexto(texto) {
  const t = typeof texto === 'string' ? texto.trim() : ''
  if (!t) return VAZIO
  // coordenadas de link só dentro dos links (um "@12,5" solto no texto não é posição)
  const links = (t.match(QUALQUER_LINK) || []).map(decodificado)
  for (const re of LINKS) {
    for (const link of links) {
      const m = link.match(re)
      const r = m && comPos(par(m[1], m[2]))
      if (r) return r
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
  const linhas = t.replace(QUALQUER_LINK, '').split('\n').map(l => l.trim()).filter(Boolean)
  if (!linhas.length) return { tipo: LINK_CURTO.test(t) ? 'link-curto' : 'link-sem-posicao' }
  const endereco = linhas.join(', ')
  // o nome do lugar (1ª linha do texto compartilhado) nem sempre é conhecido do OpenStreetMap
  return { tipo: 'endereco', endereco, consultas: linhas.length > 1 ? [endereco, linhas.slice(1).join(', ')] : [endereco] }
}

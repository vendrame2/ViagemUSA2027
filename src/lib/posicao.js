// Lê o que a pessoa colou: coordenadas, link longo do Google Maps, link curto (sem posição) ou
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

export function lerTexto(texto) {
  const t = typeof texto === 'string' ? texto.trim() : ''
  if (!t) return VAZIO
  for (const re of LINKS) {
    const m = t.match(re)
    const r = m && comPos(par(m[1], m[2]))
    if (r) return r
  }
  const c = t.match(COORDENADAS)
  if (c) {
    const lat = Number(c[1]) * (/s/i.test(c[2] || '') ? -1 : 1)
    const lng = Number(c[3]) * (/w/i.test(c[4] || '') ? -1 : 1)
    const r = comPos(par(lat, lng))
    if (r) return r
  }
  const linhas = t.replace(QUALQUER_LINK, '').split('\n').map(l => l.trim()).filter(Boolean)
  if (!linhas.length) return LINK_CURTO.test(t) ? { tipo: 'link-curto' } : VAZIO
  const endereco = linhas.join(', ')
  // o nome do lugar (1ª linha do texto compartilhado) nem sempre é conhecido do OpenStreetMap
  return { tipo: 'endereco', endereco, consultas: linhas.length > 1 ? [endereco, linhas.slice(1).join(', ')] : [endereco] }
}

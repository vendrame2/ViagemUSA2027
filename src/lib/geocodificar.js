// Localiza um endereço pelo OpenStreetMap (Nominatim), só quando a pessoa toca "Localizar".
// Regras do serviço: nada de busca enquanto digita, no máximo uma consulta por segundo, crédito
// ao OpenStreetMap e resultados guardados (aqui no aparelho, como as rotas a pé).
// Devolve [{ lat, lng, nome }] dentro da área do destino, [] se nada foi achado, ou null se a
// consulta falhou (sem internet, limite do serviço…).
import { dentroDaArea } from './destinos.js'

export const CHAVE_GEO = 'nyc2027-geo-v1'
const URL_NOMINATIM = 'https://nominatim.openstreetmap.org/search'

// no máximo GEO_MAX consultas guardadas: sai a mais antiga (a ordem das chaves é a de gravação)
export const GEO_MAX = 100
export function aparar(c, max = GEO_MAX) {
  const chaves = Object.keys(c)
  return chaves.length <= max ? c : Object.fromEntries(chaves.slice(-max).map(k => [k, c[k]]))
}
function lerCache() {
  try { const c = JSON.parse(localStorage.getItem(CHAVE_GEO)); return c && typeof c === 'object' && !Array.isArray(c) ? aparar(c) : {} } catch { return {} }
}
let cache = lerCache()
function guardar(chave, lista) {
  delete cache[chave]
  cache[chave] = lista
  cache = aparar(cache)
  try { localStorage.setItem(CHAVE_GEO, JSON.stringify(cache)) } catch { /* sem espaço: fica só na memória */ }
}

export function urlBusca(q, area) {
  const p = new URLSearchParams({
    q, format: 'jsonv2', limit: '5', countrycodes: 'us',
    viewbox: [area.oeste, area.norte, area.leste, area.sul].join(','), bounded: '1',
  })
  return `${URL_NOMINATIM}?${p}`
}

// No máximo uma consulta por segundo, também entre toques diferentes (ex.: tentar de novo após erro)
let ultimaConsulta = -Infinity

async function consultar(q, area, esperar) {
  const chave = [q, area.oeste, area.norte, area.leste, area.sul].join('|')
  if (cache[chave]) return cache[chave]
  const falta = 1000 - (Date.now() - ultimaConsulta)
  if (falta > 0) await esperar(falta)
  ultimaConsulta = Date.now()
  let r
  try { r = await fetch(urlBusca(q, area)) } catch { return null }
  if (!r.ok) return null
  let lista
  try { lista = await r.json() } catch { return null }
  if (!Array.isArray(lista)) return null
  const achados = lista
    .map(x => ({ lat: Number(x.lat), lng: Number(x.lon), nome: String(x.display_name || '') }))
    .filter(x => dentroDaArea(x, area))
  guardar(chave, achados)
  return achados
}

const pausa = ms => new Promise(r => setTimeout(r, ms))

// consultas: [texto inteiro, texto sem a 1ª linha (o nome do lugar)?] — a 2ª só se a 1ª não achar nada
export async function buscarEndereco(consultas, area, { esperar = pausa } = {}) {
  const primeira = await consultar(consultas[0], area, esperar)
  if (primeira === null || primeira.length || !consultas[1]) return primeira
  return consultar(consultas[1], area, esperar)
}

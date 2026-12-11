// Localiza um endereço pelo OpenStreetMap (Nominatim), só quando a pessoa toca "Localizar".
// Regras do serviço: nada de busca enquanto digita, no máximo uma consulta por segundo, crédito
// ao OpenStreetMap e resultados guardados (aqui no aparelho, como as rotas a pé).
// Devolve [{ lat, lng, nome }] dentro da área do destino, [] se nada foi achado, ou null se a
// consulta falhou (sem internet, limite do serviço…).
import { dentroDaArea } from './destinos.js'

export const CHAVE_GEO = 'nyc2027-geo-v1'
const URL_NOMINATIM = 'https://nominatim.openstreetmap.org/search'

function lerCache() { try { return JSON.parse(localStorage.getItem(CHAVE_GEO)) || {} } catch { return {} } }
const cache = lerCache()
function guardar(chave, lista) {
  cache[chave] = lista
  try { localStorage.setItem(CHAVE_GEO, JSON.stringify(cache)) } catch { /* sem espaço: fica só na memória */ }
}

export function urlBusca(q, area) {
  const p = new URLSearchParams({
    q, format: 'jsonv2', limit: '5', countrycodes: 'us',
    viewbox: [area.oeste, area.norte, area.leste, area.sul].join(','), bounded: '1',
  })
  return `${URL_NOMINATIM}?${p}`
}

async function consultar(q, area) {
  const chave = [q, area.oeste, area.norte, area.leste, area.sul].join('|')
  if (cache[chave]) return cache[chave]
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
  const primeira = await consultar(consultas[0], area)
  if (primeira === null || primeira.length || !consultas[1]) return primeira
  await esperar(1000)
  return consultar(consultas[1], area)
}

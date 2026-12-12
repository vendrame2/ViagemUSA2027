// Rota a pé pelas ruas (OSRM do OpenStreetMap). Devolve [[lat, lng], …] ou null se falhar
// (quem chama desenha a linha reta).
// O servidor público recusa rajadas (HTTP 429): os pedidos vão em fila, um de cada vez, com um
// intervalo; um 429 espera e tenta de novo. As rotas não mudam, então ficam guardadas no aparelho.
import { ref } from 'vue'
export { comprimentoKm } from './calculos.js'

const URL_OSRM = 'https://routing.openstreetmap.de/routed-foot/route/v1/foot/'
const CHAVE = 'nyc2027-rotas-v1'
const INTERVALO_MS = 300
const TENTATIVAS = 4
const ESPERA_429_MS = 2000

const espera = ms => new Promise(r => setTimeout(r, ms))
function lerCache() { try { return JSON.parse(localStorage.getItem(CHAVE)) || {} } catch { return {} } }
const cache = lerCache()
// muda a cada rota guardada: os painéis que somam a caminhada pelas ruas recalculam
export const versaoRotas = ref(0)
const chaveDe = (a, b) => [a.lat, a.lng, b.lat, b.lng].join()
// rota já guardada neste aparelho (sem buscar); null se não há
export const rotaGuardada = (a, b) => cache[chaveDe(a, b)] || null
function guardar(key, rota) {
  cache[key] = rota
  versaoRotas.value++
  try { localStorage.setItem(CHAVE, JSON.stringify(cache)) } catch { /* sem espaço: fica só na memória */ }
}

let fila = Promise.resolve()
const naFila = fn => { const p = fila.then(fn); fila = p.then(() => espera(INTERVALO_MS), () => espera(INTERVALO_MS)); return p }

async function buscar(a, b) {
  for (let t = 1; t <= TENTATIVAS; t++) {
    let r
    // até 10 s por pedido: conexão que não responde (estação de metrô) não trava a fila
    const signal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(10000) : undefined
    try { r = await fetch(`${URL_OSRM}${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`, { signal }) } catch { return null }
    if (r.status === 429) {
      const depois = Number(r.headers?.get?.('retry-after')) * 1000
      await espera(depois > 0 ? depois : ESPERA_429_MS * t)
      continue
    }
    try {
      const j = await r.json()
      return j.routes[0].geometry.coordinates.map(([x, y]) => [y, x])
    } catch { return null }
  }
  return null
}

export async function rotaAPe(a, b) {
  const key = chaveDe(a, b)
  if (cache[key]) return cache[key]
  const rota = await naFila(() => (cache[key] ? cache[key] : buscar(a, b)))
  if (rota) guardar(key, rota)
  return rota
}

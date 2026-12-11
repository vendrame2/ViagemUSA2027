// Plano B de uma parada (local do catálogo): a alternativa para chuva e a alternativa para cansaço,
// também locais do catálogo. Funções puras: normalização, sugestões, busca e a troca.
import { hav } from './calculos.js'
import { DUR } from '../data/proposta.js'

export const MOTIVOS = [
  { k: 'chuva', rotulo: 'Com chuva', marca: '🌧️' },
  { k: 'cansaco', rotulo: 'Com cansaço', marca: '🪑' },
]
const CHAVES = MOTIVOS.map(m => m.k)

// Só ids do catálogo, diferentes do próprio local; vazio → undefined (o campo sai da parada)
export function normalizarPlanoB(pb, stopId, byId) {
  if (!pb || typeof pb !== 'object' || Array.isArray(pb)) return undefined
  const r = {}
  for (const k of CHAVES) if (typeof pb[k] === 'string' && Object.hasOwn(byId, pb[k]) && pb[k] !== stopId) r[k] = pb[k]
  return Object.keys(r).length ? r : undefined
}

// Durações já planejadas de locais que estão no plano B ({ id: minutos }): ao trocar de volta, a
// parada recupera a duração que tinha, não a padrão. Só ids presentes no plano B, inteiros >= 0.
export function normalizarDurPlanoB(dp, planoB, byId) {
  if (!dp || typeof dp !== 'object' || !planoB) return undefined
  const ids = Object.values(planoB)
  const r = {}
  for (const [id, m] of Object.entries(dp)) if (ids.includes(id) && Object.hasOwn(byId, id) && Number.isInteger(m) && m >= 0) r[id] = m
  return Object.keys(r).length ? r : undefined
}

const SERVE = {
  chuva: i => i.flags.includes('🌧️'),
  cansaco: i => i.flags.includes('🪑') || i.effort === 'Baixo',
}
// sem acento, minúsculas e sem pontuação ("St. Patrick's" e "st patricks" casam)
const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, '')
// fora: o próprio local e os que já estão no dia
const candidatos = (day, items) => {
  const usados = new Set(day.stops.map(s => s.id).filter(Boolean))
  return items.filter(i => !usados.has(i.id))
}

// Até 6 locais que servem para o motivo, do mais perto para o mais longe da parada
export function sugestoesPlanoB(day, stopIdx, motivo, items, byId) {
  const origem = byId[day.stops[stopIdx]?.id]
  if (!origem || !SERVE[motivo]) return []
  // para cansaço, locais de descanso (🪑) antes dos que só têm esforço baixo (lojas, por exemplo)
  const grupo = i => (motivo === 'cansaco' && !i.flags.includes('🪑') ? 1 : 0)
  return candidatos(day, items).filter(SERVE[motivo])
    .map(i => ({ i, g: grupo(i), d: hav(origem, i) })).sort((a, b) => a.g - b.g || a.d - b.d).slice(0, 6).map(x => x.i)
}

// Busca por nome (sem acento, todas as palavras), até 8
export function buscarAlternativas(texto, day, stopIdx, items) { // eslint-disable-line no-unused-vars
  const termos = semAcento(texto || '').split(/\s+/).filter(Boolean)
  if (!termos.length) return []
  return candidatos(day, items).filter(i => { const n = semAcento(i.name); return termos.every(t => n.includes(t)) }).slice(0, 8)
}

// Novos valores da parada ao usar o plano B: o local alternativo e o original no lugar dele em todo
// motivo que apontava para a alternativa (trocar de novo volta exatamente ao que era). A duração do
// local que sai fica guardada; a do que entra é a guardada, ou a padrão dele.
export function usarPlanoB(stop, motivo, byId) {
  const alt = stop.planoB?.[motivo]
  if (!alt || !byId[alt]) return null
  const planoB = Object.fromEntries(Object.entries(stop.planoB).map(([k, v]) => [k, v === alt ? stop.id : v]))
  const durs = { ...(stop.durPlanoB || {}), [stop.id]: stop.dur }
  const dur = Number.isInteger(durs[alt]) ? durs[alt] : DUR[byId[alt].effort] ?? 60
  return { id: alt, dur, planoB, durPlanoB: normalizarDurPlanoB(durs, planoB, byId) }
}

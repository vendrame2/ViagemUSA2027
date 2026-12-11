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
  for (const k of CHAVES) if (typeof pb[k] === 'string' && byId[pb[k]] && pb[k] !== stopId) r[k] = pb[k]
  return Object.keys(r).length ? r : undefined
}

const SERVE = {
  chuva: i => i.flags.includes('🌧️'),
  cansaco: i => i.flags.includes('🪑') || i.effort === 'Baixo',
}
const semAcento = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
// fora: o próprio local e os que já estão no dia
const candidatos = (day, items) => {
  const usados = new Set(day.stops.map(s => s.id).filter(Boolean))
  return items.filter(i => !usados.has(i.id))
}

// Até 6 locais que servem para o motivo, do mais perto para o mais longe da parada
export function sugestoesPlanoB(day, stopIdx, motivo, items, byId) {
  const origem = byId[day.stops[stopIdx]?.id]
  if (!origem || !SERVE[motivo]) return []
  return candidatos(day, items).filter(SERVE[motivo])
    .map(i => ({ i, d: hav(origem, i) })).sort((a, b) => a.d - b.d).slice(0, 6).map(x => x.i)
}

// Busca por nome (sem acento, todas as palavras), até 8
export function buscarAlternativas(texto, day, stopIdx, items) { // eslint-disable-line no-unused-vars
  const termos = semAcento(texto || '').split(/\s+/).filter(Boolean)
  if (!termos.length) return []
  return candidatos(day, items).filter(i => { const n = semAcento(i.name); return termos.every(t => n.includes(t)) }).slice(0, 8)
}

// Novos valores da parada ao usar o plano B: o local alternativo (com a duração padrão dele) e o
// original guardado como plano B do mesmo motivo, para dar para voltar
export function usarPlanoB(stop, motivo, byId) {
  const alt = stop.planoB?.[motivo]
  if (!alt || !byId[alt]) return null
  return { id: alt, dur: DUR[byId[alt].effort] ?? 60, planoB: { ...stop.planoB, [motivo]: stop.id } }
}

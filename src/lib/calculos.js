// Distâncias, tempos de deslocamento e resumo de cada dia.
import { HOTEL } from './constantes.js'

// Distância em linha reta (km)
export function hav(a, b) {
  const R = 6371, r = Math.PI / 180
  const dl = (b.lat - a.lat) * r, dn = (b.lng - a.lng) * r
  const x = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dn / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(x))
}

// Locais só acessíveis de barco (Estátua da Liberdade, Ellis Island, Governors Island)
const ISLANDS = ['NYC-05-01', 'NYC-05-02', 'NYC-11-07']

// Um trecho entre duas paradas. mode 'auto' escolhe a pé até 1,2 km, senão metrô.
export function leg(a, b, mode) {
  const km = hav(a, b) * 1.3
  const auto = !mode || mode === 'auto'
  let m = auto ? (km <= 1.2 ? 'walk' : 'subway') : mode
  if (auto && (ISLANDS.includes(a.id) || ISLANDS.includes(b.id))) m = 'ferry'
  const min = Math.round(
    m === 'walk' ? km / 3.5 * 60
      : m === 'car' ? 8 + km * 3.5
        : m === 'ferry' ? 20 + km * 3
          : 12 + km * 3,
  )
  return { km, mode: m, min }
}

export const toMin = t => { const [h, m] = (t || '09:00').split(':').map(Number); return h * 60 + m }
export const hhmm = m => { m = Math.round(m); return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') }

const EW = { Baixo: 1, Moderado: 2, Alto: 3, 'Variável': 2 }

// Resumo do dia: trechos, horários, km a pé, volta ao hotel e nível de esforço para os avós
export function dayStats(d, byId) {
  let prev = HOTEL, t = toMin(d.start), walkKm = 0, eff = 0
  const legs = [], times = [], inicios = [], fins = []
  d.stops.forEach(s => {
    const p = byId[s.id]
    const l = leg(prev, p, s.mode)
    legs.push(l)
    if (l.mode === 'walk') walkKm += l.km
    t += l.min
    inicios.push(t)
    times.push(hhmm(t) + '–' + hhmm(t + (s.dur || 0)))
    t += (s.dur || 0)
    fins.push(t)
    eff += EW[p.effort] || 1
    prev = p
  })
  let backLeg = { km: 0, min: 0, mode: 'walk' }
  if (d.back && d.stops.length) {
    backLeg = leg(prev, HOTEL, 'auto')
    if (backLeg.mode === 'walk') walkKm += backLeg.km
    t += backLeg.min
  }
  const totalMin = t - toMin(d.start)
  const score = eff + walkKm * 1.5 + (totalMin > 540 ? 2 : 0)
  const level = !d.stops.length ? { label: '', cls: '' }
    : score <= 5 ? { label: 'leve', cls: '' }
      : score <= 9 ? { label: 'moderado', cls: 'warn' }
        : { label: 'pesado p/ os avós', cls: 'bad' }
  return { legs, times, inicios, fins, walkKm, totalMin, backLeg, end: d.stops.length ? hhmm(t) : '', level }
}

export const fmtKm = k => (k < 1 ? Math.round(k * 1000 / 10) * 10 + ' m' : k.toFixed(1).replace('.', ',') + ' km')
export const fmtMin = m => (m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0'))

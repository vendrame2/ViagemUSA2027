// Distâncias, tempos de deslocamento e resumo de cada dia.
import { HOTEL } from './constantes.js'
import { ehAtividade, fixoValido, temPosicao } from './atividades.js'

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

// Trecho sem deslocamento: atividade "aqui" ou atividade "no hotel" já estando no hotel (sem linha no mapa)
const SEM_TRECHO = () => ({ km: 0, min: 0, mode: null })

// Início de uma parada com horário fixo: chegou antes → espera até o fixo; chegou depois → começa
// na hora real (atraso). Sem fixo (ou fixo inválido) começa na chegada.
// Depois da meia-noite a chegada passa de 1440 min: um fixo mais de 12 h antes da chegada é do dia
// seguinte (voo às 03:00 depois de um dia que vira a noite), nunca do dia anterior.
export function aplicarFixo(chegada, fixo) {
  if (!fixoValido(fixo)) return { ini: chegada, espera: 0, atraso: 0 }
  let f = toMin(fixo)
  while (chegada - f > 720) f += 1440
  return chegada < f ? { ini: f, espera: f - chegada, atraso: 0 } : { ini: chegada, espera: 0, atraso: chegada - f }
}

// Posição real depois de cada parada (o hotel no início) e o trecho até ela.
// Local: trecho até o local. Atividade num endereço: trecho até a posição dela (modo escolhível).
// Atividade "aqui" (ou num endereço ainda sem posição): fica onde está. "No hotel": trecho real até o hotel.
function percorrer(d, byId, fn) {
  let pos = HOTEL
  d.stops.forEach((s, k) => {
    let l, destino = pos
    if (!ehAtividade(s)) { destino = byId[s.id]; l = leg(pos, destino, s.mode) }
    else if (temPosicao(s)) { destino = { name: s.atividade.titulo, ...s.atividade.pos }; l = leg(pos, destino, s.mode) }
    else if (s.atividade.onde === 'hotel' && pos !== HOTEL) { destino = HOTEL; l = leg(pos, HOTEL, 'auto') }
    else l = SEM_TRECHO()
    fn(s, k, l, pos, destino)
    pos = destino
  })
  return pos
}

// Resumo do dia: trechos, horários (com espera/atraso de horário fixo), km a pé, volta ao hotel,
// tempo total (real, com atividades e esperas), tempo ativo e nível de esforço
// Folga do dia (minutos): somada a cada trecho real a partir do 2º (não na saída do hotel nem na volta).
// Conta trechos reais, não posições: um café "aqui" ou um check-out no início não saem do hotel.
export const folgaDoDia = d => (Number.isInteger(d.folga) && d.folga > 0 && d.folga <= 120 ? d.folga : 0)

// Limites do esforço (pontos): até "leve" é leve, até "moderado" é moderado, acima é pesado.
// Ajustáveis pela família (plan.limitesEsforco); inválidos → os padrões.
export const LIMITES_PADRAO = { leve: 5, moderado: 9 }
export function normalizarLimites(l) {
  if (!l || typeof l !== 'object') return undefined
  const ok = v => Number.isInteger(v) && v >= 1 && v <= 50
  return ok(l.leve) && ok(l.moderado) && l.leve < l.moderado ? { leve: l.leve, moderado: l.moderado } : undefined
}

export function dayStats(d, byId, limites = LIMITES_PADRAO) {
  const lim = normalizarLimites(limites) || LIMITES_PADRAO
  let t = toMin(d.start), walkKm = 0, eff = 0, pausaMin = 0
  const legs = [], times = [], inicios = [], fins = [], esperas = [], atrasos = []
  const folga = folgaDoDia(d)
  let reais = 0
  const fim = percorrer(d, byId, (s, k, l) => {
    l.folga = l.mode && reais++ > 0 ? folga : 0
    legs.push(l)
    if (l.mode === 'walk') walkKm += l.km
    const { ini, espera, atraso } = aplicarFixo(t + l.min + l.folga, s.fixo)
    t = ini
    esperas.push(espera)
    atrasos.push(atraso)
    inicios.push(t)
    times.push(hhmm(t) + '–' + hhmm(t + (s.dur || 0)))
    t += (s.dur || 0)
    fins.push(t)
    // atividades não somam esforço; a duração delas e as esperas não contam como tempo ativo
    if (ehAtividade(s)) pausaMin += (s.dur || 0)
    else eff += EW[byId[s.id].effort] || 1
    pausaMin += espera + l.folga // esperas e folgas não contam como tempo ativo
  })
  let backLeg = { km: 0, min: 0, mode: 'walk' }
  if (d.back && d.stops.length) {
    backLeg = fim === HOTEL ? SEM_TRECHO() : leg(fim, HOTEL, 'auto')
    // a volta automática ganha a folga como qualquer trecho real a partir do 2º (igual à atividade "Volta ao hotel")
    if (backLeg.mode && reais > 0 && folga) backLeg.folga = folga
    if (backLeg.mode === 'walk') walkKm += backLeg.km
    t += backLeg.min + (backLeg.folga || 0)
    pausaMin += backLeg.folga || 0
  }
  const totalMin = t - toMin(d.start)
  const ativoMin = totalMin - pausaMin
  const score = eff + walkKm * 1.5 + (ativoMin > 540 ? 2 : 0)
  const level = !d.stops.length ? { label: '', cls: '' }
    : score <= lim.leve ? { label: 'leve', cls: '' }
      : score <= lim.moderado ? { label: 'moderado', cls: 'warn' }
        : { label: 'pesado', cls: 'bad' }
  // de onde vêm os pontos (painel de indicadores): atrações + caminhada + tempo ativo longo
  const esforco = { atracoes: eff, caminhada: walkKm * 1.5, tempo: ativoMin > 540 ? 2 : 0, total: score, limites: lim }
  return { legs, times, inicios, fins, esperas, atrasos, walkKm, totalMin, ativoMin, backLeg, end: d.stops.length ? hhmm(t) : '', level, esforco }
}

// Trechos com deslocamento real, em ordem (a volta ao hotel inclusa), para as linhas dos mapas e
// as rotas a pé: { a, b, leg } com a e b = { lat, lng, name }
export function trechosReais(d, st, byId) {
  const trechos = []
  const fim = percorrer(d, byId, (s, k, l, de, para) => { if (st.legs[k].mode) trechos.push({ a: de, b: para, leg: st.legs[k] }) })
  if (d.back && d.stops.length && st.backLeg.mode) trechos.push({ a: fim, b: HOTEL, leg: st.backLeg })
  return trechos
}

// De onde sai o trecho de cada parada (a posição real antes dela: o hotel no início ou depois de uma
// atividade "no hotel"), para os textos dos alertas
export function origensDoDia(d, byId) {
  const origens = []
  percorrer(d, byId, (s, k, l, de) => origens.push(de))
  return origens
}

// Comprimento de uma rota ([[lat, lng], …]), somando os pedaços em linha reta
export function comprimentoKm(c) {
  if (!Array.isArray(c)) return 0
  let km = 0
  for (let i = 1; i < c.length; i++) km += hav({ lat: c[i - 1][0], lng: c[i - 1][1] }, { lat: c[i][0], lng: c[i][1] })
  return km
}
// Caminhada do dia: nos trechos a pé (inclusive a volta ao hotel), a rota pelas ruas quando rotaDe(a, b)
// a conhece, senão a estimativa (linha reta × 1,3). Só para mostrar: horários e esforço seguem a estimativa.
export function caminhadaDoDia(d, st, byId, rotaDe) {
  let km = 0, trechos = 0, pelasRuas = 0
  for (const { a, b, leg: l } of trechosReais(d, st, byId)) {
    if (l.mode !== 'walk') continue
    trechos++
    const rota = rotaDe(a, b)
    if (!rota?.length) { km += l.km; continue }
    // a rota começa e termina no ponto da rua mais perto: as pontas até o local também se andam
    const ini = { lat: rota[0][0], lng: rota[0][1] }, fim = { lat: rota[rota.length - 1][0], lng: rota[rota.length - 1][1] }
    pelasRuas++
    km += comprimentoKm(rota) + hav(a, ini) + hav(fim, b)
  }
  return { km, trechos, pelasRuas }
}
export function origemCaminhada({ trechos, pelasRuas }) {
  if (!trechos || !pelasRuas) return 'estimado (linha reta × 1,3)'
  return pelasRuas === trechos ? 'pelas ruas' : `parcial: ${pelasRuas} de ${trechos} trechos pelas ruas`
}

export const fmtKm = k => (k < 1 ? Math.round(k * 1000 / 10) * 10 + ' m' : k.toFixed(1).replace('.', ',') + ' km')
export const fmtMin = m => (m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0'))

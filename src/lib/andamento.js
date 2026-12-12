// Andamento do dia no modo Agora: o que aconteceu de fato em cada parada (chegada, saída, pulada,
// duração ajustada). Fica só no aparelho (decisão do dono), nunca no plano compartilhado.
// { [stopUid]: { inicio?: 'HH:MM', fim?: 'HH:MM', pulada?: true, ajuste?: minutos } }; entrada vazia não existe.
// Funções puras: as transformações devolvem um andamento novo (o store guarda o anterior para o Desfazer).
import { fixoValido } from './atividades.js'

export const AJUSTE_MAX = 595
export const DUR_MIN = 5
export const DUR_MAX = 600

const ehObj = o => Boolean(o) && typeof o === 'object' && !Array.isArray(o)
const semVazias = a => Object.fromEntries(Object.entries(a).filter(([, e]) => Object.keys(e).length))

function normalizarEntrada(e) {
  if (typeof e === 'string') return fixoValido(e) ? { fim: e } : {} // formato antigo do "Feito"
  if (!ehObj(e)) return {}
  const x = {}
  if (fixoValido(e.inicio)) x.inicio = e.inicio
  if (fixoValido(e.fim)) x.fim = e.fim
  if (e.auto === true && x.fim) x.auto = true // dada como feita ao marcar uma parada seguinte (não é a hora real)
  if (e.pulada === true) x.pulada = true
  if (Number.isInteger(e.ajuste) && e.ajuste !== 0 && Math.abs(e.ajuste) <= AJUSTE_MAX) x.ajuste = e.ajuste
  return x
}

// dado do próprio aparelho: o inválido sai em silêncio
export function normalizarAndamento(bruto) {
  if (!ehObj(bruto)) return {}
  const a = {}
  for (const [uid, e] of Object.entries(bruto)) {
    if (!uid || uid === '__proto__') continue
    const x = normalizarEntrada(e)
    if (Object.keys(x).length) a[uid] = x
  }
  return a
}

// sem a chave nova (primeira abertura depois da atualização), os "Feito" da chave antiga
export const migrarAndamento = (novo, antigo) => normalizarAndamento(ehObj(novo) ? novo : antigo)

// para a chave antiga ({ uid: 'HH:MM' }), que um app antigo em cache ainda lê
export const fimsDoAndamento = a => Object.fromEntries(Object.entries(a).filter(([, e]) => e.fim).map(([uid, e]) => [uid, e.fim]))

export const durEfetiva = (dur, ajuste = 0) => Math.min(DUR_MAX, Math.max(DUR_MIN, (Number(dur) || 0) + (ajuste || 0)))

// o dia como está sendo feito: sem as puladas e com as durações ajustadas; idx[e] = índice original
export function diaEfetivo(day, a) {
  const idx = []
  const stops = []
  day.stops.forEach((s, i) => {
    const e = a[s.uid]
    if (e?.pulada) return
    idx.push(i)
    stops.push(e?.ajuste ? { ...s, dur: durEfetiva(s.dur, e.ajuste) } : s)
  })
  return { dia: { ...day, stops }, idx }
}

const copia = a => Object.fromEntries(Object.entries(a).map(([uid, e]) => [uid, { ...e }]))
// as anteriores de k ainda sem chegada nem saída (e não puladas) ficam feitas com a hora
function anterioresFeitas(a, day, k, hora) {
  for (const s of day.stops.slice(0, k)) {
    const e = a[s.uid] || {}
    if (e.pulada || e.inicio || e.fim) continue
    a[s.uid] = { ...e, fim: hora, auto: true }
  }
}

export function comChegada(a, day, k, hora) {
  const n = copia(a)
  anterioresFeitas(n, day, k, hora)
  const uid = day.stops[k].uid
  const { fim, pulada, auto, ...resto } = n[uid] || {} // eslint-disable-line no-unused-vars
  n[uid] = { ...resto, inicio: hora }
  return n
}

export function comSaida(a, day, k, hora, inicioPadrao) {
  const n = copia(a)
  anterioresFeitas(n, day, k, hora)
  const uid = day.stops[k].uid
  const { pulada, auto, ...e } = n[uid] || {} // eslint-disable-line no-unused-vars
  // início previsto só vale se não for depois da saída (parada marcada antes da hora prevista)
  n[uid] = { ...(fixoValido(inicioPadrao) && inicioPadrao <= hora && !e.inicio && { inicio: inicioPadrao }), ...e, fim: hora }
  return n
}

function comCampo(a, uid, campo, valor) {
  const n = copia(a)
  const e = n[uid] || {}
  if (valor === undefined || valor === '' || valor === 0 || valor === false) delete e[campo]
  else e[campo] = valor
  n[uid] = e
  return semVazias(n)
}
export const comPulo = (a, uid, pulada) => comCampo(a, uid, 'pulada', pulada ? true : undefined)
export const comAjuste = (a, uid, ajuste) => comCampo(a, uid, 'ajuste', Math.max(-AJUSTE_MAX, Math.min(AJUSTE_MAX, Math.round(ajuste || 0))))
// horários corrigidos à mão deixam de ser "dados como feitos automaticamente"
export function comHorarios(a, uid, { inicio, fim }) {
  const e = a[uid] || {}
  const mudou = (inicio || '') !== (e.inicio || '') || (fim || '') !== (e.fim || '')
  return comCampo(comCampo(mudou ? comCampo(a, uid, 'auto', undefined) : a, uid, 'inicio', inicio), uid, 'fim', fim)
}

// duração depois de −15/+15 no modo Agora: o −15 nunca aumenta (o mínimo de 5 min não sobe uma parada de 0 min)
export function novaDuracao(dur, ajuste, delta) {
  // o −15 que zera ou passa de um ajuste positivo volta ao planejado (0 → +15 → −15 = 0, não o mínimo de 5)
  if (ajuste > 0 && delta < 0 && ajuste + delta <= 0) return Number(dur) || 0
  const atual = ajuste ? durEfetiva(dur, ajuste) : (Number(dur) || 0)
  const nova = durEfetiva(dur, (ajuste || 0) + delta)
  return delta < 0 ? Math.min(atual, nova) : nova
}

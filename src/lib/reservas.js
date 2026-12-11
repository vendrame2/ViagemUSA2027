// Reservas das paradas (#12): status, horário (vira o horário fixo), valor (vira um lançamento derivado
// nos custos), participantes, link https, prazo de cancelamento e observações. Funções puras.
// Não é um cofre: nada de cartão, documentos ou senhas (pareceSegredo recusa o que parece um deles).
import { ehAtividade, fixoValido, nomeDaParada } from './atividades.js'
import { fmtUSD, fmtBRL } from './custos.js'

export const STATUS_RESERVA = [
  { k: 'nao_necessaria', rotulo: 'Não necessária' }, { k: 'pendente', rotulo: 'Necessária e pendente' },
  { k: 'indisponivel', rotulo: 'Compra indisponível' }, { k: 'confirmada', rotulo: 'Confirmada' },
  { k: 'paga', rotulo: 'Paga' }, { k: 'cancelada', rotulo: 'Cancelada' },
]
export const NECESSIDADES = [{ k: 'obrigatoria', rotulo: 'Obrigatória' }, { k: 'recomendada', rotulo: 'Recomendada' }, { k: 'nao_necessaria', rotulo: 'Não necessária' }]
const STATUS = new Set(STATUS_RESERVA.map(s => s.k)), NEC = new Set(NECESSIDADES.map(n => n.k))
export const rotuloStatus = k => STATUS_RESERVA.find(s => s.k === k)?.rotulo || k
// ativa: ainda vai acontecer (o horário dela manda no horário fixo da parada)
export const reservaAtiva = r => ['pendente', 'indisponivel', 'confirmada', 'paga'].includes(r?.status)

const isoValido = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z'))
// link só https, até 500 caracteres; null se não serve
export function linkSeguro(s) {
  if (typeof s !== 'string' || s.trim().length > 500) return null
  try { const u = new URL(s.trim()); return u.protocol === 'https:' ? s.trim() : null } catch { return null }
}

export function normalizarReserva(r, pessoas = new Set()) {
  if (!r || typeof r !== 'object' || !STATUS.has(r.status)) return undefined
  const x = { status: r.status }
  if (NEC.has(r.necessidade)) x.necessidade = r.necessidade
  if (isoValido(r.data)) x.data = r.data
  if (fixoValido(r.horario)) x.horario = r.horario
  if (typeof r.valor === 'number' && Number.isFinite(r.valor) && r.valor >= 0 && r.valor <= 1e6) { x.valor = r.valor; x.moeda = r.moeda === 'BRL' ? 'BRL' : 'USD' }
  if (Array.isArray(r.participantes)) { const ps = [...new Set(r.participantes.filter(p => pessoas.has(p)))]; if (ps.length) x.participantes = ps }
  const link = linkSeguro(r.link)
  if (link) x.link = link
  if (isoValido(r.prazoCancelamento)) x.prazoCancelamento = r.prazoCancelamento
  if (typeof r.obs === 'string' && r.obs.trim()) x.obs = r.obs.trim().slice(0, 200)
  return x
}

// número de cartão (13 a 19 dígitos que passam no teste de Luhn), CPF formatado ou "senha:" → recusar
function luhn(d) {
  let soma = 0
  for (let i = 0; i < d.length; i++) {
    let n = +d[d.length - 1 - i]
    if (i % 2) { n *= 2; if (n > 9) n -= 9 }
    soma += n
  }
  return soma % 10 === 0
}
export function pareceSegredo(texto) {
  const s = String(texto || '')
  if (/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/.test(s)) return 'cpf'
  if (/\bsenha\s*[:=]/i.test(s)) return 'senha'
  for (const m of s.matchAll(/\d(?:[ -]?\d){12,18}/g)) {
    const d = m[0].replace(/\D/g, '')
    if (d.length >= 13 && d.length <= 19 && luhn(d)) return 'cartao'
  }
  return null
}
export const MSG_SEGREDO = { cartao: 'Parece um número de cartão', cpf: 'Parece um CPF', senha: 'Parece uma senha' }

export function resumoReserva(r) {
  if (!r) return ''
  const valor = typeof r.valor === 'number' ? (r.moeda === 'BRL' ? fmtBRL(r.valor) : fmtUSD(r.valor)) : ''
  return [rotuloStatus(r.status), r.horario, valor].filter(Boolean).join(' · ')
}

// valor da reserva → lançamento derivado (não gravado) para os custos; cancelada não conta
const CAT_ATIVIDADE = { cafe: 'alimentacao', almoco: 'alimentacao', jantar: 'alimentacao', lanche: 'alimentacao',
  transfer: 'transporte', aeroporto: 'transporte', voo: 'transporte', checkin: 'hospedagem', checkout: 'hospedagem', hotel: 'hospedagem' }
const SITUACAO = { paga: 'pago', confirmada: 'confirmado', pendente: 'pendente' }
export function lancamentosDasReservas(days, byId) {
  const out = []
  for (const d of days) for (const s of d.stops) {
    const r = s.reserva
    if (!r || typeof r.valor !== 'number' || r.status === 'cancelada') continue
    out.push({
      uid: `reserva:${s.uid}`, origem: 'reserva',
      categoria: ehAtividade(s) ? CAT_ATIVIDADE[s.atividade.tipo] || 'outros' : 'ingressos',
      descricao: `Reserva: ${nomeDaParada(s, byId)}`.slice(0, 80), valor: r.valor, moeda: r.moeda || 'USD',
      situacao: SITUACAO[r.status] || 'estimado', dia: d.uid, parada: s.uid,
      ...(r.participantes?.length && { participantes: [...r.participantes] }),
    })
  }
  return out
}

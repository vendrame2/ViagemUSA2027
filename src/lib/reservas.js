// Reservas das paradas (#12): status, horário (vira o horário fixo), valor (vira um lançamento derivado
// nos custos), participantes, link https, prazo de cancelamento e observações. Funções puras.
// Não é um cofre: nada de cartão, documentos ou senhas (pareceSegredo recusa o que parece um deles).
import { ehAtividade, fixoValido, nomeDaParada } from './atividades.js'
import { fmtUSD, fmtBRL } from './custos.js'
import { dataISOValida } from './datas.js'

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
// a reserva vale só para o local em que foi feita: com o plano B em uso (outro local na parada) ela
// fica guardada, sem efeito, até a parada voltar ao local original
export const reservaDaParada = s => {
  const r = s?.reserva
  return r && (ehAtividade(s) || !r.local || r.local === s.id) ? r : null
}

const isoValido = dataISOValida
// link só https, até 500 caracteres, sem usuário/senha embutidos; guarda o endereço normalizado
export function linkSeguro(s) {
  if (typeof s !== 'string' || s.trim().length > 500) return null
  try {
    const u = new URL(s.trim())
    return u.protocol === 'https:' && !u.username && !u.password && u.href.length <= 500 ? u.href : null
  } catch { return null }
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
  if (typeof r.local === 'string' && r.local) x.local = r.local // conferido com o catálogo em normalizarParada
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
function cpfValido(d) {
  if (!/^\d{11}$/.test(d) || /^(\d)\1{10}$/.test(d)) return false
  const dv = n => { let s = 0; for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r }
  return dv(9) === +d[9] && dv(10) === +d[10]
}
// prefixo e quantidade de dígitos das bandeiras (Visa, Mastercard, Amex, Diners, JCB, Elo, 6: Discover/
// Hipercard/UnionPay/Elo): sem isso, ~10% dos números longos (bilhete aéreo, id de reserva) passariam no Luhn.
// Visa de 13 dígitos fica de fora: não é mais emitido, e bilhete aéreo tem 13 dígitos
const BANDEIRAS = [
  [/^4/, [16, 19]], [/^3841/, [16, 19]], [/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d\d|27[01]\d|2720)/, [16]], [/^3[47]/, [15]],
  [/^3(0[0-5]|[68])/, [14]], [/^35(2[89]|[3-8]\d)/, [16, 17, 18, 19]], [/^50/, [16]], [/^6/, [16, 17, 18, 19]],
]
const ehBandeira = d => BANDEIRAS.some(([re, tamanhos]) => tamanhos.includes(d.length) && re.test(d))
// sequências de dígitos separadas por espaço ou hífen (ex.: "4111 1111 1111 1111 12/28" → grupos);
// cartão: grupos consecutivos (a partir de qualquer grupo) com prefixo e tamanho de bandeira, que
// passam no Luhn — assim a validade/CVV colados depois não escondem o número. Depois de "+" é telefone.
export function pareceSegredo(texto) {
  const s = String(texto || '')
  if (/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/.test(s)) return 'cpf'
  if (/\bsenha\s*[:=]/i.test(s)) return 'senha'
  for (const m of s.matchAll(/\d+(?:[ -]\d+)*/g)) {
    if (s[m.index - 1] === '+') continue
    const grupos = m[0].split(/[ -]/)
    if (grupos.some(cpfValido)) return 'cpf'
    for (let i = 0; i < grupos.length; i++) {
      let d = ''
      for (let j = i; j < grupos.length && d.length < 19; j++) {
        d += grupos[j]
        if (ehBandeira(d) && luhn(d)) return 'cartao'
      }
    }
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
    const r = reservaDaParada(s)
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

// Regras da reserva sobre a parada (muta a parada; o store só localiza e chama)
// grava (ou tira, com nova = null) a reserva, mantendo o horário fixo em acordo: o fixo que vinha da
// reserva antiga sai; uma reserva ativa com horário passa a mandar nele
export function aplicarReserva(s, nova) {
  const antiga = reservaDaParada(s)
  if (reservaAtiva(antiga) && antiga.horario && s.fixo === antiga.horario) delete s.fixo
  if (nova) {
    // a reserva é do local em que foi feita (o plano B em uso não a herda)
    s.reserva = ehAtividade(s) ? nova : { ...nova, local: s.id }
    if (reservaAtiva(nova) && nova.horario) s.fixo = nova.horario
  } else delete s.reserva
}
// troca o local da parada (plano B e o Desfazer dele): a reserva do local que sai deixa de mandar no
// horário; a do local que entra (se houver) volta a mandar
export function trocarLocalDaParada(s, v) {
  const antes = reservaDaParada(s)
  Object.assign(s, v)
  if (!v.durPlanoB) delete s.durPlanoB
  const depois = reservaDaParada(s)
  if (antes === depois) return
  if (reservaAtiva(antes) && antes.horario && s.fixo === antes.horario) delete s.fixo
  if (reservaAtiva(depois) && depois.horario) s.fixo = depois.horario
}

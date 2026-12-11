// Lançamentos de custos da família (hospedagem, transporte, alimentação, ingressos comprados…) e os
// totais por situação, categoria, dia, pessoa e destino, somando a estimativa automática dos ingressos.
// Real (R$) sem câmbio nunca é somado ao dólar: fica à parte. Funções puras.
import { uid } from '../data/proposta.js'
import { normalizarCambio } from './custos.js'

export const CATEGORIAS = [
  { k: 'ingressos', rotulo: 'Ingressos' }, { k: 'alimentacao', rotulo: 'Alimentação' }, { k: 'transporte', rotulo: 'Transporte' },
  { k: 'hospedagem', rotulo: 'Hospedagem' }, { k: 'estacionamento', rotulo: 'Estacionamento' }, { k: 'pedagios', rotulo: 'Pedágios' },
  { k: 'taxas', rotulo: 'Taxas' }, { k: 'impostos', rotulo: 'Impostos' }, { k: 'gorjetas', rotulo: 'Gorjetas' },
  { k: 'compras', rotulo: 'Compras' }, { k: 'outros', rotulo: 'Outros' },
]
export const SITUACOES = [
  { k: 'estimado', rotulo: 'Estimado' }, { k: 'confirmado', rotulo: 'Confirmado' }, { k: 'pago', rotulo: 'Pago' }, { k: 'pendente', rotulo: 'Pendente' },
]
export const MOEDAS = ['USD', 'BRL']
export const LANCAMENTOS_MAX = 300
const CAT = new Set(CATEGORIAS.map(c => c.k)), SIT = new Set(SITUACOES.map(s => s.k))
const valorValido = (v, max) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max

// referências válidas do plano: dias (com as paradas de cada um) e pessoas do grupo
export function refsDoPlano(days, grupo) {
  return { dias: new Map(days.map(d => [d.uid, new Set(d.stops.map(s => s.uid))])), pessoas: new Set((grupo?.pessoas || []).map(p => p.uid)) }
}

export const novoLancamento = () => ({ uid: uid(), categoria: 'outros', descricao: '', valor: 0, moeda: 'USD', situacao: 'estimado' })

// lançamento inválido some; campo opcional inválido some; undefined = nenhum lançamento
export function normalizarLancamentos(lista, refs) {
  if (!Array.isArray(lista)) return undefined
  const vistos = new Set(), out = []
  for (const l of lista) {
    if (out.length >= LANCAMENTOS_MAX) break
    if (!l || typeof l !== 'object' || !CAT.has(l.categoria) || !SIT.has(l.situacao) || !valorValido(l.valor, 1e6) || !MOEDAS.includes(l.moeda)) continue
    const u = typeof l.uid === 'string' && l.uid && !vistos.has(l.uid) ? l.uid : uid()
    vistos.add(u)
    const x = { uid: u, categoria: l.categoria, descricao: (typeof l.descricao === 'string' ? l.descricao.trim() : '').slice(0, 80), valor: l.valor, moeda: l.moeda, situacao: l.situacao }
    if (refs.dias.has(l.dia)) { x.dia = l.dia; if (refs.dias.get(l.dia).has(l.parada)) x.parada = l.parada }
    if (Array.isArray(l.participantes)) { const ps = [...new Set(l.participantes.filter(p => refs.pessoas.has(p)))]; if (ps.length) x.participantes = ps }
    if (valorValido(l.desconto, l.valor) && l.desconto > 0) x.desconto = l.desconto
    if (typeof l.obs === 'string' && l.obs.trim()) x.obs = l.obs.trim().slice(0, 200)
    out.push(x)
  }
  return out.length ? out : undefined
}

// paradas cujo ingresso foi lançado: o lançamento substitui a estimativa automática
export const ingressosLancados = lancs => new Set((lancs || []).filter(l => l.categoria === 'ingressos' && l.parada).map(l => l.parada))

export const liquido = l => l.valor - (l.desconto || 0)
function emDolar(l, cambio) {
  const v = liquido(l)
  if (l.moeda === 'USD') return { usd: v, brl: 0 }
  const c = normalizarCambio(cambio)
  return c ? { usd: v / c.brlPorUsd, brl: 0 } : { usd: 0, brl: v }
}

// soma em US$ (real convertido pelo câmbio; sem câmbio fica à parte) dos lançamentos que passam no filtro
export function somaLancamentos(lancs, cambio, filtro = () => true) {
  const r = { usd: 0, brlSemCambio: 0, n: 0 }
  for (const l of lancs || []) {
    if (!filtro(l)) continue
    const v = emDolar(l, cambio)
    r.usd += v.usd; r.brlSemCambio += v.brl; r.n++
  }
  return r
}

export function totaisDeCustos({ days, lancamentos, custosAuto, grupo, cambio }) {
  const lancs = lancamentos || []
  const zero = () => ({ usd: 0, brlSemCambio: 0 })
  const somar = (alvo, v) => { alvo.usd += v.usd; alvo.brlSemCambio += v.brl }
  const total = { usd: custosAuto.usd, brlSemCambio: 0 }
  const porSituacao = { estimado: custosAuto.usd, confirmado: 0, pago: 0, pendente: 0 }
  const cat = Object.fromEntries(CATEGORIAS.map(c => [c.k, { ...c, ...zero(), estimado: false }]))
  cat.ingressos.usd += custosAuto.usd
  cat.ingressos.estimado = custosAuto.usd > 0
  const dias = new Map([[null, { uid: null, rotulo: 'Viagem inteira', ...zero() }],
    ...days.map((d, i) => [d.uid, { uid: d.uid, rotulo: d.date || `Dia ${i + 1}`, usd: custosAuto.porDia?.[i]?.usd || 0, brlSemCambio: 0 }])])
  const pessoas = grupo?.pessoas || []
  const porPessoa = pessoas.length
    ? new Map(pessoas.map((p, i) => [p.uid, { uid: p.uid, rotulo: `Pessoa ${i + 1}`, usd: custosAuto.porPessoa?.[p.uid] || 0, brlSemCambio: 0 }]))
    : null
  for (const l of lancs) {
    const v = emDolar(l, cambio)
    somar(total, v)
    porSituacao[l.situacao] += v.usd
    somar(cat[l.categoria], v)
    somar(dias.get(l.dia) || dias.get(null), v)
    if (porPessoa) {
      // participantes que saíram do grupo não contam; sem nenhum válido, o lançamento é de todos
      const validos = (l.participantes || []).filter(u => porPessoa.has(u))
      const quem = validos.length ? validos : pessoas.map(p => p.uid)
      for (const u of quem) somar(porPessoa.get(u), { usd: v.usd / quem.length, brl: v.brl / quem.length })
    }
  }
  const temValor = x => x.usd > 0 || x.brlSemCambio > 0
  return {
    usd: total.usd, brlSemCambio: total.brlSemCambio, porSituacao,
    porCategoria: Object.values(cat).filter(temValor),
    porDia: [...dias.values()].filter(temValor),
    porPessoa: porPessoa ? [...porPessoa.values()] : null,
    porDestino: [{ k: 'nyc', rotulo: 'Nova York', usd: total.usd, brlSemCambio: total.brlSemCambio }],
    naoEstimado: custosAuto.semPreco,
  }
}

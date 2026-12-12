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

// em que dia está cada parada (uid da parada → uid do dia)
export const paradaDia = days => new Map(days.flatMap(d => d.stops.map(s => [s.uid, d.uid])))
// referências válidas do plano: dias, paradas (com o dia de cada uma) e pessoas do grupo
export function refsDoPlano(days, grupo) {
  return { dias: new Set(days.map(d => d.uid)), paradas: paradaDia(days), pessoas: new Set((grupo?.pessoas || []).map(p => p.uid)) }
}
// dia em que o lançamento conta: o da parada ligada (ela pode ter mudado de dia), senão o informado
export const diaEfetivo = (l, pDia) => (l.parada && pDia.get(l.parada)) || l.dia || null

export const novoLancamento = () => ({ uid: uid(), categoria: 'outros', descricao: '', valor: 0, moeda: 'USD', situacao: 'estimado' })

// Ao trocar os dias (proposta inicial, "Só o roteiro"): o lançamento ligado a uma parada ou a um dia que
// não está em `days` perde a ligação — a parada sai; o dia fica se ainda existe (senão, vale para a viagem
// inteira). soltos: quantos perderam alguma ligação, para avisar antes. A lista não é normalizada aqui.
export function soltarDeDias(lista, days) {
  if (!Array.isArray(lista)) return { lista, soltos: 0 }
  const ds = (Array.isArray(days) ? days : []).filter(d => d && typeof d === 'object')
  const dias = new Set(ds.map(d => d.uid)), paradas = new Set(ds.flatMap(d => (Array.isArray(d.stops) ? d.stops : []).map(s => s?.uid)))
  let soltos = 0
  const nova = lista.map(l => {
    if (!l || typeof l !== 'object') return l
    const x = { ...l }
    let perdeu = false
    if (x.parada != null && !paradas.has(x.parada)) { delete x.parada; perdeu = true }
    if (x.dia != null && !dias.has(x.dia)) { delete x.dia; perdeu = true }
    if (perdeu) soltos++
    return x
  })
  return { lista: nova, soltos }
}

// Troca de `antes` para `depois`: as ligações já penduradas em `antes` (guardadas para o Desfazer) saem sem
// contar; soltos conta só as que valiam e se perdem na troca
export function soltosAoTrocar(lista, antes, depois) {
  return soltarDeDias(soltarDeDias(lista, antes).lista, depois)
}

// lançamento inválido some; campo opcional inválido some; undefined = nenhum lançamento
// info (opcional): { acima } = lançamentos válidos cortados pelo limite
export function normalizarLancamentos(lista, refs, info = null) {
  if (!Array.isArray(lista)) return undefined
  const vistos = new Set(), out = []
  for (const l of lista) {
    if (!l || typeof l !== 'object' || !CAT.has(l.categoria) || !SIT.has(l.situacao) || !valorValido(l.valor, 1e6) || !MOEDAS.includes(l.moeda)) continue
    if (out.length >= LANCAMENTOS_MAX) { if (info) info.acima = (info.acima || 0) + 1; continue }
    const u = typeof l.uid === 'string' && l.uid && !vistos.has(l.uid) ? l.uid : uid()
    vistos.add(u)
    const x = { uid: u, categoria: l.categoria, descricao: (typeof l.descricao === 'string' ? l.descricao.trim() : '').slice(0, 80), valor: l.valor, moeda: l.moeda, situacao: l.situacao }
    // a parada ligada manda no dia (ela pode ter sido movida); sem ela, vale o dia informado
    if (refs.paradas.has(l.parada)) { x.dia = refs.paradas.get(l.parada); x.parada = l.parada }
    else if (refs.dias.has(l.dia)) x.dia = l.dia
    if (Array.isArray(l.participantes)) { const ps = [...new Set(l.participantes.filter(p => refs.pessoas.has(p)))]; if (ps.length) x.participantes = ps }
    if (valorValido(l.desconto, l.valor) && l.desconto > 0) x.desconto = l.desconto
    if (typeof l.obs === 'string' && l.obs.trim()) x.obs = l.obs.trim().slice(0, 200)
    out.push(x)
  }
  return out.length ? out : undefined
}

// ingressos lançados ligados a uma parada, por "dia|local": valem para o local naquele dia (o mesmo
// local repetido no dia não é estimado de novo) e substituem a estimativa automática
export function ligacoesDeIngresso(days, lancs) {
  const onde = new Map(days.flatMap(d => d.stops.map(s => [s.uid, `${d.uid}|${s.id}`])))
  const m = new Map()
  for (const l of lancs || []) {
    const k = l.categoria === 'ingressos' && l.parada && onde.get(l.parada)
    if (k) m.set(k, [...(m.get(k) || []), l])
  }
  return m
}
export const ingressosLancados = (days, lancs) => new Set(ligacoesDeIngresso(days, lancs).keys())

export const liquido = l => l.valor - (l.desconto || 0)
// divide um valor em n partes de centavos inteiros que somam o total (100 ÷ 3 = 33,34 + 33,33 + 33,33)
function partes(valor, n) {
  const c = Math.round(valor * 100), base = Math.floor(c / n), resto = c - base * n
  return Array.from({ length: n }, (_, i) => (base + (i < resto ? 1 : 0)) / 100)
}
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

// a estimativa automática de um conjunto (dia, viagem) está incompleta: sem grupo, sem preço ou parcial
const incompletoDe = r => Boolean(r && (r.semGrupo || r.semPreco > 0 || r.parcial))

// totais; cada parte traz { usd, brlSemCambio, incompleto } (incompleto = a estimativa nela é "pelo menos")
export function totaisDeCustos({ days, lancamentos, custosAuto, grupo, cambio }) {
  const rotulos = rotulosDosDias(days)
  const lancs = lancamentos || []
  const inc = incompletoDe(custosAuto)
  const parte = (usd = 0, incompleto = false) => ({ usd, brlSemCambio: 0, incompleto })
  const somar = (alvo, v) => { alvo.usd += v.usd; alvo.brlSemCambio += v.brl }
  const total = parte(custosAuto.usd, inc)
  const porSituacao = { estimado: parte(custosAuto.usd, inc), confirmado: parte(), pago: parte(), pendente: parte() }
  const cat = Object.fromEntries(CATEGORIAS.map(c => [c.k, { ...c, ...parte(), estimado: false }]))
  cat.ingressos.usd += custosAuto.usd
  cat.ingressos.estimado = custosAuto.usd > 0
  cat.ingressos.incompleto = inc
  const dias = new Map([[null, { uid: null, rotulo: 'Viagem inteira', ...parte() }],
    ...days.map((d, i) => [d.uid, { uid: d.uid, rotulo: rotulos[i], ...parte(custosAuto.porDia?.[i]?.usd || 0, incompletoDe(custosAuto.porDia?.[i])) }])])
  const pessoas = grupo?.pessoas || []
  // por pessoa: um local sem preço (ou uma faixa sem preço) deixa a estimativa de todos incompleta
  const porPessoa = pessoas.length
    ? new Map(pessoas.map((p, i) => [p.uid, { uid: p.uid, rotulo: `Pessoa ${i + 1}`, ...parte(custosAuto.porPessoa?.[p.uid] || 0, inc) }]))
    : null
  const pDia = paradaDia(days)
  for (const l of lancs) {
    const v = emDolar(l, cambio)
    somar(total, v)
    somar(porSituacao[l.situacao], v)
    somar(cat[l.categoria], v)
    somar(dias.get(diaEfetivo(l, pDia)) || dias.get(null), v)
    if (porPessoa) {
      // participantes que saíram do grupo não contam; sem nenhum válido, o lançamento é de todos
      const validos = (l.participantes || []).filter(u => porPessoa.has(u))
      const quem = validos.length ? validos : pessoas.map(p => p.uid)
      // partes iguais em centavos: o que sobra da divisão vai, um centavo cada, para as primeiras pessoas
      const usd = partes(v.usd, quem.length), brl = partes(v.brl, quem.length)
      quem.forEach((u, i) => somar(porPessoa.get(u), { usd: usd[i], brl: brl[i] }))
    }
  }
  const temValor = x => x.usd > 0 || x.brlSemCambio > 0
  return {
    usd: total.usd, brlSemCambio: total.brlSemCambio, incompleto: inc, porSituacao,
    porCategoria: Object.values(cat).filter(temValor),
    porDia: [...dias.values()].filter(temValor),
    porPessoa: porPessoa ? [...porPessoa.values()] : null,
    porDestino: [{ k: 'nyc', rotulo: 'Nova York', ...total }],
    naoEstimado: custosAuto.semPreco,
  }
}

// Rótulos distintos nos seletores e no "Por dia" (rodada 4): dias com a mesma data (cenário alternativo,
// cópia do dia) levam o tema; se ainda empatam, a ordem. Paradas do mesmo local levam "1ª vez", "2ª vez".
export function rotulosDosDias(days) {
  const base = days.map((d, i) => d.date || `Dia ${i + 1}`)
  const conta = l => l.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map())
  const nBase = conta(base)
  const comTema = base.map((b, i) => (nBase.get(b) > 1 ? `${b} · ${days[i].title || 'sem tema'}` : b))
  const nTema = conta(comTema)
  const vistos = new Map()
  return comTema.map(r => { if (nTema.get(r) < 2) return r; const k = (vistos.get(r) || 0) + 1; vistos.set(r, k); return `${r} (${k})` })
}
export function rotulosDasParadas(stops, nomeDe) {
  const nomes = stops.map(nomeDe)
  const total = nomes.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map())
  const vistos = new Map()
  return nomes.map(n => { if (total.get(n) < 2) return n; const k = (vistos.get(n) || 0) + 1; vistos.set(n, k); return `${n} (${k}ª vez)` })
}

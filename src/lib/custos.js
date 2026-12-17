// Custos estimados dos ingressos: preços dos detalhes turísticos × perfil do grupo, por parada, dia e
// viagem, em US$ e em R$ (câmbio informado à mão). Sempre estimativa; sem dado → "não estimado";
// sem dupla contagem (local repetido no dia, subatração incluída no ingresso do principal). Funções puras.
import { ehAtividade } from './atividades.js'
import { dataISOValida } from './datas.js'

const NOTA_TIPO = { a_partir_de: 'a partir de', dinamico: 'varia por data', doacao_sugerida: 'doação sugerida' }
const moeda = m => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: m })
const USD = moeda('USD'), BRL = moeda('BRL')
export const fmtUSD = v => USD.format(v)
export const fmtBRL = v => BRL.format(v)
// taxa de câmbio: 2 a 4 casas (R$ 5,40 · R$ 5,4321)
const TAXA = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 4 })
export const fmtTaxa = v => TAXA.format(v)

// câmbio do plano: { brlPorUsd (0,5 a 20), data AAAA-MM-DD } ou undefined
export function normalizarCambio(c) {
  if (!c || typeof c !== 'object') return undefined
  const ok = typeof c.brlPorUsd === 'number' && Number.isFinite(c.brlPorUsd) && c.brlPorUsd >= 0.5 && c.brlPorUsd <= 20
    && dataISOValida(c.data)
  return ok ? { brlPorUsd: c.brlPorUsd, data: c.data } : undefined
}
// válido, mas fora do comum para o dólar (menos de 2 ou mais de 10 reais): quase sempre a vírgula no
// lugar errado (0,55 por 5,50). Só avisa: recusar aqui apagaria o câmbio de planos já guardados.
export function cambioIncomum(c) {
  const n = normalizarCambio(c)
  return Boolean(n) && (n.brlPorUsd < 2 || n.brlPorUsd > 10)
}
export function emReais(usd, cambio) {
  const c = normalizarCambio(cambio)
  return c && typeof usd === 'number' ? usd * c.brlPorUsd : null
}

const valorOuNada = v => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined)
function precoPorFaixa(v) {
  if (v.tipo === 'gratuito') return { adulto: 0, crianca: 0, idoso: 0 }
  return { adulto: valorOuNada(v.adulto), crianca: valorOuNada(v.crianca), idoso: valorOuNada(v.idoso) }
}

// estado: estimado · parcial · nao_estimado · sem_grupo · contado (repetido no dia) · incluido · sem_ingresso
// · lancado (há um lançamento de ingresso para o local neste dia: o valor real substitui a estimativa)
// excluir: Set de "dia|local" (ingressosLancados)
export function custoDaParada(day, k, byId, detalhes, grupo, excluir) {
  const s = day.stops[k]
  if (!s || ehAtividade(s)) return null
  const base = { usd: 0, pessoasSemPreco: 0, notas: [], status: 'estimado' }
  if (excluir?.has(`${day.uid}|${s.id}`)) return { ...base, estado: 'lancado' }
  if (day.stops.slice(0, k).some(x => !ehAtividade(x) && x.id === s.id)) return { ...base, estado: 'contado', notas: ['já contado neste dia'] }
  const r = detalhes?.[s.id]
  const notas = []
  const rel = r?.relacao
  if (rel?.parte_de && day.stops.some(x => !ehAtividade(x) && x.id === rel.parte_de)) {
    const pai = byId[rel.parte_de]?.name || rel.parte_de
    if (rel.ingresso === 'incluido') return { ...base, estado: 'incluido', notas: [`incluído no ingresso de ${pai}`], incluidoEm: pai }
    // só faz sentido avisar se o principal cobra ingresso
    const vp = detalhes?.[rel.parte_de]?.precos?.valor
    const paiPago = vp && vp.tipo !== 'gratuito' && ['adulto', 'crianca', 'idoso'].some(f => valorOuNada(vp[f]) > 0)
    if (paiPago && (rel.ingresso === 'parcial' || rel.ingresso === 'desconhecido')) notas.push(`pode estar incluído no ingresso de ${pai}`)
  }
  if (r?.precos?.status === 'nao_se_aplica') return { ...base, estado: 'sem_ingresso', notas: [] } // ex.: restaurante
  const v = r?.precos?.valor
  if (!v) return { ...base, estado: 'nao_estimado', usd: null, notas, status: null }
  if (NOTA_TIPO[v.tipo]) notas.push(NOTA_TIPO[v.tipo])
  const porFaixa = precoPorFaixa(v)
  const status = r.precos.status === 'confirmado' ? 'confirmado' : 'estimado'
  const pessoas = grupo?.pessoas || []
  if (!pessoas.length) return { ...base, estado: 'sem_grupo', usd: null, notas, status, porFaixa }
  let usd = 0, semPreco = 0, idosoSemDesconto = false
  const porPessoa = {}
  for (const p of pessoas) {
    let preco = porFaixa[p.faixa]
    if (p.faixa === 'idoso' && preco === undefined && porFaixa.adulto !== undefined) { preco = porFaixa.adulto; idosoSemDesconto = true }
    if (preco === undefined) semPreco++
    else { usd += preco; porPessoa[p.uid] = preco }
  }
  if (idosoSemDesconto) notas.push('sem desconto de idoso informado')
  if (semPreco === pessoas.length) return { ...base, estado: 'nao_estimado', usd: null, notas, status, porFaixa }
  return { estado: semPreco ? 'parcial' : 'estimado', usd, pessoasSemPreco: semPreco, notas, status, porFaixa, porPessoa }
}

export function custoDoDia(day, byId, detalhes, grupo, excluir) {
  // sem grupo configurado não há custo familiar, com ou sem preços (o dia precisa ter locais)
  const semGrupo = !grupo?.pessoas?.length && day.stops.some(s => !ehAtividade(s))
  const r = { usd: 0, estimadas: 0, semPreco: 0, parcial: false, semGrupo, porPessoa: {} }
  day.stops.forEach((_, k) => {
    const c = custoDaParada(day, k, byId, detalhes, grupo, excluir)
    if (!c) return
    if (c.estado === 'estimado' || c.estado === 'parcial' || c.estado === 'sem_ingresso') {
      r.usd += c.usd; r.estimadas++
      if (c.estado === 'parcial') r.parcial = true
      for (const [u, v] of Object.entries(c.porPessoa || {})) r.porPessoa[u] = (r.porPessoa[u] || 0) + v
    }
    else if (c.estado === 'nao_estimado') r.semPreco++
    else if (c.estado === 'sem_grupo') r.semGrupo = true
  })
  return r
}

export function custoDaViagem(days, byId, detalhes, grupo, excluir) {
  const porDia = days.map(d => custoDoDia(d, byId, detalhes, grupo, excluir))
  const porPessoa = {}
  for (const d of porDia) for (const [u, v] of Object.entries(d.porPessoa)) porPessoa[u] = (porPessoa[u] || 0) + v
  return {
    porPessoa,
    usd: porDia.reduce((a, x) => a + x.usd, 0),
    estimadas: porDia.reduce((a, x) => a + x.estimadas, 0),
    semPreco: porDia.reduce((a, x) => a + x.semPreco, 0),
    parcial: porDia.some(x => x.parcial), semGrupo: porDia.some(x => x.semGrupo), porDia,
  }
}

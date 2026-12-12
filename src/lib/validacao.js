// Leitura de um plano importado: JSON → formato mínimo → migração → normalização, com mensagens
// compreensíveis. Nada é descartado em silêncio: o normalizador conta o que ignora (avisos), e a tela
// de importação mostra antes de importar.
import { normalizarPlano, novosAvisos, soltarReferencias } from './plano.js'
import { soltosAoTrocar, LANCAMENTOS_MAX } from './lancamentos.js'
import { PESSOAS_MAX } from './grupo.js'
import { EVENTOS_MAX } from './eventos.js'
import { migrarPlano, ErroPlano, versaoMaisNova } from './versao.js'

export const MSG_INESPERADO = 'Não foi possível ler este plano (formato inesperado).'

export const MSG_JSON = 'O arquivo não é um JSON válido (pode ter sido cortado ou editado à mão).'
export const MSG_FORMATO = 'Este JSON não é um plano do app: falta a lista de dias (days).'

// coletor de avisos da leitura (definido em plano.js, que também o usa ao abrir o plano salvo)
export { novosAvisos }

const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`
const CAMPOS = [['data', 'data do dia'], ['tema', 'tema do dia'], ['inicio', 'início do dia'], ['volta', 'volta ao hotel'], ['notaDia', 'nota do dia'],
  ['paradasLista', 'lista de paradas'], ['folga', 'folga do dia'], ['dur', 'duração'], ['mode', 'modo de chegada'], ['note', 'nota da parada'],
  ['fixo', 'horário fixo'], ['prioridade', 'prioridade'], ['planoB', 'plano B'], ['reserva', 'reserva'], ['evento', 'ligação com evento']]
const INTERNOS = [['reserva', 'reserva', 'reservas'], ['atividade', 'atividade', 'atividades'], ['evento', 'evento', 'eventos'],
  ['lancamento', 'lançamento', 'lançamentos'], ['pessoa', 'pessoa do grupo', 'pessoas do grupo'], ['avaliacao', 'avaliação da curadoria', 'avaliações da curadoria']]

export function mensagensDeAvisos(a) {
  const m = []
  const c = a.completados
  if (c.paradas || c.dias) m.push(`Campos que o arquivo não trazia foram mantidos do plano atual: ${[c.paradas && pl(c.paradas, 'parada', 'paradas'), c.dias && pl(c.dias, 'dia', 'dias')].filter(Boolean).join(', ')}`)
  if (a.versao) m.push('Versão do arquivo inválida: lido como versão 1')
  if (a.dias) m.push(`${pl(a.dias, 'dia ignorado', 'dias ignorados')} (${a.dias === 1 ? 'inválido' : 'inválidos'})`)
  const n = a.desconhecidos.length
  if (n) m.push(`${pl(n, 'parada ignorada', 'paradas ignoradas')}: local desconhecido no catálogo (${a.desconhecidos.slice(0, 5).join(', ')}${n > 5 ? ', …' : ''})`)
  if (a.atividades) m.push(`${pl(a.atividades, 'atividade ignorada', 'atividades ignoradas')} (tipo desconhecido)`)
  if (a.paradas) m.push(`${pl(a.paradas, 'parada ignorada', 'paradas ignoradas')} (${a.paradas === 1 ? 'inválida' : 'inválidas'})`)
  const campos = CAMPOS.filter(([k]) => a.campos[k]).map(([k, r]) => `${r} (${a.campos[k]})`)
  if (campos.length) m.push(`Campos inválidos ignorados: ${campos.join(', ')}`)
  const internos = INTERNOS.filter(([k]) => a.internos[k]).map(([k, um, varios]) => pl(a.internos[k], um, varios))
  if (internos.length) m.push(`Campos ignorados em: ${internos.join(', ')}`)
  if (a.blocos.length) m.push(`Blocos no formato errado ignorados: ${a.blocos.join(', ')}`)
  if (a.posicoes) m.push(a.posicoes === 1 ? '1 posição inválida ou fora da área do destino ignorada' : `${a.posicoes} posições inválidas ou fora da área do destino ignoradas`)
  if (a.uids) m.push(`${pl(a.uids, 'identificador repetido refeito', 'identificadores repetidos refeitos')} (marcações de "Feito" podem se perder)`)
  if (a.uidsInvalidos) m.push(`${pl(a.uidsInvalidos, 'identificador inválido refeito', 'identificadores inválidos refeitos')} (marcações de "Feito" podem se perder)`)
  if (a.capas) m.push(pl(a.capas, 'capa ignorada', 'capas ignoradas'))
  if (a.fotosOcultas) m.push(`${pl(a.fotosOcultas, 'local com fotos escondidas ignorado', 'locais com fotos escondidas ignorados')} (local desconhecido ou lista inválida)`)
  if (a.curadoria) m.push(`${pl(a.curadoria, 'avaliação da curadoria ignorada', 'avaliações da curadoria ignoradas')} (local desconhecido ou valor inválido)`)
  if (a.limites) m.push('Limites do esforço inválidos ignorados (valem os padrões)')
  if (a.grupo) m.push(`${pl(a.grupo, 'pessoa do grupo ignorada', 'pessoas do grupo ignoradas')} (faixa inválida)`)
  if (a.grupoAcima) m.push(`${pl(a.grupoAcima, 'pessoa do grupo ignorada', 'pessoas do grupo ignoradas')} (acima do limite de ${PESSOAS_MAX})`)
  if (a.cambio) m.push('Câmbio inválido ignorado')
  if (a.eventos) m.push(`${pl(a.eventos, 'evento ignorado', 'eventos ignorados')} (${a.eventos === 1 ? 'inválido' : 'inválidos'})`)
  if (a.eventosAcima) m.push(`${pl(a.eventosAcima, 'evento ignorado', 'eventos ignorados')} (acima do limite de ${EVENTOS_MAX})`)
  if (a.lancamentosSoltos) m.push(`${pl(a.lancamentosSoltos, 'lançamento de custo perde', 'lançamentos de custo perdem')} a ligação com a parada ou o dia que sai do roteiro`)
  if (a.lancamentos) m.push(`${pl(a.lancamentos, 'lançamento de custos ignorado', 'lançamentos de custos ignorados')} (${a.lancamentos === 1 ? 'inválido' : 'inválidos'})`)
  if (a.lancamentosAcima) m.push(`${pl(a.lancamentosAcima, 'lançamento de custos ignorado', 'lançamentos de custos ignorados')} (acima do limite de ${LANCAMENTOS_MAX})`)
  return m
}

// JSON puro, num bloco de código Markdown (``` ou ~~~, com qualquer etiqueta) ou no meio de um texto
// (resposta de IA copiada com a conversa em volta); prefere o candidato que é um plano. undefined se não há JSON
const CERCAS = /(```|~~~)[^\n]*\n([\s\S]*?)\1/g
const pareceplano = o => o && typeof o === 'object' && !Array.isArray(o) && (Array.isArray(o.days) || desembrulhar(o).ia)
function lerJson(texto) {
  const t = String(texto).replace(/^\uFEFF/, '').trim()
  const candidatos = [t, ...[...t.matchAll(CERCAS)].map(m => m[2])]
  const i = t.indexOf('{'), j = t.lastIndexOf('}')
  if (i >= 0 && j > i) candidatos.push(t.slice(i, j + 1))
  let primeiro
  for (const c of candidatos) {
    let o
    try { o = JSON.parse(c) } catch { continue }
    if (pareceplano(o)) return o
    if (primeiro === undefined) primeiro = o
  }
  return primeiro
}

// envelope da resposta da IA (ou o contexto devolvido) → o plano dentro; explicação em texto puro
export function desembrulhar(obj) {
  const formatoIA = obj && typeof obj === 'object' && !Array.isArray(obj) && (obj.formato === 'nyc2027-plano-ia' || obj.formato === 'nyc2027-contexto-ia')
  if (!formatoIA || (!obj.plano && !Array.isArray(obj.days))) return { plano: obj, ia: false, explicacao: '' }
  const explicacao = typeof obj.explicacao === 'string' ? obj.explicacao.trim().slice(0, 2000) : ''
  // envelope com os dias no topo (sem "plano"): o próprio objeto é o plano
  return { plano: obj.plano || { version: obj.version ?? 1, days: obj.days }, ia: true, explicacao }
}

// "Só o roteiro": dias e paradas que já existem (mesmo uid; parada no mesmo local) recuperam do plano
// atual todo campo que o arquivo não traz — o que o contexto retirou (notas; link, observação e
// participantes da reserva) sem aviso, e o resto (reserva, evento, plano B, prioridade, horário fixo,
// duração, data, tema, início, volta, folga, campos extras…) com aviso
const SEM_COMPLETAR_PARADA = new Set(['uid', 'id', 'atividade', 'note'])
const SEM_COMPLETAR_DIA = new Set(['uid', 'stops', 'note'])
const ehObj = o => Boolean(o) && typeof o === 'object' && !Array.isArray(o)
const copia = v => JSON.parse(JSON.stringify(v))
function completarComBase(dias, base, A) {
  const diasBase = new Map(base.days.map(d => [d.uid, d]))
  const paradasBase = new Map(base.days.flatMap(d => d.stops.map(s => [s.uid, s])))
  return dias.map(d => {
    if (!ehObj(d)) return d
    const nd = { ...d }
    const db = typeof d.uid === 'string' && diasBase.get(d.uid)
    if (db) {
      const faltam = Object.keys(db).filter(k => !SEM_COMPLETAR_DIA.has(k) && !(k in nd))
      for (const k of faltam) nd[k] = db[k]
      if (faltam.length) A.completados.dias++
      if (!nd.note && db.note) nd.note = db.note
    }
    if (Array.isArray(d.stops)) nd.stops = d.stops.map(s => {
      const sb = ehObj(s) && typeof s.uid === 'string' && paradasBase.get(s.uid)
      if (!sb || (sb.id ?? null) !== (s.id ?? null)) return s // nova, ou outro local: não herda
      const ns = { ...s }
      const faltam = Object.keys(sb).filter(k => !SEM_COMPLETAR_PARADA.has(k) && !(k in ns))
      for (const k of faltam) ns[k] = copia(sb[k])
      // modo "auto" é o padrão: completá-lo não muda nada (sem aviso)
      if (faltam.some(k => !(k === 'mode' && sb.mode === 'auto'))) A.completados.paradas++
      if (!ns.note && sb.note) ns.note = sb.note
      if (ehObj(ns.reserva) && ehObj(sb.reserva)) {
        ns.reserva = { ...ns.reserva }
        for (const k of ['link', 'obs', 'participantes']) if (!(k in ns.reserva) && k in sb.reserva) ns.reserva[k] = copia(sb.reserva[k])
      }
      return ns
    })
    return nd
  })
}

// o texto é a resposta de uma IA (ou o contexto devolvido)? — para marcar "só o roteiro"
export function ehRespostaDeIA(texto) {
  if (!/nyc2027-(plano|contexto)-ia/.test(texto)) return false
  const lido = lerJson(texto)
  return lido !== undefined && desembrulhar(lido).ia
}

// { erro } | { bruto, plano, avisos (mensagens), migrado, ia, explicacao }.
// opcoes: { base } — "só o roteiro": os dias vêm do arquivo e o resto do plano atual (base);
// { migracoes, atual } nos testes
export function lerPlano(texto, byId, opcoes = {}) {
  const lido = lerJson(texto)
  if (lido === undefined) return { erro: MSG_JSON }
  const { plano: bruto, ia, explicacao } = desembrulhar(lido)
  const nova = versaoMaisNova(bruto, opcoes.atual)
  if (nova) return { erro: `Este plano é de uma versão mais nova do app (v${nova}). Atualize a página (ou o app) e importe de novo.` }
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto) || !Array.isArray(bruto.days)) return { erro: MSG_FORMATO }
  try {
    const m = migrarPlano(bruto, opcoes)
    const a = novosAvisos()
    a.versao = m.versaoInvalida
    // "Tudo": as referências que o app deixa penduradas para o Desfazer saem em silêncio (como ao abrir).
    // "Só o roteiro": o grupo, os eventos e os lançamentos são do plano atual — o lançamento cuja parada ou
    // dia sai do roteiro perde a ligação com um aviso próprio (não o genérico de campo ignorado)
    let entrada
    if (opcoes.base) {
      entrada = { ...JSON.parse(JSON.stringify(opcoes.base)), days: completarComBase(m.plano.days, opcoes.base, a), version: m.plano.version }
      // os dias como ficarão (parada inválida sai, uid repetido é refeito), sem as ligações já penduradas
      const { lancamentos, ...semLancamentos } = entrada
      const s = soltosAoTrocar(lancamentos, opcoes.base.days, normalizarPlano(semLancamentos, byId).days)
      if (s.lista) entrada.lancamentos = s.lista
      a.lancamentosSoltos = s.soltos
    } else entrada = soltarReferencias(m.plano)
    const plano = normalizarPlano(entrada, byId, a)
    return { bruto, plano, avisos: mensagensDeAvisos(a), migrado: m.migrado, ia, explicacao }
  } catch (e) {
    if (e instanceof ErroPlano) return { erro: e.message }
    console.warn('Plano com formato inesperado:', e)
    return { erro: MSG_INESPERADO } // nada é importado
  }
}

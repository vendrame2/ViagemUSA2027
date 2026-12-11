// Normaliza um plano vindo do localStorage ou de um JSON importado.
// Mantém os uids existentes (as marcações de "Feito" dependem deles) e só gera
// um novo quando o uid falta ou já apareceu antes no mesmo arquivo.
import { uid, makeStop } from '../data/proposta.js'
import { normalizarCuradoria } from './curadoria.js'
import { TIPO, normalizarAtividade, fixoValido } from './atividades.js'
import { destinoDoDia } from './destinos.js'
import { prioridadeValida } from './prioridade.js'
import { normalizarPlanoB, normalizarDurPlanoB } from './planoB.js'
import { normalizarLimites } from './calculos.js'
import { normalizarGrupo } from './grupo.js'
import { normalizarLancamentos, refsDoPlano } from './lancamentos.js'
import { normalizarReserva, reservaAtiva, reservaDaParada } from './reservas.js'
import { normalizarEventos } from './eventos.js'
import { normalizarCambio } from './custos.js'

// Parada do catálogo (id conhecido) ou atividade própria (sem id, tipo conhecido); null = descartar.
// O id do catálogo vence: uma parada com id válido é local e perde o campo atividade.
// area: a do destino do dia (valida a posição de uma atividade num endereço); pessoas: uids do grupo;
// eventos: uids dos eventos do plano (a atividade de um evento guarda a ligação só se ele existe);
// A: coletor opcional de avisos (o que foi ignorado — ver validacao.js)
function normalizarParada(s, byId, uidUnico, area, pessoas, eventos = new Set(), A = null) {
  const campo = k => { if (A) A.campos[k] = (A.campos[k] || 0) + 1 }
  if (!s || typeof s !== 'object') { if (A) A.paradas++; return null }
  let base
  if (byId[s.id]) {
    const { atividade, ...resto } = s
    base = { mode: 'auto', note: '', ...resto, dur: s.dur ?? makeStop(s.id).dur }
    const pb = normalizarPlanoB(base.planoB, base.id, byId)
    if (pb) base.planoB = pb
    else delete base.planoB
    const dp = normalizarDurPlanoB(base.durPlanoB, pb, byId)
    if (dp) base.durPlanoB = dp
    else delete base.durPlanoB
  } else {
    const atividade = normalizarAtividade(s.atividade, area)
    if (!atividade) {
      if (A) {
        if (s.atividade) A.atividades++
        else if (typeof s.id === 'string' && s.id) A.desconhecidos.push(s.id)
        else A.paradas++
      }
      return null
    }
    if (A && s.atividade?.pos && !atividade.pos) A.posicoes++
    const { id, ...resto } = s
    base = { mode: 'auto', note: '', ...resto, atividade, dur: s.dur ?? TIPO[atividade.tipo].dur }
    delete base.planoB // plano B só em local do catálogo
    delete base.durPlanoB
  }
  const presente = v => v !== undefined && v !== null && v !== ''
  if (A) {
    if (presente(s.fixo) && !fixoValido(s.fixo)) campo('fixo')
    if (presente(s.prioridade) && !prioridadeValida(s.prioridade)) campo('prioridade')
    const chavesPB = o => (o && typeof o === 'object' ? Object.keys(o).length : 0)
    if (chavesPB(s.planoB) > chavesPB(base.planoB)) campo('planoB')
    if (presente(s.evento) && (!base.atividade || !eventos.has(s.evento))) campo('evento')
  }
  if (!fixoValido(base.fixo)) delete base.fixo
  if (!prioridadeValida(base.prioridade)) delete base.prioridade
  if (!base.atividade || !eventos.has(base.evento)) delete base.evento
  // reserva: o horário de uma reserva ativa é o horário fixo da parada
  const reserva = normalizarReserva(base.reserva, pessoas)
  if (A && presente(s.reserva) && !reserva) campo('reserva')
  if (reserva) {
    // local da reserva: o do catálogo em que foi feita (reserva antiga ou local desconhecido: o da parada)
    if (base.atividade) delete reserva.local
    else if (!byId[reserva.local]) reserva.local = base.id
    base.reserva = reserva
    const valendo = reservaDaParada(base)
    if (reservaAtiva(valendo) && valendo.horario) base.fixo = valendo.horario
  } else delete base.reserva
  return { ...base, uid: uidUnico(s.uid) }
}

// A (opcional): coletor de avisos — conta o que foi ignorado, para a importação mostrar (validacao.js)
export function normalizarPlano(p, byId, A = null) {
  const vistos = new Set()
  const uidUnico = u => {
    if (A && u && vistos.has(u)) A.uids++
    const ok = u && !vistos.has(u) ? u : uid()
    vistos.add(ok)
    return ok
  }
  const ehObjeto = o => Boolean(o) && typeof o === 'object' && !Array.isArray(o)
  const qtd = o => (ehObjeto(o) ? Object.keys(o).length : 0)

  const grupo = normalizarGrupo(p.grupo)
  const pessoas = new Set((grupo?.pessoas || []).map(x => x.uid))
  const eventos = normalizarEventos(p.eventos)
  const eventosUids = new Set((eventos || []).map(e => e.uid))
  const diasValidos = (p.days || []).filter(ehObjeto)
  if (A) A.dias += (p.days || []).length - diasValidos.length
  const days = diasValidos.map(d => ({
    uid: uidUnico(d.uid),
    date: d.date || '',
    title: d.title || '',
    start: d.start || '09:00',
    back: d.back ?? true,
    note: d.note || '',
    // folga entre atividades (min): inteiro de 0 a 120; sem o campo = 0
    ...(Number.isInteger(d.folga) && d.folga >= 0 && d.folga <= 120 && { folga: d.folga }),
    stops: (Array.isArray(d.stops) ? d.stops : []).map(s => normalizarParada(s, byId, uidUnico, destinoDoDia(d).area, pessoas, eventosUids, A)).filter(Boolean),
  }))
  if (A) for (const d of diasValidos) if (d.folga !== undefined && d.folga !== null && !(Number.isInteger(d.folga) && d.folga >= 0 && d.folga <= 120)) A.campos.folga = (A.campos.folga || 0) + 1

  const covers = Object.fromEntries(
    Object.entries(p.covers || {}).filter(([id, c]) => byId[id] && c && c.thumb && c.big),
  )

  const plano = { ...p, version: p.version || 1, days, covers, curadoria: normalizarCuradoria(p.curadoria, byId) }
  if (A) {
    A.capas += qtd(p.covers) - Object.keys(covers).length
    A.curadoria += qtd(p.curadoria) - Object.keys(plano.curadoria).length
  }
  // limites do esforço da família: só válidos (senão valem os padrões)
  const limites = normalizarLimites(p.limitesEsforco)
  if (A && p.limitesEsforco !== undefined && !limites) A.limites = true
  if (limites) plano.limitesEsforco = limites
  else delete plano.limitesEsforco
  // perfil do grupo (dado pessoal: só no aparelho e no plano exportado)
  if (A && Array.isArray(p.grupo?.pessoas)) A.grupo += p.grupo.pessoas.length - (grupo?.pessoas.length || 0)
  if (grupo) plano.grupo = grupo
  else delete plano.grupo
  // câmbio US$→R$ informado pela família (com a data)
  const cambio = normalizarCambio(p.cambio)
  if (A && p.cambio !== undefined && !cambio) A.cambio = true
  if (cambio) plano.cambio = cambio
  else delete plano.cambio
  // eventos do período (datas confirmadas ou previstas)
  if (A && Array.isArray(p.eventos)) A.eventos += p.eventos.length - (eventos?.length || 0)
  if (eventos) plano.eventos = eventos
  else delete plano.eventos
  // lançamentos de custos: referências a dia, parada e pessoa conferidas com o próprio plano
  const lancamentos = normalizarLancamentos(p.lancamentos, refsDoPlano(days, grupo))
  if (A && Array.isArray(p.lancamentos)) A.lancamentos += p.lancamentos.length - (lancamentos?.length || 0)
  if (lancamentos) plano.lancamentos = lancamentos
  else delete plano.lancamentos
  // alertas dispensados pela família: chaves de texto, sem repetidas, no máximo 500
  if (Array.isArray(p.alertasDispensados)) plano.alertasDispensados = [...new Set(p.alertasDispensados.filter(k => typeof k === 'string' && k))].slice(0, 500)
  else delete plano.alertasDispensados
  return plano
}

// true se o plano ainda é a proposta inicial, sem nenhuma edição (uids e datas de exportação não contam)
export function ehProposta(plano, proposta) {
  const essencia = p => JSON.stringify((p.days || []).map(d => [d.date, d.title, d.start, d.back, d.note, d.folga || 0,
    (d.stops || []).map(s => [s.id ?? '', s.atividade ? [s.atividade.tipo, s.atividade.titulo, s.atividade.onde] : '',
      s.dur, s.note || '', s.mode || 'auto', s.fixo || '', s.prioridade || '',
      s.planoB ? [s.planoB.chuva || '', s.planoB.cansaco || ''] : ''])]))
  return essencia(plano) === essencia(proposta)
}

// Cópia independente de um dia (cenário alternativo): tudo igual, com uids novos para o dia e as
// paradas — as marcações de "Feito" ficam só no original — e o título marcado como cópia.
export function copiaDoDia(day) {
  const c = JSON.parse(JSON.stringify(day))
  c.uid = uid()
  c.stops.forEach(s => { s.uid = uid(); delete s.reserva }) // a reserva é da parada original (não duplica valor nem alertas)
  c.title = day.title ? `Cópia · ${day.title}` : 'Cópia' // na frente: o fim do tema some no cabeçalho estreito
  return c
}

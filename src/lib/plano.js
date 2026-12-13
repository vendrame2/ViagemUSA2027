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
import { migrarPlano } from './versao.js'
import { MODES } from './constantes.js'

const tem = (o, k) => typeof k === 'string' && Object.hasOwn(o, k) // "constructor" não é um local
const MODOS = new Set(['auto', ...MODES.map(m => m.k)])
const ehObj = o => Boolean(o) && typeof o === 'object' && !Array.isArray(o)
const presenteV = v => v !== undefined && v !== null && v !== ''
// campos que existiam (com valor) na entrada e sumiram na saída: "campos ignorados" dentro de uma entrada
const perdeuCampos = (bruto, normal, ignorar = []) => ehObj(bruto) && Object.entries(bruto).some(([k, v]) => !ignorar.includes(k) && presenteV(v) && !(k in normal))
import { normalizarCambio } from './custos.js'
import { limparDispensados } from './alertas.js'

// Parada do catálogo (id conhecido) ou atividade própria (sem id, tipo conhecido); null = descartar.
// O id do catálogo vence: uma parada com id válido é local e perde o campo atividade.
// area: a do destino do dia (valida a posição de uma atividade num endereço); pessoas: uids do grupo;
// eventos: uids dos eventos do plano (a atividade de um evento guarda a ligação só se ele existe);
// A: coletor opcional de avisos (o que foi ignorado — ver validacao.js)
function normalizarParada(s, byId, uidUnico, area, pessoas, eventos = new Set(), A = null) {
  const campo = k => { if (A) A.campos[k] = (A.campos[k] || 0) + 1 }
  if (!s || typeof s !== 'object' || Array.isArray(s)) { if (A) A.paradas++; return null }
  let base
  if (tem(byId, s.id)) {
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
    // título longo demais (vira o rótulo do tipo) ou endereço inválido: campos ignorados na atividade
    if (A && (perdeuCampos(s.atividade, atividade, ['pos']) || (typeof s.atividade.titulo === 'string' && s.atividade.titulo.trim() && s.atividade.titulo.trim() !== atividade.titulo))) A.internos.atividade++
    const { id, ...resto } = s
    base = { mode: 'auto', note: '', ...resto, atividade, dur: s.dur ?? TIPO[atividade.tipo].dur }
    delete base.planoB // plano B só em local do catálogo
    delete base.durPlanoB
  }
  const presente = presenteV
  // tipos básicos: duração (número ≥ 0), modo de chegada conhecido, nota em texto
  const durPadrao = base.atividade ? TIPO[base.atividade.tipo].dur : makeStop(base.id).dur
  if (!(typeof base.dur === 'number' && Number.isFinite(base.dur) && base.dur >= 0)) { if (presente(s.dur)) campo('dur'); base.dur = durPadrao }
  if (!MODOS.has(base.mode)) { if (s.mode !== undefined) campo('mode'); base.mode = 'auto' }
  if (typeof base.note !== 'string') { if (presente(s.note)) campo('note'); base.note = '' }
  if (A) {
    if (presente(s.fixo) && !fixoValido(s.fixo)) campo('fixo')
    if (presente(s.prioridade) && !prioridadeValida(s.prioridade)) campo('prioridade')
    const chavesPB = o => (ehObj(o) ? Object.keys(o).length : 0)
    const pbPerdido = presente(s.planoB) && (!ehObj(s.planoB) || chavesPB(s.planoB) > chavesPB(base.planoB))
    if (pbPerdido || chavesPB(s.durPlanoB) > chavesPB(base.durPlanoB)) campo('planoB')
    if (presente(s.evento) && (!base.atividade || !eventos.has(s.evento))) campo('evento')
  }
  if (!fixoValido(base.fixo)) delete base.fixo
  if (!prioridadeValida(base.prioridade)) delete base.prioridade
  if (!base.atividade || !eventos.has(base.evento)) delete base.evento
  // reserva: o horário de uma reserva ativa é o horário fixo da parada
  const reserva = normalizarReserva(base.reserva, pessoas)
  if (A && presente(s.reserva) && !reserva) campo('reserva')
  if (A && reserva && perdeuCampos(s.reserva, reserva)) A.internos.reserva++
  if (reserva) {
    // local da reserva: o do catálogo em que foi feita (reserva antiga ou local desconhecido: o da parada)
    if (base.atividade) delete reserva.local
    else if (!tem(byId, reserva.local)) reserva.local = base.id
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
    const valido = typeof u === 'string' && u !== ''
    if (A && !valido && u !== undefined && u !== null) A.uidsInvalidos++
    if (A && valido && vistos.has(u)) A.uids++
    const ok = valido && !vistos.has(u) ? u : uid()
    vistos.add(ok)
    return ok
  }
  const ehObjeto = ehObj
  const qtd = o => (ehObjeto(o) ? Object.keys(o).length : 0)
  const campoDia = k => { if (A) A.campos[k] = (A.campos[k] || 0) + 1 }
  // texto do dia: não-texto vira vazio (avisado)
  const texto = (v, k) => { if (typeof v === 'string') return v; if (v !== undefined && v !== null) campoDia(k); return '' }
  // blocos no formato errado (ex.: eventos como objeto): ignorados inteiros, com aviso
  const bloco = (v, ok, nome) => { if (A && v !== undefined && v !== null && !ok) A.blocos.push(nome) }
  bloco(p.covers, ehObjeto(p.covers), 'capas')
  bloco(p.curadoria, ehObjeto(p.curadoria), 'curadoria')
  bloco(p.grupo, ehObjeto(p.grupo) && Array.isArray(p.grupo.pessoas), 'grupo')
  bloco(p.eventos, Array.isArray(p.eventos), 'eventos')
  bloco(p.lancamentos, Array.isArray(p.lancamentos), 'lançamentos')
  bloco(p.alertasDispensados, Array.isArray(p.alertasDispensados), 'alertas dispensados')
  bloco(p.fotosOcultas, ehObjeto(p.fotosOcultas), 'fotos escondidas')
  // entradas válidas cortadas pelo limite: contadas à parte (o aviso diz o limite, não "inválidas")
  const acimaGrupo = {}, acimaEventos = {}, acimaLancs = {}

  const grupo = normalizarGrupo(p.grupo, acimaGrupo)
  const pessoas = new Set((grupo?.pessoas || []).map(x => x.uid))
  const eventos = normalizarEventos(p.eventos, acimaEventos)
  const eventosUids = new Set((eventos || []).map(e => e.uid))
  const diasValidos = (p.days || []).filter(ehObjeto)
  if (A) A.dias += (p.days || []).length - diasValidos.length
  // campos extras do dia são preservados (compatibilidade com versões futuras), como no topo e nas paradas
  const extrasDoDia = d => Object.fromEntries(Object.entries(d).filter(([k]) => !['uid', 'date', 'title', 'start', 'back', 'note', 'folga', 'stops'].includes(k)))
  const days = diasValidos.map(d => ({
    ...extrasDoDia(d),
    uid: uidUnico(d.uid),
    date: texto(d.date, 'data'),
    title: texto(d.title, 'tema'),
    start: fixoValido(d.start) ? d.start : (presenteV(d.start) && campoDia('inicio'), '09:00'),
    back: typeof d.back === 'boolean' ? d.back : (presenteV(d.back) && campoDia('volta'), true),
    note: texto(d.note, 'notaDia'),
    // folga entre atividades (min): inteiro de 0 a 120; sem o campo = 0
    ...(Number.isInteger(d.folga) && d.folga >= 0 && d.folga <= 120 && { folga: d.folga }),
    stops: (Array.isArray(d.stops) ? d.stops : (presenteV(d.stops) && campoDia('paradasLista'), [])).map(s => normalizarParada(s, byId, uidUnico, destinoDoDia(d).area, pessoas, eventosUids, A)).filter(Boolean),
  }))
  if (A) for (const d of diasValidos) if (d.folga !== undefined && d.folga !== null && !(Number.isInteger(d.folga) && d.folga >= 0 && d.folga <= 120)) A.campos.folga = (A.campos.folga || 0) + 1

  // capa escolhida: thumb e big obrigatórios; crédito (página, autor, licença) só se for texto, cortado
  const textoCurto = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined)
  const covers = Object.fromEntries(
    Object.entries(ehObjeto(p.covers) ? p.covers : {}).filter(([id, c]) => tem(byId, id) && c && typeof c.thumb === 'string' && c.thumb && typeof c.big === 'string' && c.big)
      .map(([id, c]) => { const { page, artist, licenca, ...resto } = c; return [id, { ...resto, ...(textoCurto(page, 500) && { page: textoCurto(page, 500) }), ...(textoCurto(artist, 60) && { artist: textoCurto(artist, 60) }), ...(textoCurto(licenca, 40) && { licenca: textoCurto(licenca, 40) }) }] }),
  )

  // fotos marcadas como "não é deste local" (#20): só ids do catálogo, só nomes de arquivo, até 30 por local
  const fotosOcultas = Object.fromEntries(Object.entries(ehObjeto(p.fotosOcultas) ? p.fotosOcultas : {})
    .filter(([id, l]) => tem(byId, id) && Array.isArray(l))
    .map(([id, l]) => [id, [...new Set(l.filter(x => typeof x === 'string' && x && x.length <= 300))].slice(-30)]) // as mais recentes, como o app guarda
    .filter(([, l]) => l.length))
  const plano = { ...p, version: p.version || 1, days, covers, curadoria: normalizarCuradoria(p.curadoria, byId) }
  if (Object.keys(fotosOcultas).length) plano.fotosOcultas = fotosOcultas
  else delete plano.fotosOcultas
  if (plano.exported !== undefined && typeof plano.exported !== 'string') delete plano.exported
  if (A) {
    A.capas += qtd(p.covers) - Object.keys(covers).length
    A.curadoria += qtd(p.curadoria) - Object.keys(plano.curadoria).length
    A.fotosOcultas += qtd(p.fotosOcultas) - Object.keys(fotosOcultas).length
    for (const [id, e] of Object.entries(plano.curadoria)) if (perdeuCampos(p.curadoria[id], e)) A.internos.avaliacao++
  }
  // limites do esforço da família: só válidos (senão valem os padrões)
  const limites = normalizarLimites(p.limitesEsforco)
  if (A && p.limitesEsforco !== undefined && !limites) A.limites = true
  if (limites) plano.limitesEsforco = limites
  else delete plano.limitesEsforco
  // perfil do grupo (dado pessoal: só no aparelho e no plano exportado)
  if (A && Array.isArray(p.grupo?.pessoas)) {
    const acima = acimaGrupo.acima || 0, inval = p.grupo.pessoas.length - (grupo?.pessoas.length || 0) - acima
    A.grupo += inval
    A.grupoAcima += acima
    A.internos.pessoa += contarPerdas(p.grupo.pessoas, grupo?.pessoas)
  }
  if (grupo) plano.grupo = grupo
  else delete plano.grupo
  // câmbio US$→R$ informado pela família (com a data)
  const cambio = normalizarCambio(p.cambio)
  if (A && p.cambio !== undefined && !cambio) A.cambio = true
  if (cambio) plano.cambio = cambio
  else delete plano.cambio
  // eventos do período (datas confirmadas ou previstas)
  if (A && Array.isArray(p.eventos)) {
    const acima = acimaEventos.acima || 0, inval = p.eventos.length - (eventos?.length || 0) - acima
    A.eventos += inval
    A.eventosAcima += acima
    A.internos.evento += contarPerdas(p.eventos, eventos)
  }
  if (eventos) plano.eventos = eventos
  else delete plano.eventos
  // lançamentos de custos: referências a dia, parada e pessoa conferidas com o próprio plano
  const lancamentos = normalizarLancamentos(p.lancamentos, refsDoPlano(days, grupo), acimaLancs)
  if (A && Array.isArray(p.lancamentos)) {
    const acima = acimaLancs.acima || 0, inval = p.lancamentos.length - (lancamentos?.length || 0) - acima
    A.lancamentos += inval
    A.lancamentosAcima += acima
    A.internos.lancamento += contarPerdas(p.lancamentos, lancamentos)
  }
  if (lancamentos) plano.lancamentos = lancamentos
  else delete plano.lancamentos
  // alertas dispensados pela família: só de dias, paradas e eventos que existem, sem repetidas, as 500
  // mais recentes (a limpeza é silenciosa: dispensar é uma preferência, não um dado da viagem)
  const dispensados = Array.isArray(p.alertasDispensados) ? limparDispensados(p.alertasDispensados, days, eventos) : []
  if (dispensados.length) plano.alertasDispensados = dispensados
  else delete plano.alertasDispensados
  return plano
}

// entradas (com uid) que ficaram mas perderam campos na normalização
function contarPerdas(brutos, normais) {
  const porUid = new Map((normais || []).map(x => [x.uid, x]))
  let n = 0
  for (const b of brutos) {
    const x = ehObj(b) && typeof b.uid === 'string' ? porUid.get(b.uid) : null
    if (x && perdeuCampos(b, x)) { n++; porUid.delete(b.uid) }
  }
  return n
}

// Plano vindo de fora do app (arquivo, cópia, outro aparelho): migra (recusa versão mais nova com
// ErroPlano) e normaliza. A: coletor de avisos; opcoes: { migracoes, atual } (testes)
export function prepararPlano(p, byId, A = null, opcoes) {
  const m = migrarPlano(p, opcoes)
  if (A) A.versao = m.versaoInvalida
  return normalizarPlano(m.plano, byId, A)
}

// Coletor de avisos da leitura de um plano: conta o que foi ignorado (mensagens em validacao.js)
export const novosAvisos = () => ({ completados: { dias: 0, paradas: 0 }, versao: false, dias: 0, desconhecidos: [], atividades: 0, paradas: 0, campos: {}, posicoes: 0, uids: 0, uidsInvalidos: 0,
  capas: 0, curadoria: 0, fotosOcultas: 0, limites: false, grupo: 0, grupoAcima: 0, cambio: false, eventos: 0, eventosAcima: 0, lancamentos: 0, lancamentosAcima: 0, lancamentosSoltos: 0, blocos: [],
  internos: { reserva: 0, atividade: 0, evento: 0, lancamento: 0, pessoa: 0, avaliacao: 0 } })

// Plano guardado neste aparelho, ao abrir o app: perdas = algo foi ignorado na leitura (ex.: data
// 2027-02-30 de um JSON editado à mão), para o app guardar o plano como estava antes de sobrescrevê-lo.
// completados só existe ao importar "Só o roteiro".
// algo foi ignorado na leitura (fora o "completados" do Só o roteiro)
export const houvePerdas = A => algum({ ...A, completados: 0 })
const algum = v => (typeof v === 'number' ? v > 0 : typeof v === 'boolean' ? v : Array.isArray(v) ? v.length > 0
  : v && typeof v === 'object' ? Object.values(v).some(algum) : false)
// Referências que o próprio app deixa penduradas de propósito (o Desfazer as recupera): atividade
// ligada a um evento removido, lançamento de uma parada ou dia removidos, participante tirado do grupo.
// Saem em silêncio antes da leitura que conta as perdas (um evento ignorado por data inválida continua
// contando: ele está no arquivo, só não é válido).
export function soltarReferencias(p) {
  if (!ehObj(p) || !Array.isArray(p.days)) return p
  const c = JSON.parse(JSON.stringify(p))
  const lista = v => (Array.isArray(v) ? v.filter(ehObj) : [])
  const dias = lista(c.days)
  const diasUids = new Set(dias.map(d => d.uid))
  const paradas = dias.flatMap(d => lista(d.stops))
  const paradasUids = new Set(paradas.map(s => s.uid))
  const eventos = new Set(lista(c.eventos).map(e => e.uid))
  const pessoas = new Set(lista(c.grupo?.pessoas).map(x => x.uid))
  const soDoGrupo = o => {
    if (!ehObj(o) || !Array.isArray(o.participantes)) return
    o.participantes = o.participantes.filter(u => pessoas.has(u))
    if (!o.participantes.length) delete o.participantes // ninguém = todos (como na leitura)
  }
  for (const s of paradas) {
    if (presenteV(s.evento) && !eventos.has(s.evento)) delete s.evento
    soDoGrupo(s.reserva)
  }
  for (const l of lista(c.lancamentos)) {
    if (presenteV(l.parada) && !paradasUids.has(l.parada)) delete l.parada
    if (presenteV(l.dia) && !diasUids.has(l.dia)) delete l.dia
    soDoGrupo(l)
  }
  return c
}

// Plano como vai para o arquivo exportado: sem as referências do Desfazer (o outro aparelho as acusaria
// como "ignoradas") e com a data desta exportação (por cima de um "exported" antigo guardado no plano)
export const paraExportar = (plano, agora) => ({ ...soltarReferencias(plano), exported: agora })

export function prepararSalvo(salvo, byId) {
  const A = novosAvisos()
  const plano = prepararPlano(soltarReferencias(salvo), byId, A)
  return { plano, perdas: houvePerdas(A) }
}

// algo feito pela pessoa além dos dias (avaliações, grupo, lançamentos, eventos): importar substituiria
export function temDadosProprios(p) {
  const n = v => (Array.isArray(v) ? v.length : 0)
  const k = v => Object.keys(ehObj(v) ? v : {}).length
  return k(p?.curadoria) > 0 || n(p?.grupo?.pessoas) > 0 || n(p?.lancamentos) > 0 || n(p?.eventos) > 0
    || k(p?.covers) > 0 || k(p?.fotosOcultas) > 0 || ehObj(p?.limitesEsforco)
    || (Array.isArray(p?.days) && p.days.some(d => Array.isArray(d?.stops) && d.stops.some(s => s?.reserva)))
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
  // na frente: o fim do tema some no cabeçalho estreito; a cópia de uma cópia não repete o prefixo
  const tema = (day.title || '').replace(/^(?:Cópia(?: · |$))+/, '')
  c.title = tema ? `Cópia · ${tema}` : 'Cópia'
  return c
}

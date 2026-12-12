// Eventos do período (#13): Fleet Week, feriados, jogos, festivais, exposições. Datas confirmadas pela
// fonte oficial ou previstas por edições anteriores — um evento novo começa como previsão (o app nunca
// supõe confirmação). Um evento pode entrar num dia como atividade do tipo "Evento". Funções puras.
import { uid } from '../data/proposta.js'
import { criarAtividade, fixoValido, TIPO, TITULO_MAX, ENDERECO_MAX } from './atividades.js'
import { toMin } from './calculos.js'
import { dataISODoDia, dataISOValida } from './datas.js'
import { linkSeguro } from './reservas.js'

export const STATUS_EVENTO = [{ k: 'confirmado', rotulo: 'Confirmado' }, { k: 'previsao', rotulo: 'Previsão (edições anteriores)' }, { k: 'cancelado', rotulo: 'Cancelado' }]
export const IMPACTOS = [{ k: 'baixo', rotulo: 'baixo' }, { k: 'medio', rotulo: 'médio' }, { k: 'alto', rotulo: 'alto' }]
export const NECESSIDADE_EVENTO = [{ k: 'obrigatoria', rotulo: 'Obrigatória' }, { k: 'recomendada', rotulo: 'Recomendada' }, { k: 'nao_necessaria', rotulo: 'Não necessária' }]
export const EVENTOS_MAX = 100
const STATUS = new Set(STATUS_EVENTO.map(s => s.k)), IMP = new Set(IMPACTOS.map(i => i.k)), NEC = new Set(NECESSIDADE_EVENTO.map(n => n.k))
export const rotuloStatusEvento = k => STATUS_EVENTO.find(s => s.k === k)?.rotulo || k
export const rotuloImpacto = k => IMPACTOS.find(i => i.k === k)?.rotulo || k
// lotação no feminino (baixa · média · alta); mobilidade como "impacto … na mobilidade"
export const ROTULO_LOTACAO = { baixo: 'baixa', medio: 'média', alto: 'alta' }
export const textoImpacto = ev => [ev.lotacao && `lotação ${ROTULO_LOTACAO[ev.lotacao]}`, ev.mobilidade && `impacto ${rotuloImpacto(ev.mobilidade)} na mobilidade`].filter(Boolean).join(' · ')

const isoValido = dataISOValida
const texto = (v, max) => (typeof v === 'string' && v.trim() && v.trim().length <= max ? v.trim() : '')
const cortado = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : '')

export const novoEvento = () => ({ uid: uid(), nome: '', inicio: '', status: 'previsao' })

// info (opcional): { acima } = eventos válidos cortados pelo limite
export function normalizarEventos(lista, info = null) {
  if (!Array.isArray(lista)) return undefined
  const vistos = new Set(), out = []
  for (const e of lista) {
    const nome = texto(e?.nome, TITULO_MAX)
    if (!nome || !isoValido(e.inicio) || !STATUS.has(e.status)) continue
    if (out.length >= EVENTOS_MAX) { if (info) info.acima = (info.acima || 0) + 1; continue }
    const u = typeof e.uid === 'string' && e.uid && !vistos.has(e.uid) ? e.uid : uid()
    vistos.add(u)
    const x = { uid: u, nome, inicio: e.inicio, status: e.status }
    if (isoValido(e.fim) && e.fim >= e.inicio) x.fim = e.fim
    if (fixoValido(e.horario)) x.horario = e.horario
    if (x.horario && fixoValido(e.horarioFim)) x.horarioFim = e.horarioFim // fim só com o início
    const local = texto(e.local, 120); if (local) x.local = local
    const descricao = cortado(e.descricao, 300); if (descricao) x.descricao = descricao
    const preco = texto(e.preco, 80); if (preco) x.preco = preco
    const link = linkSeguro(e.link); if (link) x.link = link
    if (NEC.has(e.reserva)) x.reserva = e.reserva
    if (IMP.has(e.mobilidade)) x.mobilidade = e.mobilidade
    if (IMP.has(e.lotacao)) x.lotacao = e.lotacao
    if (isoValido(e.verificadoEm)) x.verificadoEm = e.verificadoEm
    const fonte = texto(e.fonte, 80); if (fonte) x.fonte = fonte
    out.push(x)
  }
  return out.length ? out : undefined
}

// o dia (AAAA-MM-DD) cai dentro das datas do evento? (sem fim = um dia só)
export const dentroDoEvento = (ev, iso) => Boolean(iso) && iso >= ev.inicio && iso <= (ev.fim || ev.inicio)
export const eventosDoDia = (eventos, day) => { const iso = dataISODoDia(day?.date); return (eventos || []).filter(e => dentroDoEvento(e, iso)) }

const dataBR = iso => iso.split('-').reverse().join('/')
export function textoDatas(ev) {
  const datas = ev.fim && ev.fim !== ev.inicio ? `${dataBR(ev.inicio)} a ${dataBR(ev.fim)}` : dataBR(ev.inicio)
  const hora = ev.horario ? (ev.horarioFim ? `${ev.horario}–${ev.horarioFim}` : ev.horario) : ''
  return hora ? `${datas} · ${hora}` : datas
}

// minutos do horário ao horário de fim (fim antes do início = passa da meia-noite); 0 = sem duração
export function duracaoDoEvento(ev) {
  if (!fixoValido(ev?.horario) || !fixoValido(ev?.horarioFim)) return 0
  const d = toMin(ev.horarioFim) - toMin(ev.horario)
  return d < 0 ? d + 1440 : d
}
const durAtividade = ev => duracaoDoEvento(ev) || TIPO.evento.dur

// atividade "Evento" para incluir num dia: título, endereço (local), horário fixo, duração (do horário
// ao fim; senão o padrão do tipo), reserva pendente se o evento exige, e a ligação com o evento
export function atividadeDoEvento(ev) {
  const s = criarAtividade('evento')
  s.atividade.titulo = ev.nome
  if (ev.local) s.atividade.endereco = ev.local.slice(0, ENDERECO_MAX)
  s.evento = ev.uid
  if (ev.horario) s.fixo = ev.horario
  s.dur = durAtividade(ev)
  if (ev.reserva === 'obrigatoria') s.reserva = { status: 'pendente', necessidade: 'obrigatoria' }
  return s
}

// onde entra um evento com horário: antes da 1ª parada que começa (ou tem horário fixo) depois dele
export function posicaoPorHorario(day, st, horario) {
  if (!fixoValido(horario)) return day.stops.length
  const h = toMin(horario)
  const k = day.stops.findIndex((s, i) => (fixoValido(s.fixo) ? toMin(s.fixo) : st.inicios[i]) > h)
  return k < 0 ? day.stops.length : k
}

// evento editado: a atividade acompanha no que ainda é igual ao evento antigo (o que a pessoa mudou
// à mão fica); horário travado por uma reserva ativa não muda
export function sincronizarComEvento(s, antigo, novo, fixoTravado = false) {
  const a = s.atividade
  if (a.titulo === antigo.nome) a.titulo = novo.nome
  if ((a.endereco || '') === (antigo.local || '')) {
    if (novo.local) a.endereco = novo.local.slice(0, ENDERECO_MAX)
    else delete a.endereco
  }
  if (!fixoTravado && (s.fixo || '') === (antigo.horario || '')) {
    if (novo.horario) s.fixo = novo.horario
    else delete s.fixo
  }
  if (s.dur === durAtividade(antigo)) s.dur = durAtividade(novo)
}

// marca para a impressão (a previsão nunca sai como fato)
export const marcaDoEvento = ev => (ev?.status === 'previsao' ? 'evento previsto (edições anteriores)' : ev?.status === 'cancelado' ? 'evento cancelado' : '')

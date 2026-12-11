// Eventos do período (#13): Fleet Week, feriados, jogos, festivais, exposições. Datas confirmadas pela
// fonte oficial ou previstas por edições anteriores — um evento novo começa como previsão (o app nunca
// supõe confirmação). Um evento pode entrar num dia como atividade do tipo "Evento". Funções puras.
import { uid } from '../data/proposta.js'
import { criarAtividade, fixoValido, TITULO_MAX, ENDERECO_MAX } from './atividades.js'
import { toMin } from './calculos.js'
import { dataISODoDia } from './datas.js'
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

const isoValido = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z'))
const texto = (v, max) => (typeof v === 'string' && v.trim() && v.trim().length <= max ? v.trim() : '')
const cortado = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : '')

export const novoEvento = () => ({ uid: uid(), nome: '', inicio: '', status: 'previsao' })

export function normalizarEventos(lista) {
  if (!Array.isArray(lista)) return undefined
  const vistos = new Set(), out = []
  for (const e of lista) {
    if (out.length >= EVENTOS_MAX) break
    const nome = texto(e?.nome, TITULO_MAX)
    if (!nome || !isoValido(e.inicio) || !STATUS.has(e.status)) continue
    const u = typeof e.uid === 'string' && e.uid && !vistos.has(e.uid) ? e.uid : uid()
    vistos.add(u)
    const x = { uid: u, nome, inicio: e.inicio, status: e.status }
    if (isoValido(e.fim) && e.fim >= e.inicio) x.fim = e.fim
    if (fixoValido(e.horario)) x.horario = e.horario
    if (fixoValido(e.horarioFim)) x.horarioFim = e.horarioFim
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

// atividade "Evento" para incluir num dia: título, endereço (local), horário fixo, duração (do horário
// ao fim; senão o padrão do tipo), reserva pendente se o evento exige, e a ligação com o evento
export function atividadeDoEvento(ev) {
  const s = criarAtividade('evento')
  s.atividade.titulo = ev.nome
  if (ev.local) s.atividade.endereco = ev.local.slice(0, ENDERECO_MAX)
  s.evento = ev.uid
  if (ev.horario) {
    s.fixo = ev.horario
    const dur = ev.horarioFim ? toMin(ev.horarioFim) - toMin(ev.horario) : 0
    if (dur > 0) s.dur = dur
  }
  if (ev.reserva === 'obrigatoria') s.reserva = { status: 'pendente', necessidade: 'obrigatoria' }
  return s
}

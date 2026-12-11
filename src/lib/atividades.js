// Atividades próprias (paradas sem local do catálogo: refeições, descanso, check-in, voo…)
// e horário fixo. Funções puras: tipos e padrões, validação, nome, numeração e destino.
import { HOTEL } from './constantes.js'
import { DESTINOS, dentroDaArea } from './destinos.js'
import { uid } from '../data/proposta.js'

// onde: 'aqui' = onde você estiver (sem deslocamento); 'hotel' = trecho real até o hotel;
// 'local' = num endereço (posição { lat, lng } dentro da área do destino do dia)
export const TIPOS_ATIVIDADE = [
  { k: 'cafe', rotulo: 'Café da manhã', dur: 45, onde: 'aqui' },
  { k: 'almoco', rotulo: 'Almoço', dur: 60, onde: 'aqui' },
  { k: 'jantar', rotulo: 'Jantar', dur: 75, onde: 'aqui' },
  { k: 'lanche', rotulo: 'Lanche', dur: 20, onde: 'aqui' },
  { k: 'descanso', rotulo: 'Descanso', dur: 60, onde: 'hotel' },
  { k: 'livre', rotulo: 'Tempo livre', dur: 60, onde: 'aqui' },
  { k: 'hotel', rotulo: 'Volta ao hotel', dur: 15, onde: 'hotel' },
  { k: 'checkin', rotulo: 'Check-in', dur: 30, onde: 'hotel' },
  { k: 'checkout', rotulo: 'Check-out', dur: 30, onde: 'hotel' },
  { k: 'transfer', rotulo: 'Transfer', dur: 45, onde: 'aqui' },
  { k: 'aeroporto', rotulo: 'Aeroporto', dur: 120, onde: 'aqui' },
  { k: 'voo', rotulo: 'Voo', dur: 0, onde: 'aqui' },
  { k: 'encontro', rotulo: 'Encontro', dur: 30, onde: 'aqui' },
  { k: 'compras', rotulo: 'Compras', dur: 60, onde: 'aqui' },
  { k: 'evento', rotulo: 'Evento', dur: 90, onde: 'aqui' },
]
export const TIPO = Object.fromEntries(TIPOS_ATIVIDADE.map(t => [t.k, t]))
export const TITULO_MAX = 60
export const ENDERECO_MAX = 200
const ONDES = ['aqui', 'hotel', 'local']

export const ehAtividade = s => Boolean(s?.atividade) && !s.id

export function criarAtividade(tipo) {
  const t = TIPO[tipo]
  if (!t) return null
  return { uid: uid(), atividade: { tipo, titulo: t.rotulo, onde: t.onde }, dur: t.dur, note: '', mode: 'auto' }
}

// Tipo desconhecido → null (a parada é descartada); título fora de 1–60 caracteres → rótulo do tipo.
// pos só dentro da área do destino do dia; 'local' sem pos volta ao "onde" padrão do tipo.
// pos e endereço ficam guardados mesmo com outro "onde" (a pessoa pode voltar atrás).
export function normalizarAtividade(a, area = DESTINOS.nyc.area) {
  if (!a || typeof a !== 'object') return null
  const t = typeof a.tipo === 'string' && Object.hasOwn(TIPO, a.tipo) ? TIPO[a.tipo] : null
  if (!t) return null
  const titulo = typeof a.titulo === 'string' ? a.titulo.trim() : ''
  const pos = dentroDaArea(a.pos, area) ? { lat: a.pos.lat, lng: a.pos.lng } : null
  const endereco = typeof a.endereco === 'string' ? a.endereco.trim() : ''
  let onde = ONDES.includes(a.onde) ? a.onde : t.onde
  if (onde === 'local' && !pos) onde = t.onde
  return {
    tipo: t.k,
    titulo: titulo && titulo.length <= TITULO_MAX ? titulo : t.rotulo,
    onde,
    ...(pos && { pos }),
    ...(endereco && endereco.length <= ENDERECO_MAX && { endereco }),
  }
}

export const temPosicao = s => ehAtividade(s) && s.atividade.onde === 'local' && Boolean(s.atividade.pos)

export const fixoValido = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)

export const nomeDaParada = (s, byId) => (ehAtividade(s) ? s.atividade.titulo : byId[s?.id]?.name ?? '')

// Números só para os locais do catálogo (batem com os pinos do mapa); atividades → null
export function numerosDoDia(stops) {
  let n = 0
  return stops.map(s => (ehAtividade(s) ? null : ++n))
}

// Para onde ir: o local, a posição da atividade, o hotel (atividade "no hotel") ou nenhum lugar ("aqui")
export function destinoDaParada(s, byId) {
  if (!ehAtividade(s)) return byId[s?.id] ?? null
  if (temPosicao(s)) return { name: s.atividade.titulo, lat: s.atividade.pos.lat, lng: s.atividade.pos.lng }
  return s.atividade.onde === 'hotel' ? HOTEL : null
}

// Normaliza um plano vindo do localStorage ou de um JSON importado.
// Mantém os uids existentes (as marcações de "Feito" dependem deles) e só gera
// um novo quando o uid falta ou já apareceu antes no mesmo arquivo.
import { uid, makeStop } from '../data/proposta.js'
import { normalizarCuradoria } from './curadoria.js'

export function normalizarPlano(p, byId) {
  const vistos = new Set()
  const uidUnico = u => {
    const ok = u && !vistos.has(u) ? u : uid()
    vistos.add(ok)
    return ok
  }

  const days = (p.days || []).map(d => ({
    uid: uidUnico(d.uid),
    date: d.date || '',
    title: d.title || '',
    start: d.start || '09:00',
    back: d.back ?? true,
    note: d.note || '',
    stops: (d.stops || []).filter(s => byId[s.id]).map(s => ({
      mode: 'auto',
      note: '',
      ...s,
      dur: s.dur ?? makeStop(s.id).dur,
      uid: uidUnico(s.uid),
    })),
  }))

  const covers = Object.fromEntries(
    Object.entries(p.covers || {}).filter(([id, c]) => byId[id] && c && c.thumb && c.big),
  )

  return { ...p, version: p.version || 1, days, covers, curadoria: normalizarCuradoria(p.curadoria, byId) }
}

// true se o plano ainda é a proposta inicial, sem nenhuma edição (uids e datas de exportação não contam)
export function ehProposta(plano, proposta) {
  const essencia = p => JSON.stringify((p.days || []).map(d => [d.date, d.title, d.start, d.back, d.note,
    (d.stops || []).map(s => [s.id, s.dur, s.note || '', s.mode || 'auto'])]))
  return essencia(plano) === essencia(proposta)
}

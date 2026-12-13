import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import referencia from '../fixtures/proposta-referencia.json'
import { dayStats } from '../../src/lib/calculos.js'
import { CATEGORIAS_TEMPO, indicadoresDoDia } from '../../src/lib/indicadores.js'

const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const at = (tipo, titulo, onde, dur) => ({ uid: 'a-' + tipo, atividade: { tipo, titulo, onde }, dur, note: '', mode: 'auto' })
// 17/05 (Rockefeller, St. Patrick's, FAO Schwarz, Top of the Rock) + almoço aqui, descanso no hotel,
// folga 10 e um horário fixo com espera
function diaCheio() {
  const d = structuredClone(referencia.days[1])
  d.folga = 10
  d.stops[2].fixo = '11:30'
  d.stops.push(at('almoco', 'Almoço', 'aqui', 60), at('descanso', 'Descanso', 'hotel', 60))
  return d
}
const ind = (d, det = null) => indicadoresDoDia(d, dayStats(d, byId), byId, det)

test('categorias na ordem e com as cores fixas', () => {
  // tinta do texto dentro da parte: a de maior contraste (AA) em cada cor
  expect(CATEGORIAS_TEMPO.map(c => [c.k, c.rotulo, c.cor, c.tinta])).toEqual([
    ['visitas', 'Visitas', '#257de0', '#0b0b0b'], ['deslocamento', 'Deslocamento', '#f47230', '#0b0b0b'], ['refeicoes', 'Refeições', '#00b894', '#0b0b0b'],
    ['descanso', 'Descanso', '#f2a600', '#0b0b0b'], ['livre', 'Livre', '#ee7fac', '#0b0b0b'], ['outras', 'Outras atividades', '#008a17', '#ffffff'], ['margem', 'Margem', '#6a4ce2', '#ffffff'],
  ])
})

test('partes somam o tempo total', () => {
  const d = diaCheio(), st = dayStats(d, byId), r = indicadoresDoDia(d, st, byId, null)
  const por = Object.fromEntries(r.tempo.map(t => [t.k, t.min]))
  expect(r.tempo.reduce((s, t) => s + t.min, 0)).toBe(st.totalMin)
  expect(por.refeicoes).toBe(60)
  expect(por.descanso).toBe(60)
  expect(por.margem).toBe(st.esperas.reduce((a, b) => a + b, 0) + st.legs.reduce((a, l) => a + l.folga, 0))
  expect(por.visitas).toBe(d.stops.filter(s => s.id).reduce((a, s) => a + s.dur, 0))
  expect(r.tempo.reduce((s, t) => s + t.pct, 0)).toBe(100)
  expect(r.tempo.map(t => t.k)).toEqual(CATEGORIAS_TEMPO.map(c => c.k).filter(k => por[k] > 0))
})

test('contagens e tempos', () => {
  const d = diaCheio(), st = dayStats(d, byId), r = indicadoresDoDia(d, st, byId, null)
  expect([r.atracoes, r.atividades]).toEqual([4, 2])
  expect(r.deslocamentoMin).toBe(st.legs.reduce((a, l) => a + l.min, 0) + st.backLeg.min)
  expect(r.descansoMin).toBe(60)
  expect([r.totalMin, r.fim, r.caminhadaKm]).toEqual([st.totalMin, st.end, st.walkKm])
})

test('ambiente, reservas e fatores dos detalhes', () => {
  const env = v => ({ valor: v, status: 'estimado', fonte: 'curadoria' })
  const detalhes = {
    'NYC-01-02': { clima: env({ ambiente: 'externo' }), reserva: env({ tipo: 'obrigatoria' }), esforco: env({ escadas: 'sim' }) },
    'NYC-01-04': { clima: env({ ambiente: 'interno' }), reserva: env({ tipo: 'recomendada' }), esforco: env({ inclinacao: 'ingreme', tempo_em_pe: 'alto' }) },
    'NYC-01-05': { clima: env({ ambiente: 'externo' }) },
  }
  const r = ind(diaCheio(), detalhes)
  expect(r.ambiente).toEqual({ interno: 1, externo: 2, misto: 0, semInfo: 1 })
  expect(r.reservas).toEqual({ obrigatoria: 1, recomendada: 1, semInfo: 2 })
  // fator sem a chave é desconhecido, não "não" (contrato dos detalhes)
  expect(r.fatores).toEqual({ locais: 4, escadas: { sim: 1, semInfo: 3 }, ingreme: { sim: 1, semInfo: 3 }, emPeAlto: { sim: 1, semInfo: 3 } })
})

test('sem detalhes: nulos', () => {
  const r = ind(diaCheio(), null)
  expect([r.ambiente, r.reservas, r.fatores]).toEqual([null, null, null])
})

test('dia vazio', () => {
  const r = ind({ date: '21/05 sex', start: '09:00', back: false, stops: [] }, {})
  expect([r.atracoes, r.atividades, r.totalMin, r.deslocamentoMin, r.tempo]).toEqual([0, 0, 0, 0, []])
  expect(r.ambiente).toEqual({ interno: 0, externo: 0, misto: 0, semInfo: 0 })
})

test('reserva "não se aplica" conta como informada', () => {
  const env = v => ({ valor: v, status: 'estimado', fonte: 'curadoria' })
  const r = ind(diaCheio(), { 'NYC-01-02': { reserva: env({ tipo: 'nao_se_aplica' }) }, 'NYC-01-04': { reserva: env({ tipo: 'nao_necessaria' }) } })
  expect(r.reservas).toEqual({ obrigatoria: 0, recomendada: 0, semInfo: 2 })
})

test('origem do ambiente: "confirmado" só se todos os registros com ambiente estão confirmados', () => {
  const env = (v, status) => ({ valor: v, status, fonte: 'curadoria' })
  const conf = { 'NYC-01-02': { clima: env({ ambiente: 'externo' }, 'confirmado') }, 'NYC-01-04': { clima: env({ ambiente: 'interno' }, 'confirmado') } }
  expect(ind(diaCheio(), conf).ambienteOrigem).toBe('confirmado')
  const mist = { ...conf, 'NYC-01-05': { clima: env({ ambiente: 'externo' }, 'estimado') } }
  expect(ind(diaCheio(), mist).ambienteOrigem).toBe('estimado')
  expect(ind(diaCheio(), {}).ambienteOrigem).toBe(null)
})

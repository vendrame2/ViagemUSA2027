import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import referencia from '../fixtures/proposta-referencia.json'
import { dayStats } from '../../src/lib/calculos.js'
import { indicadoresDoDia, indicadoresDaViagem } from '../../src/lib/indicadores.js'

const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))

test('indicadores da viagem', () => {
  const days = structuredClone(referencia.days)
  // um dia com atividade e local repetido (a referência não tem atividades)
  days[1].stops.push({ uid: 'a1', atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'aqui' }, dur: 60, note: '', mode: 'auto' })
  days[1].stops.push({ ...structuredClone(days[1].stops[0]), uid: 'rep' })
  const stats = days.map(d => dayStats(d, byId))
  const v = indicadoresDaViagem(days, stats, byId)
  const porDia = days.map((d, i) => indicadoresDoDia(d, stats[i], byId, null))
  const soma = f => porDia.reduce((a, x) => a + f(x), 0)
  expect(v.dias).toBe(6)
  expect(v.diasComParadas).toBe(days.filter(d => d.stops.length).length)
  expect(v.paradasLocais).toBe(soma(x => x.atracoes))
  expect(v.locaisDiferentes).toBe(new Set(days.flatMap(d => d.stops.filter(s => s.id).map(s => s.id))).size)
  expect(v.atividades).toBe(1)
  expect(v.tempo.find(t => t.k === 'refeicoes').min).toBe(60)
  expect(v.porDia.map(d => d.paradas)).toEqual(days.map(d => d.stops.length))
  expect(v.atividades).toBe(soma(x => x.atividades))
  expect(v.caminhadaKm).toBeCloseTo(soma(x => x.caminhadaKm), 9)
  expect(v.mediaKm).toBeCloseTo(v.caminhadaKm / v.diasComParadas, 9)
  expect(v.totalMin).toBe(soma(x => x.totalMin))
  expect(v.deslocamentoMin).toBe(soma(x => x.deslocamentoMin))
  expect(v.tempo.reduce((a, t) => a + t.min, 0)).toBe(v.totalMin)
  expect(v.tempo.reduce((a, t) => a + t.pct, 0)).toBe(100)
  expect(v.porDia).toHaveLength(6)
  expect(v.porDia[1]).toMatchObject({ i: 1, date: days[1].date, title: days[1].title, km: stats[1].walkKm, totalMin: stats[1].totalMin, fim: stats[1].end, level: stats[1].level })
  expect(v.diasPesados).toBe(stats.filter(s => s.level.cls === 'bad').length)
})

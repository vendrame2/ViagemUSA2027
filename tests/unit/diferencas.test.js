import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import { diferencasPlanos, resumoPerdas } from '../../src/lib/diferencas.js'

// Diferenças item a item na importação (#15). Planos FICTÍCIOS com locais reais do catálogo.
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const loc = (uid, id, extra = {}) => ({ uid, id, dur: 60, note: '', mode: 'auto', ...extra })
const dia = (uid, date, title, stops, extra = {}) => ({ uid, date, title, start: '09:00', back: true, note: '', stops, ...extra })
const base = () => ({
  days: [
    dia('d1', '17/05 seg', 'Midtown', [loc('s1', 'NYC-01-02'), loc('s2', 'NYC-01-04'), loc('s3', 'NYC-01-05'), loc('s4', 'NYC-01-03', { dur: 75 })]),
    dia('d2', '18/05 ter', 'Chelsea', [loc('s5', 'NYC-03-01'), loc('s6', 'NYC-03-02')]),
  ],
  curadoria: { 'NYC-02-01': { c: 'talvez' }, 'NYC-03-01': { c: 'quero', nota: 'ir cedo' } },
})
const textos = ls => ls.map(l => l.texto)
const comparar = (a, b, o) => diferencasPlanos(a, b, byId, o)

test('plano igual: nenhuma linha', () => {
  const r = comparar(base(), base())
  expect([r.dias, r.paradas, r.avaliacoes]).toEqual([[], [], []])
})

test('dia que entra e dia que sai (uid); dia que sai é uma linha só, com as paradas', () => {
  const b = base()
  b.days.splice(1, 1)
  b.days.push(dia('d3', '19/05 qua', 'Museus', []))
  const r = comparar(base(), b)
  expect(textos(r.dias)).toEqual(['− 18/05 ter · Chelsea (2 paradas)', '+ 19/05 qua · Museus'])
  expect(r.dias[0]).toMatchObject({ perda: true, tipo: 'dia' })
  expect(r.dias[1].perda).toBe(false)
  expect(r.paradas).toEqual([]) // as paradas do dia que sai vão na linha do dia
  expect(r.perdas).toMatchObject({ dias: 1, paradas: 0 })
})

test('sem par por uid, o dia pareia pela data; datas repetidas pareiam na ordem', () => {
  const a = base()
  a.days.push(dia('d9', '18/05 ter', 'Cópia', [loc('s9', 'NYC-02-01')]))
  const b = structuredClone(a)
  b.days.forEach((d, i) => { d.uid = 'x' + i })
  expect(comparar(a, b).dias).toEqual([])
})

test('dia muda: data, tema, início, volta, folga, observação', () => {
  const a = base()
  a.days[0].note = 'reservar almoço'
  const b = base()
  Object.assign(b.days[0], { date: '16/05 dom', title: 'Midtown e Chelsea', start: '08:30', back: false, folga: 10, note: '' })
  const r = comparar(a, b)
  expect(textos(r.dias)).toEqual(["17/05: data 17/05 seg → 16/05 dom; tema 'Midtown' → 'Midtown e Chelsea'; início 09:00 → 08:30; volta ao hotel sim → não; folga 0 → 10 min; observação removida"])
  expect(r.dias[0]).toMatchObject({ perda: true, tipo: 'detalhe' })
})

test('só a ordem das paradas mudou: "17/05: ordem das paradas mudou" (nunca "iguais")', () => {
  const b = base()
  b.days[0].stops.reverse()
  const r = comparar(base(), b)
  expect(textos(r.dias)).toEqual(['17/05: ordem das paradas mudou'])
  expect(r.paradas).toEqual([])
})

test('parada entra, sai e muda de dia', () => {
  const b = base()
  b.days[0].stops.splice(2, 1) // FAO sai
  b.days[0].stops.push(loc('s7', 'NYC-02-01')) // Empire entra
  const [stp] = b.days[0].stops.splice(1, 1) // St. Patrick's vai para 18/05
  b.days[1].stops.push(stp)
  const r = comparar(base(), b)
  expect(textos(r.paradas)).toEqual(['17/05: − FAO Schwarz', "St. Patrick's Cathedral: 17/05 → 18/05", '17/05: + Empire State Building'])
  expect(r.paradas[0]).toMatchObject({ perda: true, tipo: 'parada' })
  expect(r.paradas.slice(1).every(l => !l.perda)).toBe(true)
})

test('parada muda: duração, fixo, observação, prioridade, modo, reserva, plano B, atividade, evento; o resto é "outros detalhes alterados"', () => {
  const a = base()
  a.days[0].stops[0].reserva = { status: 'confirmada', horario: '09:30', link: 'https://exemplo.com/r' }
  a.days[0].stops[1].note = 'missa às 10h'
  const b = base()
  Object.assign(b.days[0].stops[3], { dur: 90, fixo: '11:45' })
  b.days[0].stops[0].reserva = { status: 'confirmada', horario: '09:30' }
  b.days[0].stops[1].note = ''
  Object.assign(b.days[0].stops[2], { prioridade: 'alta', mode: 'walk', planoB: { chuva: 'NYC-02-01' }, extra: 1 })
  const r = comparar(a, b)
  expect(textos(r.paradas)).toEqual([
    'Rockefeller Center (17/05): reserva alterada',
    "St. Patrick's Cathedral (17/05): observação removida",
    'FAO Schwarz (17/05): prioridade — → alta; modo auto → walk; plano B alterado; outros detalhes alterados',
    'Top of the Rock (17/05): duração 75 → 90 min; horário fixo — → 11:45',
  ])
  expect(r.paradas.map(l => l.perda)).toEqual([true, true, false, false])
  expect(r.perdas.detalhes).toBe(2)
})

test('atividade: título e endereço; evento', () => {
  const atv = (extra = {}) => ({ uid: 'a1', atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'endereco', endereco: 'Rua A', ...extra }, dur: 60, note: '', mode: 'auto' })
  const a = base(); a.days[0].stops.push(atv()); a.days[0].stops[0].evento = 'ev1'
  const b = base(); b.days[0].stops.push(atv({ titulo: 'Almoço no Eataly', endereco: 'Rua B' })); b.days[0].stops[0].evento = 'ev2'
  expect(textos(comparar(a, b).paradas)).toEqual([
    'Rockefeller Center (17/05): evento alterado',
    "Almoço (17/05): título 'Almoço' → 'Almoço no Eataly'; endereço alterado",
  ])
})

test('mesmo uid com outro local (plano B usado) é saída de um e entrada de outro', () => {
  const b = base()
  b.days[0].stops[2].id = 'NYC-02-01'
  expect(textos(comparar(base(), b).paradas)).toEqual(['17/05: − FAO Schwarz', '17/05: + Empire State Building'])
})

test('mesmo local duas vezes no dia pareia na ordem', () => {
  const a = base()
  a.days[0].stops.push(loc('s8', 'NYC-01-02', { dur: 30 }))
  const b = structuredClone(a)
  b.days[0].stops.forEach((s, i) => { s.uid = 'n' + i })
  expect(comparar(a, b).paradas).toEqual([])
})

test('avaliação nova, trocada, removida e nota alterada', () => {
  const b = base()
  b.curadoria = { 'NYC-02-01': { c: 'imperdivel' }, 'NYC-03-01': { c: 'quero', nota: 'ir à tarde' }, 'NYC-03-02': { c: 'alternativa' } }
  const a = base()
  a.curadoria['NYC-01-03'] = { c: 'descartado' }
  const r = comparar(a, b)
  expect(textos(r.avaliacoes)).toEqual([
    'Top of the Rock: avaliação removida',
    'Empire State Building: Talvez → Imperdível',
    'High Line: nota alterada',
    'Chelsea Market: avaliada como Alternativa',
  ])
  expect(r.avaliacoes[0]).toMatchObject({ perda: true, tipo: 'avaliacao' })
  expect(r.perdas.avaliacoes).toBe(1)
})

test('plano na proposta inicial: dias e paradas não são perda; avaliações sim', () => {
  const b = base()
  b.days.splice(1, 1)
  b.days[0].stops.splice(0, 1)
  b.curadoria = {}
  const r = comparar(base(), b, { inicial: true })
  expect([...r.dias, ...r.paradas].some(l => l.perda)).toBe(false)
  expect(r.avaliacoes.every(l => l.perda)).toBe(true)
})

test('resumoPerdas junta as perdas por tipo, com singular e plural', () => {
  expect(resumoPerdas({ dias: 1, paradas: 3, avaliacoes: 2, detalhes: 0 }, { pessoas: 0, lancamentos: 1, eventos: 0 })).toBe('1 dia, 3 paradas, 2 avaliações, 1 lançamento')
  expect(resumoPerdas({ dias: 0, paradas: 1, avaliacoes: 0, detalhes: 2 }, { pessoas: 2, lancamentos: 0, eventos: 3 })).toBe('1 parada, 2 detalhes, 2 pessoas do grupo, 3 eventos')
  expect(resumoPerdas({ dias: 0, paradas: 0, avaliacoes: 0, detalhes: 0 }, { pessoas: 0, lancamentos: 0, eventos: 0 })).toBe('')
})

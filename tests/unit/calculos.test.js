import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import referencia from '../fixtures/proposta-referencia.json'
import exemplo from '../fixtures/plano-exemplo.json'
import { proposal } from '../../src/data/proposta.js'
import { HOTEL } from '../../src/lib/constantes.js'
import { TIPO } from '../../src/lib/atividades.js'
import { dayStats, trechosReais, aplicarFixo, leg, toMin, hhmm } from '../../src/lib/calculos.js'

const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))

// Cópia do dayStats de antes das atividades (calculos.js até 0ad0f0d): sem atividades nem
// horário fixo, o novo cálculo tem de dar exatamente o mesmo resultado.
const EW = { Baixo: 1, Moderado: 2, Alto: 3, 'Variável': 2 }
function dayStatsAntigo(d) {
  let prev = HOTEL, t = toMin(d.start), walkKm = 0, eff = 0
  const legs = [], times = [], inicios = [], fins = []
  d.stops.forEach(s => {
    const p = byId[s.id]
    const l = leg(prev, p, s.mode)
    legs.push(l)
    if (l.mode === 'walk') walkKm += l.km
    t += l.min
    inicios.push(t)
    times.push(hhmm(t) + '–' + hhmm(t + (s.dur || 0)))
    t += (s.dur || 0)
    fins.push(t)
    eff += EW[p.effort] || 1
    prev = p
  })
  let backLeg = { km: 0, min: 0, mode: 'walk' }
  if (d.back && d.stops.length) {
    backLeg = leg(prev, HOTEL, 'auto')
    if (backLeg.mode === 'walk') walkKm += backLeg.km
    t += backLeg.min
  }
  const totalMin = t - toMin(d.start)
  const score = eff + walkKm * 1.5 + (totalMin > 540 ? 2 : 0)
  // só a classe: toMatchObject compara o nível sem repetir aqui o texto do rótulo
  const level = !d.stops.length ? { label: '', cls: '' }
    : score <= 5 ? { label: 'leve', cls: '' }
      : score <= 9 ? { label: 'moderado', cls: 'warn' }
        : { cls: 'bad' }
  return { legs, times, inicios, fins, walkKm, totalMin, backLeg, end: d.stops.length ? hhmm(t) : '', level }
}

test('sem atividades nem horário fixo o resultado é o mesmo de antes', () => {
  const dias = [...referencia.days, ...exemplo.days, ...proposal().days]
  for (const d of dias) {
    const novo = dayStats(d, byId)
    expect(novo).toMatchObject(dayStatsAntigo(d))
    expect(novo.ativoMin).toBe(novo.totalMin)
    expect(novo.esperas.every(x => x === 0) && novo.atrasos.every(x => x === 0)).toBe(true)
    expect(novo.esperas).toHaveLength(d.stops.length)
  }
})

// ---------- atividades ----------
// Trechos de referência (início 09:00 = 540): H→Times Square a pé 20 min; Times Square→Rockefeller
// a pé 13 min; Rockefeller→H metrô 18 min; H→Rockefeller metrô 18; Times Square→H a pé 20.
const TS = (dur = 30, extra) => ({ uid: 'ts', id: 'NYC-01-01', dur, note: '', mode: 'auto', ...extra })
const RO = (dur = 30, extra) => ({ uid: 'ro', id: 'NYC-01-02', dur, note: '', mode: 'auto', ...extra })
const at = (tipo, dur, extra = {}) => ({ uid: 'a-' + tipo, atividade: { tipo, titulo: TIPO[tipo].rotulo, onde: extra.onde ?? TIPO[tipo].onde }, dur, note: '', mode: 'auto', ...(extra.fixo && { fixo: extra.fixo }) })
const dia = (stops, back = true, start = '09:00') => ({ date: '17/05 seg', start, back, stops })
const NADA = { km: 0, min: 0, mode: null }

test('aqui não desloca', () => {
  const st = dayStats(dia([TS(), at('almoco', 60), RO()]), byId)
  expect(st.legs[1]).toMatchObject(NADA)
  expect(st.legs[2]).toMatchObject({ mode: 'walk', min: 13 })
  expect(st.inicios).toEqual([560, 590, 663])
  expect(st.fins).toEqual([590, 650, 693])
  expect(st.end).toBe('11:51')
  expect(st.totalMin).toBe(171)
  expect(st.ativoMin).toBe(111)
  expect(st.walkKm).toBeCloseTo(1.915, 2)
})

test('hotel: trecho real e a próxima sai do hotel', () => {
  const st = dayStats(dia([TS(), at('descanso', 60), RO()]), byId)
  expect(st.legs[1]).toMatchObject({ mode: 'walk', min: 20 })
  expect(st.legs[2]).toMatchObject({ mode: 'subway', min: 18 })
  expect(st.inicios).toEqual([560, 610, 688])
  expect(st.end).toBe('12:16')
})

test('hotel logo no início não desloca', () => {
  const st = dayStats(dia([at('checkout', 30), TS()], false), byId)
  expect(st.legs[0]).toMatchObject(NADA)
  expect(st.inicios).toEqual([540, 590])
  expect(st.end).toBe('10:20')
})

test('volta ao hotel depois de atividade no hotel fica em 0', () => {
  const st = dayStats(dia([TS(), at('hotel', 15)]), byId)
  expect(st.legs[1]).toMatchObject({ mode: 'walk', min: 20 })
  expect(st.backLeg).toEqual(NADA)
  expect(st.end).toBe('10:25')
})

test('fixo depois da chegada: espera', () => {
  const st = dayStats(dia([TS(30, { fixo: '10:00' })]), byId)
  expect(st.inicios).toEqual([600])
  expect(st.esperas).toEqual([40])
  expect(st.atrasos).toEqual([0])
  expect(st.times).toEqual(['10:00–10:30'])
  expect(st.end).toBe('10:50')
  expect(st.totalMin).toBe(110)
  expect(st.ativoMin).toBe(70)
})

test('fixo antes da chegada: atraso e o resto segue da hora real', () => {
  const st = dayStats(dia([TS(), RO(30, { fixo: '09:30' }), at('almoco', 60)]), byId)
  expect(st.atrasos).toEqual([0, 33, 0])
  expect(st.esperas).toEqual([0, 0, 0])
  expect(st.inicios).toEqual([560, 603, 633])
  expect(st.fins[2]).toBe(693)
  // horário fixo antes da saída do hotel
  expect(dayStats(dia([TS(30, { fixo: '08:00' })]), byId).atrasos).toEqual([80])
})

test('fixo exato e fixo inválido', () => {
  const exato = dayStats(dia([TS(30, { fixo: '09:20' })]), byId)
  expect([exato.esperas, exato.atrasos, exato.inicios]).toEqual([[0], [0], [560]])
  const invalido = dayStats(dia([TS(30, { fixo: '9:00' })]), byId)
  expect([invalido.esperas, invalido.atrasos, invalido.inicios]).toEqual([[0], [0], [560]])
})

test('aplicarFixo', () => {
  expect(aplicarFixo(560, '10:00')).toEqual({ ini: 600, espera: 40, atraso: 0 })
  expect(aplicarFixo(603, '09:30')).toEqual({ ini: 603, espera: 0, atraso: 33 })
  expect(aplicarFixo(560, undefined)).toEqual({ ini: 560, espera: 0, atraso: 0 })
  expect(aplicarFixo(560, '25:99')).toEqual({ ini: 560, espera: 0, atraso: 0 })
})

test('esforço usa só o tempo ativo', () => {
  const descanso = dayStats(dia([TS(), at('descanso', 480, { onde: 'aqui' })]), byId)
  expect(descanso.totalMin).toBe(550)
  expect(descanso.level.label).toBe('leve')
  const longo = dayStats(dia([TS(510)]), byId)
  expect(longo.totalMin).toBe(550)
  expect(longo.level.label).toBe('moderado')
})

test('só atividades: sem trechos e leve', () => {
  const d = dia([at('almoco', 60)])
  const st = dayStats(d, byId)
  expect(st.walkKm).toBe(0)
  expect(st.backLeg.mode).toBeNull()
  expect(st.level.label).toBe('leve')
  expect(trechosReais(d, st, byId)).toEqual([])
})

test('trechosReais liga só posições reais', () => {
  const H = HOTEL.name
  const nomes = d => trechosReais(d, dayStats(d, byId), byId).map(t => [t.a.name, t.b.name, t.leg.mode])
  expect(nomes(dia([TS(), at('almoco', 60), RO()]))).toEqual([
    [H, 'Times Square', 'walk'], ['Times Square', 'Rockefeller Center', 'walk'], ['Rockefeller Center', H, 'subway'],
  ])
  expect(nomes(dia([TS(), at('descanso', 60), RO()]))).toEqual([
    [H, 'Times Square', 'walk'], ['Times Square', H, 'walk'], [H, 'Rockefeller Center', 'subway'], ['Rockefeller Center', H, 'subway'],
  ])
  expect(nomes(dia([at('checkout', 30), TS()], false))).toEqual([[H, 'Times Square', 'walk']])
  expect(nomes(dia([TS(), at('hotel', 15)]))).toEqual([[H, 'Times Square', 'walk'], ['Times Square', H, 'walk']])
})

test('horário fixo depois da meia-noite vale para o dia seguinte', () => {
  // saída 22:00: Times Square 22:20–00:20, aeroporto 00:20–02:20, voo fixo 03:00 → espera 40
  const st = dayStats(dia([TS(120), at('aeroporto', 120), at('voo', 0, { fixo: '03:00' })], false, '22:00'), byId)
  expect(st.inicios).toEqual([1340, 1460, 1620])
  expect(st.esperas).toEqual([0, 0, 40])
  expect(st.atrasos).toEqual([0, 0, 0])
  expect(st.end).toBe('03:00')
  expect(st.totalMin).toBe(300)
  expect(aplicarFixo(1340, '00:30')).toEqual({ ini: 1470, espera: 130, atraso: 0 })
  // fixo mais tarde no mesmo dia continua sendo espera (nunca vira "ontem")
  expect(aplicarFixo(560, '23:00')).toEqual({ ini: 1380, espera: 820, atraso: 0 })
})

// ---------- atividade num endereço (#6) ----------
// B = perto do Bryant Park: TS→B a pé 12 min (0,684 km), B→RO a pé 15 (0,887 km), TS→B de carro 10.
// K = 205 E Houston St: TS→K metrô 27 min, K→H metrô 25.
const B = { lat: 40.7536, lng: -73.9832 }, K = { lat: 40.72244, lng: -73.98733 }
const noLocal = (tipo, dur, pos, extra = {}) => ({ uid: 'p-' + tipo, atividade: { tipo, titulo: TIPO[tipo].rotulo, onde: 'local', ...(pos && { pos }) }, dur, note: '', mode: 'auto', ...extra })

test('atividade com posição desloca de verdade', () => {
  const st = dayStats(dia([TS(), noLocal('almoco', 60, B), RO()]), byId)
  expect(st.legs[1]).toMatchObject({ mode: 'walk', min: 12 })
  expect(st.legs[2]).toMatchObject({ mode: 'walk', min: 15 })
  expect(st.inicios).toEqual([560, 602, 677])
  expect(st.end).toBe('12:05')
  expect(st.walkKm).toBeCloseTo(2.735, 2)
  expect(st.ativoMin).toBe(st.totalMin - 60)
})

test('modo escolhido até a atividade', () => {
  const st = dayStats(dia([TS(), noLocal('almoco', 60, B, { mode: 'car' }), RO()]), byId)
  expect(st.legs[1]).toMatchObject({ mode: 'car', min: 10 })
})

test('volta ao hotel sai da atividade com posição', () => {
  const st = dayStats(dia([TS(), noLocal('jantar', 75, K)]), byId)
  expect(st.legs[1]).toMatchObject({ mode: 'subway', min: 27 })
  expect(st.backLeg).toMatchObject({ mode: 'subway', min: 25 })
  expect(st.end).toBe('11:57')
})

test('local sem posição não desloca', () => {
  const st = dayStats(dia([TS(), noLocal('almoco', 60, null), RO()]), byId)
  expect(st.legs[1]).toMatchObject({ km: 0, min: 0, mode: null })
  expect(st.legs[2]).toMatchObject({ mode: 'walk', min: 13 }) // segue de Times Square
})

test('trechosReais passa pela atividade', () => {
  const d = dia([TS(), noLocal('almoco', 60, B), RO()])
  expect(trechosReais(d, dayStats(d, byId), byId).map(t => [t.a.name, t.b.name, t.leg.mode])).toEqual([
    [HOTEL.name, 'Times Square', 'walk'], ['Times Square', 'Almoço', 'walk'], ['Almoço', 'Rockefeller Center', 'walk'], ['Rockefeller Center', HOTEL.name, 'subway'],
  ])
})

// ---------- folga entre atividades (#7) ----------
const comFolga = (stops, folga) => ({ ...dia(stops), folga })

test('folga entre trechos reais', () => {
  const st = dayStats(comFolga([TS(), RO()], 10), byId)
  expect(st.inicios).toEqual([560, 613])
  expect(st.legs.map(l => l.folga)).toEqual([0, 10])
  expect(st.backLeg.folga).toBe(10) // a volta automática também (decisão do dono, 12/12)
  expect(st.end).toBe('11:11')
  expect(st.ativoMin).toBe(st.totalMin - 20)
})

test('folga só em trecho real', () => {
  const st = dayStats(comFolga([TS(), at('almoco', 60), RO()], 10), byId)
  expect(st.legs.map(l => l.folga)).toEqual([0, 0, 10])
  expect(st.inicios).toEqual([560, 590, 673])
})

test('folga com horário fixo encurta a espera', () => {
  expect(dayStats(comFolga([TS(), RO(30, { fixo: '10:30' })], 10), byId).esperas).toEqual([0, 17])
})

test('sem folga todos os trechos têm folga 0', () => {
  for (const d of referencia.days) expect(dayStats(d, byId).legs.every(l => l.folga === 0)).toBe(true)
})

test('folga não entra na saída do hotel quando o dia começa sem deslocamento', () => {
  // café "aqui" e check-out "no hotel" não saem do hotel: o 1º trecho real ainda é a saída
  const cafe = dayStats(comFolga([at('cafe', 45), TS(), RO()], 10), byId)
  expect(cafe.legs.map(l => l.folga)).toEqual([0, 0, 10])
  expect(cafe.inicios).toEqual([540, 605, 658])
  const checkout = dayStats(comFolga([at('checkout', 30), TS()], 10), byId)
  expect(checkout.legs.map(l => l.folga)).toEqual([0, 0])
  expect(checkout.inicios).toEqual([540, 590])
})

test('dia pesado se chama só "pesado"', () => {
  const altos = ['NYC-03-05', 'NYC-09-01', 'NYC-12-10'].map((id, k) => ({ uid: 'p' + k, id, dur: 180, note: '', mode: 'auto' }))
  const st = dayStats(dia(altos), byId)
  expect(st.level).toEqual({ label: 'pesado', cls: 'bad' })
})

test('esforço explicado: atrações + caminhada + tempo = pontos', () => {
  for (const d of [...referencia.days, dia([TS(510)]), dia([TS(), at('descanso', 480, { onde: 'aqui' })])]) {
    const st = dayStats(d, byId)
    const e = st.esforco
    expect(e.atracoes + e.caminhada + e.tempo).toBeCloseTo(e.total, 9)
    const esperado = !d.stops.length ? '' : e.total <= 5 ? 'leve' : e.total <= 9 ? 'moderado' : 'pesado'
    expect(st.level.label).toBe(esperado)
  }
  expect(dayStats(dia([TS(510)]), byId).esforco).toMatchObject({ atracoes: 1, tempo: 2 })
})

// ---------- limites do esforço configuráveis (#8) ----------
import { LIMITES_PADRAO, normalizarLimites } from '../../src/lib/calculos.js'

test('dayStats com limites', () => {
  const d17 = referencia.days[1] // 5,04 pontos
  expect(LIMITES_PADRAO).toEqual({ leve: 5, moderado: 9 })
  expect(dayStats(d17, byId).level.label).toBe('moderado')
  expect(dayStats(d17, byId, { leve: 6, moderado: 9 }).level.label).toBe('leve')
  expect(dayStats(d17, byId, { leve: 2, moderado: 5 }).level.label).toBe('pesado')
  expect(dayStats(d17, byId, { leve: 2, moderado: 5 }).esforco.limites).toEqual({ leve: 2, moderado: 5 })
  expect(dayStats(d17, byId).esforco.limites).toEqual(LIMITES_PADRAO)
})

test('normalização dos limites', () => {
  expect(normalizarLimites({ leve: 4, moderado: 8 })).toEqual({ leve: 4, moderado: 8 })
  for (const l of [{ leve: 9, moderado: 9 }, { leve: 0, moderado: 5 }, { leve: 4.5, moderado: 8 }, { leve: 4, moderado: 99 }, 'x', null, undefined]) {
    expect(normalizarLimites(l), JSON.stringify(l)).toBeUndefined()
  }
})

test('volta automática ao hotel ganha a folga, como a atividade "Volta ao hotel" (decisão do dono, 12/12)', () => {
  const sem = dayStats({ ...comFolga([TS(), RO()], 0), back: true }, byId)
  const com = dayStats({ ...comFolga([TS(), RO()], 10), back: true }, byId)
  expect(com.backLeg.folga).toBe(10)
  expect(com.totalMin - sem.totalMin).toBe(20) // a do 2º trecho e a da volta
  expect(com.ativoMin).toBe(sem.ativoMin)
  expect(dayStats({ ...comFolga([TS(), RO()], 10), back: false }, byId).backLeg.folga ?? 0).toBe(0)
})

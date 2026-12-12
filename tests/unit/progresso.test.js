import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import referencia from '../fixtures/proposta-referencia.json'
const proposal = () => structuredClone(referencia)
import { dayStats } from '../../src/lib/calculos.js'
import { progressoDoDia } from '../../src/lib/progresso.js'

const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const d = proposal().days[1] // 17/05: Rockefeller, St. Patrick's, FAO Schwarz, Top of the Rock
const st = dayStats(d, byId)
const u = d.stops.map(s => s.uid)

test('dayStats expõe inícios e fins em minutos', () => {
  expect(st.inicios).toEqual([558, 608, 644, 705])
  expect(st.fins).toEqual([603, 638, 704, 780])
})

test('sem marcações vale o relógio (10:30)', () => {
  const r = progressoDoDia(d, st, {}, 630)
  expect([r.atual, r.proxima]).toEqual([1, 2])
  expect(r.paradas.map(p => p.ini)).toEqual([558, 608, 644, 705])
})

test('no deslocamento não há atual (10:05)', () => {
  expect(progressoDoDia(d, st, {}, 605)).toMatchObject({ atual: null, proxima: 1 })
})

test('antes da 1ª parada (09:05)', () => {
  expect(progressoDoDia(d, st, {}, 545)).toMatchObject({ atual: null, proxima: 0 })
})

test('Feito às 10:55 recalcula a partir dali', () => {
  const r = progressoDoDia(d, st, { [u[0]]: '10:05', [u[1]]: '10:55' }, 655)
  expect([r.atual, r.proxima]).toEqual([2, 3])
  expect(r.paradas[2]).toMatchObject({ ini: 661, fim: 721, iniPrevisto: 644 }) // FAO 11:01
  expect(r.paradas[3].ini).toBe(722)
  expect(r.voltaAjustada).toBe(814) // 13:34
  expect(r.paradas[0].feita && r.paradas[1].feita && !r.paradas[2].feita).toBe(true)
})

test('a caminho e atrasado: sem "Cheguei", a chegada vai para agora e as seguintes andam junto', () => {
  const r = progressoDoDia(d, st, { [u[0]]: '10:05' }, 650)
  expect(r.atual).toBe(1)
  expect(r.paradas[1]).toMatchObject({ ini: 650, fim: 680 })
  expect(r.atrasoMin).toBe(42)
  expect(r.paradas[2].ini).toBe(686)
})

test('tudo feito', () => {
  const todos = Object.fromEntries(u.map(x => [x, '13:00']))
  expect(progressoDoDia(d, st, todos, 790)).toMatchObject({ atual: null, proxima: null })
})

test('dia vazio', () => {
  const vazio = { ...d, stops: [] }
  expect(progressoDoDia(vazio, dayStats(vazio, byId), {}, 600)).toMatchObject({ atual: null, proxima: null })
})

// ---------- horário fixo no modo Agora ----------
// Times Square 30 min, Rockefeller 30 min fixo 10:30, almoço "aqui" 60 min fixo 12:00; saída 09:00, volta ao hotel.
// Previsto: TS 560–590; RO chega 603 → espera 27 → 630–660; almoço chega 660 → espera 60 → 720–780; volta 798.
const dFixo = {
  date: '17/05 seg', start: '09:00', back: true, stops: [
    { uid: 'f0', id: 'NYC-01-01', dur: 30, note: '', mode: 'auto' },
    { uid: 'f1', id: 'NYC-01-02', dur: 30, note: '', mode: 'auto', fixo: '10:30' },
    { uid: 'f2', atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'aqui' }, dur: 60, note: '', mode: 'auto', fixo: '12:00' },
  ],
}
const stFixo = dayStats(dFixo, byId)

test('sem marcações as paradas trazem a espera prevista', () => {
  const r = progressoDoDia(dFixo, stFixo, {}, 500)
  expect(r.paradas.map(p => [p.ini, p.espera, p.atraso])).toEqual([[560, 0, 0], [630, 27, 0], [720, 60, 0]])
})

test('Feito cedo: a próxima espera o horário fixo', () => {
  const r = progressoDoDia(dFixo, stFixo, { f0: '09:40' }, 580)
  expect(r.atual).toBe(1)
  expect(r.paradas[1]).toMatchObject({ ini: 630, fim: 660, espera: 37, atraso: 0 })
  expect(r.paradas[2]).toMatchObject({ ini: 720, espera: 60, atraso: 0 })
  expect(r.voltaAjustada).toBe(798)
})

test('Feito tarde: atraso no horário fixo', () => {
  const r = progressoDoDia(dFixo, stFixo, { f0: '10:25' }, 625)
  expect(r.paradas[1]).toMatchObject({ ini: 638, fim: 668, atraso: 8, espera: 0 })
  expect(r.paradas[2]).toMatchObject({ ini: 720, espera: 52, atraso: 0 })
})

test('Feito com folga: a próxima chega com a folga', () => {
  const d2 = { date: '17/05 seg', start: '09:00', back: true, folga: 10, stops: [
    { uid: 'g0', id: 'NYC-01-01', dur: 30, note: '', mode: 'auto' },
    { uid: 'g1', id: 'NYC-01-02', dur: 30, note: '', mode: 'auto' },
  ] }
  const r = progressoDoDia(d2, dayStats(d2, byId), { g0: '09:40' }, 580)
  expect(r.paradas[1].ini).toBe(603)
})

test('Feito com folga: as paradas seguintes também somam a folga', () => {
  const d3 = { date: '17/05 seg', start: '09:00', back: true, folga: 10, stops: [
    { uid: 'h0', id: 'NYC-01-01', dur: 30, note: '', mode: 'auto' },
    { uid: 'h1', id: 'NYC-01-02', dur: 30, note: '', mode: 'auto' },
    { uid: 'h2', id: 'NYC-01-04', dur: 30, note: '', mode: 'auto' },
  ] }
  const r = progressoDoDia(d3, dayStats(d3, byId), { h0: '09:40' }, 580)
  expect(r.paradas.map(p => p.ini)).toEqual([560, 603, 648])
})

// ---------- #14: chegada, pulo, ajuste e estado do cartão ----------
const statsDe = dia => dayStats(dia, byId)
test('pelo horário: dentro de uma parada é "agora"; num trecho é "a caminho" da próxima', () => {
  expect(progressoDoDia(d, st, {}, 630, statsDe)).toMatchObject({ estado: 'agora', alvo: 1, pelaHora: true })
  expect(progressoDoDia(d, st, {}, 605, statsDe)).toMatchObject({ estado: 'a-caminho', alvo: 1, pelaHora: true, atual: null })
})
test('Cheguei (início real) deixa a parada "agora", com o fim pelo início real', () => {
  const r = progressoDoDia(d, st, { [u[0]]: { fim: '10:05' }, [u[1]]: { inicio: '10:20' } }, 625, statsDe)
  expect(r).toMatchObject({ estado: 'agora', alvo: 1, atual: 1, proxima: 2, pelaHora: false })
  expect(r.paradas[1]).toMatchObject({ ini: 620, fim: 650, inicioReal: 620 })
  expect([r.desvioMin, r.atrasoMin, r.faltamMin]).toEqual([12, 12, 25])
})
test('depois do Feito é "a caminho" da seguinte', () => {
  expect(progressoDoDia(d, st, { [u[0]]: '10:05', [u[1]]: '10:55' }, 655, statsDe)).toMatchObject({ estado: 'a-caminho', alvo: 2 })
})
test('parada pulada sai do cálculo: o trecho parte da anterior de verdade', () => {
  const r = progressoDoDia(d, st, { [u[1]]: { pulada: true } }, 540, statsDe)
  const ef = dayStats({ ...d, stops: d.stops.filter((_, i) => i !== 1) }, byId)
  expect(r.paradas[1]).toMatchObject({ pulada: true })
  expect(r.paradas[2].ini).toBe(ef.inicios[1])
  expect(r.paradas[2].iniPrevisto).toBe(st.inicios[2])
})
test('ajuste de duração empurra as seguintes', () => {
  const r = progressoDoDia(d, st, { [u[0]]: { ajuste: 30 } }, 540, statsDe)
  expect(r.paradas[0].dur).toBe(d.stops[0].dur + 30)
  expect(r.paradas[1].ini).toBe(st.inicios[1] + 30)
})
test('adiantado: saída 20 min antes do previsto', () => {
  const r = progressoDoDia(d, st, { [u[0]]: { inicio: '09:18', fim: '09:43' } }, 585, statsDe)
  expect(r).toMatchObject({ estado: 'a-caminho', alvo: 1 })
  expect(r.adiantadoMin).toBeGreaterThanOrEqual(5)
})
test('uid que não é do dia é ignorado; marcas fora de ordem não inventam horário', () => {
  expect(progressoDoDia(d, st, { outro: { inicio: '09:00' } }, 630, statsDe)).toMatchObject({ estado: 'agora', alvo: 1, pelaHora: true })
  const r = progressoDoDia(d, st, { [u[2]]: { fim: '11:30' } }, 690, statsDe)
  expect(r).toMatchObject({ estado: 'a-caminho', alvo: 3 })
  expect([r.paradas[0].feita, r.paradas[0].fimReal]).toEqual([false, null])
})
test('tudo feito: estado "fim"', () => {
  const todos = Object.fromEntries(u.map(x => [x, '13:00']))
  expect(progressoDoDia(d, st, todos, 790, statsDe)).toMatchObject({ estado: 'fim', alvo: null })
})

// ---------- revisão final do #14 ----------
test('pelo horário, Pular a parada para onde o grupo vai: "a caminho" da seguinte, sem pular de parada', () => {
  const r = progressoDoDia(d, st, { [u[1]]: { pulada: true } }, 605, statsDe)
  expect(r).toMatchObject({ estado: 'a-caminho', alvo: 2, pelaHora: true, atual: null, proxima: 2 })
  expect(r.paradas[2].ini).toBeGreaterThanOrEqual(605)
})
test('pelo horário, −15 com a janela já fechada: continua "agora" na mesma parada, com 0 min', () => {
  const r = progressoDoDia(d, st, { [u[1]]: { ajuste: -15 } }, 630, statsDe)
  expect(r).toMatchObject({ estado: 'agora', alvo: 1, faltamMin: 0 })
  expect(r.paradas[1].fim).toBe(630)
  expect(r.paradas[2].ini).toBe(636)
})
test('pelo horário, +15 estende a janela da parada atual', () => {
  expect(progressoDoDia(d, st, { [u[1]]: { ajuste: 15 } }, 645, statsDe)).toMatchObject({ estado: 'agora', alvo: 1, faltamMin: 8 })
})
test('a caminho depois do Feito: a chegada nunca fica no passado', () => {
  const r = progressoDoDia(d, st, { [u[0]]: '10:05' }, 690, statsDe)
  expect(r).toMatchObject({ estado: 'a-caminho', alvo: 1 })
  expect(r.paradas[1].ini).toBe(690)
  expect(r.paradas[1].fim).toBe(720)
  expect(r.atrasoMin).toBe(82)
})
test('o trecho de cada parada vem do dia efetivo (depois de um pulo)', () => {
  const r = progressoDoDia(d, st, { [u[1]]: { pulada: true } }, 540, statsDe)
  const ef = dayStats({ ...d, stops: d.stops.filter((_, i) => i !== 1) }, byId)
  expect(r.paradas[2].leg).toEqual(ef.legs[1])
  expect(r.paradas[1].leg).toBeNull()
})
test('estado "fim" com marcas: volta ao hotel a partir da última saída; tudo pulado não inventa volta', () => {
  const todos = Object.fromEntries(u.map(x => [x, '13:00']))
  const r = progressoDoDia(d, st, todos, 790, statsDe)
  expect(r.voltaAjustada).toBe(780 + st.backLeg.min)
  const pulados = Object.fromEntries(u.map(x => [x, { pulada: true }]))
  expect(progressoDoDia(d, st, pulados, 600, statsDe).voltaAjustada).toBeNull()
})

test('parada pulada com duração ajustada: a duração é a ajustada (a ficha não mostra a do plano)', async () => {
  const { durEfetiva } = await import('../../src/lib/andamento.js')
  const uid = d.stops[1].uid
  const r = progressoDoDia(d, st, { [uid]: { pulada: true, ajuste: 30 } }, 630, dia => dayStats(dia, byId))
  expect(r.paradas[1].pulada).toBe(true)
  expect(r.paradas[1].dur).toBe(durEfetiva(d.stops[1].dur, 30))
})

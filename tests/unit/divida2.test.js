import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import referencia from '../fixtures/proposta-referencia.json'
import exemplo from '../../docs/contrato-dados/plano.exemplo.json'
import exemploSimples from '../fixtures/plano-exemplo.json'
import { dayStats } from '../../src/lib/calculos.js'
import { progressoDoDia } from '../../src/lib/progresso.js'
import { alertasDaViagem, limparDispensados } from '../../src/lib/alertas.js'
import { lerTexto } from '../../src/lib/posicao.js'
import { aparar } from '../../src/lib/geocodificar.js'
import { normalizarPlano, prepararSalvo } from '../../src/lib/plano.js'
import { HOTEL } from '../../src/lib/constantes.js'

// Dívida #38, rodada 2. Dados FICTÍCIOS.
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const env = v => ({ valor: v, status: 'estimado', fonte: 'x' })
const rodar = (days, det = null) => alertasDaViagem(days, days.map(d => dayStats(d, byId)), byId, det, '2026-12-11')
const loc = (uid, id, dur = 60, extra = {}) => ({ uid, id, dur, note: '', mode: 'auto', ...extra })
const ativ = (uid, tipo, onde, dur = 30) => ({ uid, atividade: { tipo, titulo: tipo, onde }, dur, note: '', mode: 'auto' })

// ---------- posição: graus, minutos e segundos ----------
const pos = (lat, lng) => ({ tipo: 'pos', pos: { lat, lng } })
const perto = (r, lat, lng) => {
  expect(r.tipo).toBe('pos')
  expect(r.pos.lat).toBeCloseTo(lat, 5)
  expect(r.pos.lng).toBeCloseTo(lng, 5)
}

test('coordenadas em graus, minutos e segundos (como o Google Maps mostra)', () => {
  perto(lerTexto('40°44\'54.4"N 73°59\'08.5"W'), 40 + 44 / 60 + 54.4 / 3600, -(73 + 59 / 60 + 8.5 / 3600))
  perto(lerTexto('40°44\'54"N, 73°59\'08"W'), 40 + 44 / 60 + 54 / 3600, -(73 + 59 / 60 + 8 / 3600))
  // teclado brasileiro (º) e aspas "inteligentes" do iPhone (’ ”), e o símbolo de segundos (″)
  perto(lerTexto('40º44’54.4”N 73º59’08.5”W'), 40 + 44 / 60 + 54.4 / 3600, -(73 + 59 / 60 + 8.5 / 3600))
  perto(lerTexto('40°44′54″N 73°59′08″W'), 40 + 44 / 60 + 54 / 3600, -(73 + 59 / 60 + 8 / 3600))
  perto(lerTexto("40°44'54''N 73°59'08''W"), 40 + 44 / 60 + 54 / 3600, -(73 + 59 / 60 + 8 / 3600))
  // graus e minutos decimais
  perto(lerTexto('40°44.906\'N 73°59.142\'W'), 40 + 44.906 / 60, -(73 + 59.142 / 60))
  // graus decimais com º
  expect(lerTexto('40.7484º N, 73.9857º W')).toEqual(pos(40.7484, -73.9857))
})

test('graus/minutos/segundos inválidos não viram posição', () => {
  expect(lerTexto('40°61\'00"N 73°59\'08"W').tipo).not.toBe('pos') // minutos ≥ 60
  expect(lerTexto('40°44\'60"N 73°59\'08"W').tipo).not.toBe('pos') // segundos ≥ 60
  expect(lerTexto('95°00\'00"N 73°59\'08"W').tipo).not.toBe('pos') // latitude > 90
})

// ---------- cache das buscas de endereço ----------
test('cache das buscas guarda no máximo N consultas (sai a mais antiga)', () => {
  const c = Object.fromEntries(Array.from({ length: 105 }, (_, i) => ['q' + i, []]))
  const r = aparar(c, 100)
  expect(Object.keys(r)).toHaveLength(100)
  expect(Object.keys(r)[0]).toBe('q5')
  expect(Object.keys(r).at(-1)).toBe('q104')
  expect(aparar({ a: [] }, 100)).toEqual({ a: [] })
})

// ---------- modo Agora ----------
const d17 = () => structuredClone(referencia.days[1]) // 17/05: 4 locais

test('parada já feita não mostra espera nem atraso do horário fixo', () => {
  const d = d17()
  d.stops[1].fixo = '10:30' // chega antes: espera
  d.stops[2].fixo = '10:00' // chega depois: atraso
  const st = dayStats(d, byId)
  expect(st.esperas[1]).toBeGreaterThan(0)
  expect(st.atrasos[2]).toBeGreaterThan(0)
  const u = d.stops.map(s => s.uid)
  const r = progressoDoDia(d, st, { [u[0]]: '10:00', [u[1]]: '10:40', [u[2]]: '11:30' }, 700)
  expect(r.paradas.slice(0, 3).map(p => [p.espera, p.atraso])).toEqual([[0, 0], [0, 0], [0, 0]])
})

test('Feito numa atividade recalcula a próxima a partir dela', () => {
  const d = d17()
  d.stops.splice(1, 0, ativ('cafe1', 'cafe', 'aqui', 30))
  const st = dayStats(d, byId)
  const r = progressoDoDia(d, st, { [d.stops[0].uid]: '10:00', cafe1: '10:40' }, 640)
  expect([r.atual, r.proxima]).toEqual([2, 3])
  // café "aqui" não muda a posição: o trecho até a próxima é o que sai do local anterior
  expect(r.paradas[2].ini).toBe(640 + st.legs[2].min)
})

test('atividade "no hotel" como parada atual: chega depois do trecho até o hotel', () => {
  const d = d17()
  d.stops.splice(1, 0, ativ('desc1', 'descanso', 'hotel', 60))
  const st = dayStats(d, byId)
  expect(st.legs[1].mode).toBeTruthy() // trecho real até o hotel
  const r = progressoDoDia(d, st, { [d.stops[0].uid]: '10:00' }, 605)
  expect(r.atual).toBe(1)
  expect(r.paradas[1].ini).toBe(600 + st.legs[1].min)
  expect(r.paradas[1].fim).toBe(r.paradas[1].ini + 60)
})

// ---------- alertas: visita que passa da meia-noite ----------
// segunda 17/05; o horário fixo põe a visita onde o teste quer
const noite = (fixo, dur) => ({ uid: 'dn', date: '17/05 seg', title: '', start: '20:00', back: false, note: '', stops: [loc('s1', 'NYC-01-02', dur, { fixo })] })
const det = semana => ({ 'NYC-01-02': { horarios: env({ resumo: 'x', semana }) } })
const fechado = (dia, semana) => rodar([dia], det(semana))[0].find(a => a.regra === 'fechado')

test('visita que passa da meia-noite confere a parte de depois com o dia seguinte', () => {
  // 23:00–01:00
  expect(fechado(noite('23:00', 120), { seg: ['18:00-24:00'], ter: ['00:00-02:00'] })).toBeUndefined()
  const a = fechado(noite('23:00', 120), { seg: ['18:00-24:00'], ter: [] })
  expect(a).toMatchObject({ nivel: 'conflito', titulo: 'Fora do horário de funcionamento' })
  expect(a.motivo).toContain('23:00–01:00')
  expect(a.motivo).toContain('na terça')
  expect(fechado(noite('23:00', 120), { seg: ['18:00-24:00'], ter: ['00:00-00:30'] })).toBeDefined()
  // dia seguinte desconhecido: sem alerta
  expect(fechado(noite('23:00', 120), { seg: ['18:00-24:00'] })).toBeUndefined()
  // termina exatamente à meia-noite
  expect(fechado(noite('23:00', 60), { seg: ['18:00-24:00'] })).toBeUndefined()
})

test('visita inteira depois da meia-noite usa o horário do dia seguinte', () => {
  // 00:30–01:30 de terça (a segunda fechada não importa)
  expect(fechado(noite('00:30', 60), { seg: [], ter: ['00:00-03:00'] })).toBeUndefined()
  const a = fechado(noite('00:30', 60), { seg: ['09:00-18:00'], ter: [] })
  expect(a).toMatchObject({ titulo: 'Fechado neste dia' })
  expect(a.motivo).toContain('na terça')
  expect(fechado(noite('00:30', 60), { seg: [] })).toBeUndefined() // terça desconhecida
})

// ---------- alertas: origem do trecho longo ----------
test('"Rever sequência": depois de uma atividade no hotel o trecho sai do hotel', () => {
  // o local mais longe do hotel no catálogo, para o trecho passar de 40 min
  const longe = catalogo.items.reduce((m, i) => (Math.hypot(i.lat - HOTEL.lat, i.lng - HOTEL.lng) > Math.hypot(m.lat - HOTEL.lat, m.lng - HOTEL.lng) ? i : m))
  const d = { uid: 'dq', date: '17/05 seg', title: '', start: '09:00', back: true, note: '', stops: [
    loc('a1', 'NYC-01-02', 30), ativ('h1', 'descanso', 'hotel', 60), loc('b1', longe.id, 60)] }
  expect(dayStats(d, byId).legs[2].min).toBeGreaterThanOrEqual(40)
  const a = rodar([d])[0].find(x => x.regra === 'sequencia' && x.stopUid === 'b1')
  expect(a.motivo).toContain('do hotel')
  expect(a.motivo).not.toContain(byId['NYC-01-02'].name)
  // atividade "aqui" não muda a origem
  d.stops[1] = ativ('h1', 'cafe', 'aqui', 30)
  expect(rodar([d])[0].find(x => x.regra === 'sequencia' && x.stopUid === 'b1').motivo).toContain(`de ${byId['NYC-01-02'].name}`)
})

// ---------- alertas dispensados: limpeza ----------
const diasK = [{ uid: 'd1', stops: [{ uid: 's1' }, { uid: 's2' }] }, { uid: 'd2', stops: [] }]
test('chaves de dias, paradas ou eventos que não existem mais saem', () => {
  const chaves = ['fixo:d1:s1', 'fixo:d1:sX', 'pausa:d2:', 'pausa:dX:', 'restricao:atencao:d1:s2', 'restricao:atencao:d1:sX',
    'evento-periodo:d2:e1', 'evento-periodo:d2:eX', 'lixo', 'fixo:d1:s1']
  expect(limparDispensados(chaves, diasK, [{ uid: 'e1' }])).toEqual(['fixo:d1:s1', 'pausa:d2:', 'restricao:atencao:d1:s2', 'evento-periodo:d2:e1'])
})

test('corte de 500 guarda as mais recentes (ao dispensar e ao normalizar)', () => {
  const stops = Array.from({ length: 600 }, (_, i) => ({ uid: 's' + i }))
  const chaves = stops.map(s => 'fixo:d1:' + s.uid)
  const r = limparDispensados(chaves, [{ uid: 'd1', stops }], [])
  expect(r).toHaveLength(500)
  expect(r[0]).toBe('fixo:d1:s100')
  expect(r.at(-1)).toBe('fixo:d1:s599')
  const p = normalizarPlano({ days: [{ uid: 'd1', date: '17/05 seg', stops: [loc('s1', 'NYC-01-02')] }], alertasDispensados: ['fixo:d1:s1', 'fixo:dX:s1'] }, byId)
  expect(p.alertasDispensados).toEqual(['fixo:d1:s1'])
})

// ---------- plano salvo com itens inválidos ----------
test('plano salvo sem nada inválido abre sem perdas (proposta e exemplo completo)', () => {
  for (const p of [referencia, exemplo, exemploSimples, normalizarPlano(structuredClone(referencia), byId)]) {
    const r = prepararSalvo(structuredClone(p), byId)
    expect(r.perdas, JSON.stringify(r.plano).slice(0, 60)).toBe(false)
  }
})

test('plano salvo com data inexistente: avisa que houve perdas (evento, reserva, câmbio)', () => {
  const base = () => structuredClone(exemplo)
  const comEvento = base(); comEvento.eventos = [{ uid: 'ev9', nome: 'Feira', inicio: '2027-02-30', status: 'previsao' }]
  const comReserva = base(); comReserva.days[0].stops[0].reserva = { status: 'confirmada', data: '2027-04-31' }
  const comCambio = base(); comCambio.cambio = { brlPorUsd: 5.4, data: '2027-02-30' }
  for (const p of [comEvento, comReserva, comCambio]) expect(prepararSalvo(p, byId).perdas).toBe(true)
  expect(prepararSalvo(comEvento, byId).plano.eventos?.some(e => e.uid === 'ev9')).toBeFalsy()
  // limpeza de alertas dispensados é silenciosa
  const comChave = base(); comChave.alertasDispensados = ['fixo:nao-existe:x']
  expect(prepararSalvo(comChave, byId).perdas).toBe(false)
})

// ---------- revisão da rodada 2 ----------
test('referências que o app deixa penduradas (para o Desfazer) não contam como perda ao abrir', () => {
  // evento removido com a atividade ainda ligada; lançamento de parada e dia removidos; pessoa tirada
  const p = structuredClone(exemplo)
  p.eventos = []
  p.lancamentos.push({ uid: 'l2', categoria: 'ingressos', descricao: 'Ingresso fictício', valor: 10, moeda: 'USD', situacao: 'pago', parada: 's-removida', dia: 'd-removido', participantes: ['p1', 'p-removida'] })
  p.days[0].stops[0].reserva.participantes = ['p-removida']
  const r = prepararSalvo(p, byId)
  expect(r.perdas).toBe(false)
  expect(r.plano.days[0].stops[2].evento).toBeUndefined()
  expect(r.plano.lancamentos.find(l => l.uid === 'l2')).not.toHaveProperty('parada')
  expect(r.plano.lancamentos.find(l => l.uid === 'l2').participantes).toEqual(['p1'])
  // perda de verdade continua contando: evento com data inexistente (e a ligação a ele)
  const q = structuredClone(exemplo)
  q.eventos[0].inicio = '2027-02-30'
  expect(prepararSalvo(q, byId).perdas).toBe(true)
})

test('meia-noite: o dia seguinte desconhecido não esconde o problema da parte de antes', () => {
  // segunda 09:00–18:00, terça sem dado, visita 23:00–01:00: fora do horário na segunda
  const a = fechado(noite('23:00', 120), { seg: ['09:00-18:00'] })
  expect(a).toMatchObject({ titulo: 'Fora do horário de funcionamento' })
  expect(a.motivo).toContain('na segunda')
  expect(a.motivo).not.toContain('na terça')
  // segunda fechada, terça sem dado: fechado na segunda
  expect(fechado(noite('23:00', 120), { seg: [] })).toMatchObject({ titulo: 'Fechado neste dia' })
  // segunda sem dado, terça fechada: problema na parte depois da meia-noite
  const t = fechado(noite('23:00', 120), { ter: [] })
  expect(t).toMatchObject({ titulo: 'Fechado neste dia' })
  expect(t.motivo).toContain('não abre na terça (a visita é depois da meia-noite)')
  // as duas partes em dias fechados
  expect(fechado(noite('23:00', 120), { seg: [], ter: [] }).motivo).toContain('não abre na segunda nem na terça')
})

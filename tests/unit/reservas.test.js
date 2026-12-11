import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import { dayStats } from '../../src/lib/calculos.js'
import { alertasDaViagem } from '../../src/lib/alertas.js'
import { custoDaViagem } from '../../src/lib/custos.js'
import { ingressosLancados, totaisDeCustos } from '../../src/lib/lancamentos.js'
import { normalizarPlano, copiaDoDia } from '../../src/lib/plano.js'
import { compararPlanos } from '../../src/lib/versoes.js'
import { STATUS_RESERVA, NECESSIDADES, normalizarReserva, reservaAtiva, pareceSegredo, lancamentosDasReservas, resumoReserva } from '../../src/lib/reservas.js'

// dados FICTÍCIOS de teste
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const PESSOAS = new Set(['p1', 'p2'])
const loc = (uid, id, extra = {}) => ({ uid, id, dur: 30, note: '', mode: 'auto', ...extra })
const at = (uid, tipo, extra = {}) => ({ uid, atividade: { tipo, titulo: 'Jantar fictício', onde: 'aqui' }, dur: 60, note: '', mode: 'auto', ...extra })
const dia = (stops, extra = {}) => ({ uid: 'd1', date: '17/05 seg', title: '', start: '09:00', back: true, note: '', stops, ...extra })
const R = extra => ({ status: 'confirmada', ...extra })
const ns = s => s.replace(/ /g, ' ')

test('status e necessidades na ordem', () => {
  expect(STATUS_RESERVA.map(s => [s.k, s.rotulo])).toEqual([['nao_necessaria', 'Não necessária'], ['pendente', 'Necessária e pendente'],
    ['indisponivel', 'Compra indisponível'], ['confirmada', 'Confirmada'], ['paga', 'Paga'], ['cancelada', 'Cancelada']])
  expect(NECESSIDADES.map(n => n.k)).toEqual(['obrigatoria', 'recomendada', 'nao_necessaria'])
  expect(['pendente', 'indisponivel', 'confirmada', 'paga'].every(k => reservaAtiva({ status: k }))).toBe(true)
  expect(['nao_necessaria', 'cancelada'].some(k => reservaAtiva({ status: k }))).toBe(false)
})

test('normaliza a reserva', () => {
  const ok = { status: 'paga', necessidade: 'obrigatoria', data: '2027-05-17', horario: '10:30', valor: 120.5, moeda: 'BRL', participantes: ['p1', 'zz'],
    link: 'https://exemplo.com/reserva?x=1', prazoCancelamento: '2027-05-10', obs: ' mesa 4 ' }
  expect(normalizarReserva(ok, PESSOAS)).toEqual({ ...ok, participantes: ['p1'], obs: 'mesa 4' })
  expect(normalizarReserva({ status: 'x' }, PESSOAS)).toBeUndefined()
  expect(normalizarReserva(null, PESSOAS)).toBeUndefined()
  const ruim = normalizarReserva({ status: 'pendente', necessidade: 'talvez', data: '17/05', horario: '25:00', valor: -1, moeda: 'EUR', participantes: ['zz'],
    link: 'http://exemplo.com', prazoCancelamento: 'amanhã', obs: 'x'.repeat(300) }, PESSOAS)
  expect(ruim).toEqual({ status: 'pendente', obs: 'x'.repeat(200) })
  expect(normalizarReserva({ status: 'pendente', valor: 10 }, PESSOAS)).toEqual({ status: 'pendente', valor: 10, moeda: 'USD' })
  expect(normalizarReserva({ status: 'pendente', link: 'javascript:alert(1)' }, PESSOAS)).toEqual({ status: 'pendente' })
  expect(normalizarReserva({ status: 'pendente', link: 'https://x.com/' + 'a'.repeat(600) }, PESSOAS)).toEqual({ status: 'pendente' })
})

test('pareceSegredo: cartão (Luhn), CPF e senha; texto comum passa', () => {
  expect(pareceSegredo('cartão 4111 1111 1111 1111')).toBe('cartao')
  expect(pareceSegredo('4111-1111-1111-1111')).toBe('cartao')
  expect(pareceSegredo('4111 1111 1111 1112')).toBeNull()
  expect(pareceSegredo('CPF 123.456.789-09')).toBe('cpf')
  expect(pareceSegredo('Senha: abc123')).toBe('senha')
  expect(pareceSegredo('Mesa para 4 às 19h, código ABC123, tel. +1 212 555 0100')).toBeNull()
  expect(pareceSegredo('')).toBeNull()
})

test('resumo da reserva', () => {
  expect(ns(resumoReserva(R({ horario: '10:30', valor: 120, moeda: 'USD' })))).toBe('Confirmada · 10:30 · US$ 120,00')
  expect(resumoReserva({ status: 'pendente' })).toBe('Necessária e pendente')
})

test('horário da reserva vira fixo ao carregar o plano (só reserva ativa)', () => {
  const p = normalizarPlano({ days: [dia([
    loc('s1', 'NYC-01-02', { fixo: '09:00', reserva: R({ horario: '10:30' }) }),
    loc('s2', 'NYC-01-04', { fixo: '11:00', reserva: { status: 'cancelada', horario: '12:00' } }),
    loc('s3', 'NYC-01-05', { reserva: { status: 'nenhum' } }),
  ])], grupo: { pessoas: [{ uid: 'p1', faixa: 'adulto' }] } }, byId)
  const [s1, s2, s3] = p.days[0].stops
  expect(s1.fixo).toBe('10:30')
  expect(s2.fixo).toBe('11:00')
  expect('reserva' in s3).toBe(false)
})

test('reserva entra nos custos (substitui a estimativa; cancelada não conta)', () => {
  const d = dia([
    loc('s1', 'NYC-01-02', { reserva: R({ valor: 120 }) }),
    at('a1', 'jantar', { reserva: { status: 'pendente', valor: 200, moeda: 'BRL', participantes: ['p1'] } }),
    loc('s2', 'NYC-01-04', { reserva: { status: 'cancelada', valor: 50 } }),
    loc('s3', 'NYC-01-05', { reserva: { status: 'indisponivel', valor: 30 } }),
    loc('s4', 'NYC-01-03', { reserva: R() }),
  ])
  const ls = lancamentosDasReservas([d], byId)
  expect(ls.map(l => [l.uid, l.categoria, l.situacao, l.valor, l.moeda, l.parada, l.origem])).toEqual([
    ['reserva:s1', 'ingressos', 'confirmado', 120, 'USD', 's1', 'reserva'],
    ['reserva:a1', 'alimentacao', 'pendente', 200, 'BRL', 'a1', 'reserva'],
    ['reserva:s3', 'ingressos', 'estimado', 30, 'USD', 's3', 'reserva'],
  ])
  expect(ls[1].participantes).toEqual(['p1'])
  expect(ls[0].descricao).toContain('Rockefeller')
  const DET = { 'NYC-01-02': { precos: { valor: { moeda: 'USD', tipo: 'fixo', adulto: 30 }, status: 'estimado', fonte: 'x' } } }
  const grupo = { pessoas: [{ uid: 'p1', faixa: 'adulto' }] }
  const auto = custoDaViagem([d], byId, DET, grupo, ingressosLancados([d], ls))
  const t = totaisDeCustos({ days: [d], lancamentos: ls, custosAuto: auto, grupo })
  expect(t.usd).toBe(120 + 30) // a estimativa do Rockefeller (30) saiu; o jantar em R$ fica à parte
  expect(t.brlSemCambio).toBe(200)
})

const rodar = (days, det = null, hoje = '2027-05-12') => alertasDaViagem(days, days.map(x => dayStats(x, byId)), byId, det, hoje)
const deReserva = lista => lista.filter(a => a.regra.startsWith('reserva')).map(a => [a.regra, a.nivel, a.titulo])

test('alertas das reservas', () => {
  const d = dia([
    loc('s1', 'NYC-01-02', { reserva: { status: 'pendente' } }),
    loc('s2', 'NYC-01-04', { reserva: { status: 'indisponivel' } }),
    at('a1', 'jantar', { reserva: { status: 'cancelada' } }),
    loc('s3', 'NYC-01-05', { reserva: R({ data: '2027-05-18', prazoCancelamento: '2027-05-15' }) }),
    loc('s4', 'NYC-01-03', { reserva: R({ prazoCancelamento: '2027-05-30' }) }),
  ])
  expect(deReserva(rodar([d])[0])).toEqual([
    ['reserva-pendente', 'atencao', 'Reserva pendente'],
    ['reserva-indisponivel', 'atencao', 'Compra da reserva indisponível'],
    ['reserva-prazo', 'atencao', 'Prazo de cancelamento'], // ordem de gravidade
    ['reserva-cancelada', 'verificar', 'Reserva cancelada'],
    ['reserva-data', 'verificar', 'Data da reserva diferente do dia'],
  ])
  const prazo = rodar([d])[0].find(a => a.regra === 'reserva-prazo')
  expect(prazo.motivo).toContain('15/05/2027 (em 3 dias)')
})

test('o alerta "exige reserva" dos detalhes some quando a parada já tem reserva', () => {
  const det = { 'NYC-01-02': { reserva: { valor: { tipo: 'obrigatoria' }, status: 'estimado', fonte: 'x' } } }
  expect(rodar([dia([loc('s1', 'NYC-01-02')])], det)[0].map(a => a.regra)).toContain('reserva')
  expect(rodar([dia([loc('s1', 'NYC-01-02', { reserva: R() })])], det)[0].map(a => a.regra)).not.toContain('reserva')
})

test('cópia do dia não leva a reserva (fica o horário fixo)', () => {
  const c = copiaDoDia(dia([loc('s1', 'NYC-01-02', { fixo: '10:30', reserva: R({ horario: '10:30', valor: 120 }) })]))
  expect(c.stops[0].fixo).toBe('10:30')
  expect('reserva' in c.stops[0]).toBe(false)
})

test('importar sem as reservas marca a perda', () => {
  const com = { days: [dia([loc('s1', 'NYC-01-02', { reserva: R() })])] }
  const sem = { days: [dia([loc('s1', 'NYC-01-02')])] }
  expect(compararPlanos(com, sem).find(l => l.campo === 'reservas')).toMatchObject({ rotulo: 'Reservas', atual: 1, arquivo: 0, perde: true })
})

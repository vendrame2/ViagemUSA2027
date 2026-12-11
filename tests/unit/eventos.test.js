import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import { dayStats } from '../../src/lib/calculos.js'
import { alertasDaViagem } from '../../src/lib/alertas.js'
import { normalizarPlano } from '../../src/lib/plano.js'
import { compararPlanos } from '../../src/lib/versoes.js'
import { STATUS_EVENTO, IMPACTOS, normalizarEventos, eventosDoDia, dentroDoEvento, textoDatas, atividadeDoEvento, novoEvento, rotuloStatusEvento, textoImpacto,
  posicaoPorHorario, sincronizarComEvento, duracaoDoEvento, marcaDoEvento } from '../../src/lib/eventos.js'

// eventos FICTÍCIOS de teste
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const EV = extra => ({ uid: 'e1', nome: 'Festival Fictício', inicio: '2027-05-16', fim: '2027-05-18', status: 'previsao', ...extra })
const dia = (date, stops = [], uid = 'd' + date.slice(0, 2)) => ({ uid, date, title: '', start: '09:00', back: true, note: '', stops })
const loc = (uid, id) => ({ uid, id, dur: 30, note: '', mode: 'auto' })

test('status e impactos', () => {
  expect(STATUS_EVENTO.map(s => [s.k, s.rotulo])).toEqual([['confirmado', 'Confirmado'], ['previsao', 'Previsão (edições anteriores)'], ['cancelado', 'Cancelado']])
  expect(IMPACTOS.map(i => i.k)).toEqual(['baixo', 'medio', 'alto'])
  expect(rotuloStatusEvento('previsao')).toBe('Previsão (edições anteriores)')
})

test('novo evento é previsão', () => {
  expect(novoEvento()).toMatchObject({ status: 'previsao', nome: '', inicio: '' })
  expect(novoEvento().uid).toBeTruthy()
})

test('normalização', () => {
  const ok = EV({ horario: '19:00', horarioFim: '22:00', local: ' Madison Square Garden ', descricao: 'x'.repeat(400), preco: 'a partir de US$ 50',
    link: 'https://exemplo.com/evento', reserva: 'obrigatoria', mobilidade: 'alto', lotacao: 'medio', verificadoEm: '2026-12-10', fonte: 'site oficial' })
  const [n] = normalizarEventos([ok])
  expect(n).toMatchObject({ uid: 'e1', nome: 'Festival Fictício', local: 'Madison Square Garden', horario: '19:00', horarioFim: '22:00', reserva: 'obrigatoria', mobilidade: 'alto', lotacao: 'medio' })
  expect(n.descricao).toHaveLength(300)
  const ruins = normalizarEventos([
    EV({ uid: 'a', nome: '' }), EV({ uid: 'b', inicio: '16/05' }), EV({ uid: 'c', status: 'talvez' }), EV({ uid: 'd', nome: 'y'.repeat(61) }),
    EV({ uid: 'e', fim: '2027-05-10', horario: '25:00', link: 'http://x.com', reserva: 'x', mobilidade: 'enorme', verificadoEm: 'ontem' }),
  ])
  expect(ruins).toEqual([{ uid: 'e', nome: 'Festival Fictício', inicio: '2027-05-16', status: 'previsao' }])
  expect(normalizarEventos([])).toBeUndefined()
  expect(normalizarEventos('x')).toBeUndefined()
  expect(normalizarEventos(Array.from({ length: 120 }, (_, i) => EV({ uid: 'u' + i })))).toHaveLength(100)
})

test('datas: dentro do evento, eventos do dia e texto', () => {
  const ev = EV()
  expect(dentroDoEvento(ev, '2027-05-16')).toBe(true)
  expect(dentroDoEvento(ev, '2027-05-18')).toBe(true)
  expect(dentroDoEvento(ev, '2027-05-19')).toBe(false)
  expect(dentroDoEvento(EV({ fim: undefined }), '2027-05-16')).toBe(true)
  expect(dentroDoEvento(EV({ fim: undefined }), '2027-05-17')).toBe(false)
  expect(eventosDoDia([ev, EV({ uid: 'e2', inicio: '2027-05-20', fim: undefined })], dia('17/05 seg')).map(e => e.uid)).toEqual(['e1'])
  expect(textoDatas(ev)).toBe('16/05/2027 a 18/05/2027')
  expect(textoDatas(EV({ fim: undefined, horario: '19:00', horarioFim: '22:00' }))).toBe('16/05/2027 · 19:00–22:00')
})

test('atividadeDoEvento: título, horário fixo, duração, endereço, reserva pendente e ligação', () => {
  const s = atividadeDoEvento(EV({ horario: '19:00', horarioFim: '21:30', local: 'Madison Square Garden', reserva: 'obrigatoria' }))
  expect(s).toMatchObject({ evento: 'e1', fixo: '19:00', dur: 150, atividade: { tipo: 'evento', titulo: 'Festival Fictício', endereco: 'Madison Square Garden' },
    reserva: { status: 'pendente', necessidade: 'obrigatoria' } })
  const t = atividadeDoEvento(EV())
  expect(t.dur).toBe(90)
  expect('fixo' in t || 'reserva' in t).toBe(false)
})

const rodar = (days, eventos) => alertasDaViagem(days, days.map(x => dayStats(x, byId)), byId, null, '2026-12-11', undefined, eventos)
const deEvento = l => l.filter(a => a.regra.startsWith('evento')).map(a => [a.regra, a.nivel, a.titulo])

test('alertas dos eventos no roteiro', () => {
  const eventos = [EV(), EV({ uid: 'e2', status: 'cancelado' }), EV({ uid: 'e3', status: 'confirmado', inicio: '2027-05-20', fim: undefined })]
  const ativ = uid => ({ ...atividadeDoEvento(eventos.find(e => e.uid === uid)), uid: 's-' + uid })
  const [a] = rodar([dia('17/05 seg', [ativ('e1'), ativ('e2'), ativ('e3')])], eventos)
  expect(deEvento(a)).toEqual([
    ['evento-cancelado', 'atencao', 'Evento cancelado'],
    ['evento-previsao', 'verificar', 'Evento sem confirmação'],
    ['evento-data', 'verificar', 'Evento fora das datas'],
  ])
})

test('evento de impacto alto no período alerta o dia (uma vez por evento)', () => {
  const eventos = [EV({ lotacao: 'alto' }), EV({ uid: 'e2', mobilidade: 'medio' }), EV({ uid: 'e3', mobilidade: 'alto', status: 'cancelado' })]
  const [a, b] = rodar([dia('17/05 seg', [loc('s1', 'NYC-01-02')]), dia('17/05 seg', [], 'vazio')], eventos)
  const periodo = a.filter(x => x.regra === 'evento-periodo')
  expect(periodo).toHaveLength(1)
  expect(periodo[0]).toMatchObject({ nivel: 'verificar', titulo: 'Evento no período', chave: 'evento-periodo:d17:e1' })
  expect(periodo[0].motivo).toContain('Festival Fictício (previsão)')
  expect(periodo[0].motivo).toContain('lotação alta')
  expect(b).toEqual([])
})

test('plano: eventos normalizados antes dos dias; stop.evento só se o evento existe', () => {
  const ativ = (uid, evento) => ({ uid, atividade: { tipo: 'evento', titulo: 'X', onde: 'aqui' }, dur: 90, note: '', mode: 'auto', evento })
  const p = normalizarPlano({ eventos: [EV()], days: [dia('17/05 seg', [ativ('a1', 'e1'), ativ('a2', 'sumiu')])] }, byId)
  expect(p.eventos).toHaveLength(1)
  expect(p.days[0].stops[0].evento).toBe('e1')
  expect('evento' in p.days[0].stops[1]).toBe(false)
  expect('eventos' in normalizarPlano({ days: [], eventos: [{}] }, byId)).toBe(false)
})

test('importar sem os eventos marca a perda', () => {
  expect(compararPlanos({ days: [], eventos: [EV()] }, { days: [] }).find(l => l.campo === 'eventos')).toMatchObject({ rotulo: 'Eventos', atual: 1, arquivo: 0, perde: true })
})

test('texto do impacto (lotação no feminino)', () => {
  expect(textoImpacto(EV({ lotacao: 'alto', mobilidade: 'medio' }))).toBe('lotação alta · impacto médio na mobilidade')
  expect(textoImpacto(EV())).toBe('')
})

// ---------- correções da revisão ----------
test('duração do evento (passando da meia-noite) e horário de fim só com horário', () => {
  expect(duracaoDoEvento(EV({ horario: '19:00', horarioFim: '21:30' }))).toBe(150)
  expect(duracaoDoEvento(EV({ horario: '22:00', horarioFim: '01:00' }))).toBe(180)
  expect(duracaoDoEvento(EV({ horario: '19:00' }))).toBe(0)
  expect(normalizarEventos([EV({ horarioFim: '22:00' })])[0]).not.toHaveProperty('horarioFim')
})

test('posição por horário: antes da primeira parada que começa (ou tem fixo) depois', () => {
  const d = dia('17/05 seg', [loc('s1', 'NYC-01-02'), loc('s2', 'NYC-01-04'), { ...loc('s3', 'NYC-01-05'), fixo: '15:00' }])
  const st = dayStats(d, byId)
  const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  expect(posicaoPorHorario(d, st, '08:00')).toBe(0)
  expect(posicaoPorHorario(d, st, hhmm(st.inicios[0] + 1))).toBe(1) // depois do início da 1ª, antes da 2ª
  expect(posicaoPorHorario(d, st, '14:00')).toBe(2) // antes do fixo das 15:00
  expect(posicaoPorHorario(d, st, '20:00')).toBe(3)
  expect(posicaoPorHorario(d, st, undefined)).toBe(3)
})

test('editar o evento leva título, local, horário e duração à atividade (o que não foi mudado à mão)', () => {
  const antigo = EV({ horario: '19:00', horarioFim: '21:00', local: 'Arena A' })
  const novo = { ...antigo, nome: 'Festival Fictício II', horario: '20:00', horarioFim: '22:30', local: 'Arena B', status: 'confirmado' }
  const s = atividadeDoEvento(antigo)
  sincronizarComEvento(s, antigo, novo)
  expect(s).toMatchObject({ fixo: '20:00', dur: 150, atividade: { titulo: 'Festival Fictício II', endereco: 'Arena B' } })
  // mudado à mão: fica; horário travado pela reserva: fica
  const m = atividadeDoEvento(antigo); m.atividade.titulo = 'Meu título'; m.dur = 60
  sincronizarComEvento(m, antigo, novo, true)
  expect(m).toMatchObject({ fixo: '19:00', dur: 60, atividade: { titulo: 'Meu título' } })
})

test('alerta quando o horário fixo da atividade difere do horário do evento', () => {
  const ev = EV({ horario: '19:00', status: 'confirmado', inicio: '2027-05-17' })
  const s = { ...atividadeDoEvento(ev), uid: 'a1', fixo: '18:00' }
  const [a] = rodar([dia('17/05 seg', [s])], [ev])
  expect(deEvento(a)).toEqual([['evento-horario', 'verificar', 'Horário diferente do evento']])
  expect(a.find(x => x.regra === 'evento-horario').motivo).toContain('às 19:00')
})

test('marca do evento para a impressão', () => {
  expect(marcaDoEvento(EV())).toBe('evento previsto (edições anteriores)')
  expect(marcaDoEvento(EV({ status: 'cancelado' }))).toBe('evento cancelado')
  expect(marcaDoEvento(EV({ status: 'confirmado' }))).toBe('')
})

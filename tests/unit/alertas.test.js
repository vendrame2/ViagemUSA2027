import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import referencia from '../fixtures/proposta-referencia.json'
import { dayStats } from '../../src/lib/calculos.js'
import { NIVEIS, alertasDaViagem } from '../../src/lib/alertas.js'

const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const HOJE = '2026-12-11'
const env = v => ({ valor: v, status: 'estimado', fonte: 'x' })
const loc = (id, dur = 30, extra = {}) => ({ uid: 'u-' + id + '-' + dur, id, dur, note: '', mode: 'auto', ...extra })
const at = (tipo, dur) => ({ uid: 'a-' + tipo + dur, atividade: { tipo, titulo: tipo, onde: 'aqui' }, dur, note: '', mode: 'auto' })
const dia = (stops, extra = {}) => ({ uid: 'd' + Math.random().toString(36).slice(2, 7), date: '17/05 seg', title: '', start: '09:00', back: true, note: '', stops, ...extra })
// alertas de cada dia de uma viagem
const rodar = (days, det = null, hoje = HOJE) => alertasDaViagem(days, days.map(d => dayStats(d, byId)), byId, det, hoje)
const regras = lista => lista.map(a => a.regra)
const d17 = () => ({ ...structuredClone(referencia.days[1]), uid: 'd17' }) // 17/05 seg: Rockefeller, St. Patrick's, FAO, Top of the Rock

test('níveis em ordem de gravidade', () => {
  expect(NIVEIS.map(n => [n.k, n.rotulo])).toEqual([['conflito', 'Conflito'], ['atencao', 'Atenção'], ['verificar', 'Verificar']])
})

test('dia vazio sem alertas', () => {
  expect(rodar([dia([])])).toEqual([[]])
})

test('atraso no horário fixo', () => {
  const d = d17(); d.stops[1].fixo = '10:00' // chega 10:08
  const [a] = rodar([d])[0].filter(x => x.regra === 'fixo')
  expect(a).toMatchObject({ nivel: 'conflito', titulo: 'Conflito de horário', fonte: 'roteiro', stopUid: d.stops[1].uid, chave: `fixo:d17:${d.stops[1].uid}` })
  expect(a.motivo).toContain("St. Patrick")
  expect(a.motivo).toContain('8 min')
  expect(regras(rodar([d17()])[0])).not.toContain('fixo')
})

test('fechado no dia e fora do horário (só com horários por dia da semana)', () => {
  const det = semana => ({ 'NYC-01-02': { horarios: env({ resumo: 'x', semana }) } })
  expect(rodar([d17()], det({ seg: [] }))[0].find(a => a.regra === 'fechado')).toMatchObject({ nivel: 'conflito', titulo: 'Fechado neste dia', fonte: 'detalhes turísticos' })
  expect(rodar([d17()], det({ seg: ['10:00-18:00'] }))[0].find(a => a.regra === 'fechado')).toMatchObject({ titulo: 'Fora do horário de funcionamento' })
  expect(regras(rodar([d17()], det({ seg: ['08:00-20:00'] }))[0])).not.toContain('fechado')
  expect(regras(rodar([d17()], det({ ter: [] }))[0])).not.toContain('fechado') // segunda desconhecida
})

test('reserva obrigatória', () => {
  const a = rodar([d17()], { 'NYC-01-04': { reserva: env({ tipo: 'obrigatoria' }) } })[0].find(x => x.regra === 'reserva')
  expect(a).toMatchObject({ nivel: 'atencao', titulo: 'Atenção à reserva', fonte: 'detalhes turísticos' })
  expect(a.motivo).toContain("St. Patrick")
  expect(regras(rodar([d17()], { 'NYC-01-04': { reserva: env({ tipo: 'recomendada' }) } })[0])).not.toContain('reserva')
})

test('muita caminhada', () => {
  const longe = dia(['NYC-01-01', 'NYC-07-01', 'NYC-05-03', 'NYC-09-01'].map(id => loc(id, 30, { mode: 'walk' })))
  expect(dayStats(longe, byId).walkKm).toBeGreaterThan(8)
  expect(rodar([longe])[0].find(a => a.regra === 'caminhada')).toMatchObject({ nivel: 'atencao', titulo: 'Muita caminhada' })
  expect(regras(rodar([d17()])[0])).not.toContain('caminhada')
})

const pesado = () => dia(['NYC-03-05', 'NYC-09-01', 'NYC-12-10'].map(id => loc(id, 180)))

test('esforço elevado e fadiga acumulada', () => {
  const [um, dois] = rodar([pesado(), { ...pesado(), date: '18/05 ter' }])
  expect(um.find(a => a.regra === 'esforco')).toMatchObject({ nivel: 'atencao', titulo: 'Esforço físico elevado' })
  expect(regras(um)).not.toContain('fadiga')
  expect(dois.find(a => a.regra === 'fadiga')).toMatchObject({ nivel: 'atencao', titulo: 'Fadiga acumulada' })
  expect(regras(rodar([pesado(), d17()])[1])).not.toContain('fadiga')
})

test('programar refeição', () => {
  const longo = dia([loc('NYC-01-02', 200), loc('NYC-01-04', 120), loc('NYC-01-05', 60)])
  expect(dayStats(longo, byId).totalMin).toBeGreaterThan(300)
  expect(rodar([longo])[0].find(a => a.regra === 'refeicao')).toMatchObject({ nivel: 'atencao', titulo: 'Programar refeição' })
  const comAlmoco = dia([loc('NYC-01-02', 200), at('almoco', 60), loc('NYC-01-04', 120), loc('NYC-01-05', 60)])
  expect(regras(rodar([comAlmoco])[0])).not.toContain('refeicao')
  expect(regras(rodar([d17()])[0])).not.toContain('refeicao') // dia curto
})

test('programar pausa', () => {
  const corrido = dia([loc('NYC-01-02', 120), loc('NYC-01-04', 60), loc('NYC-01-05', 60)])
  const a = rodar([corrido])[0].find(x => x.regra === 'pausa')
  expect(a).toMatchObject({ nivel: 'atencao', titulo: 'Programar pausa' })
  expect(a.motivo).toMatch(/entre \d\d:\d\d e \d\d:\d\d/)
  const comPausa = dia([loc('NYC-01-02', 120), at('descanso', 30), loc('NYC-01-04', 60), loc('NYC-01-05', 60)])
  expect(regras(rodar([comPausa])[0])).not.toContain('pausa')
})

test('rever sequência (trecho longo)', () => {
  const d = dia([loc('NYC-01-01'), loc('NYC-12-10')])
  const st = dayStats(d, byId)
  expect(st.legs[1].min).toBeGreaterThanOrEqual(40)
  const a = rodar([d])[0].find(x => x.regra === 'sequencia')
  expect(a).toMatchObject({ nivel: 'verificar', titulo: 'Rever sequência', stopUid: d.stops[1].uid })
  expect(a.motivo).toContain('Times Square')
  expect(regras(rodar([d17()])[0])).not.toContain('sequencia')
})

test('muitas atrações', () => {
  const ids = catalogo.items.filter(i => i.region === catalogo.items[0].region).slice(0, 9).map(i => i.id)
  expect(rodar([dia(ids.map(id => loc(id, 15)))])[0].find(a => a.regra === 'muitas')).toMatchObject({ nivel: 'verificar', titulo: 'Muitas atrações' })
  expect(regras(rodar([dia(ids.slice(0, 8).map(id => loc(id, 15)))])[0])).not.toContain('muitas')
})

test('duplicação no dia e em dia anterior', () => {
  const d = dia([loc('NYC-01-02', 30), loc('NYC-01-04'), { ...loc('NYC-01-02', 31) }])
  const dup = rodar([d])[0].filter(a => a.regra === 'duplicado')
  expect(dup).toHaveLength(1)
  expect(dup[0]).toMatchObject({ nivel: 'verificar', titulo: 'Verificar duplicação', stopUid: d.stops[2].uid })
  const [a, b] = rodar([dia([loc('NYC-01-02')]), dia([loc('NYC-01-02', 31)], { date: '18/05 ter' })])
  expect(regras(a)).not.toContain('duplicado')
  expect(b.find(x => x.regra === 'duplicado').motivo).toContain('17/05')
})

test('restrição de idade/altura', () => {
  const d = dia([loc('NYC-01-11')])
  const a = rodar([d], { 'NYC-01-11': { restricoes: env({ texto: 'Recomendado a partir de 6 anos.' }) } })[0].find(x => x.regra === 'restricao')
  expect(a).toMatchObject({ nivel: 'verificar', titulo: 'Restrição de idade ou altura' })
  expect(a.motivo).toContain('Recomendado a partir de 6 anos.')
})

test('informações antigas', () => {
  const d = dia([loc('NYC-01-02')])
  expect(rodar([d], { 'NYC-01-02': { verificado_em: '2026-01-01' } })[0].find(a => a.regra === 'antigo')).toMatchObject({ nivel: 'verificar', titulo: 'Informações antigas' })
  expect(regras(rodar([d], { 'NYC-01-02': { verificado_em: '2026-12-10' } })[0])).not.toContain('antigo')
})

test('sem detalhes só regras do roteiro', () => {
  const d = d17(); d.stops[1].fixo = '10:00'
  const r = regras(rodar([d], null)[0])
  expect(r).toContain('fixo')
  for (const deDetalhes of ['fechado', 'reserva', 'restricao', 'antigo']) expect(r).not.toContain(deDetalhes)
})

test('ordem por gravidade', () => {
  const d = dia([loc('NYC-01-01'), loc('NYC-12-10', 30, { fixo: '09:00' })]) // atraso (conflito) + trecho longo (verificar)
  const lista = rodar([d], { 'NYC-01-01': { reserva: env({ tipo: 'obrigatoria' }) } })[0]
  const ordem = lista.map(a => NIVEIS.findIndex(n => n.k === a.nivel))
  expect(ordem).toEqual([...ordem].sort((x, y) => x - y))
})

// ---------- correções da revisão ----------
test('local repetido gera os alertas do local uma vez', () => {
  const d = dia([loc('NYC-01-11', 60), loc('NYC-01-04'), loc('NYC-01-11', 61)])
  const det = { 'NYC-01-11': { restricoes: env({ texto: 'A partir de 6 anos.' }), reserva: env({ tipo: 'obrigatoria' }), verificado_em: '2026-01-01' } }
  const r = regras(rodar([d], det)[0])
  for (const regra of ['restricao', 'reserva', 'antigo']) expect(r.filter(x => x === regra), regra).toHaveLength(1)
})

test('repetição em seguida (âncora) não é duplicação', () => {
  expect(regras(rodar([dia([loc('NYC-01-01', 30), loc('NYC-01-01', 31)])])[0])).not.toContain('duplicado')
  expect(regras(rodar([dia([loc('NYC-01-01', 30), loc('NYC-01-02'), loc('NYC-01-01', 31)])])[0]).filter(x => x === 'duplicado')).toHaveLength(1)
})

test('muitas atrações conta locais diferentes', () => {
  const ids = catalogo.items.filter(i => i.region === catalogo.items[0].region).slice(0, 8).map(i => i.id)
  const stops = [...ids.map(id => loc(id, 15)), loc(ids[7], 16)] // 9 paradas, 8 locais
  expect(regras(rodar([dia(stops)])[0])).not.toContain('muitas')
})

test('cópia do dia (mesma data) não vira duplicação nem fadiga', () => {
  const a = pesado(), copia = { ...pesado(), stops: pesado().stops.map((s, k) => ({ ...s, uid: 'c' + k })) }
  const r = rodar([a, copia])[1]
  expect(regras(r)).not.toContain('duplicado')
  expect(regras(r)).not.toContain('fadiga')
  const seguinte = { ...pesado(), date: '18/05 ter', stops: [loc('NYC-12-10', 180), loc('NYC-09-01', 180), loc('NYC-03-05', 180)] }
  expect(rodar([a, copia, seguinte])[2].find(x => x.regra === 'fadiga').motivo).toContain('17/05')
})

test('refeição: texto do que o roteiro tem e local de gastronomia conta', () => {
  const longo = dia([loc('NYC-01-02', 200), loc('NYC-01-04', 120), loc('NYC-01-05', 60)])
  expect(rodar([longo])[0].find(a => a.regra === 'refeicao').motivo).toMatch(/^Nenhuma refeição no roteiro entre \d\d:\d\d e \d\d:\d\d/)
  expect(rodar([longo])[0].find(a => a.regra === 'pausa').motivo).toMatch(/^Nenhuma pausa no roteiro entre/)
  const det = { 'NYC-01-04': { categoria: 'gastronomia' } }
  expect(regras(rodar([longo], det)[0])).not.toContain('refeicao')
})

test('textos: "do hotel" e dia sem data', () => {
  const d = dia([at('cafe', 30), loc('NYC-12-10')])
  expect(rodar([d])[0].find(a => a.regra === 'sequencia').motivo).toContain('do hotel')
  const [, b] = rodar([dia([loc('NYC-01-02')], { date: '' }), dia([loc('NYC-01-02', 31)], { date: '18/05 ter' })])
  expect(b.find(a => a.regra === 'duplicado').motivo).toContain('outro dia')
})

// ---------- restrição comparada com o perfil do grupo (#10) ----------
const restr = valorR => ({ 'NYC-01-11': { restricoes: env(valorR) } })
const comGrupo = (days, det, grupo) => alertasDaViagem(days, days.map(d => dayStats(d, byId)), byId, det, HOJE, grupo)
const pessoa = (faixa, extra = {}) => ({ uid: 'g' + Math.random().toString(36).slice(2, 7), faixa, ...extra })

test('restrição com o grupo: abaixo da idade mínima é atenção', () => {
  const grupo = { pessoas: [pessoa('adulto', { idade: 40 }), pessoa('crianca', { idade: 5 })] }
  const a = comGrupo([dia([loc('NYC-01-11')])], restr({ idade_minima: 6 }), grupo)[0].find(x => x.regra === 'restricao')
  expect(a).toMatchObject({ nivel: 'atencao', titulo: 'Restrição de idade ou altura' })
  expect(a.motivo).toContain('Pessoa 2 (5 anos) abaixo da idade mínima de 6 anos')
})

test('restrição com o grupo: todos atendem, sem alerta', () => {
  const grupo = { pessoas: [pessoa('adulto', { idade: 40 }), pessoa('crianca', { idade: 8 })] }
  expect(regras(comGrupo([dia([loc('NYC-01-11')])], restr({ idade_minima: 6 }), grupo)[0])).not.toContain('restricao')
})

test('restrição com o grupo: alguém sem idade continua verificar', () => {
  const grupo = { pessoas: [pessoa('adulto', { idade: 40 }), pessoa('crianca')] }
  const a = comGrupo([dia([loc('NYC-01-11')])], restr({ idade_minima: 6 }), grupo)[0].find(x => x.regra === 'restricao')
  expect(a.nivel).toBe('verificar')
  expect(a.motivo).toContain('1 pessoa sem idade')
})

test('restrição com o grupo: altura mínima', () => {
  const grupo = { pessoas: [pessoa('crianca', { idade: 9, alturaCm: 95 })] }
  const a = comGrupo([dia([loc('NYC-01-11')])], restr({ altura_minima_cm: 102 }), grupo)[0].find(x => x.regra === 'restricao')
  expect(a).toMatchObject({ nivel: 'atencao' })
  expect(a.motivo).toContain('Pessoa 1 (95 cm) abaixo da altura mínima de 102 cm')
})

test('sem grupo: verificar como antes', () => {
  const a = comGrupo([dia([loc('NYC-01-11')])], restr({ idade_minima: 6, texto: 'Com acompanhante.' }), undefined)[0].find(x => x.regra === 'restricao')
  expect(a.nivel).toBe('verificar')
  expect(a.motivo).toContain('idade mínima de 6 anos')
})

test('chave do alerta de restrição muda quando vira atenção (dispensa do verificar não esconde)', () => {
  const d = dia([loc('NYC-01-11')])
  const verificar = comGrupo([d], restr({ idade_minima: 6 }), { pessoas: [pessoa('crianca')] })[0].find(x => x.regra === 'restricao')
  const atencao = comGrupo([d], restr({ idade_minima: 6 }), { pessoas: [pessoa('crianca', { idade: 5 })] })[0].find(x => x.regra === 'restricao')
  expect(verificar.nivel).toBe('verificar')
  expect(atencao.nivel).toBe('atencao')
  expect(atencao.chave).not.toBe(verificar.chave)
})

test('restrição: plural de idade (1 ano, menos de 1 ano)', () => {
  const d = dia([loc('NYC-01-11')])
  const um = comGrupo([d], restr({ idade_minima: 6 }), { pessoas: [pessoa('crianca', { idade: 1 }), pessoa('crianca', { idade: 0 })] })[0].find(x => x.regra === 'restricao')
  expect(um.motivo).toContain('Pessoa 1 (1 ano)')
  expect(um.motivo).toContain('Pessoa 2 (menos de 1 ano)')
})

// ---------- rodada 4 ----------
test('local que exige reserva repetido no dia: o alerta vale se alguma ocorrência está sem reserva (aponta para ela)', () => {
  const a = loc('NYC-01-11', 60, { reserva: { status: 'confirmada' } })
  const b = loc('NYC-01-11', 61)
  const d = dia([a, loc('NYC-01-04'), b])
  const det = { 'NYC-01-11': { reserva: env({ tipo: 'obrigatoria' }) } }
  const r = rodar([d], det)[0].filter(x => x.regra === 'reserva')
  expect(r).toHaveLength(1)
  expect(r[0].stopUid).toBe(b.uid)
  const ambas = dia([loc('NYC-01-11', 60, { reserva: { status: 'confirmada' } }), loc('NYC-01-04'), loc('NYC-01-11', 61, { reserva: { status: 'confirmada' } })])
  expect(rodar([ambas], det)[0].filter(x => x.regra === 'reserva')).toHaveLength(0)
})

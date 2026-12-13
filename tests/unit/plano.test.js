import { test, expect } from 'vitest'
import fixture from '../fixtures/plano-exemplo.json'
import catalogo from '../../src/data/locais.json'
import { normalizarPlano, ehProposta, copiaDoDia } from '../../src/lib/plano.js'
import referencia from '../fixtures/proposta-referencia.json'

const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))

test('preserva uids de dias e paradas', () => {
  const p = normalizarPlano(structuredClone(fixture), byId)
  expect(p.days.map(d => d.uid)).toEqual(fixture.days.map(d => d.uid))
  expect(p.days[1].stops.map(s => s.uid)).toEqual(fixture.days[1].stops.map(s => s.uid))
})

test('gera uid só para ausente ou repetido', () => {
  const f = structuredClone(fixture)
  delete f.days[0].stops[0].uid
  f.days[0].stops[2].uid = f.days[0].stops[1].uid
  const p = normalizarPlano(f, byId)
  const uids = p.days.flatMap(d => [d.uid, ...d.stops.map(s => s.uid)])
  expect(new Set(uids).size).toBe(uids.length)
  expect(p.days[0].stops[1].uid).toBe(f.days[0].stops[1].uid) // o primeiro mantém
})

test('covers ausente vira {} e covers de id desconhecido some', () => {
  expect(normalizarPlano(structuredClone(fixture), byId).covers).toEqual({})
  const p = normalizarPlano({
    ...structuredClone(fixture),
    covers: { 'NYC-01-01': { thumb: 'a', big: 'b', page: 'c' }, XYZ: { thumb: 'x', big: 'x', page: 'x' } },
  }, byId)
  expect(Object.keys(p.covers)).toEqual(['NYC-01-01'])
})

test('descarta paradas de ids fora do catálogo e preenche padrões', () => {
  const p = normalizarPlano({ days: [{ date: '16/05 dom', stops: [{ id: 'NAO-EXISTE' }, { id: 'NYC-01-01' }] }] }, byId)
  expect(p.version).toBe(1)
  expect(p.days[0]).toMatchObject({ title: '', start: '09:00', back: true, note: '' })
  expect(p.days[0].stops).toHaveLength(1)
  expect(p.days[0].stops[0]).toMatchObject({ id: 'NYC-01-01', dur: 45, note: '', mode: 'auto' })
})

test('curadoria ausente vira {} e a presente é normalizada', () => {
  expect(normalizarPlano(structuredClone(fixture), byId).curadoria).toEqual({})
  const p = normalizarPlano({ ...structuredClone(fixture), curadoria: { 'NYC-01-01': { c: 'quero' }, 'NYC-99-99': { c: 'quero' } } }, byId)
  expect(p.curadoria).toEqual({ 'NYC-01-01': { c: 'quero' } })
})

// ---------- atividades e horário fixo ----------
const dia = stops => ({ days: [{ uid: 'd1', date: '17/05 seg', stops }] })
const almoco = extra => ({ uid: 'a1', atividade: { tipo: 'almoco', titulo: 'Almoço no deli', onde: 'aqui' }, dur: 50, note: '', mode: 'auto', ...extra })

test('mantém atividade válida e descarta tipo desconhecido', () => {
  const p = normalizarPlano(dia([almoco(), { uid: 'a2', atividade: { tipo: 'xyz', titulo: 'X', onde: 'aqui' } }, { uid: 'l1', id: 'NYC-01-01' }]), byId)
  expect(p.days[0].stops.map(s => s.uid)).toEqual(['a1', 'l1'])
  expect(p.days[0].stops[0]).toEqual(almoco())
})

test('título inválido vira o rótulo do tipo e onde inválido vira o padrão', () => {
  const p = normalizarPlano(dia([almoco({ atividade: { tipo: 'almoco', titulo: 'x'.repeat(61), onde: 'praia' } })]), byId)
  expect(p.days[0].stops[0].atividade).toEqual({ tipo: 'almoco', titulo: 'Almoço', onde: 'aqui' })
})

test('id do catálogo vence: atividade some da parada', () => {
  const p = normalizarPlano(dia([{ uid: 'l1', id: 'NYC-01-01', atividade: { tipo: 'almoco', titulo: 'A', onde: 'aqui' } }]), byId)
  expect(p.days[0].stops[0].id).toBe('NYC-01-01')
  expect('atividade' in p.days[0].stops[0]).toBe(false)
})

test('id desconhecido com atividade válida vira atividade sem id', () => {
  const p = normalizarPlano(dia([almoco({ id: 'NAO-EXISTE' })]), byId)
  expect(p.days[0].stops).toHaveLength(1)
  expect('id' in p.days[0].stops[0]).toBe(false)
})

test('atividade sem dur recebe a do tipo', () => {
  const s = almoco(); delete s.dur
  expect(normalizarPlano(dia([s]), byId).days[0].stops[0].dur).toBe(60)
})

test('fixo inválido some e válido fica, em local e atividade', () => {
  const p = normalizarPlano(dia([
    { uid: 'l1', id: 'NYC-01-01', fixo: '25:99' }, { uid: 'l2', id: 'NYC-01-02', fixo: '10:30' },
    almoco({ fixo: '9:00' }), almoco({ uid: 'a2', fixo: '13:00' }),
  ]), byId)
  const [l1, l2, a1, a2] = p.days[0].stops
  expect('fixo' in l1).toBe(false)
  expect(l2.fixo).toBe('10:30')
  expect('fixo' in a1).toBe(false)
  expect(a2.fixo).toBe('13:00')
})

test('fixo ou título de atividade tiram o plano da proposta', () => {
  const base = structuredClone(referencia)
  expect(ehProposta(structuredClone(base), base)).toBe(true)
  const comFixo = structuredClone(base)
  comFixo.days[1].stops[0].fixo = '10:00'
  expect(ehProposta(comFixo, base)).toBe(false)
  const comAtividade = structuredClone(base)
  comAtividade.days[0].stops.push(almoco())
  const outroTitulo = structuredClone(comAtividade)
  outroTitulo.days[0].stops.at(-1).atividade.titulo = 'Outro'
  expect(ehProposta(outroTitulo, comAtividade)).toBe(false)
})

test('normalização usa a área do destino do dia', () => {
  const p = normalizarPlano(dia([almoco({ atividade: { tipo: 'almoco', titulo: 'A', onde: 'local', pos: { lat: 28.5383, lng: -81.3792 } } })]), byId)
  expect(p.days[0].stops[0].atividade.onde).toBe('aqui')
  expect('pos' in p.days[0].stops[0].atividade).toBe(false)
  const ok = normalizarPlano(dia([almoco({ atividade: { tipo: 'almoco', titulo: 'A', onde: 'local', pos: { lat: 40.72244, lng: -73.98733 } } })]), byId)
  expect(ok.days[0].stops[0].atividade).toMatchObject({ onde: 'local', pos: { lat: 40.72244, lng: -73.98733 } })
})

// ---------- prioridade da parada (#7) ----------
test('prioridade inválida some e válida fica', () => {
  const p = normalizarPlano(dia([
    { uid: 'l1', id: 'NYC-01-01', prioridade: 'alta' }, { uid: 'l2', id: 'NYC-01-02', prioridade: 3 }, { uid: 'l3', id: 'NYC-01-03', prioridade: '' },
    { uid: 'l4', id: 'NYC-01-04', prioridade: 'opcional' }, almoco({ prioridade: 'opcional' }),
  ]), byId)
  expect(p.days[0].stops.map(s => s.prioridade)).toEqual([undefined, undefined, undefined, 'opcional', 'opcional'])
  expect(p.days[0].stops.slice(0, 3).every(s => !('prioridade' in s))).toBe(true)
})

test('prioridade tira o plano da proposta', () => {
  const base = structuredClone(referencia)
  const comPrioridade = structuredClone(base)
  comPrioridade.days[1].stops[0].prioridade = 'essencial'
  expect(ehProposta(structuredClone(base), base)).toBe(true) // controle: sem a prioridade, ainda é a proposta
  expect(ehProposta(comPrioridade, base)).toBe(false)
})

// ---------- folga entre atividades (#7) ----------
test('folga válida fica, inválida some', () => {
  const comFolga = folga => normalizarPlano({ days: [{ uid: 'd1', date: '17/05 seg', folga, stops: [] }] }, byId).days[0]
  expect(comFolga(10).folga).toBe(10)
  expect(comFolga(0).folga).toBe(0)
  for (const v of ['x', -5, 500, 2.5, undefined]) expect('folga' in comFolga(v), String(v)).toBe(false)
  const base = structuredClone(referencia)
  const outra = structuredClone(base)
  outra.days[1].folga = 10
  expect(ehProposta(outra, base)).toBe(false)
})

// ---------- duplicar dia (#7) ----------
const diaCheio = () => ({
  ...structuredClone(referencia.days[1]), folga: 10,
  stops: [
    ...structuredClone(referencia.days[1].stops).map((s, i) => (i === 1 ? { ...s, fixo: '10:30', prioridade: 'opcional' } : s)),
    { uid: 'atx', atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'local', pos: { lat: 40.7536, lng: -73.9832 }, endereco: '205 E Houston St' }, dur: 60, note: '', mode: 'auto' },
  ],
})
const semUids = d => ({ ...d, uid: '', title: '', stops: d.stops.map(s => ({ ...s, uid: '' })) })

test('uids novos', () => {
  const d = diaCheio(), c = copiaDoDia(d)
  expect(c.uid).not.toBe(d.uid)
  const todos = [d.uid, ...d.stops.map(s => s.uid), c.uid, ...c.stops.map(s => s.uid)]
  expect(new Set(todos).size).toBe(todos.length)
})

test('cópia independente (profunda)', () => {
  const d = diaCheio(), antes = structuredClone(d), c = copiaDoDia(d)
  c.stops[0].dur = 999
  c.stops[1].fixo = '12:00'
  c.stops.at(-1).atividade.pos.lat = 40.8
  c.stops.splice(2, 1)
  expect(d).toEqual(antes)
})

test('título da cópia', () => {
  // a marca vem na frente: no cabeçalho estreito do PC o fim do tema fica cortado
  expect(copiaDoDia({ ...diaCheio(), title: 'Rockefeller e Top of the Rock' }).title).toBe('Cópia · Rockefeller e Top of the Rock')
  expect(copiaDoDia({ ...diaCheio(), title: '' }).title).toBe('Cópia')
})

test('copia o resto do dia', () => {
  const d = diaCheio()
  expect(semUids(copiaDoDia(d))).toEqual(semUids(d))
})

// ---------- plano B (#7) ----------
test('planoB normalizado no plano e só em local', () => {
  const p = normalizarPlano(dia([
    { uid: 'l1', id: 'NYC-01-02', planoB: { chuva: 'NYC-07-01', sol: 'x' } },
    { uid: 'l2', id: 'NYC-01-02', planoB: { chuva: 'NYC-01-02' } },
    almoco({ planoB: { chuva: 'NYC-07-01' } }),
  ]), byId)
  expect(p.days[0].stops[0].planoB).toEqual({ chuva: 'NYC-07-01' })
  expect('planoB' in p.days[0].stops[1]).toBe(false)
  expect('planoB' in p.days[0].stops[2]).toBe(false)
  const base = structuredClone(referencia), outro = structuredClone(base)
  outro.days[1].stops[0].planoB = { chuva: 'NYC-07-01' }
  expect(ehProposta(outro, base)).toBe(false)
})

test('limites do esforço no plano: válido fica, inválido some', () => {
  expect(normalizarPlano({ days: [], limitesEsforco: { leve: 4, moderado: 8 } }, byId).limitesEsforco).toEqual({ leve: 4, moderado: 8 })
  expect('limitesEsforco' in normalizarPlano({ days: [], limitesEsforco: { leve: 9, moderado: 3 } }, byId)).toBe(false)
})

test('alertas dispensados: só textos de dias/paradas existentes, sem repetidos, as 500 mais recentes', () => {
  const stops = Array.from({ length: 600 }, (_, i) => ({ uid: 's' + i, id: 'NYC-01-02', dur: 30 }))
  const dia = { uid: 'd', date: '17/05 seg', stops: stops.slice(0, 1) }
  const p = normalizarPlano({ days: [dia], alertasDispensados: ['fixo:d:s0', 'fixo:d:s0', 3, null, 'pausa:d:', 'fixo:outro:s0'] }, byId)
  expect(p.alertasDispensados).toEqual(['fixo:d:s0', 'pausa:d:'])
  expect('alertasDispensados' in normalizarPlano({ days: [], alertasDispensados: 'x' }, byId)).toBe(false)
  expect('alertasDispensados' in normalizarPlano({ days: [], alertasDispensados: ['fixo:d:s0'] }, byId)).toBe(false)
  const muitos = normalizarPlano({ days: [{ ...dia, stops }], alertasDispensados: stops.map(s => 'fixo:d:' + s.uid) }, byId).alertasDispensados
  expect(muitos).toHaveLength(500)
  expect(muitos[0]).toBe('fixo:d:s100')
})

test('grupo no plano: válido fica, vazio some', () => {
  expect(normalizarPlano({ days: [], grupo: { pessoas: [{ uid: 'a', faixa: 'adulto' }] } }, byId).grupo.pessoas).toHaveLength(1)
  expect('grupo' in normalizarPlano({ days: [], grupo: { pessoas: [] } }, byId)).toBe(false)
})

test('câmbio no plano: válido fica, inválido some', () => {
  expect(normalizarPlano({ days: [], cambio: { brlPorUsd: 5.4, data: '2026-12-11' } }, byId).cambio).toEqual({ brlPorUsd: 5.4, data: '2026-12-11' })
  expect('cambio' in normalizarPlano({ days: [], cambio: { brlPorUsd: 0 } }, byId)).toBe(false)
})

test('lançamentos de custos normalizados com as referências do plano', () => {
  const p = normalizarPlano({ days: [{ uid: 'd1', stops: [] }], grupo: { pessoas: [{ uid: 'p1', faixa: 'adulto' }] }, lancamentos: [
    { uid: 'l1', categoria: 'hospedagem', descricao: 'Hotel', valor: 900, moeda: 'USD', situacao: 'pago', dia: 'd1', participantes: ['p1', 'x'] },
    { uid: 'l2', categoria: 'nada', valor: 1, moeda: 'USD', situacao: 'pago' },
  ] }, byId)
  expect(p.lancamentos).toEqual([{ uid: 'l1', categoria: 'hospedagem', descricao: 'Hotel', valor: 900, moeda: 'USD', situacao: 'pago', dia: 'd1', participantes: ['p1'] }])
  expect('lancamentos' in normalizarPlano({ days: [], lancamentos: [{}] }, byId)).toBe(false)
})

// ---------- rodada 4 ----------
import { temDadosProprios } from '../../src/lib/plano.js'
test('temDadosProprios: avaliações, grupo, lançamentos ou eventos contam (o aviso de importar não aparece)', () => {
  expect(temDadosProprios({ days: [], curadoria: {} })).toBe(false)
  expect(temDadosProprios({ days: [] })).toBe(false)
  expect(temDadosProprios({ days: [], curadoria: { 'NYC-01-01': { c: 'quero' } } })).toBe(true)
  expect(temDadosProprios({ days: [], grupo: { pessoas: [{ uid: 'p', faixa: 'adulto' }] } })).toBe(true)
  expect(temDadosProprios({ days: [], lancamentos: [{ uid: 'l' }] })).toBe(true)
  expect(temDadosProprios({ days: [], eventos: [{ uid: 'e' }] })).toBe(true)
  expect(temDadosProprios({ days: [], grupo: { pessoas: [] }, lancamentos: [], eventos: [] })).toBe(false)
})
test('temDadosProprios: reservas, capas escolhidas, fotos escondidas e limites próprios também contam', () => {
  const dia = s => ({ days: [{ uid: 'd', stops: [{ uid: 's', id: 'NYC-01-01', ...s }] }] })
  expect(temDadosProprios(dia({ reserva: { status: 'confirmada' } }))).toBe(true)
  expect(temDadosProprios(dia({}))).toBe(false)
  expect(temDadosProprios({ days: [], covers: { 'NYC-01-01': { thumb: 'a', big: 'b' } } })).toBe(true)
  expect(temDadosProprios({ days: [], fotosOcultas: { 'NYC-01-01': ['x.jpg'] } })).toBe(true)
  expect(temDadosProprios({ days: [], limitesEsforco: { leve: 4, moderado: 8 } })).toBe(true)
})

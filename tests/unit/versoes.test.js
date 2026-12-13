import { test, expect } from 'vitest'
import { VERSOES_MAX, CHAVE_VERSOES, resumoPlano, compararPlanos, lerVersoes, salvarVersao, maisAntigo } from '../../src/lib/versoes.js'

// storage em memória; limite opcional de caracteres para simular "sem espaço"
const memoria = (limite = Infinity) => { const m = new Map(); return {
  getItem: k => (m.has(k) ? m.get(k) : null),
  setItem: (k, v) => { if (String(v).length > limite) throw new DOMException('cheio', 'QuotaExceededError'); m.set(k, String(v)) },
} }
const plano = (n = 1) => ({ version: 1, days: [{ uid: 'd', note: 'n', stops: Array.from({ length: n }, (_, i) => ({ uid: 's' + i, id: 'NYC-01-01', note: i ? '' : 'x' })) }], covers: { a: {} }, curadoria: { 'NYC-01-01': { c: 'quero', nota: 'y' }, 'NYC-01-02': { nota: 'z' } } })

test('resumoPlano conta dias, paradas, avaliações, notas e capas', () => {
  expect(resumoPlano(plano(3))).toEqual({ dias: 1, paradas: 3, avaliacoes: 1, notas: 4, capas: 1, pessoas: 0, lancamentos: 0, eventos: 0, reservas: 0, fotosOcultas: 0, limites: 0 })
  expect(resumoPlano({})).toEqual({ dias: 0, paradas: 0, avaliacoes: 0, notas: 0, capas: 0, pessoas: 0, lancamentos: 0, eventos: 0, reservas: 0, fotosOcultas: 0, limites: 0 })
})
test('compararPlanos marca perda de paradas, avaliações e notas', () => {
  const linhas = compararPlanos(plano(3), { version: 1, days: [] })
  expect(linhas.map(l => l.rotulo)).toEqual(['Dias', 'Paradas', 'Avaliações', 'Notas', 'Capas escolhidas', 'Grupo (pessoas)', 'Lançamentos de custos', 'Reservas', 'Eventos', 'Fotos escondidas', 'Limites do esforço próprios'])
  expect(linhas.filter(l => l.perde).map(l => l.campo)).toEqual(['paradas', 'avaliacoes', 'notas'])
})
test('salvarVersao põe a nova primeiro e guarda no máximo 10', () => {
  const s = memoria()
  for (let i = 0; i < 12; i++) expect(salvarVersao(s, { em: 'e' + i, motivo: 'm', plano: { ...plano(), exported: 'x' + i } })).toBe(true)
  const l = lerVersoes(s)
  expect(VERSOES_MAX).toBe(10)
  expect(l).toHaveLength(10)
  expect(l[0].em).toBe('e11')
})
test('salvarVersao descarta as mais antigas quando falta espaço e devolve false se nem a nova cabe', () => {
  const pv = i => ({ ...plano(), exported: 'x' + i }) // cópias diferentes, do mesmo tamanho (idênticas seguidas não são guardadas)
  const tamanhoUma = JSON.stringify([{ em: 'e0', motivo: 'm', plano: pv(0) }]).length
  const s = memoria(tamanhoUma * 2 + 5)
  salvarVersao(s, { em: 'e0', motivo: 'm', plano: pv(0) })
  salvarVersao(s, { em: 'e1', motivo: 'm', plano: pv(1) })
  expect(salvarVersao(s, { em: 'e2', motivo: 'm', plano: pv(2) })).toBe(true)
  expect(lerVersoes(s).map(v => v.em)).toEqual(['e2', 'e1'])
  const antes = s.getItem(CHAVE_VERSOES)
  expect(salvarVersao(s, { em: 'grande', motivo: 'm', plano: plano(500) })).toBe(false)
  expect(s.getItem(CHAVE_VERSOES)).toBe(antes)
})
test('lerVersoes tolera lixo', () => {
  const s = memoria()
  s.setItem(CHAVE_VERSOES, 'não é json'); expect(lerVersoes(s)).toEqual([])
  s.setItem(CHAVE_VERSOES, '{"a":1}'); expect(lerVersoes(s)).toEqual([])
  s.setItem(CHAVE_VERSOES, JSON.stringify([{ em: 'x' }, { em: 'y', motivo: 'm', plano: { days: [] } }]))
  expect(lerVersoes(s).map(v => v.em)).toEqual(['y'])
})
test('maisAntigo só com as duas datas válidas', () => {
  expect(maisAntigo('2026-12-01T10:00:00Z', '2026-12-09T12:00:00Z')).toBe(true)
  expect(maisAntigo('2026-12-10T10:00:00Z', '2026-12-09T12:00:00Z')).toBe(false)
  expect(maisAntigo(undefined, '2026-12-09T12:00:00Z')).toBe(false)
  expect(maisAntigo('2026-12-01T10:00:00Z', null)).toBe(false)
})

test('atividades contam em Paradas', () => {
  const p = { days: [{ uid: 'd', stops: [{ uid: 's0', id: 'NYC-01-01' }, { uid: 's1', atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'aqui' } }] }] }
  expect(resumoPlano(p).paradas).toBe(2)
})

test('importar arquivo sem o grupo marca a perda das pessoas', () => {
  const comGrupo = { ...plano(1), grupo: { pessoas: [{ uid: 'a', faixa: 'adulto' }, { uid: 'b', faixa: 'crianca' }] } }
  const linha = compararPlanos(comGrupo, plano(1)).find(l => l.campo === 'pessoas')
  expect(linha).toMatchObject({ atual: 2, arquivo: 0, perde: true })
})

test('importar arquivo sem os lançamentos marca a perda', () => {
  const lanc = { uid: 'l', categoria: 'outros', descricao: '', valor: 1, moeda: 'USD', situacao: 'pago' }
  const linha = compararPlanos({ ...plano(1), lancamentos: [lanc, { ...lanc, uid: 'm' }] }, plano(1)).find(l => l.campo === 'lancamentos')
  expect(linha).toMatchObject({ rotulo: 'Lançamentos de custos', atual: 2, arquivo: 0, perde: true })
})

test('salvarVersao não guarda uma cópia idêntica à mais recente (rodada 4)', () => {
  const s = memoria()
  expect(salvarVersao(s, { em: 'e1', motivo: 'antes de importar', plano: plano() })).toBe(true)
  expect(salvarVersao(s, { em: 'e2', motivo: 'antes de importar', plano: plano() })).toBe(true)
  expect(lerVersoes(s).map(v => v.em)).toEqual(['e1'])
  expect(salvarVersao(s, { em: 'e3', motivo: 'm', plano: { ...plano(), exported: 'outro' } })).toBe(true)
  expect(salvarVersao(s, { em: 'e4', motivo: 'm', plano: plano() })).toBe(true) // igual a uma mais antiga, não à mais recente
  expect(lerVersoes(s).map(v => v.em)).toEqual(['e4', 'e3', 'e1'])
})

// ---------- rodada 5 ----------
test('Versões e importação mostram os limites do esforço próprios (sumir é perda)', () => {
  const com = { ...plano(), limitesEsforco: { leve: 4, moderado: 8 } }
  expect(resumoPlano(com).limites).toBe(1)
  expect(resumoPlano(plano()).limites).toBe(0)
  const linha = compararPlanos(com, plano()).find(l => l.campo === 'limites')
  expect(linha).toMatchObject({ rotulo: 'Limites do esforço próprios', atual: 1, arquivo: 0, perde: true })
})

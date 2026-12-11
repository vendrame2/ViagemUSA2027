import { test, expect } from 'vitest'
import catalogo from '../../src/data/locais.json'
import { HOTEL } from '../../src/lib/constantes.js'
import {
  TIPOS_ATIVIDADE, TIPO, TITULO_MAX, ehAtividade, criarAtividade, normalizarAtividade,
  fixoValido, nomeDaParada, numerosDoDia, destinoDaParada,
} from '../../src/lib/atividades.js'

const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const local = id => ({ uid: 'l' + id, id, dur: 30, note: '', mode: 'auto' })
const ativ = (tipo, onde, titulo) => ({ uid: 'a' + tipo, atividade: { tipo, titulo: titulo ?? TIPO[tipo].rotulo, onde: onde ?? TIPO[tipo].onde }, dur: 30, note: '', mode: 'auto' })

test('tipos seguem a tabela da spec', () => {
  expect(TIPOS_ATIVIDADE.map(t => [t.k, t.rotulo, t.dur, t.onde])).toEqual([
    ['cafe', 'Café da manhã', 45, 'aqui'],
    ['almoco', 'Almoço', 60, 'aqui'],
    ['jantar', 'Jantar', 75, 'aqui'],
    ['lanche', 'Lanche', 20, 'aqui'],
    ['descanso', 'Descanso', 60, 'hotel'],
    ['livre', 'Tempo livre', 60, 'aqui'],
    ['hotel', 'Volta ao hotel', 15, 'hotel'],
    ['checkin', 'Check-in', 30, 'hotel'],
    ['checkout', 'Check-out', 30, 'hotel'],
    ['transfer', 'Transfer', 45, 'aqui'],
    ['aeroporto', 'Aeroporto', 120, 'aqui'],
    ['voo', 'Voo', 0, 'aqui'],
    ['encontro', 'Encontro', 30, 'aqui'],
    ['compras', 'Compras', 60, 'aqui'],
    ['evento', 'Evento', 90, 'aqui'],
  ])
  expect(TIPO.almoco.rotulo).toBe('Almoço')
  expect(TITULO_MAX).toBe(60)
})

test('criarAtividade usa os padrões do tipo', () => {
  const a = criarAtividade('descanso')
  expect(a).toMatchObject({ atividade: { tipo: 'descanso', titulo: 'Descanso', onde: 'hotel' }, dur: 60, note: '', mode: 'auto' })
  expect(typeof a.uid).toBe('string')
  expect('id' in a).toBe(false)
  expect(ehAtividade(a)).toBe(true)
  expect(criarAtividade('xyz')).toBeNull()
})

test('ehAtividade: só parada sem id e com atividade', () => {
  expect(ehAtividade(local('NYC-01-01'))).toBe(false)
  expect(ehAtividade({ ...local('NYC-01-01'), atividade: { tipo: 'almoco' } })).toBe(false)
  expect(ehAtividade(ativ('almoco'))).toBe(true)
  expect(ehAtividade(null)).toBe(false)
})

test('normalizarAtividade', () => {
  expect(normalizarAtividade({ tipo: 'almoco', titulo: '  Deli  ', onde: 'aqui' })).toEqual({ tipo: 'almoco', titulo: 'Deli', onde: 'aqui' })
  for (const titulo of ['', '   ', 'x'.repeat(61), 42, undefined]) {
    expect(normalizarAtividade({ tipo: 'almoco', titulo, onde: 'aqui' }).titulo).toBe('Almoço')
  }
  expect(normalizarAtividade({ tipo: 'almoco', titulo: 'x'.repeat(60), onde: 'aqui' }).titulo).toBe('x'.repeat(60))
  expect(normalizarAtividade({ tipo: 'almoco', titulo: 'A', onde: 'praia' }).onde).toBe('aqui')
  expect(normalizarAtividade({ tipo: 'checkin', titulo: 'A' }).onde).toBe('hotel')
  expect(normalizarAtividade({ tipo: 'xyz', titulo: 'A', onde: 'aqui' })).toBeNull()
  expect(normalizarAtividade(null)).toBeNull()
  expect(normalizarAtividade('almoco')).toBeNull()
})

test('fixoValido', () => {
  for (const v of ['00:00', '09:05', '23:59']) expect(fixoValido(v)).toBe(true)
  for (const v of ['9:00', '24:00', '12:60', '25:99', '', undefined, null, 930, '09:05:00']) expect(fixoValido(v)).toBe(false)
})

test('nome, números e destino', () => {
  const stops = [local('NYC-01-01'), ativ('almoco'), local('NYC-01-02')]
  expect(numerosDoDia(stops)).toEqual([1, null, 2])
  expect(numerosDoDia([])).toEqual([])
  expect(nomeDaParada(stops[0], byId)).toBe('Times Square')
  expect(nomeDaParada(stops[1], byId)).toBe('Almoço')
  expect(nomeDaParada({ uid: 'x', id: 'NAO-EXISTE' }, byId)).toBe('')
  expect(destinoDaParada(stops[1], byId)).toBeNull()
  expect(destinoDaParada(ativ('descanso'), byId)).toBe(HOTEL)
  expect(destinoDaParada(stops[2], byId)).toBe(byId['NYC-01-02'])
})

// ---------- posição e endereço (#6) ----------
import { ENDERECO_MAX, temPosicao } from '../../src/lib/atividades.js'
const K = { lat: 40.72244, lng: -73.98733 }
const ORLANDO = { lat: 28.5383, lng: -81.3792 }

test('onde local com pos válida fica', () => {
  expect(normalizarAtividade({ tipo: 'almoco', titulo: 'Almoço', onde: 'local', pos: { ...K } })).toEqual({ tipo: 'almoco', titulo: 'Almoço', onde: 'local', pos: K })
})

test('onde local sem pos volta ao padrão', () => {
  expect(normalizarAtividade({ tipo: 'almoco', titulo: 'A', onde: 'local' }).onde).toBe('aqui')
  expect(normalizarAtividade({ tipo: 'checkin', titulo: 'A', onde: 'local' }).onde).toBe('hotel')
})

test('pos fora da área some', () => {
  const a = normalizarAtividade({ tipo: 'almoco', titulo: 'A', onde: 'local', pos: ORLANDO })
  expect(a.onde).toBe('aqui')
  expect('pos' in a).toBe(false)
  expect('pos' in normalizarAtividade({ tipo: 'almoco', titulo: 'A', onde: 'aqui', pos: { lat: 'x', lng: 1 } })).toBe(false)
})

test('pos e endereço ficam com outro onde', () => {
  expect(normalizarAtividade({ tipo: 'almoco', titulo: 'A', onde: 'aqui', pos: K, endereco: '205 E Houston St' }))
    .toEqual({ tipo: 'almoco', titulo: 'A', onde: 'aqui', pos: K, endereco: '205 E Houston St' })
})

test('endereço aparado; vazio ou > 200 some', () => {
  expect(normalizarAtividade({ tipo: 'almoco', titulo: 'A', endereco: '  205 E Houston St  ' }).endereco).toBe('205 E Houston St')
  expect(ENDERECO_MAX).toBe(200)
  for (const endereco of ['   ', 'x'.repeat(201), 42]) expect('endereco' in normalizarAtividade({ tipo: 'almoco', titulo: 'A', endereco })).toBe(false)
  expect(normalizarAtividade({ tipo: 'almoco', titulo: 'A', endereco: 'x'.repeat(200) }).endereco).toHaveLength(200)
})

test('temPosicao', () => {
  expect(temPosicao({ uid: 'a', atividade: { tipo: 'almoco', titulo: 'A', onde: 'local', pos: K } })).toBe(true)
  expect(temPosicao({ uid: 'a', atividade: { tipo: 'almoco', titulo: 'A', onde: 'aqui', pos: K } })).toBe(false)
  expect(temPosicao({ uid: 'a', atividade: { tipo: 'almoco', titulo: 'A', onde: 'local' } })).toBe(false)
  expect(temPosicao({ uid: 'l', id: 'NYC-01-01' })).toBe(false)
})

test('destinoDaParada de atividade com posição', () => {
  expect(destinoDaParada({ uid: 'a', atividade: { tipo: 'almoco', titulo: 'Almoço', onde: 'local', pos: K } }, byId)).toEqual({ name: 'Almoço', lat: 40.72244, lng: -73.98733 })
})

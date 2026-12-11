import { test, expect } from 'vitest'
import { linkSeguro, seloStatus, textoSemana, subatracoesDe, precoTexto, ROTULOS } from '../../src/lib/detalhesFormato.js'

test('linkSeguro só aceita https', () => {
  expect(linkSeguro('https://www.amnh.org/visit')).toBe('https://www.amnh.org/visit')
  expect(linkSeguro('http://x.org')).toBeNull()
  expect(linkSeguro('javascript:alert(1)')).toBeNull()
  expect(linkSeguro(undefined)).toBeNull()
})

test('seloStatus: estimado com mês, curadoria, varia, não se aplica, confirmado', () => {
  expect(seloStatus({ status: 'estimado', referencia: '2026-12', fonte: 'x' })).toEqual({ texto: 'estimado · dez/2026', classe: 'selo-estimado' })
  expect(seloStatus({ status: 'estimado', fonte: 'curadoria' })).toEqual({ texto: 'sugestão', classe: 'selo-curadoria' })
  expect(seloStatus({ status: 'variavel', fonte: 'x' }).texto).toBe('varia')
  expect(seloStatus({ status: 'nao_se_aplica' }).texto).toBe('não se aplica')
  expect(seloStatus({ status: 'desconhecido' }).texto).toBe('não verificado')
  expect(seloStatus({ status: 'confirmado', fonte: 'x' })).toBeNull()
  expect(seloStatus(undefined)).toBeNull()
})

test('textoSemana em ordem, com fechado e vários intervalos', () => {
  expect(textoSemana({ seg: [] })).toEqual([{ dia: 'Seg', texto: 'fechado' }])
  expect(textoSemana({ dom: ['10:00-13:00', '14:00-18:00'], ter: ['09:00-24:00'] })).toEqual([
    { dia: 'Ter', texto: '09:00–24:00' },
    { dia: 'Dom', texto: '10:00–13:00, 14:00–18:00' },
  ])
  expect(textoSemana(undefined)).toEqual([])
})

test('subatracoesDe deduz as partes de um local', () => {
  const locais = { 'NYC-06-18': { relacao: { parte_de: 'NYC-06-16' } }, 'NYC-06-17': { relacao: { parte_de: 'NYC-06-16' } }, 'NYC-01-03': {} }
  expect(subatracoesDe('NYC-06-16', locais)).toEqual(['NYC-06-17', 'NYC-06-18'])
  expect(subatracoesDe('NYC-01-03', locais)).toEqual([])
})

test('precoTexto: tipos, faixas e idoso sem desconto informado', () => {
  expect(precoTexto({ tipo: 'gratuito', moeda: 'USD' })).toBe('Gratuito')
  const fixo = precoTexto({ tipo: 'fixo', moeda: 'USD', adulto: 30, crianca: 17, faixa_crianca: '3–12 anos' })
  expect(fixo).toContain('Adulto US$ 30')
  expect(fixo).toContain('Criança US$ 17 (3–12 anos)')
  expect(fixo).toContain('Idoso: sem desconto informado')
  expect(precoTexto({ tipo: 'dinamico', moeda: 'USD', adulto: 40 })).toContain('preço dinâmico')
  expect(precoTexto({ tipo: 'a_partir_de', moeda: 'USD', adulto: 5 })).toContain('a partir de')
  expect(precoTexto({ tipo: 'fixo', moeda: 'USD', adulto: 12.5, idoso: 0 })).toContain('Idoso grátis')
})

test('ROTULOS traduz os valores do contrato', () => {
  expect(ROTULOS.categoria.observatorio).toBe('Observatório')
  expect(ROTULOS.adequacao.atencao).toBe('atenção')
  expect(ROTULOS.reserva.obrigatoria).toBe('obrigatória')
  expect(ROTULOS.simParcialNao.parcial).toBe('parcial')
})

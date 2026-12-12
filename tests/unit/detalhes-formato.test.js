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

// ---------- #19: resumo do card da lista ----------
import { resumoDoCard } from '../../src/lib/detalhesFormato.js'
const env = (valor, status = 'estimado') => ({ valor, status, fonte: 'x', referencia: '2026-12' })
const textos = r => resumoDoCard(r).map(p => p.texto)
test('resumo do card: categoria · duração · preço · reserva', () => {
  const r = { categoria: 'observatorio', duracao_min: env({ minima: 60, recomendada: 90, maxima: 120 }), precos: env({ tipo: 'a_partir_de', moeda: 'USD', adulto: 42 }), reserva: env({ tipo: 'recomendada' }) }
  expect(textos(r)).toEqual(['Observatório', '1h30', 'a partir de US$ 42', 'reserva recomendada'])
})
test('resumo do card: grátis, preço fixo e dinâmico, duração curta e redonda', () => {
  expect(textos({ categoria: 'parque', duracao_min: env({ recomendada: 45 }), precos: env({ tipo: 'gratuito', moeda: 'USD' }) })).toEqual(['Parque', '45 min', 'grátis'])
  expect(textos({ categoria: 'museu', duracao_min: env({ recomendada: 120 }), precos: env({ tipo: 'fixo', moeda: 'USD', adulto: 30 }) })).toEqual(['Museu', '2h', 'US$ 30'])
  expect(textos({ categoria: 'observatorio', precos: env({ tipo: 'dinamico', moeda: 'USD', adulto: 40 }) })).toEqual(['Observatório', 'US$ 40 (varia)'])
  expect(textos({ categoria: 'museu', precos: env({ tipo: 'doacao_sugerida', moeda: 'USD', adulto: 30 }) })).toEqual(['Museu', 'doação sugerida'])
  expect(textos({ categoria: 'museu', precos: env({ tipo: 'fixo', moeda: 'USD', adulto: 0 }) })).toEqual(['Museu', 'grátis'])
})
test('resumo do card: reserva obrigatória em destaque; sem reserva não aparece', () => {
  expect(resumoDoCard({ categoria: 'teatro', reserva: env({ tipo: 'obrigatoria' }) })).toEqual([{ texto: 'Teatro', destaque: false }, { texto: 'reserva obrigatória', destaque: true }])
  expect(textos({ categoria: 'igreja', reserva: env({ tipo: 'nao_necessaria' }) })).toEqual(['Igreja'])
})
test('resumo do card: sem valor (desconhecido, não se aplica) ou sem preço de adulto, nada inventado', () => {
  expect(textos({ categoria: 'museu', precos: { status: 'desconhecido' }, duracao_min: { status: 'nao_se_aplica' }, reserva: { status: 'desconhecido' } })).toEqual(['Museu'])
  expect(textos({ categoria: 'museu', precos: env({ tipo: 'fixo', moeda: 'USD', crianca: 10 }) })).toEqual(['Museu'])
  expect(resumoDoCard(null)).toEqual([])
})

test('resumo do card: status desconhecido nunca aparece, mesmo com valor; "varia" marcado', () => {
  expect(textos({ categoria: 'museu', precos: env({ tipo: 'fixo', moeda: 'USD', adulto: 42 }, 'desconhecido') })).toEqual(['Museu'])
  expect(textos({ categoria: 'museu', duracao_min: env({ recomendada: 90 }, 'variavel'), reserva: env({ tipo: 'obrigatoria' }, 'variavel') }))
    .toEqual(['Museu', '1h30 (varia)', 'reserva obrigatória (varia)'])
})
test('resumo do card: doação sugerida com valor 0 continua "doação sugerida"', () => {
  expect(textos({ categoria: 'museu', precos: env({ tipo: 'doacao_sugerida', moeda: 'USD', adulto: 0 }) })).toEqual(['Museu', 'doação sugerida'])
})

// ---------- #20: ficha — copiar e resumo de relance ----------
import { textoParaCopiar, gradeResumo } from '../../src/lib/detalhesFormato.js'
const TOP = { id: 'NYC-01-03', name: 'Top of the Rock', effort: 'Baixo' }
const REG = {
  categoria: 'observatorio',
  endereco: { valor: '50 West 50th Street, New York, NY 10112', status: 'confirmado', fonte: 'x' },
  horarios: { valor: { resumo: 'Diariamente 8h–0h.' }, status: 'estimado', fonte: 'x', referencia: '2026-12' },
  site_oficial: { valor: 'https://www.rockefellercenter.com/top', status: 'confirmado', fonte: 'x' },
  duracao_min: env({ minima: 60, recomendada: 90, maxima: 120 }),
  precos: env({ tipo: 'a_partir_de', moeda: 'USD', adulto: 42 }),
  esforco: env({ caminhada: 'moderado' }),
  acessibilidade: env({ cadeira_rodas: 'sim' }),
  clima: env({ ambiente: 'misto' }),
  reserva: env({ tipo: 'recomendada' }),
}
test('copiar: nome, endereço, horário, link do mapa e site oficial (só o que se sabe)', () => {
  expect(textoParaCopiar(TOP, REG)).toBe([
    'Top of the Rock',
    '50 West 50th Street, New York, NY 10112',
    'Horário: Diariamente 8h–0h.',
    'Mapa: https://www.google.com/maps/search/?api=1&query=Top%20of%20the%20Rock%20New%20York%20City',
    'Site: https://www.rockefellercenter.com/top',
  ].join('\n'))
  expect(textoParaCopiar(TOP, null)).toBe('Top of the Rock\nMapa: https://www.google.com/maps/search/?api=1&query=Top%20of%20the%20Rock%20New%20York%20City')
  expect(textoParaCopiar(TOP, { site_oficial: { valor: 'http://inseguro.com', status: 'confirmado' } })).not.toContain('inseguro')
})
test('resumo de relance: seis itens, desconhecido como "a verificar"', () => {
  expect(gradeResumo(REG, TOP)).toEqual([
    { rotulo: 'Duração sugerida', valor: '1h–2h', conhecido: true },
    { rotulo: 'Entrada', valor: 'A partir de US$ 42', conhecido: true },
    { rotulo: 'Esforço', valor: 'Baixo', conhecido: true }, // o mesmo do catálogo, como a etiqueta da ficha
    { rotulo: 'Acessibilidade', valor: 'Cadeira de rodas: sim', conhecido: true },
    { rotulo: 'Ambiente', valor: 'Misto', conhecido: true },
    { rotulo: 'Reserva', valor: 'Recomendada', conhecido: true },
  ])
  const pouco = gradeResumo({ categoria: 'parque', duracao_min: env({ minima: 45, recomendada: 50, maxima: 60 }), precos: { status: 'desconhecido' } }, TOP)
  expect(pouco.map(x => [x.rotulo, x.valor, x.conhecido])).toEqual([
    ['Duração sugerida', '45–60 min', true], ['Entrada', 'a verificar', false], ['Esforço', 'Baixo', true],
    ['Acessibilidade', 'a verificar', false], ['Ambiente', 'a verificar', false], ['Reserva', 'a verificar', false],
  ])
  expect(gradeResumo(null, TOP)).toEqual([])
  expect(gradeResumo({ categoria: 'museu', reserva: env({ tipo: 'obrigatoria' }, 'variavel') }, TOP).at(-1).valor).toBe('Obrigatória (varia)')
})

test('resumo: "não se aplica" aparece como tal; copiar marca horário que varia', () => {
  const g = gradeResumo({ categoria: 'parque', reserva: { status: 'nao_se_aplica' }, precos: { status: 'nao_se_aplica' } }, TOP)
  expect(g.find(x => x.rotulo === 'Reserva')).toEqual({ rotulo: 'Reserva', valor: 'Não se aplica', conhecido: true })
  expect(g.find(x => x.rotulo === 'Entrada').valor).toBe('Não se aplica')
  expect(textoParaCopiar(TOP, { horarios: { valor: { resumo: '10h–17h' }, status: 'variavel', fonte: 'x', referencia: '2026-12' } })).toContain('Horário: 10h–17h (varia)')
})

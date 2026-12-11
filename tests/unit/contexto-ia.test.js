import { test, expect } from 'vitest'
import fs from 'node:fs'
import catalogo from '../../src/data/locais.json'
import { montarContexto, INSTRUCOES_IA } from '../../src/lib/contextoIA.js'
import { lerPlano, desembrulhar } from '../../src/lib/validacao.js'
import { normalizarPlano } from '../../src/lib/plano.js'

// dados FICTÍCIOS de teste
const byId = Object.fromEntries(catalogo.items.map(i => [i.id, i]))
const ler = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'))
const EXEMPLO = ler('../../docs/contrato-dados/plano.exemplo.json')
const ESQUEMA = ler('../../docs/contrato-dados/plano.schema.json')
const PLANO = () => {
  const p = normalizarPlano(structuredClone(EXEMPLO), byId)
  p.days[0].note = 'nota do dia'
  p.days[0].stops[1].note = 'nota da parada'
  p.days[0].stops[0].reserva.obs = 'mesa 4'
  p.lancamentos[0].obs = 'obs do lançamento'
  p.covers = { 'NYC-01-02': { thumb: 'https://x/t.jpg', big: 'https://x/b.jpg' } }
  return p
}
const contexto = opcoes => montarContexto({ plano: PLANO(), catalogo, resumoDosDias: [{ uid: 'd1', data: '17/05 seg', alertas: ['Rever sequência: …'] }],
  custos: { usd: 1077, brlSemCambio: 0, porCategoria: [{ k: 'hospedagem', usd: 1000 }] }, esquema: ESQUEMA, opcoes, agora: '2026-12-11T12:00:00.000Z' })

test('estrutura do contexto', () => {
  const c = contexto({ grupo: true, notas: true })
  expect(c).toMatchObject({ formato: 'nyc2027-contexto-ia', versao: 1, geradoEm: '2026-12-11T12:00:00.000Z' })
  expect(c.instrucoes).toBe(INSTRUCOES_IA)
  expect(c.instrucoes).toContain('nyc2027-plano-ia')
  expect(c.catalogo).toHaveLength(catalogo.items.length)
  expect(c.catalogo.find(i => i.id === 'NYC-01-01')).toMatchObject({ id: 'NYC-01-01', nome: 'Times Square', regiao: '01', marcas: ['Prioridade', 'Novo'] })
  expect(c.regioes['01']).toContain('Midtown')
  expect(c.plano.days).toHaveLength(1)
  expect(c.resumoDosDias[0].alertas).toHaveLength(1)
  expect(c.custos.usd).toBe(1077)
  expect(c.esquemaPlano.$id).toContain('plano.schema.json')
  expect(c.respostaEsperada.formato).toBe('nyc2027-plano-ia')
})

test('privacidade do contexto: grupo só se escolhido, notas opcionais, links de reserva e capas nunca', () => {
  const com = contexto({ grupo: true, notas: true })
  expect(com.plano.grupo).toBeTruthy()
  expect(com.plano.days[0].note).toBe('nota do dia')
  expect(com.privacidade).toEqual({ grupo: 'incluído', notas: 'incluídas', linksDeReserva: 'omitidos', capas: 'omitidas', lancamentos: 'só os totais', enderecos: 'incluídos' })
  const sem = contexto({ grupo: false, notas: false })
  const txt = JSON.stringify(sem.plano)
  expect('grupo' in sem.plano).toBe(false)
  for (const s of ['nota do dia', 'nota da parada', 'mesa 4', 'obs do lançamento', 'Nota de exemplo', 'https://exemplo.com/reserva', 'https://x/t.jpg']) expect(txt).not.toContain(s)
  expect(sem.privacidade).toEqual({ grupo: 'omitido', notas: 'omitidas', linksDeReserva: 'omitidos', capas: 'omitidas', lancamentos: 'só os totais', enderecos: 'incluídos' })
  expect(JSON.stringify(com.plano)).not.toContain('https://exemplo.com/reserva') // link nunca
  // lançamentos só pelos totais (custos); sem o grupo, nem os participantes das reservas
  expect('lancamentos' in com.plano).toBe(false)
  expect(JSON.stringify(sem.plano)).not.toContain('participantes')
})

test('desembrulhar: envelope da IA, contexto devolvido, plano comum', () => {
  const plano = { version: 1, days: [] }
  expect(desembrulhar({ formato: 'nyc2027-plano-ia', versao: 1, explicacao: ' Troquei a ordem. ', plano })).toEqual({ plano, ia: true, explicacao: 'Troquei a ordem.' })
  expect(desembrulhar({ formato: 'nyc2027-contexto-ia', plano })).toEqual({ plano, ia: true, explicacao: '' })
  expect(desembrulhar(plano)).toEqual({ plano, ia: false, explicacao: '' })
  expect(desembrulhar({ formato: 'nyc2027-plano-ia', explicacao: 'x'.repeat(3000), plano }).explicacao).toHaveLength(2000)
  expect(desembrulhar({ formato: 'nyc2027-plano-ia', explicacao: { a: 1 }, plano }).explicacao).toBe('')
})

test('resposta dentro de bloco de código Markdown é aceita', () => {
  const resposta = 'Segue o plano:\n```json\n' + JSON.stringify({ formato: 'nyc2027-plano-ia', versao: 1, explicacao: 'ok', plano: { version: 1, days: [] } }) + '\n```\nAbraços'
  const r = lerPlano(resposta, byId)
  expect(r.erro).toBeUndefined()
  expect(r).toMatchObject({ ia: true, explicacao: 'ok' })
})

test('só o roteiro: dias do arquivo, o resto do plano atual (ligações preservadas)', () => {
  const atual = PLANO()
  const dias = structuredClone(atual.days)
  dias[0].stops.reverse()
  dias[0].title = 'Ordem nova'
  const resposta = JSON.stringify({ formato: 'nyc2027-plano-ia', versao: 1, explicacao: 'x', plano: { version: 1, days: dias } })
  const r = lerPlano(resposta, byId, { base: atual })
  expect(r.plano.days[0].title).toBe('Ordem nova')
  expect(r.plano.days[0].stops.map(s => s.uid)).toEqual(['s3', 's2', 's1'])
  expect(r.plano.days[0].stops[0].evento).toBe('e1') // o evento vem do plano atual
  for (const k of ['grupo', 'curadoria', 'covers', 'limitesEsforco', 'cambio', 'eventos', 'lancamentos', 'alertasDispensados']) expect(r.plano[k]).toEqual(atual[k])
  expect(r.avisos).toEqual([])
})

import { ehRespostaDeIA } from '../../src/lib/validacao.js'
test('reconhece a resposta da IA (pura ou em bloco de código)', () => {
  const env = JSON.stringify({ formato: 'nyc2027-plano-ia', versao: 1, plano: { version: 1, days: [] } })
  expect(ehRespostaDeIA(env)).toBe(true)
  expect(ehRespostaDeIA('```json\n' + env + '\n```')).toBe(true)
  expect(ehRespostaDeIA(JSON.stringify({ version: 1, days: [] }))).toBe(false)
  expect(ehRespostaDeIA('nyc2027-plano-ia {')).toBe(false)
})

// ---------- correções da revisão ----------
const respostaDe = (dias, explicacao = 'Sem mudanças.') => JSON.stringify({ formato: 'nyc2027-plano-ia', versao: 1, explicacao, plano: { version: 1, days: dias } })

test('ida e volta pelo contexto não perde links, observações nem notas retiradas', () => {
  const atual = PLANO()
  const ctx = contexto({ grupo: false, notas: false })
  const r = lerPlano(respostaDe(ctx.plano.days), byId, { base: atual })
  const s1 = r.plano.days[0].stops.find(s => s.uid === 's1')
  expect(s1.reserva).toMatchObject({ link: 'https://exemplo.com/reserva', obs: 'mesa 4' })
  expect(r.plano.days[0].note).toBe('nota do dia')
  expect(r.plano.days[0].stops.find(s => s.uid === 's2').note).toBe('nota da parada')
  expect(r.avisos).toEqual([])
})

test('IA que omite campos: o plano atual completa e avisa', () => {
  const atual = PLANO()
  atual.days[0].start = '10:00'
  const dias = [{ uid: 'd1', stops: atual.days[0].stops.map(s => ({ uid: s.uid, ...(s.id ? { id: s.id } : { atividade: s.atividade }), dur: s.dur })) }]
  const r = lerPlano(respostaDe(dias), byId, { base: atual })
  const [d] = r.plano.days
  expect(d).toMatchObject({ start: '10:00', folga: 10, date: '17/05 seg' })
  expect(d.stops[0]).toMatchObject({ fixo: '10:30', prioridade: 'essencial', planoB: { chuva: 'NYC-07-01' }, reserva: { status: 'confirmada' } })
  expect(d.stops[2].evento).toBe('e1')
  expect(r.avisos).toContain('Campos que o arquivo não trazia foram mantidos do plano atual: 2 paradas, 1 dia')
})

test('parada que mudou de local não herda a reserva do local antigo', () => {
  const atual = PLANO()
  const dias = structuredClone(atual.days)
  dias[0].stops[0] = { uid: 's1', id: 'NYC-01-04', dur: 30, note: '', mode: 'auto' }
  const r = lerPlano(respostaDe(dias), byId, { base: atual })
  expect('reserva' in r.plano.days[0].stops[0]).toBe(false)
})

test('detecção robusta: BOM, texto em volta sem cerca, outra cerca antes, cerca ~~~ ou com outra etiqueta', () => {
  const env = JSON.stringify({ formato: 'nyc2027-plano-ia', versao: 1, explicacao: 'ok', plano: { version: 1, days: [] } })
  for (const t of ['\uFEFF' + env, 'Claro! Aqui está o plano:\n' + env + '\nQualquer dúvida, avise.', '```bash\nnpm i\n```\n```json\n' + env + '\n```',
    '~~~\n' + env + '\n~~~', '```jsonc\n' + env + '\n```']) {
    const r = lerPlano(t, byId)
    expect(r.erro, t.slice(0, 30)).toBeUndefined()
    expect(r.ia).toBe(true)
  }
  const semPlano = lerPlano(JSON.stringify({ formato: 'nyc2027-plano-ia', versao: 1, days: [] }), byId)
  expect(semPlano.ia).toBe(true) // envelope com os dias no topo
})

test('instruções pedem cópia completa, os mesmos dias e consideram a curadoria', () => {
  for (const s of ['com todos os campos', 'mesmos dias', 'curadoria']) expect(INSTRUCOES_IA).toContain(s)
})

test('só o roteiro: extras de dias e paradas que a IA não devolveu voltam do plano atual', () => {
  const atual = PLANO()
  atual.days[0].clima = 'sol'
  atual.days[0].stops[0].extraParada = 'x'
  const dias = [{ uid: 'd1', date: '17/05 seg', start: '09:00', back: true, title: atual.days[0].title, folga: 10,
    stops: atual.days[0].stops.map(s => { const { extraParada, ...resto } = s; return resto }) }]
  const r = lerPlano(respostaDe(dias), byId, { base: atual })
  expect(r.plano.days[0].clima).toBe('sol')
  expect(r.plano.days[0].stops[0].extraParada).toBe('x')
})

test('o exemplo de contexto documentado bate com o código (regeração)', () => {
  const ex = JSON.parse(fs.readFileSync(new URL('../../docs/contrato-dados/contexto-ia.exemplo.json', import.meta.url), 'utf8'))
  const plano = normalizarPlano(structuredClone(EXEMPLO), byId)
  const ids = ex.catalogo.map(i => i.id)
  const c = montarContexto({ plano, catalogo: { regions: ex.regioes, items: catalogo.items.filter(i => ids.includes(i.id)) }, esquema: ex.esquemaPlano,
    resumoDosDias: ex.resumoDosDias, custos: ex.custos, opcoes: { grupo: ex.privacidade.grupo === 'incluído', notas: ex.privacidade.notas === 'incluídas' }, agora: ex.geradoEm })
  const { $comment, ...semComentario } = ex
  expect(c).toEqual(semComentario)
})

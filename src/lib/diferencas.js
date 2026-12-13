// Diferenças item a item entre o plano deste aparelho (atual) e o de um arquivo (#15), para a janela de
// importação. Função pura. Cada linha diz o que muda, em texto curto, e se é perda (algo daqui que sai,
// ou um campo preenchido aqui que fica vazio no arquivo). Ordem: o que sai, o que muda, o que entra.
import { CLASSES } from './curadoria.js'
import { limitesProprios } from './versoes.js'
import { rotuloStatus } from './reservas.js'
import { MODES } from './constantes.js'
import { PRIORIDADES } from './prioridade.js'

const ehObj = o => Boolean(o) && typeof o === 'object' && !Array.isArray(o)
const lista = v => (Array.isArray(v) ? v.filter(ehObj) : [])
const d5 = d => String(d?.date || '').slice(0, 5)
const rotuloDia = d => `${d.date || ''}${d.title ? ' · ' + d.title : ''}`
const nParadas = n => (n ? ` (${n === 1 ? '1 parada' : n + ' paradas'})` : '')
const igual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
const vazio = v => v === undefined || v === null || v === '' || (ehObj(v) && !Object.keys(v).length)
const rotuloClasse = k => CLASSES.find(c => c.k === k)?.rotulo || k
const rotuloModo = k => (k === 'auto' ? 'automático' : MODES.find(m => m.k === k)?.label || k)
const rotuloPrioridade = k => (k ? PRIORIDADES.find(p => p.k === k)?.rotulo || k : '—')
// identidade de uma parada: o local, ou o tipo da atividade (com o título, para parear sem uid)
const ehMesma = (a, b) => (a.atividade ? Boolean(b.atividade) && a.atividade.tipo === b.atividade.tipo : !b.atividade && a.id === b.id)
const chave = s => (s.atividade ? `atv:${s.atividade.tipo}|${s.atividade.titulo}` : `loc:${s.id}`)

function linha(texto, perda, tipo) { return { texto, perda: Boolean(perda), tipo } }
// linha de mudança: perde o que não é da proposta (com o plano ainda nela) ou tudo (fora dela); o tipo da
// linha é o da 1ª perda que vale (reserva antes de nota antes de detalhe), e as perdas vão para a contagem
const ORDEM_PERDA = ['reserva', 'nota', 'detalhe']

// pares na ordem: para cada chave, o k-ésimo de um lado com o k-ésimo do outro
function parearPorChave(a, b, chaveDe) {
  const fila = new Map()
  for (const x of b) { const k = chaveDe(x); if (!fila.has(k)) fila.set(k, []); fila.get(k).push(x) }
  const pares = []
  for (const x of a) { const y = fila.get(chaveDe(x))?.shift(); if (y) pares.push([x, y]) }
  return pares
}

// partes do que mudou numa parada e as perdas (campo preenchido aqui e vazio no arquivo), por tipo:
// 'reserva', 'nota' ou 'detalhe'; propria = campo que a proposta inicial não tem (reserva, evento,
// endereço da atividade): é perda mesmo com o plano ainda na proposta
function mudancasParada(s, f) {
  const partes = []
  const perdas = []
  const tira = (a, b, tipo = 'detalhe', propria = false) => { if (!vazio(a) && vazio(b) && !perdas.some(x => x.tipo === tipo)) perdas.push({ tipo, propria }) }
  if ((s.dur || 0) !== (f.dur || 0)) partes.push(`duração ${s.dur || 0} → ${f.dur || 0} min`)
  if ((s.fixo || '') !== (f.fixo || '')) { partes.push(`horário fixo ${s.fixo || '—'} → ${f.fixo || '—'}`); tira(s.fixo, f.fixo) }
  if ((s.note || '') !== (f.note || '')) { partes.push(f.note ? 'observação alterada' : 'observação removida'); tira(s.note, f.note, 'nota') }
  if ((s.prioridade || '') !== (f.prioridade || '')) { partes.push(`prioridade ${rotuloPrioridade(s.prioridade)} → ${rotuloPrioridade(f.prioridade)}`); tira(s.prioridade, f.prioridade) }
  if ((s.mode || 'auto') !== (f.mode || 'auto')) partes.push(`modo ${rotuloModo(s.mode || 'auto')} → ${rotuloModo(f.mode || 'auto')}`)
  if (!igual(s.reserva, f.reserva)) {
    const r = s.reserva, q = f.reserva
    const resumo = x => [rotuloStatus(x.status), x.horario].filter(Boolean).join(' ')
    if (r && !q) partes.push('reserva removida')
    else if (!r && q) partes.push('reserva nova')
    else if (r.status !== q.status || (r.horario || '') !== (q.horario || '')) partes.push(`reserva ${resumo(r)} → ${resumo(q)}`)
    else partes.push('reserva alterada')
    if (r) for (const k of Object.keys(r)) tira(r[k], q?.[k], 'reserva', true)
  }
  if (!igual(s.planoB, f.planoB)) { partes.push('plano B alterado'); for (const k of Object.keys(s.planoB || {})) tira(s.planoB[k], f.planoB?.[k]) }
  if (s.atividade && f.atividade) {
    const a = s.atividade, b = f.atividade
    if ((a.titulo || '') !== (b.titulo || '')) { partes.push(`título '${a.titulo || ''}' → '${b.titulo || ''}'`); tira(a.titulo, b.titulo) }
    if ((a.endereco || '') !== (b.endereco || '') || a.onde !== b.onde || !igual(a.pos, b.pos)) { partes.push('endereço alterado'); tira(a.endereco, b.endereco, 'detalhe', true) }
  }
  if ((s.evento || '') !== (f.evento || '')) { partes.push('evento alterado'); tira(s.evento, f.evento, 'detalhe', true) }
  const CONHECIDOS = new Set(['uid', 'id', 'atividade', 'dur', 'fixo', 'note', 'prioridade', 'mode', 'reserva', 'planoB', 'evento'])
  const resto = o => Object.fromEntries(Object.entries(o).filter(([k]) => !CONHECIDOS.has(k)).sort(([x], [y]) => x.localeCompare(y)))
  if (!igual(resto(s), resto(f))) partes.push('outros detalhes alterados')
  return { partes, perdas }
}

function mudancasDia(d, f) {
  const partes = []
  const perdas = []
  if ((d.date || '') !== (f.date || '')) partes.push(`data ${d.date || '—'} → ${f.date || '—'}`)
  const tema = t => (t ? `'${t}'` : '—')
  if ((d.title || '') !== (f.title || '')) { partes.push(`tema ${tema(d.title)} → ${tema(f.title)}`); if (d.title && !f.title) perdas.push({ tipo: 'detalhe', propria: false }) }
  if ((d.start || '') !== (f.start || '')) partes.push(`início ${d.start || '—'} → ${f.start || '—'}`)
  if (Boolean(d.back) !== Boolean(f.back)) partes.push(`volta ao hotel ${d.back ? 'sim' : 'não'} → ${f.back ? 'sim' : 'não'}`)
  if ((d.folga || 0) !== (f.folga || 0)) partes.push(`folga ${d.folga || 0} → ${f.folga || 0} min`)
  if ((d.note || '') !== (f.note || '')) { partes.push(f.note ? 'observação alterada' : 'observação removida'); if (d.note && !f.note) perdas.push({ tipo: 'nota', propria: false }) }
  const CONHECIDOS = new Set(['uid', 'stops', 'date', 'title', 'start', 'back', 'folga', 'note'])
  const resto = o => Object.fromEntries(Object.entries(o).filter(([k]) => !CONHECIDOS.has(k)).sort(([x], [y]) => x.localeCompare(y)))
  if (!igual(resto(d), resto(f))) partes.push('outros detalhes alterados')
  return { partes, perdas }
}

export function diferencasPlanos(atual, arquivo, byId, { inicial = false } = {}) {
  const nome = s => (s.atividade ? s.atividade.titulo || 'atividade' : byId[s.id]?.name || s.id)
  const diasA = lista(atual?.days), diasB = lista(arquivo?.days)

  // dias: pelo uid; sem par, pela data, na ordem
  const parDia = new Map()
  const usadosB = new Set()
  const porUid = new Map(diasB.map(d => [d.uid, d]))
  for (const d of diasA) { const f = d.uid && porUid.get(d.uid); if (f && !usadosB.has(f)) { parDia.set(d, f); usadosB.add(f) } }
  for (const [d, f] of parearPorChave(diasA.filter(d => !parDia.has(d)), diasB.filter(f => !usadosB.has(f)), d5)) { parDia.set(d, f); usadosB.add(f) }

  // paradas: pelo uid no plano inteiro (mesmo local/atividade); sem par, no dia pareado, por local/atividade
  const ondeB = new Map()
  for (const f of diasB) for (const s of lista(f.stops)) ondeB.set(s.uid, { s, dia: f })
  const ondeA = []
  for (const d of diasA) for (const s of lista(d.stops)) ondeA.push({ s, dia: d })
  const parParada = new Map() // parada A → { s: parada B, dia: dia B }
  const usadasB = new Set()
  for (const { s } of ondeA) {
    const b = s.uid && ondeB.get(s.uid)
    if (b && !usadasB.has(b.s) && ehMesma(s, b.s)) { parParada.set(s, b); usadasB.add(b.s) }
  }
  for (const [d, f] of parDia) {
    const livresA = lista(d.stops).filter(s => !parParada.has(s))
    const livresB = lista(f.stops).filter(s => !usadasB.has(s))
    for (const [s, t] of parearPorChave(livresA, livresB, chave)) { parParada.set(s, { s: t, dia: f }); usadasB.add(t) }
  }

  const sai = { dias: [], paradas: [], avaliacoes: [] }, muda = { dias: [], paradas: [], avaliacoes: [] }, entra = { dias: [], paradas: [], avaliacoes: [] }
  const perdeDiaOuParada = p => p && !inicial
  const extras = [] // perdas além da 1ª de cada linha, para a contagem por tipo
  const linhaMudanca = (texto, perdas) => {
    const valem = perdas.filter(p => p.propria || !inicial).sort((x, y) => ORDEM_PERDA.indexOf(x.tipo) - ORDEM_PERDA.indexOf(y.tipo))
    extras.push(...valem.slice(1).map(p => p.tipo))
    return linha(texto, valem.length > 0, valem[0]?.tipo || 'detalhe')
  }

  // dias que saem (as paradas sem par vão na contagem da linha), mudam ou entram
  for (const d of diasA) {
    const f = parDia.get(d)
    if (!f) {
      const soltas = lista(d.stops).filter(s => !parParada.has(s)).length
      sai.dias.push(linha(`− ${rotuloDia(d)}${nParadas(soltas)}`, perdeDiaOuParada(true), 'dia'))
      continue
    }
    const m = mudancasDia(d, f)
    if (m.partes.length) muda.dias.push(linhaMudanca(`${d5(d)}: ${m.partes.join('; ')}`, m.perdas))
    // ordem: as paradas que ficam no mesmo dia aparecem em outra ordem no arquivo?
    const idx = lista(d.stops).map(s => parParada.get(s)).filter(b => b && b.dia === f).map(b => lista(f.stops).indexOf(b.s))
    if (idx.some((v, k) => k > 0 && v < idx[k - 1])) muda.dias.push(linha(`${d5(d)}: ordem das paradas mudou`, false, 'detalhe'))
  }
  for (const f of diasB) {
    if (usadosB.has(f)) continue
    const novas = lista(f.stops).filter(s => !usadasB.has(s)).length
    entra.dias.push(linha(`+ ${rotuloDia(f)}${nParadas(novas)}`, false, 'dia'))
  }

  // paradas que saem, mudam (de dia ou de campos) ou entram
  for (const { s, dia } of ondeA) {
    const b = parParada.get(s)
    if (!b) {
      if (parDia.has(dia)) sai.paradas.push(linha(`${d5(dia)}: − ${nome(s)}`, perdeDiaOuParada(true), 'parada'))
      continue // parada de um dia que sai: já está na linha do dia
    }
    const mudouDia = parDia.get(dia) !== b.dia
    const m = mudancasParada(s, b.s)
    if (!mudouDia && !m.partes.length) continue
    const texto = mudouDia
      ? `${nome(s)}: ${d5(dia)} → ${d5(b.dia)}${m.partes.length ? '; ' + m.partes.join('; ') : ''}`
      : `${nome(s)} (${d5(dia)}): ${m.partes.join('; ')}`
    muda.paradas.push(linhaMudanca(texto, m.perdas))
  }
  for (const f of diasB) {
    if (!usadosB.has(f)) continue // parada de um dia que entra: já está na linha do dia
    for (const s of lista(f.stops)) if (!usadasB.has(s)) entra.paradas.push(linha(`${d5(f)}: + ${nome(s)}`, false, 'parada'))
  }

  // avaliações (curadoria), pelo id do local
  const curA = ehObj(atual?.curadoria) ? atual.curadoria : {}, curB = ehObj(arquivo?.curadoria) ? arquivo.curadoria : {}
  const nomeLocal = id => byId[id]?.name || id
  for (const [id, a] of Object.entries(curA)) {
    const b = curB[id] || {}
    if (a.c && !b.c) { sai.avaliacoes.push(linha(`${nomeLocal(id)}: avaliação removida`, true, 'avaliacao')); continue }
    const partes = []
    let perda = false
    if (a.c && b.c && a.c !== b.c) partes.push(`${rotuloClasse(a.c)} → ${rotuloClasse(b.c)}`)
    if (!a.c && b.c) partes.push(`avaliada como ${rotuloClasse(b.c)}`)
    if ((a.nota || '') !== (b.nota || '')) { partes.push(!b.nota ? 'nota removida' : a.nota ? 'nota alterada' : 'nota nova'); if (a.nota && !b.nota) perda = true }
    if (partes.length) muda.avaliacoes.push(linha(`${nomeLocal(id)}: ${partes.join('; ')}`, perda, 'nota'))
  }
  for (const [id, b] of Object.entries(curB)) {
    if (curA[id]) continue
    const partes = [b.c && `avaliada como ${rotuloClasse(b.c)}`, b.nota && 'nota nova'].filter(Boolean)
    if (partes.length) entra.avaliacoes.push(linha(`${nomeLocal(id)}: ${partes.join('; ')}`, false, 'avaliacao'))
  }

  const r = {}
  for (const k of ['dias', 'paradas', 'avaliacoes']) r[k] = [...sai[k], ...muda[k], ...entra[k]]
  // do plano inteiro: limites do esforço (sem eles no arquivo, voltam os padrões: perda)
  const lim = p => limitesProprios(p) // iguais aos padrões contam como sem limites
  const limA = lim(atual), limB = lim(arquivo)
  const txtLim = l => (l ? `leve até ${l.leve}, moderado até ${l.moderado}` : 'os padrões')
  r.outros = JSON.stringify(limA) === JSON.stringify(limB) ? [] : [linha(`Limites do esforço: ${txtLim(limA)} → ${txtLim(limB)}`, limA && !limB, 'detalhe')]
  const todas = [...r.dias, ...r.paradas, ...r.avaliacoes, ...r.outros].filter(l => l.perda)
  r.perdas = { dias: 0, paradas: 0, avaliacoes: 0, reservas: 0, notas: 0, detalhes: 0 }
  const CHAVE = { dia: 'dias', parada: 'paradas', avaliacao: 'avaliacoes', reserva: 'reservas', nota: 'notas', detalhe: 'detalhes' }
  for (const tipo of [...todas.map(l => l.tipo), ...extras]) r.perdas[CHAVE[tipo]]++
  return r
}

const PL = [['dias', 'dia', 'dias'], ['paradas', 'parada', 'paradas'], ['avaliacoes', 'avaliação', 'avaliações'], ['reservas', 'reserva', 'reservas'],
  ['notas', 'nota', 'notas'], ['detalhes', 'outro detalhe', 'outros detalhes'],
  ['pessoas', 'pessoa do grupo', 'pessoas do grupo'], ['lancamentos', 'lançamento', 'lançamentos'], ['eventos', 'evento', 'eventos']]
// "1 dia, 3 paradas, 2 avaliações, 1 reserva, 1 lançamento" (só o que não é zero); '' sem perdas
export function resumoPerdas(perdas, quantidades = {}) {
  const n = { ...perdas, ...quantidades }
  return PL.filter(([k]) => n[k] > 0).map(([k, um, varios]) => `${n[k]} ${n[k] === 1 ? um : varios}`).join(', ')
}

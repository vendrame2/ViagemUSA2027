// Textos dos custos para a tela (ficha, painéis): valor em US$ (e R$ com a taxa e a data do câmbio),
// sempre como estimativa; parcial ou com preço faltando = "pelo menos" (≥); detalhes ainda carregando
// ou indisponíveis não viram "sem preço".
import { fmtUSD, fmtBRL, fmtTaxa, emReais, normalizarCambio } from './custos.js'
import { liquido } from './lancamentos.js'

const dataBR = iso => iso.split('-').reverse().join('/')
const reaisComData = (usd, cambio) => {
  const r = emReais(usd, cambio), c = normalizarCambio(cambio)
  return r === null ? '' : `${fmtBRL(r)}, câmbio de ${dataBR(c.data)} a ${fmtTaxa(c.brlPorUsd)}`
}
const comReais = (usd, cambio) => { const r = reaisComData(usd, cambio); return r ? `${fmtUSD(usd)} (${r})` : fmtUSD(usd) }
const ESTADO_DETALHES = { carregando: 'carregando…', indisponivel: 'indisponível (sem os detalhes turísticos)' }

// ingresso lançado à mão para a parada: valor real (por moeda) e situação
function textoLancado(lancs, cambio) {
  const usd = lancs.filter(l => l.moeda === 'USD').reduce((s, l) => s + liquido(l), 0)
  const brl = lancs.filter(l => l.moeda === 'BRL').reduce((s, l) => s + liquido(l), 0)
  const valores = [lancs.some(l => l.moeda === 'USD') && comReais(usd, cambio), lancs.some(l => l.moeda === 'BRL') && fmtBRL(brl)].filter(Boolean)
  const origem = lancs.every(l => l.origem === 'reserva') ? 'pela reserva' : 'lançado'
  return `${valores.join(' + ')} · ${[...new Set(lancs.map(l => l.situacao))].join('/')} (${origem})`
}

// linha "Ingresso" de uma parada (lancs: lançamentos de ingresso ligados a ela)
export function textoIngresso(c, cambio, estadoDetalhes = 'ok', lancs = []) {
  if (!c) return ''
  if (c.estado === 'lancado') return textoLancado(lancs, cambio)
  if (estadoDetalhes !== 'ok') return ESTADO_DETALHES[estadoDetalhes] || ''
  if (c.estado === 'nao_estimado') return 'não estimado'
  if (c.estado === 'sem_grupo') return 'não estimado (configure o grupo)'
  if (c.estado === 'contado') return 'já contado neste dia'
  if (c.estado === 'incluido') return `incluído no ingresso de ${c.incluidoEm}`
  if (c.estado === 'sem_ingresso') return 'sem ingresso'
  const quando = c.status === 'confirmado' ? 'confirmado para maio/2027' : 'estimado'
  if (c.estado === 'parcial') {
    const semPreco = `${c.pessoasSemPreco} ${c.pessoasSemPreco === 1 ? 'pessoa' : 'pessoas'} sem preço`
    if (!c.usd) return `não estimado (${semPreco})`
    return `≥ ${comReais(c.usd, cambio)} · ${quando} · parcial: ${semPreco}`
  }
  return `${comReais(c.usd, cambio)} · ${quando}`
}

// detalhe: preço por faixa (sem grupo) e notas
export function detalheIngresso(c) {
  if (!c) return ''
  const partes = []
  if (c.estado === 'sem_grupo' && c.porFaixa) {
    const f = (r, v) => `${r} ${v === undefined ? '—' : fmtUSD(v)}`
    partes.push([f('adulto', c.porFaixa.adulto), f('criança', c.porFaixa.crianca), f('idoso', c.porFaixa.idoso)].join(' · '))
  }
  if (c.estado !== 'contado' && c.estado !== 'incluido') partes.push(...c.notas)
  return partes.join(' · ')
}

// bloco "Custo familiar" (dia ou viagem) e a célula da tabela por dia; lanc = somaLancamentos(...)
export function blocoCusto(r, cambio, estadoDetalhes = 'ok', lanc) {
  return lanc?.n ? blocoComLancamentos(r, cambio, estadoDetalhes, lanc) : blocoEstimativa(r, cambio, estadoDetalhes)
}

function blocoComLancamentos(r, cambio, estadoDetalhes, lanc) {
  const usd = (estadoDetalhes === 'ok' && !r.semGrupo ? r.usd : 0) + lanc.usd
  // a parte estimada está incompleta (sem grupo, sem preço, parcial ou ainda carregando): "pelo menos"
  const incompleto = r.semGrupo || r.semPreco > 0 || r.parcial
  const partes = [`${lanc.n} ${lanc.n === 1 ? 'lançamento' : 'lançamentos'}`]
  if (r.semGrupo) partes.push('ingressos: configure o grupo')
  else if (estadoDetalhes !== 'ok' && r.semPreco) partes.push(estadoDetalhes === 'carregando' ? 'ingressos: carregando' : 'ingressos: indisponível')
  else {
    if (r.estimadas) partes.push('ingressos estimados')
    if (r.semPreco) partes.push(`${r.semPreco} sem preço`)
    if (r.parcial) partes.push('parcial')
  }
  const soReais = !usd && lanc.brlSemCambio > 0
  if (lanc.brlSemCambio && !soReais) partes.push(`+ ${fmtBRL(lanc.brlSemCambio)} sem câmbio`)
  if (soReais) partes.push('sem câmbio')
  const reais = reaisComData(usd, cambio)
  if (reais && usd) partes.push(reais)
  return { valor: `${incompleto ? '≥ ' : ''}${soReais ? fmtBRL(lanc.brlSemCambio) : fmtUSD(usd)}`, fonte: partes.join(' · ') }
}

function blocoEstimativa(r, cambio, estadoDetalhes) {
  if (estadoDetalhes === 'carregando') return { valor: '…', fonte: 'carregando os detalhes turísticos' }
  if (estadoDetalhes === 'indisponivel') return { valor: '—', fonte: 'indisponível (sem os detalhes turísticos)' }
  if (r.semGrupo) return { valor: '—', fonte: 'não estimado (configure o grupo)' }
  if (!r.estimadas) return { valor: '—', fonte: r.semPreco ? 'não estimado: sem preços dos ingressos' : 'sem ingressos a estimar' }
  const incompleto = r.semPreco > 0 || r.parcial
  if (incompleto && !r.usd) return { valor: '—', fonte: `não estimado: ${r.semPreco} sem preço` }
  const partes = ['ingressos estimados']
  if (r.semPreco) partes.push(`${r.semPreco} sem preço`)
  if (r.parcial) partes.push('parcial')
  const reais = reaisComData(r.usd, cambio)
  if (reais) partes.push(reais)
  return { valor: `${incompleto ? '≥ ' : ''}${fmtUSD(r.usd)}`, fonte: partes.join(' · ') }
}

// Textos dos custos para a tela (ficha, painéis): valor em US$ (e R$ com o câmbio e a data dele),
// sempre como estimativa; parcial ou com preço faltando = "pelo menos" (≥); detalhes ainda carregando
// ou indisponíveis não viram "sem preço".
import { fmtUSD, fmtBRL, emReais, normalizarCambio } from './custos.js'

const dataBR = iso => iso.split('-').reverse().join('/')
const reaisComData = (usd, cambio) => {
  const r = emReais(usd, cambio)
  return r === null ? '' : `${fmtBRL(r)}, câmbio de ${dataBR(normalizarCambio(cambio).data)}`
}
const comReais = (usd, cambio) => { const r = reaisComData(usd, cambio); return r ? `${fmtUSD(usd)} (${r})` : fmtUSD(usd) }
const ESTADO_DETALHES = { carregando: 'carregando…', indisponivel: 'indisponível (sem os detalhes turísticos)' }

// linha "Ingresso" de uma parada
export function textoIngresso(c, cambio, estadoDetalhes = 'ok') {
  if (!c) return ''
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

// bloco "Custo familiar" (dia ou viagem) e a célula da tabela por dia
export function blocoCusto(r, cambio, estadoDetalhes = 'ok') {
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

// Textos dos custos para a tela (ficha, painéis): valor em US$ (e R$ com câmbio), estado e origem
import { fmtUSD, fmtBRL, emReais } from './custos.js'

const comReais = (usd, cambio) => { const r = emReais(usd, cambio); return r === null ? fmtUSD(usd) : `${fmtUSD(usd)} (${fmtBRL(r)})` }

// linha "Ingresso" de uma parada
export function textoIngresso(c, cambio) {
  if (!c) return ''
  if (c.estado === 'nao_estimado') return 'não estimado'
  if (c.estado === 'sem_grupo') return 'não estimado (configure o grupo)'
  if (c.estado === 'contado') return 'já contado neste dia'
  if (c.estado === 'incluido') return `incluído no ingresso de ${c.incluidoEm}`
  const quando = c.status === 'confirmado' ? 'confirmado para maio/2027' : 'estimado'
  const parcial = c.estado === 'parcial' ? ` · parcial: ${c.pessoasSemPreco} ${c.pessoasSemPreco === 1 ? 'pessoa' : 'pessoas'} sem preço` : ''
  return `${comReais(c.usd, cambio)} · ${quando}${parcial}`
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

// bloco "Custo familiar" (dia ou viagem)
export function blocoCusto(r, cambio) {
  if (r.semGrupo && !r.usd) return { valor: '—', fonte: 'não estimado (configure o grupo)' }
  if (!r.estimadas) return { valor: '—', fonte: r.semPreco ? 'não estimado: sem preços dos ingressos' : 'sem ingressos a estimar' }
  const reais = emReais(r.usd, cambio)
  const partes = ['ingressos estimados']
  if (r.semPreco) partes.push(`${r.semPreco} sem preço`)
  if (r.parcial) partes.push('parcial')
  if (reais !== null) partes.push(fmtBRL(reais))
  return { valor: fmtUSD(r.usd), fonte: partes.join(' · ') }
}

// Formatação dos detalhes turísticos (contrato locais-detalhes) para a ficha. Funções puras.
import { googleMaps } from './links.js'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const DIAS = [['seg', 'Seg'], ['ter', 'Ter'], ['qua', 'Qua'], ['qui', 'Qui'], ['sex', 'Sex'], ['sab', 'Sáb'], ['dom', 'Dom']]

export const ROTULOS = {
  categoria: {
    museu: 'Museu', parque: 'Parque', jardim: 'Jardim', observatorio: 'Observatório', monumento: 'Monumento', igreja: 'Igreja',
    arquitetura: 'Arquitetura', experiencia_interativa: 'Experiência interativa', gastronomia: 'Gastronomia', compras: 'Compras',
    teatro: 'Teatro', esporte: 'Esporte', transporte_panoramico: 'Transporte panorâmico', bairro: 'Bairro', mercado: 'Mercado',
    atracao_infantil: 'Atração infantil', zoologico_aquario: 'Zoológico / aquário', curiosidade_turistica: 'Curiosidade turística', logistica: 'Logística',
  },
  nivel3: { baixo: 'baixo', moderado: 'moderado', alto: 'alto' },
  simParcialNao: { sim: 'sim', parcial: 'parcial', nao: 'não' },
  bomParcialRuim: { bom: 'bom', parcial: 'parcial', ruim: 'ruim' },
  adequacao: { otimo: 'ótimo', ok: 'ok', atencao: 'atenção' },
  escadas: { nao: 'não há', evitaveis: 'evitáveis', sim: 'sim' },
  inclinacao: { plana: 'plana', leve: 'leve', ingreme: 'íngreme' },
  sol: { baixa: 'baixa', media: 'média', alta: 'alta' },
  ambiente: { interno: 'interno', externo: 'externo', misto: 'misto' },
  reserva: { nao_necessaria: 'não necessária', recomendada: 'recomendada', obrigatoria: 'obrigatória' },
  relacaoTipo: { subatracao: 'parte de', experiencia_interna: 'experiência dentro de' },
  ingresso: { incluido: 'incluído no ingresso principal', separado: 'ingresso separado', parcial: 'parte incluída, parte paga à parte', desconhecido: 'ingresso: não verificado' },
}

// Só links https (o validador já exige; aqui é a segunda barreira)
export function linkSeguro(url) {
  return typeof url === 'string' && /^https:\/\/[^\s]+$/.test(url) ? url : null
}

// Selo do status de um campo; null quando confirmado (sem selo)
export function seloStatus(envelope) {
  if (!envelope || typeof envelope !== 'object') return null
  if (envelope.fonte === 'curadoria') return { texto: 'sugestão', classe: 'selo-curadoria' }
  switch (envelope.status) {
    case 'estimado': {
      const m = /^(\d{4})-(\d{2})$/.exec(envelope.referencia || '')
      return { texto: m ? `estimado · ${MESES[Number(m[2]) - 1]}/${m[1]}` : 'estimado', classe: 'selo-estimado' }
    }
    case 'variavel': return { texto: 'varia', classe: 'selo-estimado' }
    case 'nao_se_aplica': return { texto: 'não se aplica', classe: 'selo-neutro' }
    case 'desconhecido': return { texto: 'não verificado', classe: 'selo-neutro' }
    default: return null
  }
}

// Horários por dia, na ordem da semana
export function textoSemana(semana) {
  if (!semana || typeof semana !== 'object') return []
  return DIAS.filter(([k]) => Array.isArray(semana[k])).map(([k, dia]) => ({
    dia,
    texto: semana[k].length ? semana[k].map(iv => String(iv).replace('-', '–')).join(', ') : 'fechado',
  }))
}

// IDs que se declaram parte de `id`
export function subatracoesDe(id, locais) {
  return Object.entries(locais || {}).filter(([, r]) => r?.relacao?.parte_de === id).map(([k]) => k).sort()
}

const dolar = n => 'US$ ' + (Number.isInteger(n) ? n : n.toFixed(2).replace('.', ','))

// Linha de preço por faixa; idoso sem preço publicado = sem desconto informado (não presumir)
export function precoTexto(valor) {
  if (!valor || typeof valor !== 'object') return ''
  if (valor.tipo === 'gratuito') return 'Gratuito'
  const prefixo = { a_partir_de: 'a partir de ', doacao_sugerida: 'doação sugerida: ' }[valor.tipo] || ''
  const faixa = (rotulo, preco, f) => {
    if (typeof preco !== 'number') return null
    if (preco === 0) return `${rotulo} grátis${f ? ` (${f})` : ''}`
    return `${rotulo} ${prefixo}${dolar(preco)}${f ? ` (${f})` : ''}`
  }
  const partes = [faixa('Adulto', valor.adulto), faixa('Criança', valor.crianca, valor.faixa_crianca), faixa('Idoso', valor.idoso, valor.faixa_idoso)].filter(Boolean)
  if (typeof valor.idoso !== 'number' && typeof valor.adulto === 'number') partes.push('Idoso: sem desconto informado')
  if (valor.tipo === 'dinamico') partes.unshift('preço dinâmico (varia por data e horário)')
  return partes.join(' · ')
}

// Resumo de uma linha para o card da lista (#19): categoria · duração recomendada · preço curto ·
// reserva, só com o que tem valor (desconhecido e "não se aplica" não aparecem; nada é inventado).
// "reserva obrigatória" vem em destaque; "sem reserva" não aparece (é o normal)
// só o que tem valor e não está marcado como desconhecido/não se aplica (segunda barreira além do schema)
const temValor = e => Boolean(e) && typeof e === 'object' && !['desconhecido', 'nao_se_aplica'].includes(e.status) && e.valor !== undefined && e.valor !== null
const varia = e => (e.status === 'variavel' ? ' (varia)' : '')
const duracaoCurta = m => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`)
function precoCurto(v) {
  if (v.tipo === 'doacao_sugerida') return 'doação sugerida'
  if (v.tipo === 'gratuito' || v.adulto === 0) return 'grátis'
  if (typeof v.adulto !== 'number') return ''
  if (v.tipo === 'a_partir_de') return `a partir de ${dolar(v.adulto)}`
  if (v.tipo === 'dinamico') return `${dolar(v.adulto)} (varia)`
  return dolar(v.adulto)
}
export function resumoDoCard(r) {
  if (!r || typeof r !== 'object') return []
  const partes = []
  const parte = (texto, destaque = false) => { if (texto) partes.push({ texto, destaque }) }
  parte(ROTULOS.categoria[r.categoria])
  if (temValor(r.duracao_min) && Number.isInteger(r.duracao_min.valor.recomendada)) parte(duracaoCurta(r.duracao_min.valor.recomendada) + varia(r.duracao_min))
  if (temValor(r.precos)) parte(precoCurto(r.precos.valor))
  if (temValor(r.reserva)) {
    const t = r.reserva.valor.tipo
    if (t === 'obrigatoria') parte('reserva obrigatória' + varia(r.reserva), true)
    else if (t === 'recomendada') parte('reserva recomendada' + varia(r.reserva))
  }
  return partes
}

// Ficha (#20): texto para copiar (WhatsApp da família) — nome, endereço, horário, link do mapa, site
// oficial (só https); só o que se sabe
export function textoParaCopiar(local, r) {
  const linhas = [local.name]
  if (temValor(r?.endereco) && typeof r.endereco.valor === 'string') linhas.push(r.endereco.valor)
  if (temValor(r?.horarios) && r.horarios.valor.resumo) linhas.push(`Horário: ${r.horarios.valor.resumo}${varia(r.horarios)}`)
  linhas.push(`Mapa: ${googleMaps(local)}`)
  const site = temValor(r?.site_oficial) && linkSeguro(r.site_oficial.valor)
  if (site) linhas.push(`Site: ${site}`)
  return linhas.join('\n')
}

// Ficha (#20): resumo de relance, como a referência do dono — sempre os seis itens; sem valor, "a verificar"
const maiuscula = s => (s ? s[0].toUpperCase() + s.slice(1) : s)
const faixaDuracao = v => {
  if (Number.isInteger(v.minima) && Number.isInteger(v.maxima)) return v.maxima < 120 ? `${v.minima}–${v.maxima} min` : `${duracaoCurta(v.minima)}–${duracaoCurta(v.maxima)}`
  return Number.isInteger(v.recomendada) ? duracaoCurta(v.recomendada) : ''
}
export function gradeResumo(r, local) {
  if (!r || typeof r !== 'object') return []
  const item = (rotulo, valor) => ({ rotulo, valor: valor || 'a verificar', conhecido: Boolean(valor) })
  // "não se aplica" é informação (não "a verificar")
  const naoSeAplica = e => (e?.status === 'nao_se_aplica' ? 'Não se aplica' : '')
  const cadeira = temValor(r.acessibilidade) && ROTULOS.simParcialNao[r.acessibilidade.valor.cadeira_rodas]
  // o esforço do catálogo, o mesmo da etiqueta da ficha (o dos detalhes é só a caminhada)
  const esforco = local?.effort?.toLowerCase()
  const reserva = temValor(r.reserva) && ROTULOS.reserva[r.reserva.valor.tipo]
  return [
    item('Duração sugerida', temValor(r.duracao_min) && faixaDuracao(r.duracao_min.valor) + varia(r.duracao_min)),
    item('Entrada', (temValor(r.precos) && maiuscula(precoCurto(r.precos.valor))) || naoSeAplica(r.precos)),
    item('Esforço', maiuscula(esforco)),
    item('Acessibilidade', cadeira && `Cadeira de rodas: ${cadeira}`),
    item('Ambiente', temValor(r.clima) && maiuscula(ROTULOS.ambiente[r.clima.valor.ambiente])),
    item('Reserva', (reserva && maiuscula(reserva) + varia(r.reserva)) || naoSeAplica(r.reserva)),
  ]
}

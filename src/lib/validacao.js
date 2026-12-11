// Leitura de um plano importado: JSON → formato mínimo → migração → normalização, com mensagens
// compreensíveis. Nada é descartado em silêncio: o normalizador conta o que ignora (avisos), e a tela
// de importação mostra antes de importar.
import { normalizarPlano } from './plano.js'
import { migrarPlano, ErroPlano } from './versao.js'

export const MSG_INESPERADO = 'Não foi possível ler este plano (formato inesperado).'

export const MSG_JSON = 'O arquivo não é um JSON válido (pode ter sido cortado ou editado à mão).'
export const MSG_FORMATO = 'Este JSON não é um plano do app: falta a lista de dias (days).'

export const novosAvisos = () => ({ versao: false, dias: 0, desconhecidos: [], atividades: 0, paradas: 0, campos: {}, posicoes: 0, uids: 0, uidsInvalidos: 0,
  capas: 0, curadoria: 0, limites: false, grupo: 0, cambio: false, eventos: 0, lancamentos: 0, blocos: [],
  internos: { reserva: 0, atividade: 0, evento: 0, lancamento: 0, pessoa: 0, avaliacao: 0 } })

const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`
const CAMPOS = [['data', 'data do dia'], ['tema', 'tema do dia'], ['inicio', 'início do dia'], ['volta', 'volta ao hotel'], ['notaDia', 'nota do dia'],
  ['paradasLista', 'lista de paradas'], ['folga', 'folga do dia'], ['dur', 'duração'], ['mode', 'modo de chegada'], ['note', 'nota da parada'],
  ['fixo', 'horário fixo'], ['prioridade', 'prioridade'], ['planoB', 'plano B'], ['reserva', 'reserva'], ['evento', 'ligação com evento']]
const INTERNOS = [['reserva', 'reserva', 'reservas'], ['atividade', 'atividade', 'atividades'], ['evento', 'evento', 'eventos'],
  ['lancamento', 'lançamento', 'lançamentos'], ['pessoa', 'pessoa do grupo', 'pessoas do grupo'], ['avaliacao', 'avaliação da curadoria', 'avaliações da curadoria']]

export function mensagensDeAvisos(a) {
  const m = []
  if (a.versao) m.push('Versão do arquivo inválida: lido como versão 1')
  if (a.dias) m.push(`${pl(a.dias, 'dia ignorado', 'dias ignorados')} (${a.dias === 1 ? 'inválido' : 'inválidos'})`)
  const n = a.desconhecidos.length
  if (n) m.push(`${pl(n, 'parada ignorada', 'paradas ignoradas')}: local desconhecido no catálogo (${a.desconhecidos.slice(0, 5).join(', ')}${n > 5 ? ', …' : ''})`)
  if (a.atividades) m.push(`${pl(a.atividades, 'atividade ignorada', 'atividades ignoradas')} (tipo desconhecido)`)
  if (a.paradas) m.push(`${pl(a.paradas, 'parada ignorada', 'paradas ignoradas')} (${a.paradas === 1 ? 'inválida' : 'inválidas'})`)
  const campos = CAMPOS.filter(([k]) => a.campos[k]).map(([k, r]) => `${r} (${a.campos[k]})`)
  if (campos.length) m.push(`Campos inválidos ignorados: ${campos.join(', ')}`)
  const internos = INTERNOS.filter(([k]) => a.internos[k]).map(([k, um, varios]) => pl(a.internos[k], um, varios))
  if (internos.length) m.push(`Campos ignorados em: ${internos.join(', ')}`)
  if (a.blocos.length) m.push(`Blocos no formato errado ignorados: ${a.blocos.join(', ')}`)
  if (a.posicoes) m.push(a.posicoes === 1 ? '1 posição inválida ou fora da área do destino ignorada' : `${a.posicoes} posições inválidas ou fora da área do destino ignoradas`)
  if (a.uids) m.push(`${pl(a.uids, 'identificador repetido refeito', 'identificadores repetidos refeitos')} (marcações de "Feito" podem se perder)`)
  if (a.uidsInvalidos) m.push(`${pl(a.uidsInvalidos, 'identificador inválido refeito', 'identificadores inválidos refeitos')} (marcações de "Feito" podem se perder)`)
  if (a.capas) m.push(pl(a.capas, 'capa ignorada', 'capas ignoradas'))
  if (a.curadoria) m.push(`${pl(a.curadoria, 'avaliação da curadoria ignorada', 'avaliações da curadoria ignoradas')} (local desconhecido ou valor inválido)`)
  if (a.limites) m.push('Limites do esforço inválidos ignorados (valem os padrões)')
  if (a.grupo) m.push(`${pl(a.grupo, 'pessoa do grupo ignorada', 'pessoas do grupo ignoradas')} (faixa inválida)`)
  if (a.cambio) m.push('Câmbio inválido ignorado')
  if (a.eventos) m.push(`${pl(a.eventos, 'evento ignorado', 'eventos ignorados')} (${a.eventos === 1 ? 'inválido' : 'inválidos'})`)
  if (a.lancamentos) m.push(`${pl(a.lancamentos, 'lançamento de custos ignorado', 'lançamentos de custos ignorados')} (${a.lancamentos === 1 ? 'inválido' : 'inválidos'})`)
  return m
}

// { erro } | { bruto, plano, avisos (mensagens), migrado }. opcoes: { migracoes, atual } (testes)
export function lerPlano(texto, byId, opcoes) {
  let bruto
  try { bruto = JSON.parse(texto) } catch { return { erro: MSG_JSON } }
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto) || !Array.isArray(bruto.days)) return { erro: MSG_FORMATO }
  try {
    const m = migrarPlano(bruto, opcoes)
    const a = novosAvisos()
    a.versao = m.versaoInvalida
    const plano = normalizarPlano(m.plano, byId, a)
    return { bruto, plano, avisos: mensagensDeAvisos(a), migrado: m.migrado }
  } catch (e) {
    if (e instanceof ErroPlano) return { erro: e.message }
    console.warn('Plano com formato inesperado:', e)
    return { erro: MSG_INESPERADO } // nada é importado
  }
}

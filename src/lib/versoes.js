// Cópias de segurança do plano neste aparelho (antes de importar, proposta inicial, limpar e
// restaurar), resumo para comparar planos e aviso de arquivo mais antigo. Funções puras; o
// armazenamento entra como parâmetro (localStorage no app, memória nos testes).
import { normalizarLimites, LIMITES_PADRAO } from './calculos.js'

export const VERSOES_MAX = 10
export const CHAVE_VERSOES = 'nyc2027-versoes-v1'
export const CHAVE_EDITADO = 'nyc2027-editado-v1'

const temTexto = v => typeof v === 'string' && v.trim() !== ''
const objeto = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}

// limites do esforço diferentes dos padrões (os padrões valem sem eles)
export const limitesProprios = p => { const l = normalizarLimites(p?.limitesEsforco); return l && (l.leve !== LIMITES_PADRAO.leve || l.moderado !== LIMITES_PADRAO.moderado) ? l : null }

export function resumoPlano(p) {
  const dias = Array.isArray(p?.days) ? p.days : []
  const paradas = dias.flatMap(d => (Array.isArray(d?.stops) ? d.stops : []))
  const cur = Object.values(objeto(p?.curadoria)).map(objeto)
  return {
    dias: dias.length,
    paradas: paradas.length,
    avaliacoes: cur.filter(e => e.c).length,
    notas: dias.filter(d => temTexto(d?.note)).length + paradas.filter(s => temTexto(s?.note)).length + cur.filter(e => temTexto(e.nota)).length,
    capas: Object.keys(objeto(p?.covers)).length,
    pessoas: Array.isArray(p?.grupo?.pessoas) ? p.grupo.pessoas.length : 0,
    lancamentos: Array.isArray(p?.lancamentos) ? p.lancamentos.length : 0,
    eventos: Array.isArray(p?.eventos) ? p.eventos.length : 0,
    reservas: (p?.days || []).reduce((n, d) => n + (d.stops || []).filter(s => s?.reserva).length, 0),
    fotosOcultas: Object.values(objeto(p?.fotosOcultas)).reduce((n, l) => n + (Array.isArray(l) ? l.length : 0), 0),
    limites: limitesProprios(p) ? 1 : 0,
  }
}

const LINHAS = [['dias', 'Dias'], ['paradas', 'Paradas'], ['avaliacoes', 'Avaliações'], ['notas', 'Notas'], ['capas', 'Capas escolhidas'], ['pessoas', 'Grupo (pessoas)'], ['lancamentos', 'Lançamentos de custos'], ['reservas', 'Reservas'], ['eventos', 'Eventos'], ['fotosOcultas', 'Fotos escondidas'], ['limites', 'Limites do esforço próprios']]
// o grupo é digitado à mão (idades, alturas): perder num import é perder trabalho
const PERDA_IMPORTA = new Set(['paradas', 'avaliacoes', 'notas', 'pessoas', 'lancamentos', 'reservas', 'eventos', 'fotosOcultas', 'limites'])

export function compararPlanos(atual, arquivo) {
  const a = resumoPlano(atual), b = resumoPlano(arquivo)
  return LINHAS.map(([campo, rotulo]) => ({ campo, rotulo, atual: a[campo], arquivo: b[campo], perde: PERDA_IMPORTA.has(campo) && b[campo] < a[campo] }))
}

export function lerVersoes(storage) {
  try {
    const l = JSON.parse(storage.getItem(CHAVE_VERSOES))
    return Array.isArray(l) ? l.filter(v => v && Array.isArray(v.plano?.days)) : []
  } catch {
    return []
  }
}

// Nova cópia primeiro; sem espaço, descarta as mais antigas (nunca a nova). false = nem a nova coube.
export function salvarVersao(storage, versao, max = VERSOES_MAX) {
  const anteriores = lerVersoes(storage)
  // igual à cópia mais recente: não guarda de novo (importar o mesmo arquivo duas vezes não gasta cópias)
  if (anteriores[0] && JSON.stringify(anteriores[0].plano) === JSON.stringify(versao.plano)) return true
  const lista = [versao, ...anteriores].slice(0, max)
  while (lista.length) {
    try {
      storage.setItem(CHAVE_VERSOES, JSON.stringify(lista))
      return true
    } catch {
      if (lista.length === 1) return false
      lista.pop()
    }
  }
  return false
}

export function maisAntigo(exportedIso, editadoIso) {
  const a = Date.parse(exportedIso), b = Date.parse(editadoIso)
  return !Number.isNaN(a) && !Number.isNaN(b) && a < b
}

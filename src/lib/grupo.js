// Perfil do grupo: uma linha por pessoa, sem nome ("Pessoa 1", "Pessoa 2"… pela ordem), com faixa e
// idade/altura opcionais. Dado pessoal: fica só no navegador e no plano exportado (OneDrive), nunca no
// código, nos testes ou nos documentos do repositório. Funções puras.
import { uid } from '../data/proposta.js'

export const FAIXAS = [
  { k: 'adulto', rotulo: 'Adulto', plural: 'adultos' },
  { k: 'crianca', rotulo: 'Criança', plural: 'crianças' },
  { k: 'idoso', rotulo: 'Idoso', plural: 'idosos' },
]
const FAIXA = Object.fromEntries(FAIXAS.map(f => [f.k, f]))
export const PESSOAS_MAX = 20
const inteiro = (v, min, max) => Number.isInteger(v) && v >= min && v <= max

export const novaPessoa = (faixa = 'adulto') => ({ uid: uid(), faixa })

// grupo válido ou undefined (não configurado): faixa obrigatória; idade 0–120 e altura 40–250 cm inteiras
// info (opcional): { acima } = pessoas válidas cortadas pelo limite (o aviso diz o limite, não "inválidas")
export function normalizarGrupo(g, info = null) {
  if (!g || typeof g !== 'object' || !Array.isArray(g.pessoas)) return undefined
  const vistos = new Set()
  const uidUnico = u => { const ok = typeof u === 'string' && u && !vistos.has(u) ? u : uid(); vistos.add(ok); return ok }
  const validas = g.pessoas.filter(p => p && typeof p === 'object' && typeof p.faixa === 'string' && Object.hasOwn(FAIXA, p.faixa))
  if (info) info.acima = Math.max(0, validas.length - PESSOAS_MAX)
  const pessoas = validas
    .slice(0, PESSOAS_MAX)
    .map(p => ({
      uid: uidUnico(p.uid),
      faixa: p.faixa,
      ...(inteiro(p.idade, 0, 120) && { idade: p.idade }),
      ...(inteiro(p.alturaCm, 40, 250) && { alturaCm: p.alturaCm }),
    }))
  if (!pessoas.length) return undefined
  return { pessoas, ...(g.contextoIA === true && { contextoIA: true }) }
}

export function resumoGrupo(g) {
  const r = { total: 0, adulto: 0, crianca: 0, idoso: 0, texto: '' }
  for (const p of g?.pessoas || []) if (FAIXA[p.faixa]) { r[p.faixa]++; r.total++ }
  if (!r.total) return r
  const partes = FAIXAS.filter(f => r[f.k]).map(f => `${r[f.k]} ${r[f.k] === 1 ? f.rotulo.toLowerCase() : f.plural}`)
  r.texto = `${r.total} ${r.total === 1 ? 'pessoa' : 'pessoas'}: ${partes.join(', ')}`
  return r
}

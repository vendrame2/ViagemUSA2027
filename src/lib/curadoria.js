// Curadoria pessoal: a classificação de quem monta o roteiro para cada local do catálogo.
// Fica em plan.curadoria = { "<id>": { c?: classe, nota?: texto } }; local ausente = não avaliado.

export const CLASSES = [
  { k: 'imperdivel', rotulo: 'Imperdível', curto: 'Imperdível' },
  { k: 'quero', rotulo: 'Quero conhecer', curto: 'Quero' },
  { k: 'talvez', rotulo: 'Talvez', curto: 'Talvez' },
  { k: 'alternativa', rotulo: 'Alternativa', curto: 'Alternativa' },
  { k: 'descartado', rotulo: 'Descartado', curto: 'Descartado' },
]
export const NAO_AVALIADO = 'nao_avaliado'
export const NOTA_MAX = 500

const CHAVES = new Set(CLASSES.map(c => c.k))

// Mantém só IDs do catálogo, classes conhecidas e notas de texto (cortadas no limite)
export function normalizarCuradoria(c, byId) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return {}
  const res = {}
  for (const [id, e] of Object.entries(c)) {
    if (!Object.hasOwn(byId, id) || !e || typeof e !== 'object' || Array.isArray(e)) continue
    const item = {}
    if (CHAVES.has(e.c)) item.c = e.c
    if (typeof e.nota === 'string' && e.nota.trim()) item.nota = e.nota.slice(0, NOTA_MAX)
    if (Object.keys(item).length) res[id] = item
  }
  return res
}

export function classeDe(curadoria, id) {
  const c = curadoria?.[id]?.c
  return CHAVES.has(c) ? c : NAO_AVALIADO
}

export function contarClasses(curadoria, ids) {
  const n = Object.fromEntries([...CLASSES.map(c => [c.k, 0]), [NAO_AVALIADO, 0]])
  for (const id of ids) n[classeDe(curadoria, id)]++
  return n
}

// Próximo não avaliado depois do atual, na ordem da lista (= ordem dos IDs); dá a volta.
// O atual pode não estar na lista (ex.: saiu pelo filtro "Não avaliado" ao ser classificado).
export function proximoNaoAvaliado(lista, curadoria, atualId) {
  const candidatos = lista.filter(id => id !== atualId && classeDe(curadoria, id) === NAO_AVALIADO)
  return candidatos.find(id => id > atualId) ?? candidatos[0] ?? null
}

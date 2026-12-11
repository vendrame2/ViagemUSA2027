// Consolidação de uma rodada de pesquisa no locais-detalhes.json publicado
// (regras: docs/contrato-dados/LOCAIS_DETALHES_SCHEMA.md §11). Função pura: não grava nada.
import { validarDetalhes, fontesDoRegistro, ciclosDeRelacao } from './validar.mjs'

const temValor = e => !!e && typeof e === 'object' && !Array.isArray(e) && 'valor' in e

export function mesclarRodada(consolidado, rodada, catalogo, { hoje = new Date().toISOString().slice(0, 10) } = {}) {
  const avisos = [], erros = []
  if (rodada?.exemplo === true) return { resultado: null, avisos, erros: ['arquivo de exemplo (exemplo=true) não pode ser consolidado'] }

  const vr = validarDetalhes(rodada, catalogo, { modo: 'rodada' })
  if (vr.erros.length) return { resultado: null, avisos, erros: vr.erros.map(e => 'rodada: ' + e) }

  const res = structuredClone(consolidado)
  delete res.rodada
  delete res.exemplo

  // fontes: união por chave; mesma chave com URL diferente é conflito
  for (const [k, f] of Object.entries(rodada.fontes)) {
    if (res.fontes[k] && res.fontes[k].url !== f.url) erros.push(`conflito de fonte "${k}": ${res.fontes[k].url} ≠ ${f.url} (renomeie a chave na rodada)`)
    else res.fontes[k] = f
  }
  if (erros.length) return { resultado: null, avisos, erros }

  // locais: substituição do registro inteiro, com avisos de antiguidade e de campos removidos
  for (const [id, novo] of Object.entries(rodada.locais)) {
    const antigo = res.locais[id]
    if (antigo && novo.verificado_em < antigo.verificado_em) {
      avisos.push(`${id}: verificado_em mais antigo na rodada (${novo.verificado_em}) que no consolidado (${antigo.verificado_em}); mantido o consolidado`)
      continue
    }
    if (antigo) {
      const removidos = Object.keys(antigo).filter(k => !(k in novo))
      // campo que tinha valor e voltou sem ele (desconhecido/não se aplica) também é perda de informação
      const semValor = Object.keys(antigo).filter(k => k in novo && temValor(antigo[k]) && !temValor(novo[k]))
      if (removidos.length) avisos.push(`${id}: substituição remove ${removidos.join(', ')}`)
      if (semValor.length) avisos.push(`${id}: substituição deixa sem valor ${semValor.join(', ')}`)
    }
    res.locais[id] = novo
  }

  // correções: acrescentadas sem duplicatas (id + campo + sugerido)
  const chave = c => JSON.stringify([c.id, c.campo, c.sugerido ?? null])
  const correcoes = [...(res.correcoes_sugeridas || [])]
  const vistas = new Set(correcoes.map(chave))
  for (const c of rodada.correcoes_sugeridas || []) if (!vistas.has(chave(c))) { vistas.add(chave(c)); correcoes.push(c) }
  if (correcoes.length) res.correcoes_sugeridas = correcoes
  else delete res.correcoes_sugeridas

  // limpeza: fontes sem uso saem, exceto as referenciadas por correções
  const usadas = new Set(correcoes.map(c => c.fonte).filter(Boolean))
  for (const r of Object.values(res.locais)) for (const f of fontesDoRegistro(r)) usadas.add(f)
  for (const k of Object.keys(res.fontes)) if (!usadas.has(k)) delete res.fontes[k]

  const ciclos = ciclosDeRelacao(res.locais)
  if (ciclos.length) return { resultado: null, avisos, erros: ciclos }

  res.gerado_em = hoje
  const vc = validarDetalhes(res, catalogo, { modo: 'consolidado' })
  if (vc.erros.length) return { resultado: null, avisos, erros: vc.erros.map(e => 'consolidado: ' + e) }
  return { resultado: res, avisos, erros }
}

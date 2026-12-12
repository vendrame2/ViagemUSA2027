// Consolidação de uma rodada de pesquisa no locais-detalhes.json publicado
// (regras: docs/contrato-dados/LOCAIS_DETALHES_SCHEMA.md §11). Função pura: não grava nada.
import { validarDetalhes, fontesDoRegistro, ciclosDeRelacao } from './validar.mjs'

const temValor = e => !!e && typeof e === 'object' && !Array.isArray(e) && 'valor' in e

// URL de fonte comparável: sem fragmento, sem barra final, sem parâmetros de rastreio (utm_*, fbclid,
// gclid), host em minúsculas (a mesma página não é conflito)
const RASTREIO = /^(utm_.*|fbclid|gclid)$/i
export function normalizarUrl(url) {
  try {
    const u = new URL(url)
    u.hash = ''
    for (const k of [...u.searchParams.keys()]) if (RASTREIO.test(k)) u.searchParams.delete(k)
    return (u.protocol + '//' + u.host.toLowerCase() + u.pathname.replace(/\/+$/, '') + u.search)
  } catch { return String(url || '').trim().replace(/\/+$/, '') }
}
// data AAAA-MM-DD no relógio local (gerado_em não pode virar o dia seguinte à noite, como no UTC)
export function dataLocal(d = new Date()) {
  const z = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`
}
// campos que não são informação pesquisada (identificação do registro)
const CAMPOS_DO_REGISTRO = new Set(['verificado_em', 'categoria'])

export function mesclarRodada(consolidado, rodada, catalogo, { hoje = dataLocal() } = {}) {
  const avisos = [], erros = []
  // resumo do que mudou, para a revisão antes do commit
  const novos = [], porCampo = {}, removidosPorLocal = []
  const conta = (campo, tipo) => { porCampo[campo] = porCampo[campo] || { acrescentado: 0, substituído: 0 }; porCampo[campo][tipo]++ }
  const complemento = rodada?.modo === 'complemento'
  if (rodada?.exemplo === true) return { resultado: null, avisos, erros: ['arquivo de exemplo (exemplo=true) não pode ser consolidado'] }

  const vr = validarDetalhes(rodada, catalogo, { modo: 'rodada' })
  if (vr.erros.length) return { resultado: null, avisos, erros: vr.erros.map(e => 'rodada: ' + e) }

  const res = structuredClone(consolidado)
  delete res.rodada
  delete res.exemplo
  delete res.modo

  // fontes: união por chave; mesma chave com URL diferente é conflito
  for (const [k, f] of Object.entries(rodada.fontes)) {
    if (res.fontes[k] && normalizarUrl(res.fontes[k].url) !== normalizarUrl(f.url)) erros.push(`conflito de fonte "${k}": ${res.fontes[k].url} ≠ ${f.url} (renomeie a chave na rodada)`)
    else res.fontes[k] = f
  }
  if (erros.length) return { resultado: null, avisos, erros }

  // locais: no complemento, campo a campo (o resto do registro fica); no completo, substituição do
  // registro inteiro. Avisos de antiguidade e de campos removidos ou sem valor
  for (const [id, novo] of Object.entries(rodada.locais)) {
    const antigo = res.locais[id]
    if (antigo && novo.verificado_em < antigo.verificado_em) {
      avisos.push(`${id}: verificado_em mais antigo na rodada (${novo.verificado_em}) que no consolidado (${antigo.verificado_em}); mantido o consolidado`)
      continue
    }
    if (!antigo) {
      novos.push(id)
      res.locais[id] = novo
      continue
    }
    if (complemento) {
      const r = { ...antigo, verificado_em: novo.verificado_em }
      for (const [campo, valor] of Object.entries(novo)) {
        if (CAMPOS_DO_REGISTRO.has(campo)) continue
        if (temValor(antigo[campo]) && !temValor(valor)) { avisos.push(`${id}: ${campo} voltou sem valor; mantido o consolidado`); continue }
        conta(campo, temValor(antigo[campo]) ? 'substituído' : 'acrescentado')
        r[campo] = valor
      }
      res.locais[id] = r
      continue
    }
    {
      for (const campo of Object.keys(novo)) if (!CAMPOS_DO_REGISTRO.has(campo)) conta(campo, temValor(antigo[campo]) ? 'substituído' : 'acrescentado')
      const removidos = Object.keys(antigo).filter(k => !(k in novo))
      // campo que tinha valor e voltou sem ele (desconhecido/não se aplica) também é perda de informação
      const semValor = Object.keys(antigo).filter(k => k in novo && temValor(antigo[k]) && !temValor(novo[k]))
      if (removidos.length) { avisos.push(`${id}: substituição remove ${removidos.join(', ')}`); removidosPorLocal.push(`${id}: removidos ${removidos.join(', ')}`) }
      if (semValor.length) avisos.push(`${id}: substituição deixa sem valor ${semValor.join(', ')}`)
      res.locais[id] = novo
    }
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
  const resumo = []
  if (novos.length) resumo.push(novos.length === 1 ? '1 local novo' : `${novos.length} locais novos`)
  resumo.push(...removidosPorLocal)
  for (const [campo, n] of Object.entries(porCampo).sort(([a], [b]) => a.localeCompare(b))) {
    const partes = [n.acrescentado && `${n.acrescentado} acrescentado${n.acrescentado > 1 ? 's' : ''}`, n.substituído && `${n.substituído} substituído${n.substituído > 1 ? 's' : ''}`].filter(Boolean)
    resumo.push(`${campo}: ${partes.join(', ')}`)
  }
  return { resultado: res, avisos, erros, resumo }
}

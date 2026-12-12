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
    return (u.protocol + '//' + u.host.toLowerCase().replace(/^www\./, '') + u.pathname.replace(/\/+$/, '') + u.search) // www. ou não: a mesma página
  } catch { return String(url || '').trim().replace(/\/+$/, '') }
}
// data AAAA-MM-DD no relógio local (gerado_em não pode virar o dia seguinte à noite, como no UTC)
export function dataLocal(d = new Date()) {
  const z = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`
}
// campos que não são informação pesquisada (identificação do registro)
const CAMPOS_DO_REGISTRO = new Set(['verificado_em', 'categoria'])

// rejeitarExemplo (a linha de comando): recusa rodada com fontes de exemplo (example.org, "[EXEMPLO]")
export function mesclarRodada(consolidado, rodada, catalogo, { hoje = dataLocal(), rejeitarExemplo = false } = {}) {
  const avisos = [], erros = []
  // resumo do que mudou, para a revisão antes do commit
  const novos = [], porCampo = {}, removidosPorLocal = []
  const conta = (campo, tipo) => { porCampo[campo] = porCampo[campo] || { acrescentado: 0, substituído: 0 }; porCampo[campo][tipo]++ }
  const complemento = rodada?.modo === 'complemento'
  if (rodada?.exemplo === true) return { resultado: null, avisos, erros: ['arquivo de exemplo (exemplo=true) não pode ser consolidado'] }

  const vr = validarDetalhes(rodada, catalogo, { modo: 'rodada', rejeitarExemplo })
  if (vr.erros.length) return { resultado: null, avisos, erros: vr.erros.map(e => 'rodada: ' + e) }

  const res = structuredClone(consolidado)
  const fontesAntes = new Set(Object.keys(res.fontes || {}))
  let mudouLocal = false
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
      mudouLocal = true
      continue
    }
    if (complemento) {
      const r = { ...antigo }
      let aceitos = 0
      if (novo.categoria && antigo.categoria && novo.categoria !== antigo.categoria) avisos.push(`${id}: categoria "${novo.categoria}" diferente da consolidada ("${antigo.categoria}"); ignorada`)
      for (const [campo, valor] of Object.entries(novo)) {
        if (CAMPOS_DO_REGISTRO.has(campo)) continue
        if (temValor(antigo[campo]) && !temValor(valor)) { avisos.push(`${id}: ${campo} voltou sem valor; mantido o consolidado`); continue }
        // "não se aplica" é informação: não vira "desconhecido"
        if (antigo[campo]?.status === 'nao_se_aplica' && valor?.status === 'desconhecido') { avisos.push(`${id}: ${campo} era "não se aplica" e voltou "desconhecido"; mantido o consolidado`); continue }
        conta(campo, temValor(antigo[campo]) ? 'substituído' : 'acrescentado')
        r[campo] = valor
        aceitos++
      }
      // a data de verificação só avança se algum campo foi aceito
      if (aceitos) { r.verificado_em = novo.verificado_em; mudouLocal = true } else avisos.push(`${id}: nenhum campo aceito; verificado_em mantido`)
      res.locais[id] = r
      continue
    }
    mudouLocal = true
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

  // nada mudou (todo local pulado ou recusado, sem correção nova): a linha de comando não grava
  const correcoesNovas = correcoes.length !== (consolidado.correcoes_sugeridas || []).length
  const fontesDepois = new Set(Object.keys(res.fontes))
  const acrescentadas = [...fontesDepois].filter(k => !fontesAntes.has(k)).sort()
  const removidas = [...fontesAntes].filter(k => !fontesDepois.has(k)).sort()
  // também quando a rodada traz exatamente o que já está consolidado (mesclar duas vezes o mesmo arquivo)
  const estavel = v => (Array.isArray(v) ? v.map(estavel) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, estavel(v[k])])) : v)
  const essencia = c => { const { gerado_em, rodada: _r, exemplo: _e, modo: _m, ...resto } = c; return JSON.stringify(estavel(resto)) } // eslint-disable-line no-unused-vars
  if ((!mudouLocal && !correcoesNovas && !acrescentadas.length && !removidas.length) || essencia(res) === essencia(consolidado))
    return { resultado: structuredClone(consolidado), avisos, erros, resumo: ['nada mudou'], inalterado: true }

  res.gerado_em = hoje
  const vc = validarDetalhes(res, catalogo, { modo: 'consolidado' })
  if (vc.erros.length) return { resultado: null, avisos, erros: vc.erros.map(e => 'consolidado: ' + e) }
  const resumo = []
  if (novos.length) resumo.push(novos.length === 1 ? '1 local novo' : `${novos.length} locais novos`)
  resumo.push(...removidosPorLocal)
  if (acrescentadas.length) resumo.push(`fontes acrescentadas: ${acrescentadas.join(', ')}`)
  if (removidas.length) resumo.push(`fontes removidas: ${removidas.join(', ')}`)
  for (const [campo, n] of Object.entries(porCampo).sort(([a], [b]) => a.localeCompare(b))) {
    const partes = [n.acrescentado && `${n.acrescentado} acrescentado${n.acrescentado > 1 ? 's' : ''}`, n.substituído && `${n.substituído} substituído${n.substituído > 1 ? 's' : ''}`].filter(Boolean)
    resumo.push(`${campo}: ${partes.join(', ')}`)
  }
  return { resultado: res, avisos, erros, resumo }
}

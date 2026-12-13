// Validador do contrato locais-detalhes (docs/contrato-dados/LOCAIS_DETALHES_SCHEMA.md):
// JSON Schema (Ajv, draft 2020-12) + as regras que o schema não expressa.
// Uso em Node (testes e linha de comando); nunca entra no bundle do app.
import Ajv2020 from 'ajv/dist/2020.js'
import fs from 'node:fs'
import { normalizarUrl } from './url.mjs'

export const LIMITES = {
  bytesPorLocal: 3000,        // teto por registro
  locaisPorRodada: 20,        // lotes do pedido (§11)
  mediaPorRodada: 2750,       // garante 186 locais + fontes dentro do consolidado
  bytesArquivo: 560 * 1024,   // 573.440 bytes
  fontesPorLocal: 4,
}

const schema = JSON.parse(fs.readFileSync(new URL('../../docs/contrato-dados/locais-detalhes.schema.json', import.meta.url), 'utf8'))
const ajv = new Ajv2020({ allErrors: true, strict: false })
const validarSchema = ajv.compile(schema)

export const bytesJson = o => Buffer.byteLength(JSON.stringify(o), 'utf8')

// chaves de fontes publicadas usadas por um registro (campos, curiosidades, relação e fontes_editoriais)
export function fontesDoRegistro(registro) {
  const usadas = new Set()
  JSON.stringify(registro, (k, v) => {
    if (k === 'fonte' && typeof v === 'string' && v !== 'curadoria') usadas.add(v)
    if (k === 'fontes_editoriais' && Array.isArray(v)) v.forEach(f => usadas.add(f))
    return v
  })
  return usadas
}

// fontes distintas de um registro: duas chaves com a mesma página contam uma vez (limite de 4)
export function contarFontesDistintas(usadas, fontes) {
  return new Set([...usadas].map(f => (fontes?.[f]?.url ? normalizarUrl(fontes[f].url) : f))).size
}
// data AAAA-MM-DD que existe no calendário (2026-02-30 não)
const dataExiste = s => { if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return true; const t = Date.parse(s + 'T12:00:00Z'); return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s }

const minutos = hhmm => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m }

// "/locais/NYC-01-03/precos/valor/tipo" → "NYC-01-03 › precos.valor.tipo" (o local e o campo, para corrigir)
function ondeNoArquivo(caminho) {
  const p = (caminho || '').split('/').filter(Boolean)
  if (p[0] === 'locais' && p[1]) return p.length > 2 ? `${p[1]} › ${p.slice(2).join('.')}` : p[1]
  return p.length ? p.join('.') : '(raiz)'
}

// Valida um arquivo de detalhes. modo 'rodada' aplica também a média por local.
export function validarDetalhes(dados, catalogo, { modo = 'rodada', rejeitarExemplo = false } = {}) {
  const erros = [], avisos = []
  if (!validarSchema(dados)) {
    for (const e of validarSchema.errors) {
      if (e.keyword === 'if') continue // o erro de verdade vem do "then" logo antes
      const p = e.params || {}
      const qual = p.additionalProperty || p.unevaluatedProperty
      const extra = qual ? `: "${qual}"` : p.allowedValues ? ' ' + JSON.stringify(p.allowedValues) : p.allowedValue !== undefined ? ` (${JSON.stringify(p.allowedValue)})` : ''
      erros.push(`schema ${ondeNoArquivo(e.instancePath)}: ${e.message}${extra}`)
    }
  }
  if (dados?.exemplo === true) avisos.push('arquivo marcado como exemplo (exemplo=true): não pode ser consolidado')
  if (modo === 'consolidado' && dados?.modo !== undefined) erros.push('"modo" só vale numa rodada (a mesclagem o tira do consolidado)')
  if (!dataExiste(dados?.gerado_em)) erros.push(`gerado_em com data que não existe (${dados.gerado_em})`)
  for (const [k, f] of Object.entries(dados?.fontes && typeof dados.fontes === 'object' ? dados.fontes : {})) if (!dataExiste(f?.consultado_em)) erros.push(`fonte "${k}": consultado_em com data que não existe (${f.consultado_em})`)
  if (modo === 'rodada' && dados?.locais && typeof dados.locais === 'object' && Object.keys(dados.locais).length > LIMITES.locaisPorRodada)
    erros.push(`${Object.keys(dados.locais).length} locais na rodada (máx. ${LIMITES.locaisPorRodada}): divida em lotes`)
  // fontes de exemplo copiadas do modelo (a IA às vezes devolve o exemplo): recusadas na linha de comando
  if (rejeitarExemplo) {
    for (const [k, f] of Object.entries(dados?.fontes || {})) {
      if (/(^|\.)example\.(org|com|net)$/i.test((() => { try { return new URL(f?.url).hostname } catch { return '' } })())) erros.push(`fonte "${k}": URL de exemplo (${f.url})`)
      if (/\[EXEMPLO\]/.test(f?.titulo || '')) erros.push(`fonte "${k}": título de exemplo ("[EXEMPLO]")`)
    }
  }

  const ids = new Set(catalogo.items.map(i => i.id))
  const locais = dados && typeof dados.locais === 'object' && dados.locais ? dados.locais : {}
  const fontes = dados && typeof dados.fontes === 'object' && dados.fontes ? dados.fontes : {}
  const bytesPorLocal = {}

  for (const [id, r] of Object.entries(locais)) {
    if (!r || typeof r !== 'object') continue
    if (!ids.has(id)) erros.push(`${id}: ID não existe no catálogo`)

    const usadas = fontesDoRegistro(r)
    for (const f of usadas) if (!fontes[f]) erros.push(`${id}: fonte "${f}" não existe em fontes`)
    const distintas = contarFontesDistintas(usadas, fontes)
    if (distintas > LIMITES.fontesPorLocal) erros.push(`${id}: ${distintas} fontes (máx. ${LIMITES.fontesPorLocal})`)
    if (!dataExiste(r.verificado_em)) erros.push(`${id}: verificado_em com data que não existe (${r.verificado_em})`)

    const b = bytesJson(r)
    bytesPorLocal[id] = b
    if (b > LIMITES.bytesPorLocal) erros.push(`${id}: ${b} bytes (máx. ${LIMITES.bytesPorLocal})`)

    const d = r.duracao_min?.valor
    if (d && ((d.minima ?? 0) > d.recomendada || (d.maxima ?? Infinity) < d.recomendada)) {
      erros.push(`${id}: duracao_min fora de ordem (minima ≤ recomendada ≤ maxima)`)
    }

    for (const [dia, intervalos] of Object.entries(r.horarios?.valor?.semana || {})) {
      for (const iv of Array.isArray(intervalos) ? intervalos : []) {
        const [ini, fim] = String(iv).split('-')
        if (ini && fim && minutos(ini) >= minutos(fim)) erros.push(`${id}: horarios.semana.${dia} intervalo ${iv} com início ≥ fim`)
      }
    }

    if (r.relacao?.parte_de) {
      if (r.relacao.parte_de === id) erros.push(`${id}: relacao.parte_de aponta para si mesmo`)
      else if (!ids.has(r.relacao.parte_de)) erros.push(`${id}: relacao.parte_de ${r.relacao.parte_de} não existe no catálogo`)
    }
    for (const x of Array.isArray(r.relacionados) ? r.relacionados : []) {
      if (x === id) erros.push(`${id}: relacionados contém o próprio ID`)
      else if (!ids.has(x)) erros.push(`${id}: relacionados ${x} não existe no catálogo`)
    }
  }

  erros.push(...ciclosDeRelacao(locais))

  for (const c of Array.isArray(dados?.correcoes_sugeridas) ? dados.correcoes_sugeridas : []) {
    if (c?.id && !ids.has(c.id)) erros.push(`correção ${c.id}: ID não existe no catálogo`)
    if (c?.fonte && !fontes[c.fonte]) erros.push(`correção ${c.id}: fonte "${c.fonte}" não existe em fontes`)
  }

  const tamanhos = Object.values(bytesPorLocal)
  if (modo === 'rodada' && tamanhos.length) {
    const media = Math.round(tamanhos.reduce((a, b) => a + b, 0) / tamanhos.length)
    if (media > LIMITES.mediaPorRodada) erros.push(`média de ${media} bytes por local (máx. ${LIMITES.mediaPorRodada} por rodada)`)
  }
  const total = bytesJson(dados ?? null)
  if (total > LIMITES.bytesArquivo) erros.push(`arquivo com ${total} bytes (máx. ${LIMITES.bytesArquivo})`)

  return { erros, avisos, bytesPorLocal, total }
}

// Ciclos em relacao.parte_de (A → B → … → A)
export function ciclosDeRelacao(locais) {
  const erros = [], vistos = new Set()
  for (const inicio of Object.keys(locais)) {
    const caminho = []
    let atual = inicio
    while (atual && locais[atual]?.relacao?.parte_de && !vistos.has(atual)) {
      if (caminho.includes(atual)) { erros.push(`ciclo em relacao.parte_de: ${[...caminho.slice(caminho.indexOf(atual)), atual].join(' → ')}`); break }
      caminho.push(atual)
      atual = locais[atual].relacao.parte_de
    }
    caminho.forEach(c => vistos.add(c))
  }
  return erros
}

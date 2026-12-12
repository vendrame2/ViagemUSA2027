// Pedido da rodada complementar (#21): o texto para colar numa IA externa com só os locais e os campos
// que faltam no consolidado, em lotes de até 20. A resposta volta como rodada em modo "complemento"
// (docs/contrato-dados/LOCAIS_DETALHES_SCHEMA.md §11). Funções puras: não gravam nada.

export const CAMPOS_RODADA_2 = ['precos', 'reserva', 'horarios', 'endereco']
export const TAMANHO_LOTE = 20
const REPO = 'https://raw.githubusercontent.com/vendrame2/ViagemUSA2027/main'

// campo que falta: ausente, ou presente só como "desconhecido" ("não se aplica" é informação)
const falta = (registro, campo) => { const e = registro?.[campo]; return !e || e.status === 'desconhecido' }

// Locais com campos faltando, na ordem da pesquisa: museus e observatórios sem preço, depois os de
// prioridade alta, depois o resto (por id dentro de cada grupo)
export function lacunas(catalogo, consolidado, campos) {
  const locais = consolidado?.locais || {}
  const lista = []
  for (const item of catalogo.items) {
    const r = locais[item.id]
    const faltam = campos.filter(c => falta(r, c))
    if (!faltam.length) continue
    lista.push({ id: item.id, nome: item.name, categoria: r?.categoria || '', regiao: catalogo.regions?.[item.region] || item.region, faltam, prio: item.prio })
  }
  const grupo = x => (['museu', 'observatorio'].includes(x.categoria) && x.faltam.includes('precos') ? 0 : x.prio === 'Alta' ? 1 : 2)
  return lista.sort((a, b) => grupo(a) - grupo(b) || a.id.localeCompare(b.id)).map(({ prio, ...x }) => x) // eslint-disable-line no-unused-vars
}

export function montarPedido({ catalogo, consolidado, campos = CAMPOS_RODADA_2, lote = 1, tamanho = TAMANHO_LOTE, hoje }) {
  const todas = lacunas(catalogo, consolidado, campos)
  const totalLotes = Math.ceil(todas.length / tamanho)
  const doLote = todas.slice((lote - 1) * tamanho, lote * tamanho)
  if (!doLote.length) return { texto: '', ids: [], lote, totalLotes }

  // fontes que os locais do lote já usam (para reaproveitar a chave); as novas levam o prefixo r2-
  const fontes = consolidado?.fontes || {}
  const usadas = [...new Set(doLote.flatMap(x => Object.values(consolidado?.locais?.[x.id] || {}).map(e => e?.fonte).filter(k => k && fontes[k])))].sort()

  const texto = `# Pesquisa turística — rodada complementar, lote ${lote} de ${totalLotes}

Complete os detalhes turísticos de ${doLote.length} atrações de Nova York (viagem de 16 a 21 de maio de 2027), **só nos campos indicados para cada uma**. O resto já está pesquisado: não repita.

## Formato da resposta

Um bloco \`\`\`json com um arquivo no contrato \`nyc2027-locais-detalhes\`, em **modo complemento**:

\`\`\`json
{
  "schema": "nyc2027-locais-detalhes",
  "versao": 1,
  "gerado_em": "${hoje}",
  "rodada": "${hoje}-c${lote}",
  "modo": "complemento",
  "fontes": { "r2-exemplo": { "titulo": "…", "url": "https://…", "consultado_em": "${hoje}" } },
  "locais": {
    "NYC-00-00": { "categoria": "(copie da tabela)", "verificado_em": "${hoje}", "precos": { "valor": { … }, "status": "confirmado", "fonte": "r2-exemplo", "referencia": "2026-12" } }
  }
}
\`\`\`

- Formato de cada campo (precos, reserva, horarios, endereco), status e limites: contrato em ${REPO}/docs/contrato-dados/LOCAIS_DETALHES_SCHEMA.md (schema: ${REPO}/docs/contrato-dados/locais-detalhes.schema.json).
- Em cada local: **copie a \`categoria\`** da tabela, ponha \`verificado_em\` (data da consulta) e **só os campos pedidos**.
- **Entrada livre** (parque, rua, praça, igreja sem ingresso): \`precos\` com \`"tipo": "gratuito"\` e status \`confirmado\` quando a fonte disser.
- **Sem reserva** (entra-se direto): \`reserva\` com \`"tipo": "nao_necessaria"\`.
- Sem informação confiável: **omita o campo** (não invente). Até 4 fontes por local, de preferência oficiais.
- **Fontes:** reaproveite as chaves abaixo quando for a mesma página; para fontes novas use chaves começando com \`r2-\` (nunca uma chave existente para outra URL).

## Fontes que esses locais já usam

${usadas.length ? usadas.map(k => `- ${k} — ${fontes[k].url}`).join('\n') : '- (nenhuma)'}

## Atrações deste lote

| id | nome | categoria | região | campos que faltam |
|---|---|---|---|---|
${doLote.map(x => `| ${x.id} | ${x.nome} | ${x.categoria} | ${x.regiao} | ${x.faltam.join(', ')} |`).join('\n')}

Depois do bloco JSON, até 5 linhas: o que ficou sem fonte e o que conferir mais perto de maio.
`
  return { texto, ids: doLote.map(x => x.id), lote, totalLotes }
}

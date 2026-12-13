// Pedido da rodada complementar (#21): o texto para colar numa IA externa com só os locais e os campos
// que faltam no consolidado, 20 por vez. A resposta volta como rodada em modo "complemento"
// (docs/contrato-dados/LOCAIS_DETALHES_SCHEMA.md §11). O texto traz tudo o que a IA precisa (formatos,
// regras, fontes para reaproveitar e o limite de fontes de cada local), sem depender de link.
// Funções puras: não gravam nada (a CLI escolhe o id da rodada e os locais já pedidos).
import fs from 'node:fs'
import { fontesDoRegistro, LIMITES } from './validar.mjs'

export const CAMPOS_RODADA_2 = ['precos', 'reserva', 'horarios', 'endereco']
export const TAMANHO_LOTE = LIMITES.locaisPorRodada
// categorias do contrato (para o local que ainda não tem registro: a tabela pede para escolher)
const CATEGORIAS = JSON.parse(fs.readFileSync(new URL('../../docs/contrato-dados/locais-detalhes.schema.json', import.meta.url), 'utf8')).$defs.local.properties.categoria.enum
const MAX_FONTES = 4

// campo que falta: ausente, ou presente só como "desconhecido" ("não se aplica" é informação)
const falta = (registro, campo) => { const e = registro?.[campo]; return !e || e.status === 'desconhecido' }

// prefixo das chaves de fontes novas, único por rodada ("2026-12-20-r3" → "n1220r3-")
export const prefixoDaRodada = rodada => {
  const m = /^\d{4}-(\d{2})-(\d{2})-r(\d{1,3})$/.exec(rodada || '')
  return m ? `n${m[1]}${m[2]}r${m[3]}-` : 'n-'
}

// Locais com campos faltando, na ordem da pesquisa: museus e observatórios sem preço, depois os de
// prioridade alta, depois o resto (por id). jaPedidos: locais já pedidos numa rodada complementar
// guardada (saem da fila, mesmo que a IA não tenha achado tudo)
export function lacunas(catalogo, consolidado, campos, jaPedidos = new Set()) {
  const locais = consolidado?.locais || {}
  const lista = []
  for (const item of catalogo.items) {
    if (jaPedidos.has(item.id)) continue
    const r = locais[item.id]
    const faltam = campos.filter(c => falta(r, c))
    if (!faltam.length) continue
    lista.push({ id: item.id, nome: item.name, categoria: r?.categoria || '(escolha)', regiao: catalogo.regions?.[item.region] || item.region, faltam, prio: item.prio })
  }
  const grupo = x => (['museu', 'observatorio'].includes(x.categoria) && x.faltam.includes('precos') ? 0 : x.prio === 'Alta' ? 1 : 2)
  return lista.sort((a, b) => grupo(a) - grupo(b) || a.id.localeCompare(b.id)).map(({ prio, ...x }) => x) // eslint-disable-line no-unused-vars
}

const FORMATOS = `| Campo | \`valor\` |
|---|---|
| \`precos\` | \`{ "tipo": "gratuito" / "fixo" / "a_partir_de" / "doacao_sugerida" / "dinamico", "moeda": "USD", "adulto"?, "crianca"?, "idoso"?, "faixa_crianca"? (≤40), "faixa_idoso"? (≤40), "gratis"? (≤60), "taxas"? (≤100), "obs_desconto"? (≤120) }\` — exige \`referencia\` (mês da fonte, "AAAA-MM") ao lado de \`valor\` |
| \`reserva\` | \`{ "tipo": "nao_necessaria" / "recomendada" / "obrigatoria", "antecedencia"? (≤60) }\` |
| \`horarios\` | \`{ "resumo" (≤140, sempre), "fechado"? (≤100), "melhor_periodo"? (≤100), "semana"? }\` — exige \`referencia\`. \`semana\`: \`{ "seg": ["10:00-17:30"], …, "dom": [] }\` (chaves seg ter qua qui sex sab dom; até 3 intervalos HH:MM-HH:MM por dia; lista vazia = fechado; dia omitido = não sabe) |
| \`endereco\` | texto de 5 a 150 caracteres, como na fonte |

Cada campo é um envelope: \`{ "valor": …, "status": "…", "fonte": "<chave>", "referencia"?: "AAAA-MM", "obs"?: "≤200" }\`.

| Status | Quando |
|---|---|
| \`confirmado\` | a fonte afirma e vale para maio de 2027 |
| \`estimado\` | dado de hoje a confirmar (preço e horário publicados hoje são \`estimado\`) |
| \`variavel\` | muda por data, sem valor estável (ex.: reserva só no pico). Nunca em \`precos\` |
| \`nao_se_aplica\` | não faz sentido: sem \`valor\` e sem \`fonte\` (ex.: \`horarios\` de espaço público aberto sempre) |

- **Entrada livre** (praça, rua, igreja, loja sem ingresso): \`precos\` com \`"tipo": "gratuito"\`, não omita.
- **Sem reserva** (entra-se direto): \`reserva\` com \`"tipo": "nao_necessaria"\`.
- **Espaço público sem horário**: \`horarios\` com \`"status": "nao_se_aplica"\`.
- Sem informação confiável: **omita o campo**. Nunca use \`null\`. Não presuma desconto de idoso.`

export function montarPedido({ catalogo, consolidado, campos = CAMPOS_RODADA_2, tamanho = TAMANHO_LOTE, hoje, rodada, jaPedidos = new Set() }) {
  const todas = lacunas(catalogo, consolidado, campos, jaPedidos)
  const doLote = todas.slice(0, tamanho)
  const restantes = Math.max(0, todas.length - doLote.length)
  if (!doLote.length) return { texto: '', ids: [], restantes: 0 }

  const fontes = consolidado?.fontes || {}
  const registro = id => consolidado?.locais?.[id] || {}
  // fontes que os locais do lote já usam, prontas para copiar (a rodada precisa trazê-las em "fontes")
  const usadas = [...new Set(doLote.flatMap(x => [...fontesDoRegistro(registro(x.id))]).filter(k => fontes[k]))].sort()
  const prefixo = prefixoDaRodada(rodada)
  const mes = String(hoje || '').slice(0, 7)

  const texto = `# Pesquisa turística — rodada complementar ${rodada}

Complete os detalhes turísticos de ${doLote.length} atrações de Nova York (viagem de 16 a 21 de maio de 2027), **só nos campos indicados para cada uma**. O resto já está pesquisado: não repita. (${restantes ? `faltam ${restantes} locais depois deste lote` : 'é o último lote'}.)

## Resposta: um bloco \`\`\`json neste formato (modo complemento)

\`\`\`json
{
  "schema": "nyc2027-locais-detalhes",
  "versao": 1,
  "gerado_em": "${hoje}",
  "rodada": "${rodada}",
  "modo": "complemento",
  "fontes": {
    "${prefixo}oficial": { "titulo": "Página oficial de visita", "url": "https://…", "consultado_em": "${hoje}" }
  },
  "locais": {
    "NYC-00-00": {
      "categoria": "(copie da tabela)",
      "verificado_em": "${hoje}",
      "precos": { "valor": { "tipo": "fixo", "moeda": "USD", "adulto": 30 }, "status": "estimado", "fonte": "${prefixo}oficial", "referencia": "${mes}" }
    }
  }
}
\`\`\`

- Mantenha \`"rodada": "${rodada}"\` e \`"modo": "complemento"\` exatamente assim.
- Em cada local: **copie a \`categoria\`** da tabela (se ela disser "(escolha)", use uma destas: ${CATEGORIAS.join(', ')}), ponha \`verificado_em\` (data da consulta) e **só os campos pedidos**.
- **Fontes:** todo \`"fonte"\` usado precisa estar em \`"fontes"\` da resposta. Para reaproveitar uma fonte da lista abaixo, **copie a linha dela sem mudar** para \`"fontes"\`. Fontes novas: chave começando com \`${prefixo}\` (letras minúsculas, números e hífen), de preferência sites oficiais.
- **Limite de ${MAX_FONTES} fontes por atração** (somando as que ela já tem): respeite a coluna "fontes" da tabela; sem vaga, reaproveite as que ela já usa.

## Formato dos campos

${FORMATOS}

## Fontes que esses locais já usam (copie a linha para "fontes" se for usar)

${usadas.length ? '```\n' + usadas.map(k => `"${k}": ${JSON.stringify(fontes[k])}`).join(',\n') + '\n```' : '(nenhuma)'}

## Atrações deste lote

| id | nome | categoria | região | campos que faltam | fontes (novas permitidas) |
|---|---|---|---|---|---|
${doLote.map(x => { const n = fontesDoRegistro(registro(x.id)).size; const vagas = Math.max(0, MAX_FONTES - n); return `| ${x.id} | ${x.nome} | ${x.categoria} | ${x.regiao} | ${x.faltam.join(', ')} | ${n} (${vagas} nova${vagas === 1 ? '' : 's'}) |` }).join('\n')}

Depois do bloco JSON, até 5 linhas: o que ficou sem fonte e o que conferir mais perto de maio.
`
  return { texto, ids: doLote.map(x => x.id), restantes }
}

// próximo id livre do dia ("2026-12-20-r3"), olhando os nomes das rodadas guardadas em dados/rodadas
export function proximaRodada(hoje, nomes) {
  const usados = nomes.map(n => new RegExp(`^${hoje}-r(\\d{1,3})\\.json$`).exec(n)).filter(Boolean).map(m => Number(m[1]))
  return `${hoje}-r${usados.length ? Math.max(...usados) + 1 : 1}`
}
// locais já pedidos em rodadas complementares guardadas (saem da fila do próximo pedido)
export function pedidosAnteriores(rodadas) {
  const ids = new Set()
  for (const r of rodadas) if (r?.modo === 'complemento') for (const id of Object.keys(r.locais || {})) ids.add(id)
  return ids
}

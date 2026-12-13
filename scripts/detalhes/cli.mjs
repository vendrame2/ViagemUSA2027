// Linha de comando do contrato locais-detalhes.
//   node scripts/detalhes/cli.mjs validar <arquivo.json>
//   node scripts/detalhes/cli.mjs mesclar <rodada.json>
//   node scripts/detalhes/cli.mjs pedido              (próximo lote da rodada complementar, em dados/pedidos/)
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { lerJson } from './arquivo.mjs'
import path from 'node:path'
import { validarDetalhes } from './validar.mjs'
import { mesclarRodada, dataLocal } from './mesclar.mjs'
import { montarPedido, proximaRodada, pedidosAnteriores, CAMPOS_RODADA_2 } from './pedido.mjs'

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..') // caminho com espaço/acento: fileURLToPath, não .pathname
const CATALOGO = path.join(RAIZ, 'src/data/locais.json')
const CONSOLIDADO = path.join(RAIZ, 'public/dados/locais-detalhes.json')
const RODADAS = path.join(RAIZ, 'dados/rodadas')

const ler = f => lerJson(fs.readFileSync(f, 'utf8'), f)
const [comando, arquivo] = process.argv.slice(2)

if (comando === 'pedido') {
  // o próximo lote é sempre o dos locais ainda não pedidos (as rodadas complemento guardadas saem da fila)
  const nomes = fs.existsSync(RODADAS) ? fs.readdirSync(RODADAS).filter(n => n.endsWith('.json')) : []
  const guardadas = nomes.map(n => { try { return ler(path.join(RODADAS, n)) } catch { return null } })
  const hoje = dataLocal()
  const rodada = proximaRodada(hoje, nomes)
  const p = montarPedido({ catalogo: ler(CATALOGO), consolidado: ler(CONSOLIDADO), campos: CAMPOS_RODADA_2, hoje, rodada, jaPedidos: pedidosAnteriores(guardadas) })
  if (!p.ids.length) { console.log('✓ nada a pedir: todos os locais com lacuna já foram pedidos'); process.exit(0) }
  const pasta = path.join(RAIZ, 'dados/pedidos')
  fs.mkdirSync(pasta, { recursive: true })
  const destino = path.join(pasta, `pedido-${rodada}.md`)
  fs.writeFileSync(destino, p.texto)
  console.log(`✓ ${p.ids.length} locais em ${path.relative(RAIZ, destino)} (depois deste, faltam ${p.restantes})`)
  console.log(`  cole o texto numa IA, salve o JSON da resposta como dados/rodadas/${rodada}.json e rode:`)
  console.log(`  npm run detalhes:validar -- dados/rodadas/${rodada}.json   e   npm run detalhes:mesclar -- dados/rodadas/${rodada}.json`)
  process.exit(0)
}

if (!['validar', 'mesclar'].includes(comando) || !arquivo) {
  console.error('uso: node scripts/detalhes/cli.mjs validar|mesclar <arquivo.json>  ou  pedido [lote]')
  process.exit(2)
}

let dados
try { dados = ler(arquivo) } catch (e) { console.error(e.message); process.exit(1) }
const catalogo = ler(CATALOGO)
const listar = (titulo, itens) => { if (itens.length) { console.log(titulo); itens.forEach(i => console.log('  - ' + i)) } }

if (comando === 'validar') {
  const r = validarDetalhes(dados, catalogo, { modo: 'rodada', rejeitarExemplo: true })
  listar('ERROS:', r.erros); listar('AVISOS:', r.avisos)
  const n = Object.keys(r.bytesPorLocal).length
  // válida sozinha: confere também se mescla (ex.: limite de 4 fontes somando as que o local já tem)
  const m = r.erros.length ? null : mesclarRodada(ler(CONSOLIDADO), dados, catalogo, { rejeitarExemplo: true })
  if (m) listar('AO MESCLAR:', m.erros)
  const ruim = r.erros.length || m?.erros.length
  console.log(`${ruim ? '✗ inválido' : '✓ válido'} — ${n} locais, ${r.total} bytes`)
  process.exit(ruim ? 1 : 0)
}

const consolidado = ler(CONSOLIDADO)
const { resultado, avisos, erros, resumo = [], inalterado } = mesclarRodada(consolidado, dados, catalogo, { rejeitarExemplo: true })
listar('ERROS:', erros); listar('AVISOS (revise antes do commit):', avisos); listar('O QUE MUDOU:', resumo)
if (!resultado) { console.log('✗ nada foi alterado'); process.exit(1) }
// todo local pulado ou recusado: o consolidado não é regravado (só mudaria a data) nem a rodada guardada
if (inalterado) { console.log('= nada mudou: consolidado e rodadas ficam como estavam'); process.exit(0) }

fs.mkdirSync(RODADAS, { recursive: true })
const nomeRodada = (dados.rodada || dados.gerado_em) + '.json'
// a cópia guardada é a auditoria: outra rodada com o mesmo id não a sobrescreve (a não ser o próprio arquivo)
const destinoRodada = path.join(RODADAS, nomeRodada)
if (fs.existsSync(destinoRodada) && path.resolve(arquivo) !== destinoRodada) { console.log(`✗ já existe dados/rodadas/${nomeRodada}: use outro id de rodada`); process.exit(1) }
fs.writeFileSync(destinoRodada, JSON.stringify(dados, null, 2) + '\n')
fs.writeFileSync(CONSOLIDADO, JSON.stringify(resultado) + '\n')
console.log(`✓ consolidado com ${Object.keys(resultado.locais).length} locais, ${Buffer.byteLength(JSON.stringify(resultado))} bytes; rodada guardada em dados/rodadas/${nomeRodada}`)

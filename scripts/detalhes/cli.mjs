// Linha de comando do contrato locais-detalhes.
//   node scripts/detalhes/cli.mjs validar <arquivo.json>
//   node scripts/detalhes/cli.mjs mesclar <rodada.json>
//   node scripts/detalhes/cli.mjs pedido [lote]      (texto da rodada complementar, em dados/pedidos/)
import fs from 'node:fs'
import path from 'node:path'
import { validarDetalhes } from './validar.mjs'
import { mesclarRodada, dataLocal } from './mesclar.mjs'
import { montarPedido, CAMPOS_RODADA_2 } from './pedido.mjs'

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')
const CATALOGO = path.join(RAIZ, 'src/data/locais.json')
const CONSOLIDADO = path.join(RAIZ, 'public/dados/locais-detalhes.json')
const RODADAS = path.join(RAIZ, 'dados/rodadas')

const ler = f => JSON.parse(fs.readFileSync(f, 'utf8'))
const [comando, arquivo] = process.argv.slice(2)

if (comando === 'pedido') {
  const lote = Number(arquivo) || 1
  const p = montarPedido({ catalogo: ler(CATALOGO), consolidado: ler(CONSOLIDADO), campos: CAMPOS_RODADA_2, lote, hoje: dataLocal() })
  if (!p.ids.length) { console.log(p.totalLotes ? `✓ não há lote ${lote}: são ${p.totalLotes} lotes` : '✓ nada faltando nos campos da rodada'); process.exit(0) }
  const pasta = path.join(RAIZ, 'dados/pedidos')
  fs.mkdirSync(pasta, { recursive: true })
  const destino = path.join(pasta, `pedido-${dataLocal()}-lote-${lote}.md`)
  fs.writeFileSync(destino, p.texto)
  console.log(`✓ lote ${lote} de ${p.totalLotes} (${p.ids.length} locais) em ${path.relative(RAIZ, destino)}`)
  console.log('  cole o texto numa IA, salve o JSON da resposta em dados/rodadas/ e rode: npm run detalhes:validar -- <arquivo> e npm run detalhes:mesclar -- <arquivo>')
  process.exit(0)
}

if (!['validar', 'mesclar'].includes(comando) || !arquivo) {
  console.error('uso: node scripts/detalhes/cli.mjs validar|mesclar <arquivo.json>  ou  pedido [lote]')
  process.exit(2)
}

let dados
try { dados = ler(arquivo) } catch (e) { console.error(`não consegui ler ${arquivo} como JSON: ${e.message}`); process.exit(1) }
const catalogo = ler(CATALOGO)
const listar = (titulo, itens) => { if (itens.length) { console.log(titulo); itens.forEach(i => console.log('  - ' + i)) } }

if (comando === 'validar') {
  const r = validarDetalhes(dados, catalogo, { modo: 'rodada' })
  listar('ERROS:', r.erros); listar('AVISOS:', r.avisos)
  const n = Object.keys(r.bytesPorLocal).length
  console.log(`${r.erros.length ? '✗ inválido' : '✓ válido'} — ${n} locais, ${r.total} bytes`)
  process.exit(r.erros.length ? 1 : 0)
}

const consolidado = ler(CONSOLIDADO)
const { resultado, avisos, erros, resumo = [] } = mesclarRodada(consolidado, dados, catalogo)
listar('ERROS:', erros); listar('AVISOS (revise antes do commit):', avisos); listar('O QUE MUDOU:', resumo)
if (!resultado) { console.log('✗ nada foi alterado'); process.exit(1) }

fs.mkdirSync(RODADAS, { recursive: true })
const nomeRodada = (dados.rodada || dados.gerado_em) + '.json'
fs.writeFileSync(path.join(RODADAS, nomeRodada), JSON.stringify(dados, null, 2) + '\n')
fs.writeFileSync(CONSOLIDADO, JSON.stringify(resultado) + '\n')
console.log(`✓ consolidado com ${Object.keys(resultado.locais).length} locais, ${Buffer.byteLength(JSON.stringify(resultado))} bytes; rodada guardada em dados/rodadas/${nomeRodada}`)

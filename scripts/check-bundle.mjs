// Orçamento: o JS carregado na abertura (entrada + modulepreload) deve ter no máximo 200 KB gzip.
// Uso: npm run build && npm run check:bundle   (LIMITE_KB=… para testar outro limite)
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const LIMITE = Number(process.env.LIMITE_KB || 200) * 1024
const dist = path.resolve('dist')
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
const base = '/ViagemUSA2027/'
const arquivos = [...html.matchAll(/<script[^>]+type="module"[^>]+src="([^"]+)"|<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g)]
  .map(m => (m[1] || m[2]).replace(base, ''))
// bibliotecas que só carregam sob demanda (fora do JS inicial), pela marca que deixam no código
const SOB_DEMANDA = [['Leaflet (mapa)', 'leafletjs.com']]
const fora = []
let total = 0
for (const f of arquivos) {
  const conteudo = fs.readFileSync(path.join(dist, f))
  for (const [nome, marca] of SOB_DEMANDA) if (conteudo.includes(marca)) fora.push(`${nome} em ${f}`)
  const gz = zlib.gzipSync(conteudo).length
  total += gz
  console.log(`${(gz / 1024).toFixed(1).padStart(7)} KB  ${f}`)
}
console.log(`${(total / 1024).toFixed(1).padStart(7)} KB  total (limite ${LIMITE / 1024} KB gzip)`)
if (!arquivos.length) { console.error('nenhum script encontrado em dist/index.html'); process.exit(1) }
if (total > LIMITE) { console.error('JS inicial acima do orçamento'); process.exit(1) }
// a marca precisa existir em algum arquivo do build: senão o detector não detecta nada (passaria calado)
const todos = fs.readdirSync(path.join(dist, 'assets')).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(dist, 'assets', f)))
for (const [nome, marca] of SOB_DEMANDA) if (!todos.some(c => c.includes(marca))) { console.error(`Marca de ${nome} ("${marca}") não está em nenhum arquivo do build: atualize SOB_DEMANDA`); process.exit(1) }
if (fora.length) { console.error(`No JS inicial, mas deveria carregar sob demanda: ${fora.join('; ')}`); process.exit(1) }

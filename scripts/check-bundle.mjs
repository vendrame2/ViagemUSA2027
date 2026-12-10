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
let total = 0
for (const f of arquivos) {
  const gz = zlib.gzipSync(fs.readFileSync(path.join(dist, f))).length
  total += gz
  console.log(`${(gz / 1024).toFixed(1).padStart(7)} KB  ${f}`)
}
console.log(`${(total / 1024).toFixed(1).padStart(7)} KB  total (limite ${LIMITE / 1024} KB gzip)`)
if (!arquivos.length) { console.error('nenhum script encontrado em dist/index.html'); process.exit(1) }
if (total > LIMITE) { console.error('JS inicial acima do orçamento'); process.exit(1) }

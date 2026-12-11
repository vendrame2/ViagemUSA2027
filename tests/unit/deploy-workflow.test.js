import { test, expect } from 'vitest'
import fs from 'node:fs'

// O contrato de detalhes promete que o deploy é bloqueado quando o consolidado sai do contrato:
// isso só vale se a action rodar os testes antes do build.
test('o deploy roda npm test antes do build', () => {
  const yml = fs.readFileSync(new URL('../../.github/workflows/deploy.yml', import.meta.url), 'utf8')
  const teste = yml.indexOf('run: npm test')
  expect(teste).toBeGreaterThan(-1)
  expect(teste).toBeLessThan(yml.indexOf('run: npm run build'))
})

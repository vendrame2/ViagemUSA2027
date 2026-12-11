import { test, expect } from 'vitest'
import fs from 'node:fs'
import catalogo from '../../src/data/locais.json'
import { validarDetalhes } from '../../scripts/detalhes/validar.mjs'

// O consolidado versionado é o que o app publica: precisa seguir o contrato (bloqueia o deploy)
const consolidado = JSON.parse(fs.readFileSync(new URL('../../public/dados/locais-detalhes.json', import.meta.url), 'utf8'))

test('consolidado publicado segue o contrato', () => {
  expect(validarDetalhes(consolidado, catalogo, { modo: 'consolidado' }).erros).toEqual([])
})

test('consolidado publicado não é arquivo de exemplo', () => {
  expect(consolidado.exemplo).toBeUndefined()
})

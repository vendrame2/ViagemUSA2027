// `test` com coletor de console: falha o teste se o app logar erro ou [Vue warn].
// Falhas de rede ("Failed to load resource", import sob demanda que não baixa) ficam de fora: são esperadas
// nos testes offline/sem rede.
import { test as base, expect } from '@playwright/test'

export const test = base.extend({
  page: async ({ page }, use) => {
    const problemas = []
    page.on('pageerror', e => problemas.push('pageerror: ' + e.message))
    page.on('console', m => {
      const t = m.text()
      if (t.includes('Failed to load resource') || t.includes('Failed to fetch dynamically imported module')) return
      if (m.type() === 'error' || t.includes('[Vue warn]')) problemas.push(`${m.type()}: ${t.slice(0, 300)}`)
    })
    await use(page)
    expect(problemas, 'erros/avisos no console').toEqual([])
  },
})
export { expect }

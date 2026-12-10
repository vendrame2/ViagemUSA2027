import { defineConfig, devices } from '@playwright/test'

// E2E contra o build servido como no GitHub Pages (base /ViagemUSA2027/).
// Usa o Google Chrome do sistema (channel 'chrome'), sem baixar navegadores.
const BASE = process.env.E2E_BASE_URL || 'http://localhost:4173/ViagemUSA2027/'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  fullyParallel: true,
  reporter: [['list']],
  // serviceWorkers 'block': requisições do SW escapariam das rotas locais dos testes (offline.spec libera)
  use: { channel: 'chrome', baseURL: BASE, trace: 'retain-on-failure', serviceWorkers: 'block' },
  projects: [
    { name: 'pc', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'celular', use: { ...devices['iPhone 13'], channel: 'chrome', defaultBrowserType: 'chromium' } },
  ],
  webServer: process.env.E2E_BASE_URL ? undefined : {
    command: 'npx vite preview --port 4173 --strictPort',
    url: BASE,
    reuseExistingServer: true,
    timeout: 120_000,
  },
})

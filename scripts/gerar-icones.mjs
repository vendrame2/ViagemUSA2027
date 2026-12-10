// Gera os ícones PNG do PWA a partir de public/icons/icon.svg (rodar uma vez: node scripts/gerar-icones.mjs)
import { chromium } from '@playwright/test'
import fs from 'node:fs'

const svg = fs.readFileSync(new URL('../public/icons/icon.svg', import.meta.url), 'utf8')
const browser = await chromium.launch({ channel: 'chrome' })
for (const tam of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: tam, height: tam } })
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{width:${tam}px;height:${tam}px;display:block}</style>${svg}`)
  await page.screenshot({ path: new URL(`../public/icons/icon-${tam}.png`, import.meta.url).pathname, omitBackground: true })
  await page.close()
}
await browser.close()
console.log('ícones gerados')

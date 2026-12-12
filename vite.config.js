import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

const BASE = '/ViagemUSA2027/'

// O GitHub Pages publica o site em https://vendrame2.github.io/ViagemUSA2027/,
// então todos os assets precisam desse prefixo (sensível a maiúsculas).
export default defineConfig({
  base: BASE,
  plugins: [
    vue(),
    // Instalável na tela inicial e utilizável sem internet. Tiles do OSM: só os já vistos
    // ficam guardados (a política do OpenStreetMap proíbe baixar o mapa com antecedência).
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'NYC 2027 · Planejador',
        short_name: 'NYC 2027',
        lang: 'pt-BR',
        display: 'standalone',
        theme_color: '#111827',
        background_color: '#ffffff',
        start_url: BASE,
        scope: BASE,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,json,webmanifest}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/[abc]\.tile\.openstreetmap\.org\//,
            handler: 'CacheFirst',
            options: { cacheName: 'osm-tiles', expiration: { maxEntries: 3000, maxAgeSeconds: 30 * 24 * 3600 }, cacheableResponse: { statuses: [200] } },
          },
          {
            urlPattern: /^https:\/\/(upload|thumb)\.wikimedia\.org\//,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'wikimedia-img', expiration: { maxEntries: 500 }, cacheableResponse: { statuses: [200] } },
          },
          {
            urlPattern: /^https:\/\/(commons\.wikimedia|en\.wikipedia)\.org\/w\/api\.php/,
            handler: 'NetworkFirst',
            options: { cacheName: 'wiki-api', networkTimeoutSeconds: 4, expiration: { maxEntries: 300 }, cacheableResponse: { statuses: [200] } },
          },
        ],
      },
    }),
  ],
  resolve: {
    // o vuedraggable (UMD) faz require("vue"), que cairia no build CJS com o compilador de templates;
    // aponta para o mesmo runtime ESM que o app usa
    alias: [{ find: /^vue$/, replacement: 'vue/dist/vue.runtime.esm-bundler.js' }],
  },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.js'],
  },
  build: {
    rolldownOptions: {
      output: {
        // bibliotecas (Vue, Lucide, Sortable) num arquivo separado: mudam pouco e ficam em cache. O Leaflet
        // fica de fora: vai com o mapa, carregado sob demanda (check:bundle recusa o Leaflet no JS inicial)
        // (um grupo próprio para o Leaflet o levaria ao modulepreload; sem grupo, ele vai no chunk
        // compartilhado pelos dois mapas, que leva o nome do 1º módulo comum: pinoAtividade-*.js)
        // (o id inteiro sem node_modules/leaflet/ em lugar nenhum: vale também para pnpm e pacotes aninhados)
        codeSplitting: { groups: [{ name: 'vendor', test: /^(?!.*[\\/]node_modules[\\/]leaflet[\\/]).*[\\/]node_modules[\\/]/ }] },
      },
    },
  },
})

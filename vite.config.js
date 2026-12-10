import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// O GitHub Pages publica o site em https://vendrame2.github.io/ViagemUSA2027/,
// então todos os assets precisam desse prefixo (sensível a maiúsculas).
export default defineConfig({
  base: '/ViagemUSA2027/',
  plugins: [vue()],
  resolve: {
    // o vuedraggable (UMD) faz require("vue"), que cairia no build CJS com o compilador de templates;
    // aponta para o mesmo runtime ESM que o app usa
    alias: [{ find: /^vue$/, replacement: 'vue/dist/vue.runtime.esm-bundler.js' }],
  },
  build: {
    rolldownOptions: {
      output: {
        // bibliotecas (Vue, Leaflet, Sortable) num arquivo separado: mudam pouco e ficam em cache
        codeSplitting: { groups: [{ name: 'vendor', test: /node_modules/ }] },
      },
    },
  },
})

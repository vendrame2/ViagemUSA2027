<script setup>
import { reactive, watch, ref, onMounted, onBeforeUnmount } from 'vue'
import { X } from 'lucide-vue-next'
import { useJanela } from '../lib/useJanela.js'
import { buscarFotos, photoQuery, derivarThumb } from '../lib/fotos.js'
import { googleImagens } from '../lib/links.js'
import { ui, definirCapa, notify } from '../store.js'

const ph = reactive({ query: '', loading: false, error: '', list: [], idx: 0, extract: '', wiki: '' })

watch(() => ui.fotoItem, async item => {
  if (!item) return
  Object.assign(ph, { query: photoQuery(item), list: [], idx: 0, extract: '', wiki: '', error: '', loading: true })
  try {
    const res = await buscarFotos(item)
    if (ui.fotoItem === item) Object.assign(ph, res)
  } catch (e) { ph.error = e.message || 'erro' }
  ph.loading = false
})

const close = () => { ui.fotoItem = null }
const caixa = ref(null)
useJanela(caixa, { aberta: () => ui.fotoItem, fechar: close })
function usarComoCapa() {
  const f = ph.list[ph.idx]
  if (!f || !ui.fotoItem) return
  definirCapa(ui.fotoItem.id, { big: f.big, thumb: derivarThumb(f.big), page: f.page })
  notify('Capa definida')
}
const next = () => { if (ph.list.length) ph.idx = (ph.idx + 1) % ph.list.length }
const prev = () => { if (ph.list.length) ph.idx = (ph.idx + ph.list.length - 1) % ph.list.length }

function onKey(e) {
  if (!ui.fotoItem) return
  if (e.key === 'ArrowRight') next()
  if (e.key === 'ArrowLeft') prev()
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

// deslizar o dedo para trocar de foto
let x0 = null
const touchStart = e => { x0 = e.changedTouches[0].clientX }
function touchEnd(e) {
  if (x0 === null) return
  const dx = e.changedTouches[0].clientX - x0
  x0 = null
  if (Math.abs(dx) > 40) (dx < 0 ? next : prev)()
}
</script>

<template>
  <div class="modal" v-if="ui.fotoItem" @click.self="close">
    <div ref="caixa" class="box phbox" role="dialog" aria-modal="true" aria-labelledby="titulo-galeria">
      <div class="phhead">
        <h3 id="titulo-galeria">{{ ui.fotoItem.name }}</h3>
        <button class="x" type="button" @click="close" aria-label="Fechar"><X class="ic" /></button>
      </div>
      <div class="count">Fotos do Wikimedia Commons / Wikipédia (licenças livres) · busca: “{{ ph.query }}”</div>
      <div v-if="ph.loading" class="count">Buscando fotos…</div>
      <div v-else-if="ph.error" class="count">Não consegui buscar as fotos ({{ ph.error }}). <a :href="googleImagens(ui.fotoItem)" target="_blank" rel="noopener">Abrir no Google Imagens ↗</a></div>
      <div v-else-if="!ph.list.length" class="count">Nenhuma foto encontrada. <a :href="googleImagens(ui.fotoItem)" target="_blank" rel="noopener">Abrir no Google Imagens ↗</a></div>
      <template v-else>
        <div class="phbig" @touchstart.passive="touchStart" @touchend="touchEnd">
          <button class="nav" @click="prev" aria-label="Anterior">‹</button>
          <img :src="ph.list[ph.idx].big" :alt="ph.list[ph.idx].title">
          <button class="nav" @click="next" aria-label="Próxima">›</button>
        </div>
        <div class="count phcap">
          {{ ph.idx + 1 }}/{{ ph.list.length }} · <a :href="ph.list[ph.idx].page" target="_blank" rel="noopener">{{ ph.list[ph.idx].title }}</a>
          <span v-if="ph.list[ph.idx].artist">· {{ ph.list[ph.idx].artist }}</span>
          <button class="capa-btn" @click="usarComoCapa">Usar como capa</button>
        </div>
        <div class="phgrid"><img v-for="(f, k) in ph.list" :key="k" :src="f.thumb" :class="{ on: k === ph.idx }" @click="ph.idx = k" loading="lazy" :alt="f.title"></div>
      </template>
      <p v-if="ph.extract" class="phext">{{ ph.extract }} <a v-if="ph.wiki" :href="ph.wiki" target="_blank" rel="noopener">Wikipédia ↗</a></p>
    </div>
  </div>
</template>

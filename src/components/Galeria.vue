<script setup>
import { reactive, watch, ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { X } from 'lucide-vue-next'
import { useJanela } from '../lib/useJanela.js'
import { buscarFotos, photoQuery, derivarThumb } from '../lib/fotos.js'
import { googleImagens } from '../lib/links.js'
import { ui, plan, definirCapa, notify, capaEscolhida, voltarCapaAutomatica, esconderFoto, fotoOculta, reexibirFotos } from '../store.js'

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

// fotos marcadas como "não é deste local" somem da galeria (#20)
const visiveis = computed(() => (ui.fotoItem ? ph.list.filter(f => !fotoOculta(ui.fotoItem.id, f.big)) : []))
watch(() => visiveis.value.length, n => { if (ph.idx >= n) ph.idx = Math.max(0, n - 1) })
const atual = computed(() => visiveis.value[ph.idx] || null)
const credito = f => [f.artist, f.licenca].filter(Boolean).join(' · ')
const escondidas = computed(() => (ui.fotoItem ? (plan.fotosOcultas?.[ui.fotoItem.id] || []).length : 0))
const close = () => { ui.fotoItem = null }
const caixa = ref(null)
useJanela(caixa, { aberta: () => ui.fotoItem, fechar: close })
function usarComoCapa() {
  const f = atual.value
  if (!f || !ui.fotoItem) return
  definirCapa(ui.fotoItem.id, { big: f.big, thumb: derivarThumb(f.big), page: f.page, ...(f.artist && { artist: f.artist }), ...(f.licenca && { licenca: f.licenca }) })
  notify('Capa definida')
}
function naoEDesteLocal() { if (atual.value && ui.fotoItem) esconderFoto(ui.fotoItem.id, atual.value.big) }
function capaAutomatica() { if (ui.fotoItem) { voltarCapaAutomatica(ui.fotoItem.id); notify('Capa automática de volta') } }
const next = () => { const n = visiveis.value.length; if (n) ph.idx = (ph.idx + 1) % n }
const prev = () => { const n = visiveis.value.length; if (n) ph.idx = (ph.idx + n - 1) % n }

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
      <div v-else-if="!visiveis.length" class="count"><template v-if="escondidas">Todas as fotos estão escondidas. <button type="button" @click="reexibirFotos(ui.fotoItem.id)">Reexibir fotos escondidas ({{ escondidas }})</button> </template>Nenhuma foto encontrada. <a :href="googleImagens(ui.fotoItem)" target="_blank" rel="noopener">Abrir no Google Imagens ↗</a></div>
      <template v-else>
        <div class="phbig" @touchstart.passive="touchStart" @touchend="touchEnd">
          <button class="nav" @click="prev" aria-label="Anterior">‹</button>
          <img :src="atual.big" :alt="atual.title">
          <button class="nav" @click="next" aria-label="Próxima">›</button>
        </div>
        <div class="count phcap">
          {{ ph.idx + 1 }}/{{ visiveis.length }} · <a :href="atual.page" target="_blank" rel="noopener">{{ atual.title }}</a>
          <span v-if="credito(atual)">· {{ credito(atual) }}</span>
        </div>
        <div class="phacoes">
          <button class="capa-btn" type="button" @click="usarComoCapa">Usar como capa</button>
          <button type="button" @click="naoEDesteLocal">Foto não é deste local</button>
          <button v-if="capaEscolhida(ui.fotoItem.id)" type="button" @click="capaAutomatica">Voltar à capa automática</button>
          <button v-if="escondidas" type="button" @click="reexibirFotos(ui.fotoItem.id)">Reexibir fotos escondidas ({{ escondidas }})</button>
        </div>
        <div class="phgrid"><img v-for="(f, k) in visiveis" :key="f.big" :src="f.thumb" :class="{ on: k === ph.idx }" @click="ph.idx = k" loading="lazy" :alt="f.title"></div>
      </template>
      <p v-if="ph.extract" class="phext">{{ ph.extract }} <a v-if="ph.wiki" :href="ph.wiki" target="_blank" rel="noopener">Wikipédia ↗</a></p>
    </div>
  </div>
</template>

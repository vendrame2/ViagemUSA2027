<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { Image as ImageIcon } from 'lucide-vue-next'
import { buscarCapa } from '../lib/fotos.js'
import { byId, capaEscolhida } from '../store.js'

// Foto de capa do local. Só busca quando aparece na tela; a capa escolhida na galeria vence.
const props = defineProps({ localId: { type: String, required: true }, tamanho: { type: String, default: 'mini' } })
const el = ref(null)
const src = ref('')
const falhou = ref(false)
let visivel = false, obs = null

async function carregar() {
  if (!visivel) return
  falhou.value = false
  const escolhida = capaEscolhida(props.localId)
  const capa = escolhida || await buscarCapa(byId[props.localId])
  if (!capa) { src.value = ''; return }
  src.value = props.tamanho === 'hero' ? capa.big : capa.thumb
}

onMounted(() => {
  obs = new IntersectionObserver(es => {
    if (es.some(e => e.isIntersecting)) { visivel = true; obs.disconnect(); carregar() }
  }, { rootMargin: '200px' })
  obs.observe(el.value)
})
onBeforeUnmount(() => obs?.disconnect())
watch(() => [props.localId, capaEscolhida(props.localId)?.big], carregar)
</script>

<template>
  <div ref="el" class="capa-box" :class="'capa-' + tamanho">
    <img v-if="src && !falhou" class="capa" :src="src" alt="" crossorigin="anonymous" loading="lazy" @error="falhou = true">
    <ImageIcon v-else class="ic capa-vazia" aria-hidden="true" />
    <slot />
  </div>
</template>

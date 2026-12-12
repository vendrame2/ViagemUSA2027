<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { Image as ImageIcon } from 'lucide-vue-next'
import { buscarCapa, buscarFotos, chaveFoto } from '../lib/fotos.js'
import { linkSeguro } from '../lib/detalhesFormato.js'
import { byId, capaEscolhida, plan } from '../store.js'

// Foto de capa do local. Só busca quando aparece na tela; a capa escolhida na galeria vence.
// Ordem (#20): escolhida → automática → outra foto do local (não escondida, que não falhou) → ícone.
// Na lista (mini), a outra foto só é buscada quando a capa foi escondida (falha de imagem não dispara
// buscas para 186 cards). Na ficha (hero), um crédito pequeno: "foto: autor · licença" ou "foto: Wikimedia".
const props = defineProps({ localId: { type: String, required: true }, tamanho: { type: String, default: 'mini' } })
const el = ref(null)
const src = ref('')
const falhou = ref(false)
const credito = ref(null) // { texto, link }
const falhas = new Set()
let visivel = false, obs = null, atual = null

const ocultas = () => plan.fotosOcultas?.[props.localId] || []
const valida = c => Boolean(c?.big) && !ocultas().includes(chaveFoto(c.big)) && !falhas.has(chaveFoto(c.big))
async function outraFoto() {
  try { return (await buscarFotos(byId[props.localId])).list.find(valida) || null } catch { return null } // sem rede: ícone
}
function usar(capa) {
  atual = capa
  if (!capa) { src.value = ''; credito.value = null; return }
  src.value = props.tamanho === 'hero' ? capa.big : capa.thumb
  const texto = [capa.artist, capa.licenca].filter(Boolean).join(' · ')
  credito.value = { texto: texto ? `foto: ${texto}` : 'foto: Wikimedia', link: linkSeguro(capa.page) }
}
async function carregar() {
  if (!visivel) return
  falhou.value = false
  const escolhida = capaEscolhida(props.localId)
  let capa = valida(escolhida) ? escolhida : null
  let escondida = Boolean(escolhida) && !capa
  if (!capa) { const auto = await buscarCapa(byId[props.localId]); if (valida(auto)) capa = auto; else if (auto) escondida = true }
  if (!capa && (props.tamanho === 'hero' || escondida)) capa = await outraFoto()
  usar(capa)
}
async function aoFalhar() {
  if (atual) falhas.add(chaveFoto(atual.big))
  const auto = !capaEscolhida(props.localId) || falhas.has(chaveFoto(capaEscolhida(props.localId).big)) ? await buscarCapa(byId[props.localId]) : null
  const prox = valida(auto) ? auto : props.tamanho === 'hero' ? await outraFoto() : null
  if (prox) usar(prox)
  else falhou.value = true
}

onMounted(() => {
  obs = new IntersectionObserver(es => {
    if (es.some(e => e.isIntersecting)) { visivel = true; obs.disconnect(); carregar() }
  }, { rootMargin: '200px' })
  obs.observe(el.value)
})
onBeforeUnmount(() => obs?.disconnect())
watch(() => [props.localId, capaEscolhida(props.localId)?.big, ocultas().length], () => { falhas.clear(); carregar() })
</script>

<template>
  <div ref="el" class="capa-box" :class="'capa-' + tamanho">
    <img v-if="src && !falhou" class="capa" :src="src" alt="" crossorigin="anonymous" loading="lazy" @error="aoFalhar">
    <ImageIcon v-else class="ic capa-vazia" aria-hidden="true" />
    <slot />
    <small v-if="tamanho === 'hero' && src && !falhou && credito" class="capa-credito" @click.stop>
      <a v-if="credito.link" :href="credito.link" target="_blank" rel="noopener">{{ credito.texto }}</a><template v-else>{{ credito.texto }}</template>
    </small>
  </div>
</template>

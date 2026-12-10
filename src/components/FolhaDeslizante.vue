<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'

// Folha que desliza sobre o mapa (celular), com 3 alturas: recolhida, meio e cheia.
// Só a alça e o cabeçalho arrastam a folha; a área de conteúdo apenas rola,
// então arrastar uma parada nunca move a folha (e `travada` ignora gestos).
const props = defineProps({
  modelValue: { type: String, default: 'meio' },
  topo: { type: Number, default: 64 }, // espaço livre acima da folha cheia (seletor de dia)
  travada: Boolean,
})
const emit = defineEmits(['update:modelValue', 'altura'])

const RECOLHIDA = 120
const FLICK = 0.5 // px/ms
const root = ref(null)
const alturaPai = ref(0)
const alturas = computed(() => {
  const h = alturaPai.value
  return { recolhida: RECOLHIDA, meio: Math.round(h * 0.5), cheia: Math.max(RECOLHIDA, h - props.topo) }
})
const arrasto = ref(null) // { y0, h0, t, y, v } durante o gesto
// animação de altura só depois da 1ª medição (senão a folha "cresce" de 0 ao abrir o app)
const pronta = ref(false)
const alturaAtual = computed(() => arrasto.value ? arrasto.value.h : alturas.value[props.modelValue] ?? alturas.value.meio)

watch(alturaAtual, h => { if (!arrasto.value && alturaPai.value > 0) emit('altura', h) }, { immediate: true })

function inicio(e) {
  if (props.travada || (e.pointerType === 'mouse' && e.button !== 0)) return
  if (e.target.closest('button, a, input, select, textarea')) return // não rouba o clique de botões do cabeçalho
  e.currentTarget.setPointerCapture?.(e.pointerId)
  arrasto.value = { y0: e.clientY, h0: alturaAtual.value, h: alturaAtual.value, t: performance.now(), y: e.clientY, v: 0 }
}
function mover(e) {
  const a = arrasto.value
  if (!a) return
  const agora = performance.now()
  if (agora > a.t) a.v = (e.clientY - a.y) / (agora - a.t) // >0: descendo
  a.t = agora; a.y = e.clientY
  a.h = Math.min(alturas.value.cheia, Math.max(80, a.h0 - (e.clientY - a.y0)))
}
function fim() {
  const a = arrasto.value
  if (!a) return
  arrasto.value = null
  const ordem = ['recolhida', 'meio', 'cheia']
  let alvo
  if (Math.abs(a.v) > FLICK) {
    // gesto rápido: vai para a próxima altura na direção do movimento
    const acima = ordem.filter(k => alturas.value[k] > a.h + 1)
    const abaixo = ordem.filter(k => alturas.value[k] < a.h - 1)
    alvo = a.v < 0 ? (acima[0] ?? 'cheia') : (abaixo[abaixo.length - 1] ?? 'recolhida')
  } else {
    alvo = ordem.reduce((m, k) => Math.abs(alturas.value[k] - a.h) < Math.abs(alturas.value[m] - a.h) ? k : m, 'meio')
  }
  emit('update:modelValue', alvo)
  emit('altura', alturas.value[alvo])
}

let obs = null
onMounted(() => {
  const pai = root.value.parentElement
  // aba escondida (v-show) mede 0: mantém a última altura, senão a folha "some" e o mapa reenquadra
  const medir = () => { if (pai.clientHeight > 0) alturaPai.value = pai.clientHeight }
  medir()
  requestAnimationFrame(() => requestAnimationFrame(() => { pronta.value = true }))
  obs = new ResizeObserver(medir)
  obs.observe(pai)
})
onBeforeUnmount(() => obs?.disconnect())
</script>

<template>
  <div ref="root" class="folha" :class="{ arrastando: !!arrasto, pronta }" :data-snap="modelValue" :style="{ height: alturaAtual + 'px' }">
    <div class="folha-topo" @pointerdown="inicio" @pointermove="mover" @pointerup="fim" @pointercancel="fim">
      <div class="folha-alca" aria-hidden="true"></div>
      <slot name="cabecalho" />
    </div>
    <div class="folha-conteudo"><slot /></div>
  </div>
</template>

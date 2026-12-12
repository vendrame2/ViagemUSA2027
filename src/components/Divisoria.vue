<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import { ui } from '../store.js'
import { limitarLarguraMapa } from '../lib/layoutPc.js'

// Alça entre a coluna dos dias e o mapa (PC acima de 1100 px, #40): arrastar com o mouse, setas do
// teclado, duplo clique/Enter volta ao padrão. A largura fica no aparelho (ui.mapa.larguraMapa, fração
// de .main); a usada é recortada aos limites da janela atual, sem regravar a preferência.
const el = ref(null)
const largura = ref(0) // largura de .main
const arrasteF = ref(null) // fração durante o arraste: a preferência só é gravada ao soltar
const fracao = computed(() => limitarLarguraMapa(arrasteF.value ?? ui.mapa.larguraMapa, largura.value))
const minimo = computed(() => limitarLarguraMapa(1e-6, largura.value))
const maximo = computed(() => limitarLarguraMapa(1, largura.value))
const pct = f => Math.round(f * 100)

let ro = null
onMounted(() => {
  const main = el.value.parentElement
  const medir = () => { largura.value = main.clientWidth }
  medir()
  ro = new ResizeObserver(medir)
  ro.observe(main)
})
onBeforeUnmount(() => { ro?.disconnect(); el.value?.parentElement?.style.removeProperty('--mapa-w') })
watchEffect(() => {
  const main = el.value?.parentElement
  if (!main) return
  if (fracao.value === null) main.style.removeProperty('--mapa-w')
  else main.style.setProperty('--mapa-w', (fracao.value * 100).toFixed(3) + '%')
})

const definir = f => { ui.mapa.larguraMapa = f === null ? null : limitarLarguraMapa(f, largura.value) }
let arrasto = null
function inicio(e) {
  if (e.button !== 0) return
  arrasto = el.value.parentElement.getBoundingClientRect()
  el.value.setPointerCapture(e.pointerId)
  e.preventDefault()
}
function mover(e) {
  if (!arrasto) return
  const meia = el.value.offsetWidth / 2
  arrasteF.value = limitarLarguraMapa((arrasto.right - e.clientX - meia) / arrasto.width, largura.value)
}
function fim(e) {
  if (!arrasto) return
  arrasto = null
  if (arrasteF.value !== null) { ui.mapa.larguraMapa = arrasteF.value; arrasteF.value = null }
  if (el.value.hasPointerCapture(e.pointerId)) el.value.releasePointerCapture(e.pointerId)
}
function tecla(e) {
  const f = fracao.value
  const acoes = {
    ArrowLeft: () => definir(f + 0.02), // alça para a esquerda: mapa mais largo
    ArrowRight: () => definir(f - 0.02),
    Home: () => definir(minimo.value),
    End: () => definir(maximo.value),
    Enter: () => definir(null),
  }
  if (!acoes[e.key]) return
  e.preventDefault()
  acoes[e.key]()
}
</script>

<template>
  <div ref="el" v-show="fracao !== null" class="divisoria" role="separator" aria-orientation="vertical" aria-label="Largura do mapa"
    tabindex="0" :aria-valuenow="fracao === null ? undefined : pct(fracao)" :aria-valuemin="minimo === null ? undefined : pct(minimo)"
    :aria-valuemax="maximo === null ? undefined : pct(maximo)" title="Arraste para mudar a largura do mapa (duplo clique: padrão)"
    @pointerdown="inicio" @pointermove="mover" @pointerup="fim" @pointercancel="fim" @dblclick="definir(null)" @keydown="tecla">
    <span class="divisoria-pega" aria-hidden="true"></span>
  </div>
</template>

<script setup>
import { nextTick, ref } from 'vue'
import { definirDataDia, porDiasEmOrdem } from '../store.js'
import { dataISODoDia } from '../lib/datas.js'

// Data do dia: ao mudar, o dia vai para a posição certa na ordem dos dias (#42). Pelo calendário, na hora;
// digitando, só ao sair do campo ou com Enter: o navegador avisa a cada tecla, e um valor a meio caminho
// (01/05 antes de 17/05) tiraria o dia do lugar e o foco do campo.
const props = defineProps({ dia: { type: Object, required: true } })
const campo = ref(null)
let digitando = false
function ordenar() {
  digitando = false
  const comFoco = document.activeElement === campo.value
  // mover o dia na tela tira o foco do campo: devolve
  if (porDiasEmOrdem() && comFoco) nextTick(() => campo.value?.focus({ preventScroll: true }))
}
function mudou(e) {
  definirDataDia(props.dia, e.target.value)
  if (!digitando) ordenar()
}
function tecla(e) {
  if (e.key === 'Enter') ordenar()
  else if (!e.altKey && /^(\d|Arrow(Up|Down)|Backspace|Delete)$/.test(e.key)) digitando = true
}
</script>

<template>
  <input ref="campo" type="date" :value="dataISODoDia(dia.date)" aria-label="Data do dia"
    @pointerdown="digitando = false" @keydown="tecla" @change="mudou" @blur="ordenar">
</template>

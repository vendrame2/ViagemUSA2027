<script setup>
import { Plus } from 'lucide-vue-next'
import { plan, ui, color, setActive, addDay } from '../store.js'

// Seletor de dia: abas acima das colunas (PC) ou chips flutuando sobre o mapa (celular)
const props = defineProps({ variante: { type: String, default: 'abas' } })
const curto = (d, ativo) => {
  if (props.variante !== 'flutuante' || !/^\d{2}\/\d{2}/.test(d.date)) return d.date
  return ativo ? d.date.slice(0, 2) + d.date.slice(5) : d.date.slice(0, 2)
}
</script>

<template>
  <div class="seletor-dia" :class="variante" role="tablist" aria-label="Dias">
    <button type="button" role="tab" :aria-selected="ui.active === 'all'" :class="{ on: ui.active === 'all' }" @click="ui.active = 'all'">Todos</button>
    <button v-for="(d, i) in plan.days" :key="d.uid" type="button" role="tab" :aria-selected="ui.active === i" :class="{ on: ui.active === i }" @click="setActive(i)">
      <i class="dot" :style="{ background: color(i) }"></i>{{ curto(d, ui.active === i) }}
    </button>
    <button type="button" class="mais" aria-label="Adicionar dia" @click="addDay"><Plus class="ic" aria-hidden="true" />dia</button>
  </div>
</template>

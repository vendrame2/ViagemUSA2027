<script setup>
import { computed } from 'vue'
import { X } from 'lucide-vue-next'
import Marcas from './Marcas.vue'
import { plan, byId, ui, color, usage, addTo } from '../store.js'

const item = computed(() => ui.pickFor && byId[ui.pickFor])
const inDay = d => d.stops.some(s => s.id === ui.pickFor)
function pick(i) { addTo(i, ui.pickFor); ui.pickFor = null }
</script>

<template>
  <div class="modal" v-if="item" @click.self="ui.pickFor = null">
    <div class="box pickbox">
      <div class="phhead">
        <h3>Adicionar a um dia</h3>
        <button class="x" @click="ui.pickFor = null" aria-label="Fechar"><X class="ic" /></button>
      </div>
      <div class="count">{{ item.name }} · <Marcas :flags="item.flags" /><span v-if="usage[item.id]"> · já em {{ usage[item.id].map(u => u.label).join(', ') }}</span></div>
      <div class="picklist">
        <button v-for="(d, i) in plan.days" :key="d.uid" class="pickday" :style="{ borderLeftColor: color(i) }" @click="pick(i)">
          <b>{{ d.date }}</b> <span>{{ d.title }}</span>
          <small>{{ d.stops.length }} {{ d.stops.length === 1 ? 'parada' : 'paradas' }}<template v-if="inDay(d)"> · já está aqui</template></small>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useJanela } from '../lib/useJanela.js'
import { X } from 'lucide-vue-next'
import Marcas from './Marcas.vue'
import { plan, byId, ui, color, usage, addTo } from '../store.js'
import { isMobile } from '../lib/useMobile.js'

const item = computed(() => ui.pickFor && byId[ui.pickFor])
const inDay = d => d.stops.some(s => s.id === ui.pickFor)
const fechar = () => { ui.pickFor = null }
function pick(i) { addTo(i, ui.pickFor, { manterAberto: !isMobile.value }); fechar() } // no PC não troca o dia aberto (#40)
const caixa = ref(null)
useJanela(caixa, { aberta: () => item.value, fechar })
</script>

<template>
  <div class="modal" v-if="item" @click.self="fechar">
    <div ref="caixa" class="box pickbox" role="dialog" aria-modal="true" aria-labelledby="titulo-escolher-dia">
      <div class="phhead">
        <h3 id="titulo-escolher-dia">Adicionar a um dia</h3>
        <button class="x" type="button" @click="fechar" aria-label="Fechar"><X class="ic" /></button>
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

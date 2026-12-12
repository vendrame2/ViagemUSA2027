<script setup>
import { nextTick, ref, watch } from 'vue'
import { Plus, MapIcon } from 'lucide-vue-next'
import Dia from './Dia.vue'
import { plan, ui, progressoDe, addDay, abrirDiaPc, verTodosNoMapa, diaHojeIdx } from '../store.js'

// PC (#40): dias empilhados em ordem, um aberto por vez (os outros numa linha cada, em Dia.vue).
// "Todos os dias no mapa" mostra todos no mapa sem fechar o dia aberto.
const cols = ref(null)
// o dia a reabrir ao sair de "Todos": durante a viagem, começa pelo de hoje (a pilha pode montar já em "Todos", vinda do celular)
let ultimoAberto = diaHojeIdx.value >= 0 ? diaHojeIdx.value : 0
function alternarTodos() {
  if (ui.active === 'all') abrirDiaPc(Math.min(ultimoAberto, plan.days.length - 1))
  else ui.mapaTodos = !ui.mapaTodos
}
// ao abrir um dia, a pilha rola até ele
watch(() => ui.active, i => {
  if (i === 'all') return
  ultimoAberto = i // desde a abertura (durante a viagem, o dia de hoje)
  nextTick(() => cols.value?.querySelector('.day.on')?.scrollIntoView({ block: 'nearest' }))
}, { immediate: true })
</script>

<template>
  <section class="pane days">
    <div class="dias-topo">
      <b>Dias</b>
      <button v-if="plan.days.length" type="button" class="mapa-todos" :aria-pressed="String(verTodosNoMapa)" @click="alternarTodos">
        <MapIcon class="ic" aria-hidden="true" />Todos os dias no mapa
      </button>
    </div>
    <div ref="cols" class="cols">
      <Dia v-for="(d, i) in plan.days" :key="d.uid" :day="d" :index="i" :progresso="progressoDe(i)" />
      <button type="button" class="mais-dia" aria-label="Adicionar dia" @click="addDay"><Plus class="ic" aria-hidden="true" />dia</button>
    </div>
  </section>
</template>

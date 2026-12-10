<script setup>
import { computed, ref, watch, nextTick } from 'vue'
import { Trash2, Check, Undo2 } from 'lucide-vue-next'
import { hhmm } from '../lib/calculos.js'
import { MODES } from '../lib/constantes.js'
import { fmtKm } from '../lib/calculos.js'
import { plan, stats, ui, moveStop, localizarParada, tirarParada, feitos, marcarFeito, desfazerFeito, progressoDe } from '../store.js'

// Seção "Neste dia" da ficha: horário, duração, como chegar, nota, mover e tirar
const props = defineProps({ stopUid: { type: String, required: true } })
const pos = computed(() => localizarParada(props.stopUid))
const stop = computed(() => pos.value && plan.days[pos.value.dayIdx].stops[pos.value.stopIdx])
const st = computed(() => pos.value && stats.value[pos.value.dayIdx])
const trecho = computed(() => st.value?.legs[pos.value.stopIdx])
const prog = computed(() => pos.value && progressoDe(pos.value.dayIdx)) // só no dia de hoje
const horario = computed(() => {
  if (!prog.value) return st.value.times[pos.value.stopIdx]
  const pp = prog.value.paradas[pos.value.stopIdx]
  return hhmm(pp.ini) + '–' + hhmm(pp.fim)
})

const durInput = ref(null)
function somar(delta) { stop.value.dur = Math.max(0, (Number(stop.value.dur) || 0) + delta) }
function mover(e) { const to = Number(e.target.value); e.target.value = ''; moveStop(pos.value.dayIdx, pos.value.stopIdx, to) }
function tirar() { tirarParada(pos.value.dayIdx, pos.value.stopIdx) }

watch(() => [props.stopUid, ui.ficha?.foco], () => {
  if (ui.ficha?.foco === 'duracao') nextTick(() => durInput.value?.focus())
}, { immediate: true })
</script>

<template>
  <section v-if="stop" class="neste-dia">
    <div class="sec">Neste dia · {{ plan.days[pos.dayIdx].date }}</div>
    <div class="row"><span>Horário</span><span class="v">{{ horario }}</span></div>
    <div v-if="prog" class="row">
      <span>{{ feitos[stopUid] ? 'Feito às ' + feitos[stopUid] : 'Ainda não' }}</span>
      <button v-if="!feitos[stopUid]" type="button" @click="marcarFeito(stopUid)"><Check class="ic" aria-hidden="true" />Feito</button>
      <button v-else type="button" @click="desfazerFeito(stopUid)"><Undo2 class="ic" aria-hidden="true" />Desfazer</button>
    </div>
    <div class="row">
      <span>Duração</span>
      <span class="v stepper">
        <button type="button" aria-label="−15 min" @click="somar(-15)">−</button>
        <input ref="durInput" type="number" min="0" step="15" v-model.number="stop.dur" aria-label="Duração (min)">
        <button type="button" aria-label="+15 min" @click="somar(15)">+</button>
      </span>
    </div>
    <div class="row">
      <span>Chegar</span>
      <span class="v">
        <select v-model="stop.mode" aria-label="Como chegar a esta parada">
          <option value="auto">automático ({{ MODES.find(m => m.k === trecho.mode)?.label }})</option>
          <option v-for="m in MODES" :key="m.k" :value="m.k">{{ m.label }}</option>
        </select>
        <small>{{ fmtKm(trecho.km) }} · ~{{ trecho.min }} min</small>
      </span>
    </div>
    <input class="nota" v-model="stop.note" placeholder="Nota (reserva, ingresso, horário…)" aria-label="Nota">
    <div class="neste-acoes">
      <select v-if="plan.days.length > 1" value="" aria-label="Mover para outro dia" @change="mover">
        <option value="" disabled>Mover para outro dia…</option>
        <template v-for="(d, j) in plan.days" :key="d.uid">
          <option v-if="j !== pos.dayIdx" :value="j">{{ d.date }} {{ d.title }}</option>
        </template>
      </select>
      <button type="button" class="perigo" @click="tirar"><Trash2 class="ic" aria-hidden="true" />Tirar do dia</button>
    </div>
  </section>
</template>

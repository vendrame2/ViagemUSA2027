<script setup>
import { computed } from 'vue'
import { Navigation, Check } from 'lucide-vue-next'
import { ICONE_MODO } from '../lib/icones.js'
import { fmtKm, hhmm } from '../lib/calculos.js'
import { comoChegarUrl } from '../lib/links.js'
import { byId, stats, marcarFeito } from '../store.js'

// Cartão do modo Agora: próxima parada com "Como chegar" e "Feito" para a parada atual
const props = defineProps({ day: { type: Object, required: true }, index: { type: Number, required: true }, progresso: { type: Object, required: true } })
const st = computed(() => stats.value[props.index])
const atual = computed(() => props.progresso.atual !== null ? props.day.stops[props.progresso.atual] : null)
const proxima = computed(() => props.progresso.proxima !== null ? props.day.stops[props.progresso.proxima] : null)
const trecho = computed(() => proxima.value ? st.value.legs[props.progresso.proxima] : null)
</script>

<template>
  <div class="cartao-agora">
    <div v-if="atual" class="ca-linha">
      <span class="ca-rotulo">Agora</span>
      <b>{{ byId[atual.id]?.name }}</b>
      <span v-if="progresso.atrasoMin > 0" class="ca-atraso">atrasado {{ progresso.atrasoMin }} min</span>
    </div>
    <div v-if="proxima" class="ca-linha">
      <span class="ca-rotulo">Próxima</span>
      <b>{{ byId[proxima.id]?.name }}</b>
      <span class="ca-meta">{{ hhmm(progresso.paradas[progresso.proxima].ini) }} · <component :is="ICONE_MODO[trecho.mode]" class="ic" aria-hidden="true" /> {{ fmtKm(trecho.km) }}</span>
    </div>
    <div v-else-if="atual" class="ca-linha"><span class="ca-meta">Última parada do dia</span></div>
    <div class="ca-acoes">
      <a v-if="proxima" class="btn primary" :href="comoChegarUrl(byId[proxima.id], trecho.mode)" target="_blank" rel="noopener"><Navigation class="ic" aria-hidden="true" />Como chegar</a>
      <button v-if="atual" type="button" @click="marcarFeito(atual.uid)"><Check class="ic" aria-hidden="true" />Feito</button>
    </div>
  </div>
</template>

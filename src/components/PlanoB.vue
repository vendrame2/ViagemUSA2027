<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { MOTIVOS, sugestoesPlanoB, buscarAlternativas } from '../lib/planoB.js'
import { ICONE_MARCA } from '../lib/icones.js'
import { plan, items, byId, marcaDe, localizarParada, definirPlanoB, aplicarPlanoB } from '../store.js'

// Plano B de uma parada (local do catálogo): alternativa para chuva e para cansaço
const props = defineProps({ stopUid: { type: String, required: true } })
const pos = computed(() => localizarParada(props.stopUid))
const dia = computed(() => pos.value && plan.days[pos.value.dayIdx])
const stop = computed(() => dia.value && dia.value.stops[pos.value.stopIdx])

// a alternativa já está no roteiro? ("já neste dia" / "já em 18/05 ter")
function jaNoRoteiro(id) {
  const onde = plan.days.filter(d => d.stops.some(s => s.id === id && s.uid !== props.stopUid)).map(d => (d === dia.value ? 'neste dia' : `em ${d.date}`))
  return onde.length ? `já ${onde.join(', ')}` : ''
}
const aberto = ref(null) // motivo com a escolha aberta
const busca = ref('')
watch(() => props.stopUid, () => { aberto.value = null; busca.value = '' })
const lista = computed(() => {
  if (!aberto.value || !dia.value) return []
  return busca.value.trim()
    ? buscarAlternativas(busca.value, dia.value, pos.value.stopIdx, items)
    : sugestoesPlanoB(dia.value, pos.value.stopIdx, aberto.value, items, byId)
})
function abrir(k) { aberto.value = aberto.value === k ? null : k; busca.value = '' }
const raiz = ref(null)
function escolher(id) {
  const k = aberto.value
  definirPlanoB(props.stopUid, k, id); aberto.value = null; busca.value = ''
  // a lista some: o foco vai para a ação da linha (Usar, ou Tirar), e não para o início da página
  nextTick(() => raiz.value?.querySelector(`[data-motivo="${k}"] .pb-acoes button`)?.focus())
}
</script>

<template>
  <section v-if="stop" ref="raiz" class="plano-b">
    <div class="sec">Plano B</div>
    <div v-for="m in MOTIVOS" :key="m.k" class="pb-linha" :data-motivo="m.k">
      <div class="pb-topo">
        <span class="pb-rotulo"><component :is="ICONE_MARCA[m.marca]" class="ic" aria-hidden="true" />{{ m.rotulo }}</span>
        <template v-if="stop.planoB?.[m.k]">
          <span class="pb-nome">{{ byId[stop.planoB[m.k]]?.name }}<small v-if="jaNoRoteiro(stop.planoB[m.k])" class="pb-ja"> · {{ jaNoRoteiro(stop.planoB[m.k]) }}</small></span>
          <span class="pb-acoes">
            <!-- parada com chegada ou saída marcada: trocar o local passaria o andamento para o outro -->
            <small v-if="marcaDe(stopUid)?.inicio || marcaDe(stopUid)?.fim" class="pb-ja">{{ marcaDe(stopUid)?.fim ? 'parada já feita' : 'o grupo já chegou' }}</small>
            <button v-else type="button" :aria-label="`Usar o plano B (${m.rotulo.toLowerCase()}): ${byId[stop.planoB[m.k]]?.name}`" @click="aplicarPlanoB(stopUid, m.k)">Usar</button>
            <button type="button" :aria-label="`Tirar o plano B (${m.rotulo.toLowerCase()}): ${byId[stop.planoB[m.k]]?.name}`" @click="definirPlanoB(stopUid, m.k, null)">Tirar</button>
          </span>
        </template>
        <button v-else type="button" :aria-label="`Escolher o plano B (${m.rotulo.toLowerCase()})`" :aria-expanded="aberto === m.k" @click="abrir(m.k)">Escolher</button>
      </div>
      <div v-if="aberto === m.k" class="pb-escolha">
        <input v-model="busca" aria-label="Buscar local" placeholder="Buscar local (ou escolha uma sugestão)">
        <ul>
          <li v-for="i in lista" :key="i.id"><button type="button" @click="escolher(i.id)">{{ i.name }}</button></li>
        </ul>
        <p v-if="!lista.length" class="pb-vazio">Nenhum local encontrado.</p>
      </div>
    </div>
  </section>
</template>

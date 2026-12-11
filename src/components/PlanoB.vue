<script setup>
import { computed, ref, watch } from 'vue'
import { MOTIVOS, sugestoesPlanoB, buscarAlternativas } from '../lib/planoB.js'
import { ICONE_MARCA } from '../lib/icones.js'
import { plan, items, byId, localizarParada, definirPlanoB, aplicarPlanoB } from '../store.js'

// Plano B de uma parada (local do catálogo): alternativa para chuva e para cansaço
const props = defineProps({ stopUid: { type: String, required: true } })
const pos = computed(() => localizarParada(props.stopUid))
const dia = computed(() => pos.value && plan.days[pos.value.dayIdx])
const stop = computed(() => dia.value && dia.value.stops[pos.value.stopIdx])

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
function escolher(id) { definirPlanoB(props.stopUid, aberto.value, id); aberto.value = null; busca.value = '' }
</script>

<template>
  <section v-if="stop" class="plano-b">
    <div class="sec">Plano B</div>
    <div v-for="m in MOTIVOS" :key="m.k" class="pb-linha">
      <div class="pb-topo">
        <span class="pb-rotulo"><component :is="ICONE_MARCA[m.marca]" class="ic" aria-hidden="true" />{{ m.rotulo }}</span>
        <template v-if="stop.planoB?.[m.k]">
          <span class="pb-nome">{{ byId[stop.planoB[m.k]]?.name }}</span>
          <span class="pb-acoes">
            <button type="button" @click="aplicarPlanoB(stopUid, m.k)">Usar</button>
            <button type="button" @click="definirPlanoB(stopUid, m.k, null)">Tirar</button>
          </span>
        </template>
        <button v-else type="button" :aria-expanded="aberto === m.k" @click="abrir(m.k)">Escolher</button>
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

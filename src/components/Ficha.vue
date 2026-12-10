<script setup>
import { ref, computed, watch } from 'vue'
import { X, Image as ImageIcon, Navigation, ExternalLink, Plus, Map as MapIcon } from 'lucide-vue-next'
import Capa from './Capa.vue'
import Marcas from './Marcas.vue'
import NesteDia from './NesteDia.vue'
import { buscarFotos } from '../lib/fotos.js'
import { comoChegarUrl, googleMaps } from '../lib/links.js'
import { byId, regions, stats, usage, ui, fecharFicha, localizarParada } from '../store.js'
import { isMobile } from '../lib/useMobile.js'

// embutida: dentro da folha do Roteiro (que já tem o "‹ voltar"), sem o × próprio
defineProps({ embutida: Boolean })

// Ficha única do local: aberta pela lista, por um pin ou por uma parada do dia.
// Vinda de uma parada (stopUid), mostra a seção "Neste dia"; senão, "Adicionar a um dia".
const local = computed(() => ui.ficha && byId[ui.ficha.localId])
const parada = computed(() => localizarParada(ui.ficha?.stopUid))
const modoTrecho = computed(() => parada.value ? stats.value[parada.value.dayIdx]?.legs[parada.value.stopIdx]?.mode ?? null : null)

const nFotos = ref(null)
watch(local, async l => {
  nFotos.value = null
  if (!l) return
  try { const r = await buscarFotos(l); if (local.value === l) nFotos.value = r.list.length } catch { nFotos.value = null }
}, { immediate: true })

const abrirFotos = () => { ui.fotoItem = local.value }
</script>

<template>
  <aside v-if="local" class="ficha" :aria-label="'Ficha: ' + local.name">
    <button v-if="!embutida" class="x fechar" type="button" aria-label="Fechar" @click="fecharFicha"><X class="ic" /></button>
    <Capa :key="local.id" :local-id="local.id" tamanho="hero" @click="abrirFotos">
      <span v-if="nFotos" class="contador-fotos"><ImageIcon class="ic" aria-hidden="true" />{{ nFotos }} fotos</span>
    </Capa>
    <h3 class="ficha-nome">{{ local.name }}</h3>
    <div class="ficha-tags">
      <Marcas :flags="local.flags" com-nome />
      <span class="tag-esf" :class="'e-' + local.effort">esforço {{ local.effort.toLowerCase() }}</span>
      <span class="tag" :class="'p-' + local.prio">{{ local.prio }}</span>
    </div>
    <p class="ficha-desc">{{ local.desc }}</p>
    <div class="ficha-meta">{{ regions[local.region] }} · {{ local.id }}</div>
    <div class="ficha-acoes">
      <button type="button" @click="abrirFotos"><ImageIcon class="ic" aria-hidden="true" />Fotos</button>
      <a class="btn" :href="comoChegarUrl(local, modoTrecho)" target="_blank" rel="noopener"><Navigation class="ic" aria-hidden="true" />Como chegar</a>
      <a class="btn" :href="googleMaps(local)" target="_blank" rel="noopener"><ExternalLink class="ic" aria-hidden="true" />Maps</a>
    </div>
    <NesteDia v-if="parada" :stop-uid="ui.ficha.stopUid" />
    <div v-else class="ficha-add">
      <button type="button" class="primary" @click="ui.pickFor = local.id"><Plus class="ic" aria-hidden="true" />Adicionar a um dia</button>
      <div v-if="usage[local.id]" class="count">Já em {{ usage[local.id].map(u => u.label).join(', ') }}</div>
      <button v-if="isMobile && ui.tab === 'locais'" type="button" @click="ui.tab = 'roteiro'"><MapIcon class="ic" aria-hidden="true" />Ver no mapa</button>
    </div>
  </aside>
</template>

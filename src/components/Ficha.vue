<script setup>
import { ref, computed, watch } from 'vue'
import { X, Image as ImageIcon, Navigation, ExternalLink, Plus, Map as MapIcon } from 'lucide-vue-next'
import Capa from './Capa.vue'
import Marcas from './Marcas.vue'
import NesteDia from './NesteDia.vue'
import FichaDetalhes from './FichaDetalhes.vue'
import AvaliacaoLocal from './AvaliacaoLocal.vue'
import PainelAtividade from './PainelAtividade.vue'
import { ehAtividade } from '../lib/atividades.js'
import { useDetalhes } from '../lib/detalhes.js'
import { ROTULOS } from '../lib/detalhesFormato.js'
import { buscarFotos } from '../lib/fotos.js'
import { comoChegarUrl, googleMaps } from '../lib/links.js'
import { plan, byId, regions, stats, usage, ui, fecharFicha, localizarParada } from '../store.js'
import { isMobile } from '../lib/useMobile.js'

// embutida: dentro da folha do Roteiro (que já tem o "‹ voltar"), sem o × próprio
const props = defineProps({ embutida: Boolean })

// Ficha única do local: aberta pela lista, por um pin ou por uma parada do dia.
// Vinda de uma parada (stopUid), mostra a seção "Neste dia"; senão, "Adicionar a um dia".
const local = computed(() => ui.ficha && byId[ui.ficha.localId])
const parada = computed(() => localizarParada(ui.ficha?.stopUid))
// parada aberta que é atividade própria: painel da atividade no lugar da ficha do local
const atividadeAberta = computed(() => Boolean(parada.value) && ehAtividade(plan.days[parada.value.dayIdx].stops[parada.value.stopIdx]))
// detalhes turísticos (baixados sob demanda); sem eles, a ficha usa só o catálogo
const det = useDetalhes(computed(() => local.value?.id))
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
  <PainelAtividade v-if="atividadeAberta" :stop-uid="ui.ficha.stopUid" :embutida="props.embutida" />
  <aside v-else-if="local" class="ficha" :aria-label="'Ficha: ' + local.name">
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
    <p class="ficha-desc">{{ det.registro.value?.descricao || local.desc }}</p>
    <div class="ficha-meta"><template v-if="ROTULOS.categoria[det.registro.value?.categoria]">{{ ROTULOS.categoria[det.registro.value.categoria] }} · </template>{{ regions[local.region] }} · {{ local.id }}</div>
    <p v-if="det.estado.value === 'sem_registro'" class="sem-detalhes">Detalhes ainda não pesquisados.</p>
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
    <AvaliacaoLocal :local-id="local.id" />
    <FichaDetalhes v-if="det.estado.value === 'ok'" :local-id="local.id" :registro="det.registro.value" :fontes="det.fontes.value" :locais="det.locais.value" />
  </aside>
</template>

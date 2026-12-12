<script setup>
import { ref, computed, watch } from 'vue'
import { X, Image as ImageIcon, Navigation, ExternalLink, Plus, Map as MapIcon, Copy } from 'lucide-vue-next'
import Capa from './Capa.vue'
import Marcas from './Marcas.vue'
import NesteDia from './NesteDia.vue'
import FichaDetalhes from './FichaDetalhes.vue'
import AvaliacaoLocal from './AvaliacaoLocal.vue'
import PainelAtividade from './PainelAtividade.vue'
import { ehAtividade } from '../lib/atividades.js'
import { useDetalhes } from '../lib/detalhes.js'
import { ROTULOS, textoParaCopiar, subatracoesDe } from '../lib/detalhesFormato.js'
import { pertoDaqui } from '../lib/pertoDaqui.js'
import { fmtKm } from '../lib/calculos.js'
import { buscarFotos } from '../lib/fotos.js'
import { comoChegarUrl, googleMaps } from '../lib/links.js'
import { plan, byId, items, regions, stats, usage, ui, fecharFicha, localizarParada, abrirFicha, notify, fotoOculta } from '../store.js'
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

const listaFotos = ref(null)
// a contagem não inclui as fotos marcadas como "não é deste local"
const nFotos = computed(() => (listaFotos.value && local.value ? listaFotos.value.filter(f => !fotoOculta(local.value.id, f.big)).length : null))
watch(local, async l => {
  listaFotos.value = null
  if (!l) return
  try { const r = await buscarFotos(l); if (local.value === l) listaFotos.value = r.list } catch { listaFotos.value = null }
}, { immediate: true })

const abrirFotos = () => { ui.fotoItem = local.value }
// Copiar (#20): nome, endereço, horário, link do mapa e site, para mandar à família
async function copiar() {
  const texto = textoParaCopiar(local.value, det.registro.value)
  let ok = false
  try { await navigator.clipboard.writeText(texto); ok = true } catch {
    // alternativa (aparelhos sem a API): textarea temporário; o foco volta para onde estava
    const foco = document.activeElement
    const ta = document.createElement('textarea')
    ta.value = texto; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'
    document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, texto.length)
    try { ok = document.execCommand('copy') } catch { ok = false }
    ta.remove()
    foco?.focus?.()
  }
  notify(ok ? `Copiado: ${texto.split('\n').length > 2 ? 'nome, endereço e link' : 'nome e link'} do local` : 'Não foi possível copiar neste aparelho')
}
// Perto daqui (#20): os 5 locais do catálogo mais próximos — sem o próprio, sem os descartados e sem os
// que a ficha já mostra nas relações (parte de, subatrações, "Combina com")
const perto = computed(() => {
  if (!local.value) return []
  const r = det.registro.value || {}
  const ja = [local.value.id, r.relacao?.parte_de, ...subatracoesDe(local.value.id, det.locais.value || {}), ...(Array.isArray(r.relacionados) ? r.relacionados : [])].filter(Boolean)
  return pertoDaqui({ origem: local.value, day: { stops: ja.map(id => ({ id })) }, paraIdx: null, items, byId, curadoria: plan.curadoria }).locais
})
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
      <button type="button" @click="copiar"><Copy class="ic" aria-hidden="true" />Copiar</button>
    </div>
    <NesteDia v-if="parada" :stop-uid="ui.ficha.stopUid" />
    <div v-else class="ficha-add">
      <button type="button" class="primary" @click="ui.pickFor = local.id"><Plus class="ic" aria-hidden="true" />Adicionar a um dia</button>
      <div v-if="usage[local.id]" class="count">Já em {{ usage[local.id].map(u => u.label).join(', ') }}</div>
      <button v-if="isMobile && ui.tab === 'locais'" type="button" @click="ui.tab = 'roteiro'"><MapIcon class="ic" aria-hidden="true" />Ver no mapa</button>
    </div>
    <AvaliacaoLocal :local-id="local.id" />
    <FichaDetalhes v-if="det.estado.value === 'ok'" :local-id="local.id" :registro="det.registro.value" :fontes="det.fontes.value" :locais="det.locais.value" />
    <section v-if="perto.length" class="ficha-perto">
      <div class="sec ficha-perto-tit">Perto daqui</div>
      <ul>
        <li v-for="p in perto" :key="p.id"><button type="button" @click="abrirFicha(p.id)"><b>{{ byId[p.id].name }}</b><small>{{ fmtKm(p.km) }}</small></button></li>
      </ul>
    </section>
  </aside>
</template>

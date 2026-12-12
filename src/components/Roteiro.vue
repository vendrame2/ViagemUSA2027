<script setup>
import { ref, computed } from 'vue'
import { ChevronLeft, BarChart3 } from 'lucide-vue-next'
import { MapaSobDemanda as Mapa } from './MapaSobDemanda.js'
import FolhaDeslizante from './FolhaDeslizante.vue'
import SeletorDia from './SeletorDia.vue'
import MenuAcoes from './MenuAcoes.vue'
import Dia from './Dia.vue'
import Ficha from './Ficha.vue'
import SeloAlertas from './SeloAlertas.vue'
import { fmtKm, hhmm } from '../lib/calculos.js'
import { ehAtividade, numerosDoDia } from '../lib/atividades.js'
import { plan, stats, ui, fecharFicha, localizarParada, progressoDe, alertasDoDia } from '../store.js'

// Aba Roteiro do celular: mapa em tela cheia + folha com o dia (ou a ficha do local)
defineProps({ visible: Boolean })
const alturaFolha = ref(0)
const dia = computed(() => (ui.active === 'all' ? null : plan.days[ui.active]))
const st = computed(() => (ui.active === 'all' ? null : stats.value[ui.active]))
const NIVEL = { '': 'esf-leve', warn: 'esf-mod', bad: 'esf-pes' }
// fim do dia: volta ajustada pelo modo Agora (hoje) ou a prevista
const fimDia = computed(() => {
  if (!dia.value) return ''
  const p = progressoDe(ui.active)
  return p && p.voltaAjustada !== null ? hhmm(p.voltaAjustada) : st.value.end
})

const voltar = computed(() => {
  const p = localizarParada(ui.ficha?.stopUid)
  if (!p) return 'Voltar'
  const d = plan.days[p.dayIdx]
  const s = d.stops[p.stopIdx]
  // atividade: pelo título; local: pelo número (só os locais são numerados, como os pinos)
  if (ehAtividade(s)) return `${d.date} · ${s.atividade.titulo}`
  const numeros = numerosDoDia(d.stops)
  return `${d.date} · parada ${numeros[p.stopIdx]} de ${numeros.filter(Boolean).length}`
})
</script>

<template>
  <section class="roteiro" :style="{ '--folha-h': alturaFolha + 'px' }">
    <Mapa :visible="visible" :padding-inferior="alturaFolha" />
    <div class="roteiro-topo">
      <SeletorDia variante="flutuante" />
      <MenuAcoes :editar-dia="typeof ui.active === 'number' ? ui.active : null" />
    </div>
    <FolhaDeslizante v-model="ui.folha" :topo="64" :travada="ui.arrastando" @altura="h => alturaFolha = h">
      <template #cabecalho>
        <div v-if="ui.ficha" class="folha-cab">
          <button type="button" class="voltar" aria-label="Voltar" @click="fecharFicha"><ChevronLeft class="ic" aria-hidden="true" />{{ voltar }}</button>
        </div>
        <div v-else-if="dia" class="folha-cab">
          <div class="folha-titulo"><b>{{ dia.date }}</b> {{ dia.title }}</div>
          <div class="folha-resumo">
            <span>{{ dia.start }}<template v-if="fimDia"> → {{ fimDia }}</template></span>
            <span>{{ fmtKm(st.walkKm) }} a pé</span>
            <span v-if="st.level.label" class="esf" :class="NIVEL[st.level.cls]">{{ st.level.label }}</span>
            <!-- com alertas, o selo (compacto) ocupa o lugar do botão: os dois abrem o mesmo painel -->
            <SeloAlertas v-if="alertasDoDia(ui.active).length" :dia="ui.active" compacto />
            <button v-else type="button" class="ind-abrir" aria-label="Indicadores do dia" @click="ui.indicadoresDia = ui.active"><BarChart3 class="ic" /></button>
          </div>
        </div>
        <div v-else class="folha-cab"><div class="folha-titulo"><b>Todos os dias</b></div></div>
      </template>
      <Ficha v-if="ui.ficha" embutida />
      <template v-else-if="ui.active === 'all'">
        <Dia v-for="(d, i) in plan.days" :key="d.uid" :day="d" :index="i" :progresso="progressoDe(i)" compacto />
      </template>
      <Dia v-else-if="dia" :key="dia.uid" :day="dia" :index="ui.active" :progresso="progressoDe(ui.active)" compacto sem-cabecalho />
    </FolhaDeslizante>
  </section>
</template>

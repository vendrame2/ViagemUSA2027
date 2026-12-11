<script setup>
import { computed } from 'vue'
import { CircleAlert, TriangleAlert, Info } from 'lucide-vue-next'
import { alertasDoDia, ui } from '../store.js'

// Selo de alertas de um dia (cabeçalho do dia e topo da folha): ícone e cor do nível mais alto;
// o toque abre o painel de indicadores do dia, onde os alertas vêm primeiro
// compacto (topo da folha no celular): só ícone e número, no lugar do botão de indicadores
const props = defineProps({ dia: { type: Number, required: true }, compacto: Boolean })
const lista = computed(() => alertasDoDia(props.dia))
const nivel = computed(() => lista.value[0]?.nivel) // a lista já vem em ordem de gravidade
const ICONE = { conflito: CircleAlert, atencao: TriangleAlert, verificar: Info }
</script>

<template>
  <button v-if="lista.length" type="button" class="selo-alertas" :class="['nivel-' + nivel, { compacto }]"
    :aria-label="`${lista.length} ${lista.length === 1 ? 'alerta' : 'alertas'} neste dia: ver alertas e indicadores`" title="Ver os alertas e os indicadores do dia"
    @click.stop="ui.indicadoresDia = dia">
    <component :is="ICONE[nivel]" class="ic" aria-hidden="true" />{{ lista.length }}{{ compacto ? '' : (lista.length === 1 ? ' alerta' : ' alertas') }}
  </button>
</template>

<script setup>
import { computed } from 'vue'
import { fmtMin } from '../lib/calculos.js'

// Distribuição do tempo (painéis de indicadores do dia e da viagem): barra segmentada com largura
// proporcional ao tempo e a tabela com tempo e % (que também é a legenda)
const props = defineProps({ tempo: { type: Array, required: true }, vazio: { type: String, default: 'Nenhuma parada.' } })
const descricao = computed(() => props.tempo.map(p => `${p.rotulo} ${fmtMin(p.min)} (${p.pct}%)`).join(', '))
</script>

<template>
  <section class="ind-secao">
    <h4>Distribuição do tempo</h4>
    <div v-if="tempo.length" class="ind-barra" role="img" :aria-label="'Distribuição do tempo: ' + descricao">
      <!-- largura proporcional ao tempo (base 0); o % some quando não cabe na parte -->
      <span v-for="p in tempo" :key="p.k" class="ind-parte" :style="{ flex: `${p.min} 1 0px`, background: p.cor, color: p.tinta }"
        :title="`${p.rotulo}: ${fmtMin(p.min)} (${p.pct}%)`"><span class="ind-parte-txt">{{ p.pct }}%</span></span>
    </div>
    <p v-else class="ind-vazio">{{ vazio }}</p>
    <table v-if="tempo.length" class="ind-tabela">
      <thead><tr><th>Parte do dia</th><th class="ind-num">Tempo</th><th class="ind-num">%</th></tr></thead>
      <tbody>
        <tr v-for="p in tempo" :key="p.k">
          <td><i class="ind-cor" :style="{ background: p.cor }"></i>{{ p.rotulo }}</td>
          <td class="ind-min">{{ fmtMin(p.min) }}</td>
          <td class="ind-pct">{{ p.pct }}%</td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

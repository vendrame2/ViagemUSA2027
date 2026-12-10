<script setup>
import { googleMaps, googleImagens } from '../lib/fotos.js'
import { plan, regions, ui, sel, color, addTo } from '../store.js'

// sheet: folha fixa no rodapé (celular); sem ela, cartão sobre o mapa (PC)
defineProps({ sheet: Boolean })
</script>

<template>
  <div class="detail" :class="{ sheet }" v-if="sel">
    <button class="x close" @click="ui.selId = null" aria-label="Fechar">×</button>
    <h3>{{ sel.name }}</h3>
    <div class="m">
      {{ sel.id }} · {{ regions[sel.region] }} · <span class="tag" :class="'p-' + sel.prio">{{ sel.prio }}</span> ·
      <span :class="'e-' + sel.effort">esforço {{ sel.effort.toLowerCase() }}</span> · {{ sel.flags.join(' ') }}
    </div>
    <p>{{ sel.desc }}</p>
    <div class="acts">
      <a :href="googleMaps(sel)" target="_blank" rel="noopener">📍 Google Maps</a>
      <button class="primary" @click="ui.fotoItem = sel">🖼 Fotos</button>
      <a :href="googleImagens(sel)" target="_blank" rel="noopener" title="Abrir no Google Imagens">Google Imagens ↗</a>
      <button v-if="sheet && ui.tab !== 'mapa'" @click="ui.tab = 'mapa'">🗺 Ver no mapa</button>
    </div>
    <div class="acts">
      <span class="lbl">Adicionar a:</span>
      <button v-for="(d, i) in plan.days" :key="d.uid" @click="addTo(i, sel.id)" :style="{ borderColor: color(i) }">{{ d.date }}</button>
    </div>
  </div>
</template>

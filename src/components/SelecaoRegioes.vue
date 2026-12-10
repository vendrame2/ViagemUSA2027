<script setup>
import { ref, computed } from 'vue'
import { ChevronDown } from 'lucide-vue-next'
import { regions, regionKeys, filters } from '../store.js'

// Combo de regiões com seleção múltipla (vazio = todas)
const aberto = ref(false)
const rotulo = computed(() => {
  const n = filters.regioes.length
  if (!n) return 'Todas as regiões'
  if (n === 1) return `${filters.regioes[0]}. ${regions[filters.regioes[0]]}`
  return `${n} regiões`
})
</script>

<template>
  <div class="combo">
    <button type="button" class="combo-btn" :aria-expanded="aberto" aria-haspopup="true" @click="aberto = !aberto">
      <span>{{ rotulo }}</span><ChevronDown class="ic" aria-hidden="true" />
    </button>
    <template v-if="aberto">
      <div class="menu-veu" @click="aberto = false"></div>
      <div class="combo-lista" role="group" aria-label="Regiões">
        <label v-for="k in regionKeys" :key="k" class="combo-op">
          <input type="checkbox" :value="k" v-model="filters.regioes">{{ k }}. {{ regions[k] }}
        </label>
        <div class="combo-rodape">
          <button type="button" @click="filters.regioes.splice(0)">Todas</button>
          <button type="button" class="primary" @click="aberto = false">Pronto</button>
        </div>
      </div>
    </template>
  </div>
</template>

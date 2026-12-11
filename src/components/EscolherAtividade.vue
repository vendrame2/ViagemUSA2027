<script setup>
import { computed, ref } from 'vue'
import { useJanela } from '../lib/useJanela.js'
import { X } from 'lucide-vue-next'
import { TIPOS_ATIVIDADE } from '../lib/atividades.js'
import { ICONE_ATIVIDADE } from '../lib/icones.js'
import { plan, ui, addAtividade } from '../store.js'

// Escolha do tipo da atividade nova ("+ atividade" no fim do dia)
const dia = computed(() => (ui.atividadePara !== null ? plan.days[ui.atividadePara] : null))
const fechar = () => { ui.atividadePara = null }
function escolher(tipo) { addAtividade(ui.atividadePara, tipo); fechar() }
const caixa = ref(null)
useJanela(caixa, { aberta: () => dia.value, fechar })
</script>

<template>
  <div class="modal" v-if="dia" @click.self="fechar">
    <div ref="caixa" class="box escolher-atividade" role="dialog" aria-modal="true" aria-labelledby="titulo-escolher-atividade">
      <div class="phhead">
        <h3 id="titulo-escolher-atividade">Adicionar atividade · {{ dia.date }}</h3>
        <button class="x" type="button" aria-label="Fechar" @click="fechar"><X class="ic" /></button>
      </div>
      <div class="tipos">
        <button v-for="t in TIPOS_ATIVIDADE" :key="t.k" type="button" class="chip chip-tipo" @click="escolher(t.k)">
          <component :is="ICONE_ATIVIDADE[t.k]" class="ic" aria-hidden="true" />{{ t.rotulo }}
        </button>
      </div>
    </div>
  </div>
</template>

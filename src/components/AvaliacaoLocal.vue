<script setup>
import { computed } from 'vue'
import { ArrowRight } from 'lucide-vue-next'
import { CLASSES, NOTA_MAX, classeDe } from '../lib/curadoria.js'
import { plan, classificar, anotar, irParaProximoNaoAvaliado } from '../store.js'

// Curadoria pessoal na ficha: classe do local (tocar de novo desmarca), nota livre e
// "Próximo não avaliado" para percorrer a lista em sequência.
const props = defineProps({ localId: { type: String, required: true } })
const atual = computed(() => classeDe(plan.curadoria, props.localId))
const nota = computed(() => plan.curadoria[props.localId]?.nota ?? '')
</script>

<template>
  <section class="avaliacao" aria-label="Sua avaliação">
    <h4>Sua avaliação</h4>
    <div class="aval-classes">
      <button v-for="c in CLASSES" :key="c.k" type="button" class="aval-btn" :class="'cur-' + c.k"
        :aria-pressed="atual === c.k" @click="classificar(localId, c.k)">{{ c.rotulo }}</button>
    </div>
    <textarea class="aval-nota" aria-label="Nota" placeholder="Nota (opcional)" rows="2" :maxlength="NOTA_MAX"
      :value="nota" @input="anotar(localId, $event.target.value)"></textarea>
    <button type="button" class="aval-proximo" @click="irParaProximoNaoAvaliado(localId)">
      Próximo não avaliado<ArrowRight class="ic" aria-hidden="true" />
    </button>
  </section>
</template>

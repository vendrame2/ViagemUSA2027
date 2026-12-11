<script setup>
import { Plus } from 'lucide-vue-next'
import Capa from './Capa.vue'
import Marcas from './Marcas.vue'
import { computed } from 'vue'
import { usage, plan } from '../store.js'
import { CLASSES, classeDe } from '../lib/curadoria.js'

const props = defineProps({ local: { type: Object, required: true }, sel: Boolean })
// classe da curadoria pessoal (null = não avaliado)
const classe = computed(() => CLASSES.find(c => c.k === classeDe(plan.curadoria, props.local.id)) || null)
defineEmits(['abrir', 'adicionar'])
</script>

<template>
  <div class="item-local" :class="{ sel, descartado: classe?.k === 'descartado' }" @click="$emit('abrir')">
    <Capa :local-id="local.id" tamanho="mini" />
    <div class="il-corpo">
      <div class="il-nome">{{ local.name }}</div>
      <div class="il-meta">
        <span v-if="classe" class="selo-cur" :class="'cur-' + classe.k">{{ classe.curto }}</span>
        <span :class="'e-' + local.effort">esforço {{ local.effort.toLowerCase() }}</span>
        <Marcas :flags="local.flags" />
      </div>
      <div v-if="usage[local.id]" class="il-dias">
        <i v-for="(d, k) in usage[local.id]" :key="k" class="dot" :style="{ background: d.color }" :title="'Em ' + d.label"></i>
      </div>
    </div>
    <button class="add" type="button" aria-label="Adicionar a um dia" title="Adicionar a um dia" @click.stop="$emit('adicionar')">
      <Plus class="ic" aria-hidden="true" />
    </button>
  </div>
</template>

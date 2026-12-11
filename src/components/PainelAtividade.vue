<script setup>
import { computed } from 'vue'
import { X } from 'lucide-vue-next'
import NesteDia from './NesteDia.vue'
import { TIPOS_ATIVIDADE, TIPO, TITULO_MAX } from '../lib/atividades.js'
import { ICONE_ATIVIDADE } from '../lib/icones.js'
import { plan, fecharFicha, localizarParada } from '../store.js'

// Painel de uma atividade própria (no lugar da ficha do local): título, tipo, onde e a seção
// "Neste dia" (horário, horário fixo, duração, nota, mover e tirar)
const props = defineProps({ stopUid: { type: String, required: true }, embutida: Boolean })
const pos = computed(() => localizarParada(props.stopUid))
const atividade = computed(() => pos.value && plan.days[pos.value.dayIdx].stops[pos.value.stopIdx].atividade)

// título vazio volta ao rótulo do tipo
function fecharTitulo() {
  const a = atividade.value
  if (a && !a.titulo.trim()) a.titulo = TIPO[a.tipo].rotulo
  else if (a) a.titulo = a.titulo.trim()
}
// trocar o tipo renomeia só o título que ainda é o rótulo do tipo anterior; duração e onde ficam
function trocarTipo(novo) {
  const a = atividade.value
  if (a.titulo === TIPO[a.tipo].rotulo) a.titulo = TIPO[novo].rotulo
  a.tipo = novo
}
</script>

<template>
  <aside v-if="atividade" class="ficha painel-atividade" :aria-label="'Atividade: ' + atividade.titulo">
    <button v-if="!embutida" class="x fechar" type="button" aria-label="Fechar" @click="fecharFicha"><X class="ic" /></button>
    <div class="pa-topo">
      <span class="pa-icone"><component :is="ICONE_ATIVIDADE[atividade.tipo]" class="ic" aria-hidden="true" /></span>
      <input class="pa-titulo" v-model="atividade.titulo" :maxlength="TITULO_MAX" aria-label="Título" @blur="fecharTitulo">
    </div>
    <label class="pa-linha">
      <span>Tipo</span>
      <select :value="atividade.tipo" aria-label="Tipo" @change="trocarTipo($event.target.value)">
        <option v-for="t in TIPOS_ATIVIDADE" :key="t.k" :value="t.k">{{ t.rotulo }}</option>
      </select>
    </label>
    <fieldset class="onde">
      <legend>Onde</legend>
      <label><input type="radio" value="aqui" v-model="atividade.onde"> Onde você estiver</label>
      <label><input type="radio" value="hotel" v-model="atividade.onde"> No hotel</label>
    </fieldset>
    <NesteDia :stop-uid="stopUid" />
  </aside>
</template>

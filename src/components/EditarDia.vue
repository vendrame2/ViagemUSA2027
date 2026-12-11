<script setup>
import { computed, ref } from 'vue'
import { useJanela } from '../lib/useJanela.js'
import { X, Trash2 } from 'lucide-vue-next'
import { plan, ui, removeDay, opcoesFolga, definirFolga } from '../store.js'
import { dataISODoDia, rotuloData } from '../lib/datas.js'

// Edição dos dados do dia no celular (no PC eles ficam no cabeçalho da coluna)
const dia = computed(() => ui.editarDia !== null && plan.days[ui.editarDia])
const fechar = () => { ui.editarDia = null }
const caixa = ref(null)
useJanela(caixa, { aberta: () => dia.value, fechar })
function trocarData(iso) { const r = rotuloData(iso); if (r) dia.value.date = r }
function remover() { const i = ui.editarDia; fechar(); removeDay(i) }
</script>

<template>
  <div class="modal" v-if="dia" @click.self="fechar">
    <div ref="caixa" class="box editar-dia" role="dialog" aria-modal="true" aria-labelledby="titulo-editar-dia">
      <div class="phhead"><h3 id="titulo-editar-dia">Editar {{ dia.date }}</h3><button class="x" type="button" aria-label="Fechar" @click="fechar"><X class="ic" /></button></div>
      <label>Data do dia <input type="date" :value="dataISODoDia(dia.date)" @change="trocarData($event.target.value)"></label>
      <label>Tema do dia <input v-model="dia.title" placeholder="Tema do dia"></label>
      <label>Saída do hotel <input type="time" v-model="dia.start"></label>
      <label class="linha"><input type="checkbox" v-model="dia.back"> volta ao hotel no fim do dia</label>
      <label>Folga entre atividades <select :value="dia.folga || 0" @change="definirFolga(dia, $event.target.value)">
        <option v-for="m in opcoesFolga(dia.folga)" :key="m" :value="m">{{ m }} min</option>
      </select></label>
      <label>Observações <textarea v-model="dia.note" rows="3" placeholder="Refeições, reservas, plano B…"></textarea></label>
      <div class="modal-acts">
        <button type="button" class="perigo" @click="remover"><Trash2 class="ic" aria-hidden="true" />Remover dia</button>
        <span class="sp"></span>
        <button type="button" class="primary" @click="fechar">Pronto</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { localizarParada, plan, byId, marcaDe, corrigirHorarios } from '../store.js'
import { nomeDaParada } from '../lib/atividades.js'
import { useJanela } from '../lib/useJanela.js'

// Corrige à mão a chegada e a saída reais de uma parada (só no aparelho); vazio apaga
const props = defineProps({ stopUid: { type: String, required: true } })
const emit = defineEmits(['fechar'])
const pos = localizarParada(props.stopUid)
const nome = pos ? nomeDaParada(plan.days[pos.dayIdx].stops[pos.stopIdx], byId) : ''
const inicio = ref(marcaDe(props.stopUid)?.inicio || '')
const fim = ref(marcaDe(props.stopUid)?.fim || '')
const erro = ref('')
const caixa = ref(null)
const campoInicio = ref(null)
const campoFim = ref(null)
const fechar = () => emit('fechar')
useJanela(caixa, { aberta: () => true, fechar })
function salvar() {
  // hora digitada pela metade chega vazia no v-model: sem esta checagem, apagaria o horário
  if (campoInicio.value?.validity.badInput || campoFim.value?.validity.badInput) { erro.value = 'Hora inválida: use HH:MM.'; return }
  const r = corrigirHorarios(props.stopUid, { inicio: inicio.value, fim: fim.value })
  if (r === true) fechar()
  else erro.value = r
}
</script>

<template>
  <div class="modal" @click.self="fechar">
    <div ref="caixa" class="box corrigir-horario" role="dialog" aria-modal="true" aria-labelledby="titulo-corrigir">
      <h3 id="titulo-corrigir">Corrigir horário · {{ nome }}</h3>
      <div class="ch-campos">
        <label>Chegou às <input ref="campoInicio" v-model="inicio" type="time"></label>
        <label>Saiu às <input ref="campoFim" v-model="fim" type="time"></label>
      </div>
      <p class="muted">Fica só neste aparelho. Apague um campo para tirar o horário.</p>
      <p v-if="erro" class="ch-erro" role="alert">{{ erro }}</p>
      <div class="modal-acts">
        <button type="button" @click="fechar">Cancelar</button>
        <button type="button" class="primary" @click="salvar">Salvar</button>
      </div>
    </div>
  </div>
</template>

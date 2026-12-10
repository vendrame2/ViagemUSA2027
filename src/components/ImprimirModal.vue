<script setup>
import { reactive, watch } from 'vue'
import { X, Printer } from 'lucide-vue-next'
import { plan, ui, imprimir } from '../store.js'

// Opções de impressão: todos os dias ou um dia; com ou sem mapa; com ou sem notas
const op = reactive({ escopo: 'todos', dia: 0, mapa: false, ruas: true, notas: true })
watch(() => ui.imprimir, aberto => { if (aberto) op.dia = typeof ui.active === 'number' ? ui.active : 0 })
const fechar = () => { ui.imprimir = false }
function confirmar() { fechar(); imprimir({ ...op }) }
</script>

<template>
  <div class="modal" v-if="ui.imprimir" @click.self="fechar">
    <div class="box imprimir-box">
      <div class="phhead"><h3>Imprimir</h3><button class="x" aria-label="Fechar" @click="fechar"><X class="ic" /></button></div>
      <fieldset>
        <label class="linha"><input type="radio" value="todos" v-model="op.escopo"> Todos os dias</label>
        <label class="linha"><input type="radio" value="dia" v-model="op.escopo"> Um dia</label>
        <select v-model="op.dia" :disabled="op.escopo !== 'dia'" aria-label="Qual dia">
          <option v-for="(d, i) in plan.days" :key="d.uid" :value="i">{{ d.date }} · {{ d.title || 'sem tema' }}</option>
        </select>
      </fieldset>
      <label class="linha"><input type="checkbox" v-model="op.mapa"> Mapa do trajeto</label>
      <label class="linha sub" :class="{ off: !op.mapa }"><input type="checkbox" v-model="op.ruas" :disabled="!op.mapa"> Trajeto a pé pelas ruas</label>
      <label class="linha"><input type="checkbox" v-model="op.notas"> Notas e observações</label>
      <p v-if="op.mapa" class="count">O mapa precisa de internet (ou das áreas já vistas) e leva alguns segundos para carregar.</p>
      <div class="modal-acts">
        <button type="button" @click="fechar">Cancelar</button>
        <button type="button" class="primary" @click="confirmar"><Printer class="ic" aria-hidden="true" />Imprimir</button>
      </div>
    </div>
  </div>
</template>

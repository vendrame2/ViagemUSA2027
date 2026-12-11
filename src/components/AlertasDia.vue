<script setup>
import { computed } from 'vue'
import { CircleAlert, TriangleAlert, Info, EyeOff, Undo2 } from 'lucide-vue-next'
import { NIVEIS } from '../lib/alertas.js'
import { alertasDoDia, dispensadosDoDia, dispensarAlerta, restaurarAlerta } from '../store.js'

// Seção "Alertas" do painel do dia: nível (ícone + rótulo), título, motivo e fonte; dispensar/restaurar
const props = defineProps({ dia: { type: Number, required: true } })
const ativos = computed(() => alertasDoDia(props.dia))
const dispensados = computed(() => dispensadosDoDia(props.dia))
const ICONE = { conflito: CircleAlert, atencao: TriangleAlert, verificar: Info }
const ROTULO = Object.fromEntries(NIVEIS.map(n => [n.k, n.rotulo]))
</script>

<template>
  <section class="ind-secao alertas">
    <h4>Alertas</h4>
    <ul v-if="ativos.length" class="alertas-ativos">
      <li v-for="a in ativos" :key="a.chave" class="alerta" :class="'nivel-' + a.nivel">
        <span class="alerta-nivel"><component :is="ICONE[a.nivel]" class="ic" aria-hidden="true" />{{ ROTULO[a.nivel] }}</span>
        <div class="alerta-corpo">
          <b>{{ a.titulo }}</b>
          <p>{{ a.motivo }}</p>
          <small>Fonte: {{ a.fonte }}</small>
        </div>
        <button type="button" class="alerta-acao" :aria-label="'Dispensar alerta: ' + a.titulo" title="Dispensar" @click="dispensarAlerta(a.chave)"><EyeOff class="ic" aria-hidden="true" />Dispensar</button>
      </li>
    </ul>
    <p v-else class="ind-vazio">Nenhum alerta para este dia.</p>
    <details v-if="dispensados.length" class="alertas-dispensados">
      <summary>Dispensados ({{ dispensados.length }})</summary>
      <ul>
        <li v-for="a in dispensados" :key="a.chave" class="alerta dispensado">
          <span class="alerta-nivel"><component :is="ICONE[a.nivel]" class="ic" aria-hidden="true" />{{ ROTULO[a.nivel] }}</span>
          <div class="alerta-corpo"><b>{{ a.titulo }}</b><p>{{ a.motivo }}</p></div>
          <button type="button" class="alerta-acao" :aria-label="'Restaurar alerta: ' + a.titulo" @click="restaurarAlerta(a.chave)"><Undo2 class="ic" aria-hidden="true" />Restaurar</button>
        </li>
      </ul>
    </details>
    <p class="ind-nota">Os alertas só avisam; nada é bloqueado.</p>
  </section>
</template>

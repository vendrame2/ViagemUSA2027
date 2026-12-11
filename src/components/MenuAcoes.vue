<script setup>
import { ref } from 'vue'
import { Ellipsis, Download, Upload, Printer, RotateCcw, Trash2, Pencil, History, Copy, BarChart3, Users, Wallet, Ticket, CalendarDays } from 'lucide-vue-next'
import { ui, exportJson, resetPlan, clearPlan, duplicarDia } from '../store.js'

// Menu "⋯" do celular: ações gerais do plano (e "Editar dia" quando há um dia aberto)
const props = defineProps({ editarDia: { type: Number, default: null } })
const aberto = ref(false)
const botao = ref(null)
// o item some com o menu: o foco passa ao botão "⋯", para a janela aberta devolvê-lo ali ao fechar
function act(fn) { aberto.value = false; botao.value?.focus(); fn() }
const imprimir = () => { ui.imprimir = true }
</script>

<template>
  <div class="menu-acoes">
    <button ref="botao" type="button" class="menu-btn" aria-label="Mais ações" :aria-expanded="aberto" @click="aberto = !aberto"><Ellipsis class="ic" /></button>
    <template v-if="aberto">
      <div class="menu-veu" @click="aberto = false"></div>
      <div class="menu-lista" role="menu">
        <button v-if="props.editarDia !== null" type="button" @click="act(() => ui.editarDia = props.editarDia)"><Pencil class="ic" aria-hidden="true" />Editar dia</button>
        <button v-if="props.editarDia !== null" type="button" @click="act(() => duplicarDia(props.editarDia))"><Copy class="ic" aria-hidden="true" />Duplicar dia</button>
        <button v-if="props.editarDia !== null" type="button" @click="act(() => ui.indicadoresDia = props.editarDia)"><BarChart3 class="ic" aria-hidden="true" />Indicadores do dia</button>
        <button type="button" @click="act(() => ui.grupo = true)"><Users class="ic" aria-hidden="true" />Grupo da viagem</button>
        <button type="button" @click="act(() => ui.indicadoresViagem = true)"><BarChart3 class="ic" aria-hidden="true" />Indicadores da viagem</button>
        <button type="button" @click="act(() => ui.custos = true)"><Wallet class="ic" aria-hidden="true" />Custos da viagem</button>
        <button type="button" @click="act(() => ui.reservas = true)"><Ticket class="ic" aria-hidden="true" />Reservas da viagem</button>
        <button type="button" @click="act(() => ui.eventos = true)"><CalendarDays class="ic" aria-hidden="true" />Eventos da viagem</button>
        <button type="button" @click="act(exportJson)"><Download class="ic" aria-hidden="true" />Exportar</button>
        <button type="button" @click="act(() => ui.showImport = true)"><Upload class="ic" aria-hidden="true" />Importar</button>
        <button type="button" @click="act(imprimir)"><Printer class="ic" aria-hidden="true" />Imprimir</button>
        <button type="button" @click="act(() => ui.showVersoes = true)"><History class="ic" aria-hidden="true" />Versões anteriores</button>
        <button type="button" @click="act(resetPlan)"><RotateCcw class="ic" aria-hidden="true" />Proposta inicial</button>
        <button type="button" @click="act(clearPlan)"><Trash2 class="ic" aria-hidden="true" />Limpar</button>
      </div>
    </template>
  </div>
</template>

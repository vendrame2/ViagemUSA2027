<script setup>
import Catalogo from './components/Catalogo.vue'
import Dias from './components/Dias.vue'
import Mapa from './components/Mapa.vue'
import Detalhe from './components/Detalhe.vue'
import Galeria from './components/Galeria.vue'
import EscolherDia from './components/EscolherDia.vue'
import ImportarModal from './components/ImportarModal.vue'
import { items, plannedCount, ui, exportJson, resetPlan, clearPlan } from './store.js'
import { isMobile } from './lib/useMobile.js'

const tabs = [
  { k: 'locais', icon: '📍', label: 'Locais' },
  { k: 'dias', icon: '🗓️', label: 'Dias' },
  { k: 'mapa', icon: '🗺️', label: 'Mapa' },
]
const show = k => !isMobile.value || ui.tab === k
function act(fn) { ui.menu = false; fn() }
const printPlan = () => window.print()
</script>

<template>
  <div class="app">
    <header>
      <h1>🗽 NYC 2027<span class="hide-m"> · Planejador</span></h1>
      <span class="sub">{{ items.length }} locais · {{ plannedCount }} agendados<span class="hide-m"> · hotel New Yorker (481 8th Ave)</span></span>
      <span class="sp"></span>
      <button class="menu-btn" @click="ui.menu = !ui.menu" aria-label="Menu">☰</button>
      <div class="actions" :class="{ open: ui.menu }">
        <button @click="act(exportJson)" title="Baixar o plano em JSON">⬇ Exportar</button>
        <button @click="act(() => ui.showImport = true)" title="Carregar um plano JSON">⬆ Importar</button>
        <button @click="act(printPlan)" title="Imprimir os dias">🖨 Imprimir</button>
        <button @click="act(resetPlan)" title="Voltar à proposta do Roteiro_USA_2027.md">↺ Proposta inicial</button>
        <button @click="act(clearPlan)" title="Esvaziar todos os dias">🗑 Limpar</button>
      </div>
    </header>

    <div class="main">
      <Catalogo v-show="show('locais')" />
      <Dias v-show="show('dias')" />
      <Mapa v-show="show('mapa')" :visible="show('mapa')" />
    </div>

    <!-- no celular o detalhe do local é uma folha fixa acima das abas, visível em qualquer aba -->
    <Detalhe v-if="isMobile" sheet />

    <nav v-if="isMobile" class="tabbar">
      <button v-for="t in tabs" :key="t.k" :class="{ on: ui.tab === t.k }" @click="ui.tab = t.k">
        <span class="ic">{{ t.icon }}</span>{{ t.label }}
      </button>
    </nav>

    <div class="toast" v-if="ui.toast">{{ ui.toast }}</div>
    <Galeria />
    <EscolherDia />
    <ImportarModal />
  </div>
</template>

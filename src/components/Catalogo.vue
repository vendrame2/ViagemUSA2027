<script setup>
import { ref } from 'vue'
import draggable from 'vuedraggable'
import { PRIOS, EFFORTS, FLAG_DEFS } from '../lib/constantes.js'
import { items, regions, regionKeys, filters, filtered, groupedCatalog, activeFilterCount, usage, ui, select, toggle, cloneStop } from '../store.js'
import { isMobile } from '../lib/useMobile.js'

const showFilters = ref(false) // no celular os filtros ficam recolhidos
</script>

<template>
  <section class="pane cat">
    <div class="filters">
      <div class="searchrow">
        <input type="search" v-model="filters.q" placeholder="Buscar local ou descrição…">
        <button v-if="isMobile" class="ftoggle" :class="{ on: showFilters }" @click="showFilters = !showFilters">
          Filtros<span v-if="activeFilterCount"> ({{ activeFilterCount }})</span>
        </button>
      </div>
      <template v-if="!isMobile || showFilters">
        <select v-model="filters.region">
          <option value="">Todas as regiões</option>
          <option v-for="k in regionKeys" :key="k" :value="k">{{ k }}. {{ regions[k] }}</option>
        </select>
        <div class="chips">
          <span v-for="p in PRIOS" :key="p" class="chip" :class="{ on: filters.prio.includes(p) }" @click="toggle(filters.prio, p)">{{ p }}</span>
        </div>
        <div class="chips">
          <span v-for="f in FLAG_DEFS" :key="f.k" class="chip" :class="{ on: filters.flags.includes(f.k) }" @click="toggle(filters.flags, f.k)" :title="f.label">{{ f.k }} {{ f.short }}</span>
        </div>
        <div class="chips">
          <span v-for="e in EFFORTS" :key="e" class="chip" :class="{ on: filters.effort.includes(e) }" @click="toggle(filters.effort, e)">Esforço {{ e.toLowerCase() }}</span>
        </div>
        <label class="count"><input type="checkbox" v-model="filters.hideUsed"> ocultar já agendados</label>
      </template>
      <div class="count">
        {{ filtered.length }} de {{ items.length }} locais ·
        {{ isMobile ? 'toque em “+ dia” para agendar' : 'arraste para um dia ou clique para ver no mapa' }}
      </div>
    </div>

    <div class="list">
      <template v-for="g in groupedCatalog" :key="g.region">
        <div class="reg">{{ g.region }}. {{ regions[g.region] }}</div>
        <!-- no celular o catálogo e os dias ficam em abas diferentes: sem arrastar, usa-se o botão "+ dia" -->
        <draggable :list="g.items" item-key="id" :group="{ name: 'plan', pull: 'clone', put: false }" :sort="false" :clone="cloneStop"
          ghost-class="ghost" :force-fallback="true" :fallback-on-body="true" :disabled="isMobile"
          filter=".addbtn" :prevent-on-filter="false">
          <template #item="{ element }">
            <div class="card" :class="{ sel: ui.selId === element.id }" @click="select(element.id)">
              <div class="t">{{ element.name }}</div>
              <div class="m">
                <span class="tag" :class="'p-' + element.prio">{{ element.prio }}</span>
                <span :class="'e-' + element.effort">esforço {{ element.effort.toLowerCase() }}</span>
                <span>{{ element.flags.join(' ') }}</span>
              </div>
              <div class="used">
                <span v-for="(d, k) in usage[element.id] || []" :key="k" class="dot" :style="{ background: d.color }" :title="'Em ' + d.label"></span>
              </div>
              <button class="addbtn" title="Adicionar a um dia" @click.stop="ui.pickFor = element.id">+ dia</button>
            </div>
          </template>
        </draggable>
      </template>
    </div>
    <div class="legend">⭐ prioridade da família · 🧒 criança (7) · 🪑 descanso/bom para os avós · 🌧️ dia de chuva · 🆕 novo · 🔁 já no roteiro de 2014</div>
  </section>
</template>

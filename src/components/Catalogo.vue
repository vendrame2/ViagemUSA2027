<script setup>
import { ref } from 'vue'
import draggable from 'vuedraggable'
import { Search, SlidersHorizontal, ChevronDown } from 'lucide-vue-next'
import SelecaoRegioes from './SelecaoRegioes.vue'
import ItemLocal from './ItemLocal.vue'
import Marcas from './Marcas.vue'
import { PRIOS, EFFORTS } from '../lib/constantes.js'
import { ICONE_MARCA, ORDEM_MARCAS } from '../lib/icones.js'
import { items, regions, filters, filtered, groupedCatalog, activeFilterCount, ui, selId, abrirFicha, toggle, cloneStop, contagemCuradoria, foraDoRoteiroCount } from '../store.js'
import { CLASSES, NAO_AVALIADO } from '../lib/curadoria.js'
import { isMobile } from '../lib/useMobile.js'

// Filtros rápidos sempre à vista; o resto fica no painel "Filtros"
const RAPIDOS = [
  { k: '⭐', label: 'Prioridade' },
  { k: '🧒', label: 'Criança' },
  { k: '🪑', label: 'Descanso' },
  { k: '🌧️', label: 'Chuva' },
]
const painel = ref(false)
const CHIPS_CURADORIA = [...CLASSES.map(c => ({ k: c.k, label: c.rotulo })), { k: NAO_AVALIADO, label: 'Não avaliado' }]
// grupos recolhidos; durante a busca todos aparecem abertos, para nenhum resultado ficar escondido
const recolhido = r => !filters.q.trim() && ui.regioesRecolhidas.includes(r)
const alternarGrupo = r => toggle(ui.regioesRecolhidas, r)
</script>

<template>
  <section class="pane cat catalogo">
    <div class="filters">
      <label class="busca">
        <Search class="ic" aria-hidden="true" />
        <input type="search" v-model="filters.q" placeholder="Buscar local ou descrição…" aria-label="Buscar local">
      </label>
      <div class="chips">
        <button v-for="r in RAPIDOS" :key="r.k" type="button" class="chip" :class="{ on: filters.flags.includes(r.k) }"
          :aria-pressed="filters.flags.includes(r.k)" @click="toggle(filters.flags, r.k)">
          <component :is="ICONE_MARCA[r.k]" class="ic" aria-hidden="true" />{{ r.label }}
        </button>
        <button type="button" class="chip" :class="{ on: painel }" :aria-expanded="painel" @click="painel = !painel">
          <SlidersHorizontal class="ic" aria-hidden="true" />Filtros<span v-if="activeFilterCount" class="badge-n">{{ activeFilterCount }}</span>
        </button>
      </div>

      <div v-if="painel" class="painel-filtros">
        <div class="filtro-curadoria">
          <div class="fc-titulo">Sua avaliação <span class="avaliados">Avaliados {{ items.length - contagemCuradoria[NAO_AVALIADO] }} de {{ items.length }}</span></div>
          <div class="chips">
            <button v-for="c in CHIPS_CURADORIA" :key="c.k" type="button" class="chip" :class="{ on: filters.curadoria.includes(c.k) }"
              :aria-pressed="filters.curadoria.includes(c.k)" @click="toggle(filters.curadoria, c.k)">{{ c.label }} {{ contagemCuradoria[c.k] }}</button>
          </div>
          <div class="chips">
            <button type="button" class="chip" :class="{ on: filters.foraDoRoteiro }" :aria-pressed="filters.foraDoRoteiro"
              @click="filters.foraDoRoteiro = !filters.foraDoRoteiro">Quero e fora do roteiro ({{ foraDoRoteiroCount }})</button>
          </div>
        </div>
        <SelecaoRegioes />
        <div class="chips">
          <button v-for="p in PRIOS" :key="p" type="button" class="chip" :class="{ on: filters.prio.includes(p) }" @click="toggle(filters.prio, p)">{{ p }}</button>
        </div>
        <div class="chips">
          <button v-for="e in EFFORTS" :key="e" type="button" class="chip" :class="{ on: filters.effort.includes(e) }" @click="toggle(filters.effort, e)">Esforço {{ e.toLowerCase() }}</button>
        </div>
        <div class="chips">
          <button v-for="f in ORDEM_MARCAS.slice(4)" :key="f" type="button" class="chip" :class="{ on: filters.flags.includes(f) }" @click="toggle(filters.flags, f)">
            <component :is="ICONE_MARCA[f]" class="ic" aria-hidden="true" />{{ f === '🆕' ? 'Novo' : 'Já em 2014' }}
          </button>
        </div>
        <label class="count"><input type="checkbox" v-model="filters.hideUsed"> ocultar já agendados</label>
        <div class="legenda"><Marcas :flags="ORDEM_MARCAS" com-nome /></div>
      </div>

      <div class="count">
        {{ filtered.length }} de {{ items.length }} locais ·
        {{ isMobile ? 'toque em + para agendar' : 'arraste para um dia ou clique para ver' }}
      </div>
    </div>

    <div class="list">
      <template v-for="g in groupedCatalog" :key="g.region">
        <button type="button" class="reg" :aria-expanded="!recolhido(g.region)" @click="alternarGrupo(g.region)">
          <ChevronDown class="ic reg-seta" aria-hidden="true" />{{ g.region }} · {{ regions[g.region] }}<span class="reg-n">{{ g.items.length }}</span>
        </button>
        <!-- no celular catálogo e dias ficam em abas diferentes: sem arrastar, usa-se o "+".
             scroll=false: sem isso o autoscroll rola o painel de dias ao cruzar a borda e o alvo foge -->
        <draggable :list="g.items" item-key="id" :group="{ name: 'plan', pull: 'clone', put: false }" :sort="false" :clone="cloneStop"
          ghost-class="ghost" :force-fallback="true" :fallback-on-body="true" :disabled="isMobile"
          filter=".add" :prevent-on-filter="false" :scroll="false" v-if="!recolhido(g.region)"
          @start="ui.arrastando = true; ui.origemArraste = null" @end="ui.arrastando = false">
          <template #item="{ element }">
            <ItemLocal :local="element" :sel="selId === element.id" @abrir="abrirFicha(element.id)" @adicionar="ui.pickFor = element.id" />
          </template>
        </draggable>
      </template>
    </div>
  </section>
</template>

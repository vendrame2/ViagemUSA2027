<script setup>
import { computed } from 'vue'
import draggable from 'vuedraggable'
import { BedDouble, Clock, Footprints, Trash2, Check } from 'lucide-vue-next'
import Marcas from './Marcas.vue'
import CartaoAgora from './CartaoAgora.vue'
import { ICONE_MODO } from '../lib/icones.js'
import { fmtKm, fmtMin, hhmm } from '../lib/calculos.js'
import { dataISODoDia, rotuloData } from '../lib/datas.js'
import { byId, stats, ui, color, abrirFicha, setActive, removeDay, tirarParada } from '../store.js'
import { isMobile } from '../lib/useMobile.js'

// Um dia como linha do tempo: hotel → paradas (com o trecho entre elas) → volta ao hotel.
// compacto: esconde os editores do cabeçalho (celular). progresso: modo Agora (Task 9).
const props = defineProps({
  day: { type: Object, required: true },
  index: { type: Number, required: true },
  compacto: Boolean,
  semCabecalho: Boolean, // a folha do celular já mostra o cabeçalho do dia
  progresso: { type: Object, default: null },
})
const st = computed(() => stats.value[props.index])
const c = computed(() => color(props.index))
const NIVEL = { '': 'esf-leve', warn: 'esf-mod', bad: 'esf-pes' }
// modo Agora: horários ajustados e situação de cada parada
const p = computed(() => props.progresso)
const ini = k => (p.value ? p.value.paradas[k].ini : st.value.inicios[k])
const desvio = k => p.value && Math.abs(p.value.paradas[k].ini - p.value.paradas[k].iniPrevisto) >= 5
const fimDia = computed(() => (p.value && p.value.voltaAjustada !== null ? hhmm(p.value.voltaAjustada) : st.value.end))

// No celular, com "Todos" empilhados, não troca para a visão de um dia só ao soltar
function trocarData(iso) { const r = rotuloData(iso); if (r) props.day.date = r }
function onChange() { if (!(isMobile.value && ui.active === 'all')) setActive(props.index) }
</script>

<template>
  <div class="day" :class="{ on: ui.active === index }" :style="{ '--dc': c }">
    <div v-if="!semCabecalho" class="dh" @click="setActive(index)">
      <div class="r1">
        <i class="dot" :style="{ background: c }"></i>
        <b>{{ day.date }}</b>
        <input v-if="!compacto" type="date" class="data-dia" :value="dataISODoDia(day.date)" aria-label="Data do dia" title="Escolher a data" @click.stop @change="trocarData($event.target.value)">
        <input v-if="!compacto" class="title" v-model="day.title" placeholder="Tema do dia" aria-label="Tema do dia" @click.stop>
        <span v-else class="title-txt">{{ day.title }}</span>
        <button v-if="!compacto" type="button" class="x" aria-label="Remover dia" title="Remover dia" @click.stop="removeDay(index)"><Trash2 class="ic" /></button>
      </div>
      <div v-if="!compacto" class="ctl" @click.stop>
        saída <input type="time" v-model="day.start" aria-label="Saída do hotel">
        <label><input type="checkbox" v-model="day.back"> volta ao hotel</label>
      </div>
      <div class="stats">
        <span><Clock class="ic" aria-hidden="true" />{{ day.start }}<template v-if="fimDia"> → {{ fimDia }}</template></span>
        <span><Footprints class="ic" aria-hidden="true" />{{ fmtKm(st.walkKm) }}</span>
        <span>{{ fmtMin(st.totalMin) }}</span>
        <span v-if="st.level.label" class="esf" :class="NIVEL[st.level.cls]">{{ st.level.label }}</span>
      </div>
      <textarea v-if="!compacto" v-model="day.note" placeholder="Observações do dia (refeições, reservas, plano B…)" aria-label="Observações do dia" @click.stop rows="1"></textarea>
    </div>

    <div class="stops tl">
      <CartaoAgora v-if="p && (p.atual !== null || p.proxima !== null)" :day="day" :index="index" :progresso="p" />
      <div class="tl-hotel"><span class="tl-ic"><BedDouble class="ic" aria-hidden="true" /></span>Hotel New Yorker · {{ day.start }}</div>
      <!-- toque: segurar ~0,2 s para arrastar (o mouse arrasta na hora) -->
      <draggable class="droplist" :list="day.stops" item-key="uid" group="plan" ghost-class="ghost"
        :force-fallback="true" :fallback-on-body="true" :delay="200" :delay-on-touch-only="true" :touch-start-threshold="5"
        filter="input,textarea,select,button" :prevent-on-filter="false"
        @change="onChange" @start="ui.arrastando = true" @end="ui.arrastando = false">
        <template #item="{ element, index: k }">
          <div class="tl-item">
            <div class="leg" :class="{ long: st.legs[k].mode === 'walk' && st.legs[k].km > 1 }">
              <component :is="ICONE_MODO[st.legs[k].mode]" class="ic" aria-hidden="true" />{{ fmtKm(st.legs[k].km) }} · {{ st.legs[k].min }} min
            </div>
            <div class="stop" :class="{ sel: ui.ficha?.stopUid === element.uid, agora: p?.atual === k, proxima: p?.proxima === k, feita: p?.paradas[k].feita }" @click="abrirFicha(element.id, element.uid)">
              <div class="num" :style="{ borderColor: c, color: c }"><Check v-if="p?.paradas[k].feita" class="ic" aria-label="Feito" /><template v-else>{{ k + 1 }}</template></div>
              <div class="body">
                <div class="t">
                  {{ byId[element.id]?.name }}
                  <span v-if="p?.atual === k" class="selo selo-agora">agora</span>
                  <span v-else-if="p?.proxima === k" class="selo selo-proxima">próxima</span>
                </div>
                <div class="m">
                  <span>{{ hhmm(ini(k)) }}<s v-if="desvio(k)" class="previsto">{{ hhmm(p.paradas[k].iniPrevisto) }}</s></span>
                  <span v-if="p?.atual === k && p.atrasoMin > 0" class="atraso">atrasado {{ p.atrasoMin }} min</span>·
                  <button type="button" class="dur-link" :aria-label="(element.dur || 0) + ' min'" @click.stop="abrirFicha(element.id, element.uid, 'duracao')">{{ element.dur || 0 }} min</button>
                  <Marcas :flags="byId[element.id]?.flags" />
                </div>
                <div v-if="element.note" class="nota-txt">{{ element.note }}</div>
              </div>
              <button type="button" class="tirar" aria-label="Tirar do dia" title="Tirar do dia" @click.stop="tirarParada(index, k)"><Trash2 class="ic" /></button>
            </div>
          </div>
        </template>
      </draggable>
      <div v-if="day.back && day.stops.length" class="leg volta">
        <BedDouble class="ic" aria-hidden="true" />volta ao hotel · {{ fmtKm(st.backLeg.km) }} · {{ st.backLeg.min }} min
      </div>
    </div>
  </div>
</template>

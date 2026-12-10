<script setup>
import { computed } from 'vue'
import draggable from 'vuedraggable'
import { MODES } from '../lib/constantes.js'
import { fmtKm, fmtMin } from '../lib/calculos.js'
import { plan, byId, stats, ui, color, modeIcon, select, setActive, removeDay, moveStop } from '../store.js'
import { isMobile } from '../lib/useMobile.js'

const props = defineProps({ day: { type: Object, required: true }, index: { type: Number, required: true } })
const st = computed(() => stats.value[props.index])
const c = computed(() => color(props.index))

// No celular, com "Todos" empilhados, não troca para a visão de um dia só ao soltar
function onChange() { if (!(isMobile.value && ui.active === 'all')) setActive(props.index) }
function onMove(e, k) { const to = Number(e.target.value); e.target.value = ''; moveStop(props.index, k, to) }
</script>

<template>
  <div class="day" :class="{ on: ui.active === index }" :style="{ '--dc': c }">
    <div class="dh" @click="setActive(index)">
      <div class="r1">
        <span class="dot" :style="{ background: c }"></span>
        <b>{{ day.date }}</b>
        <input class="title" v-model="day.title" placeholder="Tema do dia" @click.stop>
        <button class="x" title="Remover dia" @click.stop="removeDay(index)">×</button>
      </div>
      <div class="ctl" @click.stop>
        saída <input type="time" v-model="day.start">
        <label><input type="checkbox" v-model="day.back"> volta ao hotel</label>
      </div>
      <div class="stats">
        <span>{{ day.stops.length }} {{ day.stops.length === 1 ? 'parada' : 'paradas' }}</span>
        <span>~{{ fmtKm(st.walkKm) }} a pé</span>
        <span>{{ fmtMin(st.totalMin) }} no total</span>
        <span v-if="st.end">volta ~{{ st.end }}</span>
        <span :class="st.level.cls">{{ st.level.label }}</span>
      </div>
      <textarea v-model="day.note" placeholder="Observações do dia (refeições, reservas, plano B…)" @click.stop rows="1"></textarea>
    </div>
    <div class="stops">
      <div class="hotel">🏨 Hotel New Yorker · {{ day.start }}</div>
      <!-- toque: segurar ~0,2 s para arrastar (delay só no toque, o mouse arrasta na hora) -->
      <draggable class="droplist" :list="day.stops" item-key="uid" group="plan" ghost-class="ghost"
        :force-fallback="true" :fallback-on-body="true" :delay="200" :delay-on-touch-only="true" :touch-start-threshold="5"
        filter="input,textarea,select,button" :prevent-on-filter="false" @change="onChange">
        <template #item="{ element, index: k }">
          <div>
            <div class="leg">
              <select v-model="element.mode" @click.stop title="Como chegar">
                <option value="auto">{{ modeIcon(st.legs[k].mode) }} auto</option>
                <option v-for="m in MODES" :key="m.k" :value="m.k">{{ m.icon }} {{ m.label }}</option>
              </select>
              <span :class="{ long: st.legs[k].mode === 'walk' && st.legs[k].km > 1 }">{{ fmtKm(st.legs[k].km) }} · ~{{ st.legs[k].min }} min</span>
            </div>
            <div class="stop" :class="{ sel: ui.selId === element.id }" @click="select(element.id)">
              <div class="num" :style="{ background: c }">{{ k + 1 }}</div>
              <div class="body">
                <div class="t">{{ byId[element.id]?.name }}</div>
                <div class="m">
                  <span>{{ st.times[k] }}</span>
                  <span>· <input class="dur" type="number" min="0" step="15" v-model.number="element.dur" @click.stop> min</span>
                  <span>{{ byId[element.id]?.flags.join(' ') }}</span>
                </div>
                <input class="note" v-model="element.note" placeholder="nota (reserva, ingresso, horário…)" @click.stop>
                <select v-if="isMobile && plan.days.length > 1" class="move" value="" @click.stop @change="onMove($event, k)">
                  <option value="" disabled>⇄ mover para outro dia…</option>
                  <template v-for="(d, j) in plan.days" :key="d.uid">
                    <option v-if="j !== index" :value="j">{{ d.date }} {{ d.title }}</option>
                  </template>
                </select>
              </div>
              <button class="x" title="Tirar do dia" @click.stop="day.stops.splice(k, 1)">×</button>
            </div>
          </div>
        </template>
      </draggable>
      <div class="leg" v-if="day.back && day.stops.length">🏨 volta ao hotel · {{ fmtKm(st.backLeg.km) }} · ~{{ st.backLeg.min }} min ({{ modeIcon(st.backLeg.mode) }})</div>
    </div>
  </div>
</template>

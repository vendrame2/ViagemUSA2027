<script setup>
import Dia from './Dia.vue'
import { plan, ui, color, setActive, addDay } from '../store.js'
import { isMobile } from '../lib/useMobile.js'
</script>

<template>
  <section class="pane days">
    <div class="daysbar">
      <span class="daytab" :class="{ on: ui.active === 'all' }" @click="ui.active = 'all'">🗺 Todos</span>
      <span v-for="(d, i) in plan.days" :key="d.uid" class="daytab" :class="{ on: ui.active === i }" @click="setActive(i)">
        <span class="dot" :style="{ background: color(i) }"></span>{{ d.date }}
      </span>
    </div>
    <div class="cols">
      <!-- no celular: um dia por vez, ou todos empilhados em "Todos" -->
      <Dia v-for="(d, i) in plan.days" :key="d.uid" v-show="!isMobile || ui.active === 'all' || ui.active === i" :day="d" :index="i" />
      <button class="addday" @click="addDay">+ adicionar dia</button>
    </div>
  </section>
</template>

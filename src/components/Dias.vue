<script setup>
import Dia from './Dia.vue'
import SeletorDia from './SeletorDia.vue'
import { plan, ui, progressoDe } from '../store.js'
import { isMobile } from '../lib/useMobile.js'
</script>

<template>
  <section class="pane days">
    <SeletorDia variante="abas" />
    <div class="cols">
      <!-- no celular (até a aba Roteiro): um dia por vez, ou todos empilhados em "Todos" -->
      <Dia v-for="(d, i) in plan.days" :key="d.uid" v-show="!isMobile || ui.active === 'all' || ui.active === i" :day="d" :index="i" :progresso="progressoDe(i)" />
    </div>
  </section>
</template>

<script setup>
import { computed, defineAsyncComponent } from 'vue'
import { MODES } from '../lib/constantes.js'
import { NOME_MARCA, ICONE_ATIVIDADE } from '../lib/icones.js'
import { ehAtividade, nomeDaParada, numerosDoDia, temPosicao } from '../lib/atividades.js'
import { fmtKm, fmtMin, hhmm } from '../lib/calculos.js'
import { plan, byId, stats, ui, mapaImpressaoPronto, mapaImpressaoFalhou } from '../store.js'
// o mapa do papel (Leaflet) só carrega quando a impressão pede mapas; se não carrega, sai sem eles
const MapaImpressao = defineAsyncComponent({ loader: () => import('./MapaImpressao.vue'), timeout: 15000, onError(e, tentarDeNovo, desistir) { desistir(); mapaImpressaoFalhou() } })
import { marcaDoEvento } from '../lib/eventos.js'
// atividade de um evento do período: previsão ou cancelado saem marcados no papel
const eventoDe = s => s.evento && (plan.eventos || []).find(e => e.uid === s.evento)

// Versão para papel (também a do Ctrl+P): roteiro legível, com mapa opcional por dia
const op = computed(() => ui.impressao)
const dias = computed(() => plan.days.map((d, i) => ({ d, i })).filter(({ i }) => op.value.escopo === 'todos' || i === op.value.dia))
const modo = k => (MODES.find(m => m.k === k) || {}).label || k
const marcas = flags => flags.map(f => NOME_MARCA[f]).filter(Boolean).join(', ')
// números só para os locais (os mesmos dos pinos); atividades levam o ícone do tipo
// "chuva: X · cansaço: Y" (só os que existem)
const planoBTexto = pb => [['chuva', 'chuva'], ['cansaco', 'cansaço']].filter(([k]) => byId[pb[k]]).map(([k, r]) => `${r}: ${byId[pb[k]].name}`).join(' · ')
const numeros = computed(() => plan.days.map(d => numerosDoDia(d.stops)))
</script>

<template>
  <div class="impressao" :class="{ 'com-mapa': op.mapa }">
    <header class="imp-topo">NYC 2027 · Roteiro{{ op.escopo === 'dia' ? '' : ' completo' }}</header>
    <section v-for="{ d, i } in dias" :key="d.uid" class="imp-dia">
      <h2>{{ d.date }} · {{ d.title || 'sem tema' }}</h2>
      <p class="imp-resumo">
        Saída do hotel {{ d.start }}<template v-if="stats[i].end"> · {{ d.back ? 'volta' : 'fim' }} ~{{ stats[i].end }}</template>
        · {{ fmtKm(stats[i].walkKm) }} a pé · {{ fmtMin(stats[i].totalMin) }}<template v-if="stats[i].level.label"> · {{ stats[i].level.label }}</template>
      </p>
      <MapaImpressao v-if="op.mapa" :day="d" :index="i" :ruas="op.ruas" @pronto="mapaImpressaoPronto(d.uid)" />
      <ul class="imp-paradas">
        <li v-for="(s, k) in d.stops" :key="s.uid">
          <div v-if="stats[i].legs[k].mode" class="imp-trecho">{{ modo(stats[i].legs[k].mode) }} · {{ fmtKm(stats[i].legs[k].km) }} · {{ stats[i].legs[k].min }} min<template v-if="stats[i].legs[k].folga"> · folga {{ stats[i].legs[k].folga }} min</template></div>
          <div class="imp-parada">
            <span class="imp-num"><component :is="ICONE_ATIVIDADE[s.atividade.tipo]" v-if="ehAtividade(s)" class="ic" aria-hidden="true" /><template v-else>{{ numeros[i][k] }}</template></span>
            <span class="imp-hora">{{ hhmm(stats[i].inicios[k]) }}–{{ hhmm(stats[i].fins[k]) }}</span>
            <b>{{ nomeDaParada(s, byId) }}</b> <span class="imp-dur">({{ s.dur || 0 }} min)</span>
            <span v-if="s.prioridade" class="imp-prio"> · {{ s.prioridade }} no dia</span>
            <span v-if="s.atividade?.onde === 'hotel'"> · no hotel</span>
            <span v-if="(temPosicao(s) || s.evento) && s.atividade.endereco" class="imp-endereco"> · {{ s.atividade.endereco }}</span>
            <span v-if="marcaDoEvento(eventoDe(s))" class="imp-evento"> · {{ marcaDoEvento(eventoDe(s)) }}</span>
            <span v-if="s.fixo"> · horário fixo {{ s.fixo }}</span>
            <span v-if="stats[i].esperas[k] > 0"> · espera {{ stats[i].esperas[k] }} min</span>
            <span v-if="stats[i].atrasos[k] > 0" class="imp-atraso"> · atraso {{ stats[i].atrasos[k] }} min</span>
            <span v-if="!ehAtividade(s) && marcas(byId[s.id]?.flags || [])" class="imp-marcas"> · {{ marcas(byId[s.id].flags) }}</span>
          </div>
          <div v-if="s.planoB" class="imp-planob">Plano B — {{ planoBTexto(s.planoB) }}</div>
          <div v-if="op.notas && s.note" class="imp-nota">Nota: {{ s.note }}</div>
        </li>
      </ul>
      <p v-if="d.back && d.stops.length && stats[i].backLeg.mode" class="imp-volta">Volta ao hotel: {{ modo(stats[i].backLeg.mode) }} · {{ fmtKm(stats[i].backLeg.km) }} · {{ stats[i].backLeg.min }} min<template v-if="stats[i].backLeg.folga"> · folga {{ stats[i].backLeg.folga }} min</template></p>
      <p v-if="!d.stops.length" class="imp-vazio">Nenhuma parada planejada.</p>
      <p v-if="op.notas && d.note" class="imp-obs">Observações: {{ d.note }}</p>
    </section>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import L from 'leaflet'
import { HOTEL, OSM_TILES, OSM_ATTRIBUTION } from '../lib/constantes.js'
import { rotaAPe } from '../lib/rotas.js'
import { trechosReais } from '../lib/calculos.js'
import { ehAtividade, numerosDoDia, temPosicao } from '../lib/atividades.js'
import { iconeAtividade } from '../lib/pinoAtividade.js'
import { byId, stats, color } from '../store.js'

// Mapa estático de um dia para impressão; emite "pronto" quando os tiles terminam de carregar
// ruas: trechos a pé seguem as ruas (OSRM); se a rota falhar, linha reta
const props = defineProps({ day: { type: Object, required: true }, index: { type: Number, required: true }, ruas: Boolean })
const emit = defineEmits(['pronto'])
const el = ref(null)
let map, avisado = false
const pronto = () => { if (!avisado) { avisado = true; emit('pronto') } }

onMounted(async () => {
  map = L.map(el.value, { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false, zoomSnap: 0.25 })
  const tiles = L.tileLayer(OSM_TILES, { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', crossOrigin: 'anonymous', attribution: OSM_ATTRIBUTION })
  tiles.on('load', pronto)
  const c = color(props.index), st = stats.value[props.index]
  const linhas = []
  // linhas só entre posições reais; pinos só dos locais, com o número da linha do tempo
  for (const { a, b, leg: lg } of trechosReais(props.day, st, byId)) {
    const aPe = lg.mode === 'walk'
    const rua = aPe && props.ruas ? await rotaAPe(a, b) : null
    if (!map) return // desmontado enquanto buscava rotas
    const linha = rua || [[a.lat, a.lng], [b.lat, b.lng]]
    linhas.push(...linha)
    L.polyline(linha, { color: c, weight: 4, opacity: 0.9, dashArray: aPe ? null : '6 8', className: aPe ? 'trecho-ape' : 'trecho-transporte' }).addTo(map)
  }
  L.marker([HOTEL.lat, HOTEL.lng], { icon: L.divIcon({ className: '', html: '<div class="pin-hotel">H</div>', iconSize: [24, 24], iconAnchor: [12, 12] }) }).addTo(map)
  const numeros = numerosDoDia(props.day.stops)
  const pts = [HOTEL]
  props.day.stops.forEach((s, k) => {
    // atividade num endereço: pino com o ícone do tipo, sem número
    if (temPosicao(s)) {
      pts.push(s.atividade.pos)
      L.marker([s.atividade.pos.lat, s.atividade.pos.lng], { icon: iconeAtividade(s.atividade.tipo, c, 24) }).addTo(map)
      return
    }
    if (ehAtividade(s)) return
    const p = byId[s.id]
    pts.push(p)
    L.marker([p.lat, p.lng], { icon: L.divIcon({ className: '', html: `<div class="pin" style="background:${c};width:24px;height:24px">${numeros[k]}</div>`, iconSize: [24, 24], iconAnchor: [12, 12] }) }).addTo(map)
  })
  const bounds = [...pts.map(p => [p.lat, p.lng]), ...linhas]
  if (bounds.length > 1) map.fitBounds(bounds, { padding: [30, 30], maxZoom: 16 })
  else map.setView([HOTEL.lat, HOTEL.lng], 14)
  tiles.addTo(map)
  // conta só a partir daqui (as rotas, em fila, podem demorar): sem internet, imprime com o que carregou
  setTimeout(pronto, 8000)
})
onBeforeUnmount(() => { map?.remove(); map = null })
</script>

<template>
  <div ref="el" class="imp-mapa"></div>
</template>

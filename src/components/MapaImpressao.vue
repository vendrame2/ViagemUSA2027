<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import L from 'leaflet'
import { HOTEL, OSM_TILES, OSM_ATTRIBUTION } from '../lib/constantes.js'
import { byId, stats, color } from '../store.js'

// Mapa estático de um dia para impressão; emite "pronto" quando os tiles terminam de carregar
const props = defineProps({ day: { type: Object, required: true }, index: { type: Number, required: true } })
const emit = defineEmits(['pronto'])
const el = ref(null)
let map, avisado = false
const pronto = () => { if (!avisado) { avisado = true; emit('pronto') } }

onMounted(() => {
  map = L.map(el.value, { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false, zoomSnap: 0.25 })
  const tiles = L.tileLayer(OSM_TILES, { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', crossOrigin: 'anonymous', attribution: OSM_ATTRIBUTION })
  tiles.on('load', pronto)
  const c = color(props.index), st = stats.value[props.index]
  const pts = [HOTEL, ...props.day.stops.map(s => byId[s.id])]
  if (props.day.back && props.day.stops.length) pts.push(HOTEL)
  for (let k = 0; k < pts.length - 1; k++) {
    const lg = k < props.day.stops.length ? st.legs[k] : st.backLeg
    L.polyline([[pts[k].lat, pts[k].lng], [pts[k + 1].lat, pts[k + 1].lng]], { color: c, weight: 4, opacity: 0.9, dashArray: lg.mode === 'walk' ? null : '6 8' }).addTo(map)
  }
  L.marker([HOTEL.lat, HOTEL.lng], { icon: L.divIcon({ className: '', html: '<div class="pin-hotel">H</div>', iconSize: [24, 24], iconAnchor: [12, 12] }) }).addTo(map)
  props.day.stops.forEach((s, k) => {
    const p = byId[s.id]
    L.marker([p.lat, p.lng], { icon: L.divIcon({ className: '', html: `<div class="pin" style="background:${c};width:24px;height:24px">${k + 1}</div>`, iconSize: [24, 24], iconAnchor: [12, 12] }) }).addTo(map)
  })
  const bounds = pts.map(p => [p.lat, p.lng])
  if (bounds.length > 1) map.fitBounds(bounds, { padding: [30, 30], maxZoom: 16 })
  else map.setView([HOTEL.lat, HOTEL.lng], 14)
  tiles.addTo(map)
  setTimeout(pronto, 8000) // sem internet: imprime mesmo assim, com o que carregou
})
onBeforeUnmount(() => { map?.remove(); map = null })
</script>

<template>
  <div ref="el" class="imp-mapa"></div>
</template>

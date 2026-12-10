<script setup>
import { ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import L from 'leaflet'
import Detalhe from './Detalhe.vue'
import { HOTEL, OSM_TILES, OSM_ATTRIBUTION } from '../lib/constantes.js'
import { plan, byId, stats, usage, filtered, ui, color, sel, select } from '../store.js'
import { isMobile } from '../lib/useMobile.js'

const props = defineProps({ visible: { type: Boolean, default: true } })
const el = ref(null)
const isFile = location.protocol === 'file:'

let map, layerCat, layerPlan, pendingFit = false
const routeCache = {}

const pinIcon = (n, c, size = 24) => L.divIcon({
  className: '', html: `<div class="pin" style="background:${c};width:${size}px;height:${size}px">${n}</div>`,
  iconSize: [size, size], iconAnchor: [size / 2, size / 2],
})

// Trajeto a pé pelas ruas (OSRM do OpenStreetMap); null se falhar
async function streetLine(a, b) {
  const key = [a.lat, a.lng, b.lat, b.lng].join()
  if (routeCache[key]) return routeCache[key]
  try {
    const r = await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`)
    const j = await r.json()
    return (routeCache[key] = j.routes[0].geometry.coordinates.map(([x, y]) => [y, x]))
  } catch { return null }
}

const hasSize = () => { const s = map.getSize(); return s.x > 0 && s.y > 0 }

let drawToken = 0
async function draw(fit) {
  if (!map) return
  const token = ++drawToken
  layerCat.clearLayers(); layerPlan.clearLayers()
  const planned = usage.value
  const all = ui.active === 'all'

  if (ui.showCatalog) filtered.value.forEach(i => {
    if (planned[i.id] && all) return
    L.circleMarker([i.lat, i.lng], { radius: i.id === ui.selId ? 8 : 5, color: '#fff', weight: 1, fillColor: planned[i.id] ? '#9ca3af' : '#374151', fillOpacity: 0.75 })
      .bindTooltip(i.name + ' ' + i.flags.join(''))
      .on('click', () => select(i.id))
      .addTo(layerCat)
  })

  L.marker([HOTEL.lat, HOTEL.lng], {
    icon: L.divIcon({ className: '', html: '<div class="hotelpin" style="width:26px;height:26px">🏨</div>', iconSize: [26, 26], iconAnchor: [13, 13] }),
    zIndexOffset: 1000,
  }).bindTooltip('Hotel New Yorker').addTo(layerPlan)

  const bounds = [[HOTEL.lat, HOTEL.lng]]
  const idxs = all ? plan.days.map((_, i) => i) : [ui.active]
  for (const i of idxs) {
    const d = plan.days[i]; if (!d) continue
    const pts = [HOTEL, ...d.stops.map(s => byId[s.id])]
    if (d.back && d.stops.length) pts.push(HOTEL)
    const c = color(i)
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1]
      const lg = k < d.stops.length ? stats.value[i].legs[k] : stats.value[i].backLeg
      let line = [[a.lat, a.lng], [b.lat, b.lng]]
      if (ui.streetRoutes && lg.mode === 'walk') {
        const s = await streetLine(a, b)
        if (token !== drawToken) return
        if (s) line = s
      }
      // a pé: linha contínua; transporte: tracejada
      L.polyline(line, { color: c, weight: all ? 3 : 4, opacity: 0.85, dashArray: lg.mode === 'walk' ? null : '6 8' }).addTo(layerPlan)
    }
    d.stops.forEach((s, k) => {
      const p = byId[s.id]
      bounds.push([p.lat, p.lng])
      L.marker([p.lat, p.lng], { icon: pinIcon(k + 1, c, all ? 20 : 26), zIndexOffset: 500 })
        .bindTooltip(`${d.date} · ${k + 1}. ${p.name}<br>${stats.value[i].times[k]}`)
        .on('click', () => select(p.id))
        .addTo(layerPlan)
    })
  }

  if (fit) {
    // mapa escondido (aba de outra tela no celular): enquadra quando aparecer
    if (!hasSize()) { pendingFit = true; return }
    pendingFit = false
    if (bounds.length > 1) map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 })
    else map.setView([HOTEL.lat, HOTEL.lng], 13)
  }
}

onMounted(() => {
  map = L.map(el.value, { zoomControl: true }).setView([40.75, -73.98], 12)
  // Somente tiles do OpenStreetMap. O OSM exige o cabeçalho Referer (ok em http/https).
  L.tileLayer(OSM_TILES, { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', attribution: OSM_ATTRIBUTION }).addTo(map)
  layerCat = L.layerGroup().addTo(map)
  layerPlan = L.layerGroup().addTo(map)
  draw(true)
})
onBeforeUnmount(() => { map?.remove(); map = null })

// Ao mostrar a aba Mapa no celular o Leaflet precisa recalcular o tamanho (senão fica cinza)
watch(() => props.visible, v => {
  if (!v || !map) return
  nextTick(() => { map.invalidateSize(); if (pendingFit) draw(true); else if (sel.value) map.panTo([sel.value.lat, sel.value.lng]) })
})
watch(() => ui.active, () => nextTick(() => draw(true)))
watch([plan, filtered, () => ui.showCatalog, () => ui.streetRoutes, () => ui.selId], () => draw(false), { deep: true })
watch(() => ui.focusSeq, () => { const p = sel.value; if (map && p && hasSize()) map.panTo([p.lat, p.lng]) })
</script>

<template>
  <section class="pane mapwrap">
    <div ref="el" class="map"></div>
    <div class="mapctl">
      <b>{{ ui.active === 'all' ? 'Todos os dias' : plan.days[ui.active]?.date + ' · ' + (plan.days[ui.active]?.title || '') }}</b>
      <label><input type="checkbox" v-model="ui.showCatalog"> mostrar catálogo filtrado</label>
      <label><input type="checkbox" v-model="ui.streetRoutes"> trajeto pelas ruas (a pé)</label>
      <span class="muted" v-if="ui.streetRoutes">Rotas via OSRM/OpenStreetMap; se falhar, linha reta.</span>
      <span class="muted" v-else>Linhas retas; distâncias estimadas × 1,3.</span>
    </div>
    <div class="mapnote" v-if="isFile">O OpenStreetMap não libera o mapa para arquivos abertos direto do disco (file://). Use <code>npm run dev</code> ou o site publicado.</div>
    <Detalhe v-if="!isMobile" />
  </section>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import L from 'leaflet'
import { Layers, LocateFixed, MapPin, Crosshair } from 'lucide-vue-next'
import Ficha from './Ficha.vue'
import { HOTEL, OSM_TILES, OSM_ATTRIBUTION } from '../lib/constantes.js'
import { useGeolocalizacao } from '../lib/useGeolocalizacao.js'
import { rotaAPe } from '../lib/rotas.js'
import { trechosReais } from '../lib/calculos.js'
import { ehAtividade, numerosDoDia, temPosicao } from '../lib/atividades.js'
import { iconeAtividade, tooltipTexto } from '../lib/pinoAtividade.js'
import { plan, byId, stats, usage, filtered, ui, color, sel, abrirFicha, notify, definirPosicao, localizarParada, pararMarcacao, verTodosNoMapa } from '../store.js'
import { isMobile } from '../lib/useMobile.js'
import { classeDe } from '../lib/curadoria.js'

// paddingInferior: altura (px) coberta pela folha no celular, descontada ao enquadrar
const props = defineProps({ visible: { type: Boolean, default: true }, paddingInferior: { type: Number, default: 0 } })
const el = ref(null)
const camadas = ref(false)
const isFile = location.protocol === 'file:'
const LARGURA_FICHA = 370 // painel da ficha no PC (360 + margem)

let map, layerCat, layerPlan, layerEu, pendingFit = false

const BED_SVG = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/></svg>'

const pinIcon = (n, c, size, selecionado) => L.divIcon({
  className: '', html: `<div class="pin${selecionado ? ' sel' : ''}" style="background:${c};width:${size}px;height:${size}px">${n}</div>`,
  iconSize: [size, size], iconAnchor: [size / 2, size / 2],
})

const hasSize = () => { const s = map.getSize(); return s.x > 0 && s.y > 0 }
// enquanto marca no mapa, a ficha do PC sai da frente (em telas estreitas ela cobre quase todo o mapa)
const fichaNoPainel = () => !isMobile.value && ui.ficha && !ui.marcarNoMapa

// Centraliza um ponto na área visível (fora do painel da ficha no PC e acima da folha no celular)
function centralizar(lat, lng) {
  if (!map || !hasSize()) return
  const z = map.getZoom()
  const dx = fichaNoPainel() ? LARGURA_FICHA / 2 : 0
  const dy = props.paddingInferior / 2
  const p = map.project([lat, lng], z).subtract([dx, -dy])
  map.panTo(map.unproject(p, z))
}

let redimensionar = null
let drawToken = 0
async function draw(fit) {
  if (!map) return
  const token = ++drawToken
  layerCat.clearLayers(); layerPlan.clearLayers()
  const planned = usage.value
  const all = verTodosNoMapa.value
  const fichaLocal = ui.ficha?.localId

  if (ui.mapa.mostrarCatalogo) filtered.value.forEach(i => {
    if (planned[i.id] && all) return
    // curadoria: Imperdível maior e com contorno escuro; Descartado quase transparente (sem cores de dia)
    const cur = classeDe(plan.curadoria, i.id)
    const estilo = cur === 'imperdivel' ? { className: 'cat-dot cur-imperdivel', radius: 7, color: '#111827', weight: 2.5 }
      : cur === 'descartado' ? { className: 'cat-dot cur-descartado', fillOpacity: 0.15, opacity: 0.3 } : {}
    L.circleMarker([i.lat, i.lng], { className: 'cat-dot', radius: i.id === fichaLocal ? 8 : 5, color: '#fff', weight: 1, fillColor: planned[i.id] ? '#9ca3af' : '#374151', fillOpacity: 0.8, ...estilo, ...(i.id === fichaLocal && { radius: 8 }) })
      .bindTooltip(i.name)
      .on('click', () => abrirFicha(i.id))
      .addTo(layerCat)
  })

  L.marker([HOTEL.lat, HOTEL.lng], {
    icon: L.divIcon({ className: '', html: `<div class="pin-hotel">${BED_SVG}</div>`, iconSize: [24, 24], iconAnchor: [12, 12] }),
    zIndexOffset: 1000, title: 'Hotel New Yorker',
  }).bindTooltip('Hotel New Yorker').addTo(layerPlan)

  const bounds = [[HOTEL.lat, HOTEL.lng]]
  const idxs = all ? plan.days.map((_, i) => i) : [ui.active]
  let fichaVisivel = false
  for (const i of idxs) {
    const d = plan.days[i]; if (!d) continue
    const c = color(i)
    // linhas só entre posições reais (atividades "aqui" e hotel→hotel não têm trecho)
    for (const { a, b, leg: lg } of trechosReais(d, stats.value[i], byId)) {
      let line = [[a.lat, a.lng], [b.lat, b.lng]]
      if (ui.mapa.trajetoRuas && lg.mode === 'walk') {
        const s = await rotaAPe(a, b)
        if (token !== drawToken) return
        if (s) line = s
      }
      // a pé: linha contínua; transporte: tracejada
      L.polyline(line, { color: c, weight: all ? 3 : 4, opacity: 0.85, dashArray: lg.mode === 'walk' ? null : '6 8' }).addTo(layerPlan)
    }
    // pinos só dos locais, com o mesmo número da linha do tempo
    const numeros = numerosDoDia(d.stops)
    d.stops.forEach((s, k) => {
      // atividade num endereço: pino com o ícone do tipo, sem número; tooltip só com texto
      if (temPosicao(s)) {
        const { lat, lng } = s.atividade.pos
        bounds.push([lat, lng])
        const selecionado = ui.ficha?.stopUid === s.uid
        L.marker([lat, lng], { icon: iconeAtividade(s.atividade.tipo, c, all ? 20 : 24, selecionado), zIndexOffset: selecionado ? 900 : 500 })
          .bindTooltip(tooltipTexto([`${d.date} · ${s.atividade.titulo}`, stats.value[i].times[k]]))
          .on('click', () => abrirFicha(null, s.uid))
          .addTo(layerPlan)
        return
      }
      if (ehAtividade(s)) return
      const p = byId[s.id]
      bounds.push([p.lat, p.lng])
      const selecionado = ui.ficha && (ui.ficha.stopUid ? ui.ficha.stopUid === s.uid : ui.ficha.localId === s.id)
      if (ui.ficha?.localId === s.id) fichaVisivel = true
      L.marker([p.lat, p.lng], { icon: pinIcon(numeros[k], c, all ? 20 : 24, selecionado), zIndexOffset: selecionado ? 900 : 500 })
        .bindTooltip(`${d.date} · ${numeros[k]}. ${p.name}<br>${stats.value[i].times[k]}`)
        .on('click', () => abrirFicha(p.id, s.uid))
        .addTo(layerPlan)
    })
  }

  // local aberto na ficha que não está no dia exibido: pin próprio
  if (fichaLocal && !fichaVisivel && byId[fichaLocal]) {
    const p = byId[fichaLocal]
    L.marker([p.lat, p.lng], {
      icon: L.divIcon({ className: '', html: '<div class="pin-local"></div>', iconSize: [22, 22], iconAnchor: [11, 11] }),
      zIndexOffset: 950,
    }).bindTooltip(p.name).addTo(layerPlan)
  }

  if (fit) {
    // mapa escondido (outra aba no celular): enquadra quando aparecer
    if (!hasSize()) { pendingFit = true; return }
    pendingFit = false
    const pad = { paddingTopLeft: [fichaNoPainel() ? LARGURA_FICHA + 20 : 50, 50], paddingBottomRight: [50, 50 + props.paddingInferior], maxZoom: 15 }
    if (bounds.length > 1) map.fitBounds(bounds, pad)
    else map.setView([HOTEL.lat, HOTEL.lng], 13)
  }
}

// ---------- marcar no mapa a posição de uma atividade ----------
function marcarPosicao(e) {
  const uid = ui.marcarNoMapa
  if (!uid) return
  // a atividade saiu do plano ou não é mais a que está aberta
  if (!localizarParada(uid) || ui.ficha?.stopUid !== uid) { pararMarcacao(); return }
  definirPosicao(uid, e.latlng, ui.marcarEndereco) // ao gravar, termina; fora da área: avisa e continua
}
// ponto em foco: o local da ficha ou a posição da atividade aberta (ao abrir e ao definir a posição)
const posAtividade = computed(() => {
  const p = !ui.ficha?.localId && localizarParada(ui.ficha?.stopUid)
  const s = p && plan.days[p.dayIdx].stops[p.stopIdx]
  return s && temPosicao(s) ? s.atividade.pos : null
})
const emFoco = () => sel.value || posAtividade.value
const tituloMarcando = computed(() => {
  const p = localizarParada(ui.marcarNoMapa)
  return p ? plan.days[p.dayIdx].stops[p.stopIdx].atividade?.titulo || '' : ''
})

// ---------- minha localização ----------
const geo = useGeolocalizacao()
function botaoLocalizacao() {
  if (!geo.ativo.value) geo.ligar()
  else if (geo.posicao.value) centralizar(geo.posicao.value.lat, geo.posicao.value.lng)
}
let primeiraPosicao = true
watch(geo.posicao, p => {
  if (!map) return
  layerEu.clearLayers()
  if (!p) { primeiraPosicao = true; return } // rastreio parado: some o ponto; ao religar, recentraliza
  L.circle([p.lat, p.lng], { radius: p.precisao, className: 'eu-precisao', color: '#2563eb', weight: 1, fillOpacity: 0.12 }).addTo(layerEu)
  L.circleMarker([p.lat, p.lng], { className: 'eu-ponto', radius: 7, color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }).addTo(layerEu)
  if (primeiraPosicao) { primeiraPosicao = false; centralizar(p.lat, p.lng) }
})
// avisa uma vez por falha (sem repetir a cada tentativa do GPS)
let avisou = false
watch(geo.erro, e => { if (e && !avisou) { avisou = true; notify('Localização indisponível') } else if (!e) avisou = false })
const aoOcultar = () => { if (document.visibilityState === 'hidden') geo.desligar() }

// o mapa chega depois da abertura (sob demanda): um "ver no mapa" pedido antes de ele existir vale ao
// montar, sem enquadrar o dia (o fim da animação do enquadramento voltaria ao centro dele), e de novo
// quando a altura da folha chega
let focoPendente = false
function irAoFocoPendente() { const p = focoPendente && emFoco(); if (p) centralizar(p.lat, p.lng) }
onMounted(() => {
  map = L.map(el.value, { zoomControl: false }).setView([40.75, -73.98], 12)
  L.control.zoom({ position: 'topright' }).addTo(map) // à esquerda ficaria sob a ficha
  // Somente tiles do OpenStreetMap. O OSM exige o cabeçalho Referer (ok em http/https).
  // crossOrigin: respostas CORS (não opacas), que o service worker consegue guardar.
  L.tileLayer(OSM_TILES, { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', crossOrigin: 'anonymous', attribution: OSM_ATTRIBUTION }).addTo(map)
  layerCat = L.layerGroup().addTo(map)
  layerPlan = L.layerGroup().addTo(map)
  layerEu = L.layerGroup().addTo(map)
  map.on('click', marcarPosicao)
  focoPendente = Boolean(ui.focusSeq && emFoco())
  if (focoPendente) draw(false).then(irAoFocoPendente)
  else draw(true)
  document.addEventListener('visibilitychange', aoOcultar)
  // a largura do mapa muda (alça entre os dias e o mapa, #40): o Leaflet precisa recalcular o tamanho
  redimensionar = new ResizeObserver(() => map?.invalidateSize())
  redimensionar.observe(el.value)
})
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', aoOcultar); geo.desligar(); redimensionar?.disconnect()
  // removido no meio de uma animação de zoom (ex.: a janela cruza a largura do celular), o Leaflet 1.9 ainda
  // dispara o fim da animação depois e quebra ('_leaflet_pos'): encerra a animação antes de remover
  if (map) { map.stop(); map._animatingZoom = false; map.remove() }
  map = null
})

// Ao mostrar o mapa (aba no celular) o Leaflet precisa recalcular o tamanho (senão fica cinza)
watch(() => props.visible, v => {
  if (!map) return
  if (!v) { geo.desligar(); return }
  nextTick(() => { map.invalidateSize(); if (pendingFit) draw(true); else { const p = emFoco(); if (p) centralizar(p.lat, p.lng) } })
})
watch([() => ui.active, verTodosNoMapa], () => nextTick(() => draw(true)))
// a altura da folha só chega depois do 1º desenho: reenquadra quando ela passa a ser conhecida
let enquadrouComFolha = false
watch(() => props.paddingInferior, n => {
  if (!n || enquadrouComFolha) return
  enquadrouComFolha = true
  nextTick(() => { if (focoPendente) { irAoFocoPendente(); focoPendente = false } else draw(true) })
})
watch([plan, filtered, () => ui.mapa.mostrarCatalogo, () => ui.mapa.trajetoRuas, () => ui.ficha], () => draw(false), { deep: true })
watch(() => ui.focusSeq, () => nextTick(() => { focoPendente = false; const p = emFoco(); if (p) centralizar(p.lat, p.lng) }))
// posição da atividade aberta definida agora (Localizar, colar coordenadas, marcar no mapa): vai até o pino
watch(() => posAtividade.value && `${posAtividade.value.lat},${posAtividade.value.lng}`, k => {
  if (k) nextTick(() => { const p = posAtividade.value; if (p) centralizar(p.lat, p.lng) })
})
</script>

<template>
  <section class="pane mapwrap" :class="{ 'mapa-neutro': ui.mapa.fundoNeutro, marcando: ui.marcarNoMapa }">
    <div ref="el" class="map"></div>
    <div class="mapa-botoes">
      <button type="button" class="mapa-btn" aria-label="Camadas" title="Camadas" :aria-expanded="camadas" @click="camadas = !camadas"><Layers class="ic" /></button>
      <button type="button" class="mapa-btn" :class="{ on: geo.ativo.value }" aria-label="Minha localização" title="Minha localização" @click="botaoLocalizacao"><LocateFixed class="ic" /></button>
    </div>
    <div v-if="camadas" class="mapa-camadas">
      <b>{{ verTodosNoMapa ? 'Todos os dias' : plan.days[ui.active]?.date + ' · ' + (plan.days[ui.active]?.title || '') }}</b>
      <label><input type="checkbox" v-model="ui.mapa.fundoNeutro"> Fundo neutro</label>
      <label><input type="checkbox" v-model="ui.mapa.mostrarCatalogo"> Outros locais</label>
      <label><input type="checkbox" v-model="ui.mapa.trajetoRuas"> Trajeto pelas ruas (a pé)</label>
      <span class="muted">{{ ui.mapa.trajetoRuas ? 'Rotas via OSRM/OpenStreetMap; se falhar, linha reta.' : 'Linhas retas; distâncias estimadas × 1,3.' }}</span>
    </div>
    <button type="button" class="chip mapa-chip" :class="{ on: ui.mapa.mostrarCatalogo }" @click="ui.mapa.mostrarCatalogo = !ui.mapa.mostrarCatalogo">
      <MapPin class="ic" aria-hidden="true" />{{ ui.mapa.mostrarCatalogo ? 'Esconder outros locais' : 'Mostrar outros locais' }}
    </button>
    <div v-if="ui.marcarNoMapa" class="faixa-marcar" role="status">
      <Crosshair class="ic" aria-hidden="true" /><span>Toque no mapa onde fica: {{ tituloMarcando }}</span>
      <button type="button" @click="pararMarcacao">Cancelar</button>
    </div>
    <div class="mapnote" v-if="isFile">O OpenStreetMap não libera o mapa para arquivos abertos direto do disco (file://). Use <code>npm run dev</code> ou o site publicado.</div>
    <Ficha v-if="fichaNoPainel()" class="ficha-painel" />
  </section>
</template>

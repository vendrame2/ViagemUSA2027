// Estado compartilhado do app: catálogo, plano (dias e paradas), filtros e UI.
import { reactive, computed, watch } from 'vue'
import catalog from './data/locais.json'
import { proposal, makeStop, makeDay, uid } from './data/proposta.js'
import { COLORS, MODES } from './lib/constantes.js'
import { dayStats } from './lib/calculos.js'
import { storage } from './sync/index.js'
import { isMobile } from './lib/useMobile.js'

// ---------- catálogo ----------
export const items = catalog.items
export const regions = catalog.regions
export const regionKeys = Object.keys(regions).sort()
export const byId = Object.fromEntries(items.map(i => [i.id, i]))

export const color = i => COLORS[i % COLORS.length]
export const modeIcon = k => (MODES.find(m => m.k === k) || {}).icon || ''
export const cloneStop = item => makeStop(item.id)

// ---------- plano ----------
// Garante o formato e descarta paradas de locais que não existem mais no catálogo.
// freshUids: gera uids novos para as paradas (usado na importação).
function normalizePlan(p, freshUids = false) {
  const days = (p.days || []).map(d => ({
    uid: d.uid || uid(),
    date: d.date || '',
    title: d.title || '',
    start: d.start || '09:00',
    back: d.back ?? true,
    note: d.note || '',
    stops: (d.stops || []).filter(s => byId[s.id]).map(s => ({
      mode: 'auto', note: '', ...s,
      dur: s.dur ?? makeStop(s.id).dur,
      uid: freshUids || !s.uid ? uid() : s.uid,
    })),
  }))
  return { ...p, version: p.version || 1, days }
}

const saved = storage.load()
export const plan = reactive(saved && Array.isArray(saved.days) ? normalizePlan(saved) : proposal())
watch(plan, v => storage.save(v), { deep: true })

// ---------- UI ----------
export const ui = reactive({
  active: 0,            // índice do dia em foco, ou 'all'
  selId: null,          // local selecionado (detalhe)
  focusSeq: 0,          // incrementa a cada seleção, para o mapa centralizar
  showCatalog: true,
  streetRoutes: false,
  tab: 'dias',          // aba no celular: 'locais' | 'dias' | 'mapa'
  menu: false,          // menu do cabeçalho no celular
  showImport: false,
  pickFor: null,        // id do local que está escolhendo um dia ("+ dia")
  fotoItem: null,       // local com a galeria aberta
  toast: '',
})

let toastTimer
export function notify(msg) {
  ui.toast = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { ui.toast = '' }, 2200)
}

// ---------- filtros ----------
export const filters = reactive({ q: '', region: '', prio: [], flags: [], effort: [], hideUsed: false })
export const toggle = (arr, v) => { const k = arr.indexOf(v); k < 0 ? arr.push(v) : arr.splice(k, 1) }
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// dias em que cada local aparece
export const usage = computed(() => {
  const u = {}
  plan.days.forEach((d, i) => d.stops.forEach(s => { (u[s.id] = u[s.id] || []).push({ color: color(i), label: d.date }) }))
  return u
})
export const plannedCount = computed(() => Object.keys(usage.value).length)

export const filtered = computed(() => {
  const t = norm(filters.q.trim())
  return items.filter(i =>
    (!t || norm(i.name + ' ' + i.desc + ' ' + i.id).includes(t))
    && (!filters.region || i.region === filters.region)
    && (!filters.prio.length || filters.prio.includes(i.prio))
    && (!filters.effort.length || filters.effort.includes(i.effort))
    && filters.flags.every(f => i.flags.includes(f))
    && (!filters.hideUsed || !usage.value[i.id]))
})
export const activeFilterCount = computed(() =>
  (filters.region ? 1 : 0) + filters.prio.length + filters.flags.length + filters.effort.length + (filters.hideUsed ? 1 : 0))

export const groupedCatalog = computed(() => {
  const g = {}
  filtered.value.forEach(i => (g[i.region] = g[i.region] || []).push(i))
  return Object.keys(g).sort().map(r => ({ region: r, items: g[r] }))
})

export const stats = computed(() => plan.days.map(d => dayStats(d, byId)))
export const sel = computed(() => ui.selId && byId[ui.selId])

// ---------- ações ----------
export function select(id) { ui.selId = id; ui.focusSeq++ }
export function setActive(i) { ui.active = i }

export function addTo(i, id) {
  plan.days[i].stops.push(makeStop(id))
  ui.active = i
  notify(`${byId[id].name} → ${plan.days[i].date}`)
}

// Move uma parada para o fim de outro dia (alternativa ao arrastar, no celular)
export function moveStop(from, idx, to) {
  if (from === to) return
  const [s] = plan.days[from].stops.splice(idx, 1)
  if (!s) return
  plan.days[to].stops.push(s)
  notify(`${byId[s.id].name} → ${plan.days[to].date}`)
}

export function addDay() {
  const n = plan.days.length
  plan.days.push(makeDay('Dia ' + (n + 1), '', []))
  ui.active = n
}

export function removeDay(i) {
  if (plan.days[i].stops.length && !confirm('Remover ' + plan.days[i].date + ' e suas paradas?')) return
  plan.days.splice(i, 1)
  ui.active = plan.days.length ? Math.min(i, plan.days.length - 1) : 'all'
}

function replacePlan(p, { keepActive = false } = {}) {
  plan.days.splice(0, plan.days.length, ...p.days)
  if (!keepActive) ui.active = 0
  else if (ui.active !== 'all' && ui.active >= plan.days.length) ui.active = plan.days.length ? plan.days.length - 1 : 'all'
}

export function resetPlan() { if (confirm('Substituir o plano atual pela proposta inicial do roteiro?')) replacePlan(proposal()) }
export function clearPlan() { if (confirm('Esvaziar todos os dias?')) plan.days.forEach(d => d.stops.splice(0)) }

// ---------- Exportar / Importar (compartilhamento via OneDrive) ----------
export async function exportJson() {
  const name = 'nyc2027-plano-' + new Date().toISOString().slice(0, 10) + '.json'
  const text = JSON.stringify({ exported: new Date().toISOString(), ...plan }, null, 2)
  // No celular, a folha de compartilhamento permite salvar direto no app do OneDrive
  if (isMobile.value && navigator.canShare) {
    const file = new File([text], name, { type: 'application/json' })
    if (navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Plano NYC 2027' }); return } catch (e) { if (e.name === 'AbortError') return }
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// Lança erro se o texto não for um plano válido
export function importPlan(txt) {
  const p = JSON.parse(txt)
  if (!p || !Array.isArray(p.days)) throw new Error('formato')
  replacePlan(normalizePlan(p, true))
}

// ---------- sync futuro (no-op com o adaptador local) ----------
if (storage.pull) {
  storage.pull().then(p => { if (p && Array.isArray(p.days)) replacePlan(normalizePlan(p), { keepActive: true }) })
    .catch(e => console.warn('Falha ao buscar o plano remoto.', e))
}
if (storage.subscribe) {
  storage.subscribe(p => { if (p && Array.isArray(p.days)) replacePlan(normalizePlan(p), { keepActive: true }) })
}

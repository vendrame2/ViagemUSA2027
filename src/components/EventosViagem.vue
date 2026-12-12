<script setup>
import { computed, reactive, ref, nextTick } from 'vue'
import { useJanela } from '../lib/useJanela.js'
import { X, Plus, Pencil, Trash2, CalendarPlus, ExternalLink } from 'lucide-vue-next'
import { STATUS_EVENTO, IMPACTOS, NECESSIDADE_EVENTO, EVENTOS_MAX, ROTULO_LOTACAO, normalizarEventos, novoEvento, textoDatas, textoImpacto, dentroDoEvento, rotuloStatusEvento } from '../lib/eventos.js'
import { linkSeguro } from '../lib/reservas.js'
import { dataISODoDia } from '../lib/datas.js'
import { plan, ui, notify, incluirEvento, atualizarAtividadesDoEvento, noRoteiro, atividadesDoEvento } from '../store.js'

// "Eventos da viagem": eventos do período (datas confirmadas ou previstas por edições anteriores),
// com Incluir no dia (vira uma atividade "Evento"). Um evento novo começa como previsão.
// fechar com um evento em edição alterado pergunta antes de descartar (como em Custos)
const fechar = () => {
  if (editando.value !== null && JSON.stringify(rascunho) !== rascunhoAberto && !confirm('Descartar o evento em edição?')) return
  ui.eventos = false
  editando.value = null
}
let rascunhoAberto = ''
const eventos = computed(() => [...(plan.eventos || [])].sort((a, b) => a.inicio.localeCompare(b.inicio) || a.nome.localeCompare(b.nome)))
const dataBR = iso => iso.split('-').reverse().join('/')
const isoDias = computed(() => plan.days.map(d => dataISODoDia(d.date)))
const foraDaViagem = ev => !isoDias.value.some(iso => dentroDoEvento(ev, iso))
const NEC = Object.fromEntries(NECESSIDADE_EVENTO.map(n => [n.k, n.rotulo.toLowerCase()]))
const verificacao = ev => (ev.verificadoEm ? `verificado em ${dataBR(ev.verificadoEm)}${ev.fonte ? ` · ${ev.fonte}` : ''}` : `sem data de verificação${ev.fonte ? ` · ${ev.fonte}` : ''}`)

// dia escolhido para "Incluir no dia" de cada evento: o 1º dia dentro das datas (ou o 1º da viagem)
const escolha = reactive({})
const diaPadrao = ev => { const i = isoDias.value.findIndex(iso => dentroDoEvento(ev, iso)); return plan.days[i >= 0 ? i : 0]?.uid || '' }
const diaDe = ev => escolha[ev.uid] ?? diaPadrao(ev)
function incluir(ev) {
  const i = plan.days.findIndex(d => d.uid === diaDe(ev))
  if (i >= 0) incluirEvento(ev.uid, i)
}

const caixa = ref(null)
useJanela(caixa, { aberta: () => ui.eventos, fechar })

// ---------- formulário ----------
const editando = ref(null)
const rascunho = reactive({})
const erro = ref('')
const nomeEl = ref(null), formEl = ref(null), botaoNovo = ref(null)
let gatilho = null
const CAMPOS = ['nome', 'inicio', 'fim', 'horario', 'horarioFim', 'local', 'descricao', 'preco', 'link', 'reserva', 'mobilidade', 'lotacao', 'verificadoEm', 'fonte']
// Início vazio: ao tocar, sugere a 1ª data da viagem (o calendário abre em maio de 2027, não no mês atual)
function sugerirInicio() {
  const iso = plan.days.map(d => dataISODoDia(d.date)).find(Boolean)
  if (rascunho.inicio || !iso) return
  const intocado = JSON.stringify(rascunho) === rascunhoAberto
  rascunho.inicio = iso
  if (intocado) rascunhoAberto = JSON.stringify(rascunho) // só a sugestão: fechar não pergunta se descarta
}
async function abrirForm(ev, e) {
  gatilho = e?.currentTarget || null
  const base = ev ? JSON.parse(JSON.stringify(ev)) : novoEvento()
  Object.keys(rascunho).forEach(k => delete rascunho[k])
  Object.assign(rascunho, Object.fromEntries(CAMPOS.map(k => [k, ''])), base)
  editando.value = ev ? ev.uid : 'novo'
  rascunhoAberto = JSON.stringify(rascunho)
  erro.value = ''
  await nextTick()
  formEl.value?.scrollIntoView({ block: 'nearest' })
  nomeEl.value?.focus()
}
async function cancelar() {
  editando.value = null
  erro.value = ''
  const volta = gatilho?.isConnected ? gatilho : botaoNovo.value
  gatilho = null
  await nextTick()
  if (ui.eventos) volta?.focus()
}
function salvar() {
  const r = { ...rascunho }
  if (!String(r.nome).trim()) return (erro.value = 'Informe o nome (até 60 caracteres).')
  if (!r.inicio) return (erro.value = 'Informe a data de início.')
  if (r.fim && r.fim < r.inicio) return (erro.value = 'O fim não pode ser antes do início.')
  if (String(r.link).trim() && !linkSeguro(r.link)) return (erro.value = 'O link oficial precisa começar com https:// (até 500 caracteres).')
  if (editando.value === 'novo' && (plan.eventos?.length || 0) >= EVENTOS_MAX) return (erro.value = `No máximo ${EVENTOS_MAX} eventos.`)
  const [ev] = normalizarEventos([r]) || []
  if (!ev) return (erro.value = 'Confira o nome (até 60 caracteres) e as datas.')
  if (!plan.eventos) plan.eventos = []
  const i = plan.eventos.findIndex(x => x.uid === ev.uid)
  if (i >= 0) { atualizarAtividadesDoEvento(plan.eventos[i], ev); plan.eventos.splice(i, 1, ev) }
  else plan.eventos.push(ev)
  cancelar()
}
function tirar(ev) {
  const i = plan.eventos.findIndex(x => x.uid === ev.uid)
  if (i < 0) return
  const [tirado] = plan.eventos.splice(i, 1)
  if (!plan.eventos.length) delete plan.eventos
  if (editando.value === ev.uid) cancelar()
  const n = atividadesDoEvento(ev.uid)
  const resto = n ? `; ${n} ${n === 1 ? 'atividade continua' : 'atividades continuam'} no roteiro` : ''
  notify(`Evento tirado${resto}`, { rotulo: 'Desfazer', fn: () => {
    if (!plan.eventos) plan.eventos = []
    plan.eventos.splice(Math.min(i, plan.eventos.length), 0, tirado)
  } })
}
</script>

<template>
  <div class="modal" @click.self="fechar">
    <div ref="caixa" class="box eventos-viagem" role="dialog" aria-modal="true" aria-label="Eventos da viagem">
      <div class="phhead">
        <h3>Eventos da viagem</h3>
        <button class="x" type="button" aria-label="Fechar" @click="fechar"><X class="ic" /></button>
      </div>
      <p class="custos-nota">Feriados, jogos, festivais e exposições do período. Datas sem confirmação da fonte oficial ficam como previsão (pelas edições anteriores).</p>
      <div class="custos-acoes">
        <button ref="botaoNovo" type="button" aria-label="Adicionar evento" :disabled="editando !== null" @click="abrirForm(null, $event)"><Plus class="ic" aria-hidden="true" />evento</button>
      </div>

      <form v-if="editando !== null" ref="formEl" class="custos-form eventos-form" novalidate @submit.prevent="salvar">
        <label class="largo">Nome <input ref="nomeEl" v-model="rascunho.nome" maxlength="60" aria-label="Nome" placeholder="ex.: Fleet Week, jogo, festival"></label>
        <label>Status
          <select v-model="rascunho.status" aria-label="Status"><option v-for="s in STATUS_EVENTO" :key="s.k" :value="s.k">{{ s.rotulo }}</option></select>
        </label>
        <label>Início <input v-model="rascunho.inicio" type="date" aria-label="Início" @focus="sugerirInicio"></label>
        <label>Fim <input v-model="rascunho.fim" type="date" aria-label="Fim"></label>
        <label>Horário <input v-model="rascunho.horario" type="time" aria-label="Horário"></label>
        <label>Horário de fim <input v-model="rascunho.horarioFim" type="time" aria-label="Horário de fim"></label>
        <label class="largo">Local <input v-model="rascunho.local" maxlength="120" aria-label="Local"></label>
        <label class="largo">Descrição <textarea v-model="rascunho.descricao" maxlength="300" rows="2" aria-label="Descrição"></textarea></label>
        <label>Preço <input v-model="rascunho.preco" maxlength="80" aria-label="Preço" placeholder="ex.: grátis, a partir de US$ 50"></label>
        <label>Reserva
          <select v-model="rascunho.reserva" aria-label="Reserva"><option value="">—</option><option v-for="n in NECESSIDADE_EVENTO" :key="n.k" :value="n.k">{{ n.rotulo }}</option></select>
        </label>
        <label>Mobilidade
          <select v-model="rascunho.mobilidade" aria-label="Mobilidade"><option value="">—</option><option v-for="i in IMPACTOS" :key="i.k" :value="i.k">impacto {{ i.rotulo }}</option></select>
        </label>
        <label>Lotação
          <select v-model="rascunho.lotacao" aria-label="Lotação"><option value="">—</option><option v-for="i in IMPACTOS" :key="i.k" :value="i.k">{{ ROTULO_LOTACAO[i.k] }}</option></select>
        </label>
        <label class="largo">Link oficial <input v-model="rascunho.link" type="url" inputmode="url" autocomplete="off" placeholder="https://…" aria-label="Link oficial"></label>
        <label>Verificado em <input v-model="rascunho.verificadoEm" type="date" aria-label="Verificado em"></label>
        <label>Fonte <input v-model="rascunho.fonte" maxlength="80" aria-label="Fonte" placeholder="ex.: site oficial"></label>
        <p v-if="erro" class="custos-erro" role="alert">{{ erro }}</p>
        <div class="custos-form-acoes">
          <button type="submit" class="primary">Salvar</button>
          <button type="button" @click="cancelar">Cancelar</button>
        </div>
      </form>

      <ul v-if="eventos.length" class="eventos-lista">
        <li v-for="ev in eventos" :key="ev.uid" :class="{ 'evento-previsao': ev.status === 'previsao', 'evento-cancelado': ev.status === 'cancelado' }">
          <div class="evento-cab">
            <b>{{ ev.nome }}</b>
            <span class="evento-status">{{ rotuloStatusEvento(ev.status) }}</span>
          </div>
          <p class="evento-datas">{{ textoDatas(ev) }}<template v-if="foraDaViagem(ev)"> · fora das datas da viagem</template></p>
          <p v-if="ev.local || textoImpacto(ev)" class="evento-info">{{ [ev.local, textoImpacto(ev)].filter(Boolean).join(' · ') }}</p>
          <p v-if="ev.preco || ev.reserva" class="evento-info">{{ [ev.preco, ev.reserva && `reserva ${NEC[ev.reserva]}`].filter(Boolean).join(' · ') }}</p>
          <p v-if="ev.descricao" class="evento-info">{{ ev.descricao }}</p>
          <p v-if="noRoteiro(ev.uid).length" class="evento-no-roteiro">no roteiro: {{ noRoteiro(ev.uid).join(', ') }}</p>
          <p class="evento-verif">{{ verificacao(ev) }}<a v-if="ev.link" class="reserva-link" :href="ev.link" target="_blank" rel="noopener noreferrer" :aria-label="`Link oficial de ${ev.nome}`"><ExternalLink class="ic" aria-hidden="true" /></a></p>
          <div class="evento-acoes">
            <select :value="diaDe(ev)" :aria-label="`Dia para ${ev.nome}`" @change="escolha[ev.uid] = $event.target.value">
              <option v-for="(d, i) in plan.days" :key="d.uid" :value="d.uid">{{ d.date || `Dia ${i + 1}` }}{{ dentroDoEvento(ev, isoDias[i]) ? ' · no período' : '' }}</option>
            </select>
            <button type="button" :aria-label="`Incluir no dia: ${ev.nome}`" :disabled="!plan.days.length || ev.status === 'cancelado'" :title="ev.status === 'cancelado' ? 'Evento cancelado' : undefined" @click="incluir(ev)"><CalendarPlus class="ic" aria-hidden="true" />Incluir no dia</button>
            <button type="button" :aria-label="`Editar ${ev.nome}`" title="Editar" :disabled="editando !== null" @click="abrirForm(ev, $event)"><Pencil class="ic" aria-hidden="true" /></button>
            <button type="button" class="perigo" :aria-label="`Tirar ${ev.nome}`" title="Tirar" @click="tirar(ev)"><Trash2 class="ic" aria-hidden="true" /></button>
          </div>
        </li>
      </ul>
      <p v-else class="ind-vazio">Nenhum evento registrado.</p>
    </div>
  </div>
</template>

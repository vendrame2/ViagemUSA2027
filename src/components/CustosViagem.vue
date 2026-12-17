<script setup>
import { computed, ref, reactive, nextTick } from 'vue'
import { useJanela } from '../lib/useJanela.js'
import { X, Plus, Pencil, Trash2, Ticket } from 'lucide-vue-next'
import CampoCambio from './CampoCambio.vue'
import { CATEGORIAS, SITUACOES, MOEDAS, LANCAMENTOS_MAX, novoLancamento, liquido, rotulosDosDias, rotulosDasParadas } from '../lib/lancamentos.js'
import { fmtUSD, fmtBRL, fmtTaxa, normalizarCambio } from '../lib/custos.js'
import { lerDinheiro, escreverDinheiro } from '../lib/dinheiro.js'
import { pareceSegredo, MSG_SEGREDO } from '../lib/reservas.js'
import { plan, ui, byId, custos, totaisCustos, estadoDetalhes, notify, diaDoLancamento, todosLancamentos } from '../store.js'
import { ehAtividade } from '../lib/atividades.js'

// Tela "Custos da viagem": lançamentos da família (hospedagem, transporte, ingressos comprados…) e os
// totais por situação, categoria, dia, pessoa e destino, com a estimativa automática dos ingressos.
// Real sem câmbio fica à parte; valores com estimativa incompleta aparecem como "pelo menos" (≥).
// fechar com um lançamento em edição pergunta antes de descartar o que foi digitado
const fechar = () => {
  const mudou = editando.value !== null && JSON.stringify(rascunho) !== rascunhoAberto
  if (mudou && !confirm('Descartar o lançamento em edição?')) return
  ui.custos = false
  cancelar()
}
const caixa = ref(null)
// ui.custos = 'cambio' (botão da ficha): abre já no campo do câmbio
useJanela(caixa, { aberta: () => ui.custos, fechar, foco: () => ui.custos === 'cambio' && caixa.value?.querySelector('.ind-cambio input') })
const lancs = computed(() => plan.lancamentos || [])
// valores das reservas (editados na reserva da parada)
const daReserva = computed(() => todosLancamentos.value.filter(l => l.origem === 'reserva'))
const pessoas = computed(() => plan.grupo?.pessoas || [])
const t = computed(() => totaisCustos.value)
const rotCat = k => CATEGORIAS.find(c => c.k === k)?.rotulo || k
const rotSit = k => SITUACOES.find(s => s.k === k)?.rotulo || k
const fmtMoeda = (v, moeda) => (moeda === 'BRL' ? fmtBRL(v) : fmtUSD(v))
const dataBR = iso => iso.split('-').reverse().join('/')

// cada parte dos totais: { usd, brlSemCambio, incompleto }. Estimativa incompleta (sem grupo, local sem
// preço, parcial) = "pelo menos" (≥); nada conhecido e incompleto = "—"; real sem câmbio à parte.
function valor(x) {
  const pre = x.incompleto ? '≥ ' : ''
  if (!x.usd && x.brlSemCambio) return `${pre}${fmtBRL(x.brlSemCambio)} sem câmbio`
  if (!x.usd && x.incompleto) return '—'
  return `${pre}${fmtUSD(x.usd)}${x.brlSemCambio ? ` + ${fmtBRL(x.brlSemCambio)} sem câmbio` : ''}`
}
const aPagar = computed(() => {
  const { confirmado: c, pendente: p } = t.value.porSituacao
  return { usd: c.usd + p.usd, brlSemCambio: c.brlSemCambio + p.brlSemCambio, incompleto: false }
})
const cambio = computed(() => normalizarCambio(plan.cambio))
const temReal = computed(() => todosLancamentos.value.some(l => l.moeda === 'BRL'))
const notaEstimativa = computed(() => {
  if (estadoDetalhes.value === 'carregando') return 'Ingressos: carregando os detalhes turísticos.'
  if (estadoDetalhes.value === 'indisponivel') return 'Ingressos: detalhes turísticos indisponíveis agora.'
  if (custos.value.semGrupo) return 'Ingressos: configure o grupo para estimar.'
  const partes = []
  if (custos.value.semPreco) partes.push(`${custos.value.semPreco} ${custos.value.semPreco === 1 ? 'local' : 'locais'} sem preço (não estimados)`)
  if (custos.value.parcial) partes.push('alguma pessoa sem preço em algum local')
  return partes.length ? `Ingressos: ${partes.join('; ')}.` : ''
})
// dia em que o lançamento conta (o da parada ligada); dia sem data = "Dia N"
function nomeDia(l) {
  const i = plan.days.findIndex(d => d.uid === diaDoLancamento(l))
  return i < 0 ? 'Viagem inteira' : plan.days[i].date || `Dia ${i + 1}`
}
// participantes que ainda estão no grupo (quem saiu não conta; sem nenhum, o lançamento é de todos)
const validos = l => (l.participantes || []).filter(u => pessoas.value.some(p => p.uid === u))
function nomeParada(s) {
  if (ehAtividade(s)) return s.atividade?.titulo || 'Atividade'
  return byId[s.id]?.name || s.id
}
const nomeLanc = l => l.descricao || rotCat(l.categoria)

// ---------- formulário (novo ou editar) ----------
const editando = ref(null) // uid do lançamento em edição; 'novo' para um novo
const rascunho = reactive({})
const erro = ref('')
const formEl = ref(null), descricaoEl = ref(null), botaoNovo = ref(null)
let gatilho = null // botão que abriu o formulário: o foco volta para ele ao fechar
const previa = computed(() => { const v = lerDinheiro(rascunho.valor); return Number.isFinite(v) ? fmtMoeda(v, rascunho.moeda) : '' })
const paradasDoDia = computed(() => plan.days.find(d => d.uid === rascunho.dia)?.stops || [])
// dias com a mesma data e o mesmo local duas vezes no dia: rótulos distintos
const rotulosDias = computed(() => rotulosDosDias(plan.days))
const rotulosParadas = computed(() => rotulosDasParadas(paradasDoDia.value, nomeParada))

let rascunhoAberto = '' // o rascunho como abriu: fechar sem mudar nada não pergunta
async function abrirForm(l, ev) {
  gatilho = ev?.currentTarget || null
  const base = l ? JSON.parse(JSON.stringify(l)) : novoLancamento()
  Object.keys(rascunho).forEach(k => delete rascunho[k])
  Object.assign(rascunho, { parada: '', obs: '', ...base })
  // valores em texto pt-BR; dia = o da parada ligada (se ela mudou de dia) ou vazio se o dia sumiu
  rascunho.valor = l ? escreverDinheiro(base.valor) : ''
  rascunho.desconto = escreverDinheiro(base.desconto)
  const dia = l ? diaDoLancamento(l) : null
  rascunho.dia = plan.days.some(d => d.uid === dia) ? dia : ''
  // participantes: só quem está no grupo; nenhum (ou lista vazia no dado) = todos marcados
  const vs = l ? validos(l) : []
  rascunho.participantes = vs.length ? vs : pessoas.value.map(p => p.uid)
  editando.value = l ? l.uid : 'novo'
  rascunhoAberto = JSON.stringify(rascunho)
  erro.value = ''
  // o formulário fica no topo da janela: rola até ele e põe o foco na descrição
  await nextTick()
  formEl.value?.scrollIntoView({ block: 'nearest' })
  descricaoEl.value?.focus()
}
async function cancelar() {
  editando.value = null
  erro.value = ''
  const volta = gatilho?.isConnected ? gatilho : botaoNovo.value
  gatilho = null
  await nextTick()
  if (ui.custos) volta?.focus()
}

function salvar() {
  const descricao = String(rascunho.descricao || '').trim()
  const v = lerDinheiro(rascunho.valor)
  const desc = String(rascunho.desconto ?? '').trim() === '' ? 0 : lerDinheiro(rascunho.desconto)
  const quem = rascunho.participantes.filter(u => pessoas.value.some(p => p.uid === u))
  if (editando.value === 'novo' && lancs.value.length >= LANCAMENTOS_MAX) return (erro.value = `No máximo ${LANCAMENTOS_MAX} lançamentos.`)
  if (!descricao) return (erro.value = 'Informe a descrição (até 80 caracteres).')
  for (const [campo, texto] of [['Descrição', descricao], ['Observação', rascunho.obs]]) {
    const s = pareceSegredo(texto)
    if (s) return (erro.value = `${MSG_SEGREDO[s]} em ${campo}: não guarde aqui (os dados não são criptografados).`)
  }
  if (!Number.isFinite(v) || v > 1e6) return (erro.value = 'O valor vai de 0 a 1.000.000 (ex.: 1.250,90).')
  if (!Number.isFinite(desc) || desc > v) return (erro.value = 'O desconto vai de 0 até o valor (ex.: 50,00).')
  if (pessoas.value.length && !quem.length) return (erro.value = 'Escolha ao menos uma pessoa.')
  const l = { uid: rascunho.uid, categoria: rascunho.categoria, descricao: descricao.slice(0, 80), valor: Math.round(v * 100) / 100, moeda: rascunho.moeda, situacao: rascunho.situacao }
  if (plan.days.some(d => d.uid === rascunho.dia)) { l.dia = rascunho.dia; if (paradasDoDia.value.some(s => s.uid === rascunho.parada)) l.parada = rascunho.parada }
  // todos marcados = "de todos" (não grava a lista: a pessoa que entrar no grupo depois também conta)
  if (pessoas.value.length && quem.length < pessoas.value.length) l.participantes = quem
  if (desc > 0) l.desconto = Math.round(desc * 100) / 100
  const obs = String(rascunho.obs || '').trim()
  if (obs) l.obs = obs.slice(0, 200)
  if (!plan.lancamentos) plan.lancamentos = []
  const i = plan.lancamentos.findIndex(x => x.uid === l.uid)
  if (i >= 0) plan.lancamentos.splice(i, 1, l)
  else plan.lancamentos.push(l)
  cancelar()
}
function tirar(l) {
  const i = plan.lancamentos.findIndex(x => x.uid === l.uid)
  if (i < 0) return
  const [tirado] = plan.lancamentos.splice(i, 1)
  if (!plan.lancamentos.length) delete plan.lancamentos
  if (editando.value === l.uid) cancelar()
  notify('Lançamento tirado', { rotulo: 'Desfazer', fn: () => {
    if (!plan.lancamentos) plan.lancamentos = []
    plan.lancamentos.splice(Math.min(i, plan.lancamentos.length), 0, tirado)
  } })
}
function trocarDia() { if (!paradasDoDia.value.some(s => s.uid === rascunho.parada)) rascunho.parada = '' }
</script>

<template>
  <div class="modal" v-if="ui.custos" @click.self="fechar">
    <div ref="caixa" class="box custos-viagem" role="dialog" aria-modal="true" aria-label="Custos da viagem">
      <div class="phhead">
        <h3>Custos da viagem</h3>
        <button class="x" type="button" aria-label="Fechar" @click="fechar"><X class="ic" /></button>
      </div>

      <section class="custos-total" aria-label="Total">
        <span class="custos-rot">Total</span>
        <b class="custos-val">{{ valor(t) }}</b>
        <span class="custos-sit">Pago {{ valor(t.porSituacao.pago) }} · A pagar {{ valor(aPagar) }} · Estimado {{ valor(t.porSituacao.estimado) }}</span>
        <span v-if="cambio && temReal" class="custos-nota">Real convertido pelo câmbio de {{ dataBR(cambio.data) }} ({{ fmtTaxa(cambio.brlPorUsd) }} por US$).</span>
        <span v-if="notaEstimativa" class="custos-nota">{{ notaEstimativa }}</span>
      </section>

      <CampoCambio />

      <div class="custos-acoes">
        <button ref="botaoNovo" type="button" aria-label="Adicionar lançamento" :disabled="editando !== null || lancs.length >= LANCAMENTOS_MAX" @click="abrirForm(null, $event)"><Plus class="ic" aria-hidden="true" />lançamento</button>
      </div>

      <form v-if="editando !== null" ref="formEl" class="custos-form" @submit.prevent="salvar" novalidate>
        <label>Categoria
          <select v-model="rascunho.categoria" aria-label="Categoria"><option v-for="c in CATEGORIAS" :key="c.k" :value="c.k">{{ c.rotulo }}</option></select>
        </label>
        <label class="largo">Descrição <input ref="descricaoEl" v-model="rascunho.descricao" maxlength="80" aria-label="Descrição" placeholder="ex.: hotel, metrô, jantar"></label>
        <label>Valor <input v-model="rascunho.valor" type="text" inputmode="decimal" autocomplete="off" placeholder="ex.: 1.250,90" aria-label="Valor" aria-describedby="custos-previa">
          <span id="custos-previa" class="custos-previa">{{ previa ? `= ${previa}` : '' }}</span></label>
        <label>Moeda
          <select v-model="rascunho.moeda" aria-label="Moeda"><option v-for="m in MOEDAS" :key="m" :value="m">{{ m === 'USD' ? 'US$' : 'R$' }}</option></select>
        </label>
        <label>Situação
          <select v-model="rascunho.situacao" aria-label="Situação"><option v-for="s in SITUACOES" :key="s.k" :value="s.k">{{ s.rotulo }}</option></select>
        </label>
        <label>Desconto <input v-model="rascunho.desconto" type="text" inputmode="decimal" autocomplete="off" aria-label="Desconto"></label>
        <label>Dia
          <select v-model="rascunho.dia" aria-label="Dia" @change="trocarDia">
            <option value="">Viagem inteira</option>
            <option v-for="(d, i) in plan.days" :key="d.uid" :value="d.uid">{{ rotulosDias[i] }}</option>
          </select>
        </label>
        <label v-if="rascunho.dia && paradasDoDia.length" class="largo">Parada (opcional)
          <select v-model="rascunho.parada" aria-label="Parada">
            <option value="">—</option>
            <option v-for="(s, k) in paradasDoDia" :key="s.uid" :value="s.uid">{{ rotulosParadas[k] }}</option>
          </select>
        </label>
        <fieldset v-if="pessoas.length" class="custos-quem">
          <legend>Participantes</legend>
          <label v-for="(p, i) in pessoas" :key="p.uid"><input type="checkbox" :value="p.uid" v-model="rascunho.participantes"> Pessoa {{ i + 1 }}</label>
        </fieldset>
        <label class="largo">Observação <input v-model="rascunho.obs" maxlength="200" aria-label="Observação"></label>
        <p v-if="erro" class="custos-erro" role="alert">{{ erro }}</p>
        <div class="custos-form-acoes">
          <button type="submit" class="primary">Salvar</button>
          <button type="button" @click="cancelar">Cancelar</button>
        </div>
      </form>

      <ul v-if="lancs.length || daReserva.length" class="custos-lista">
        <li v-for="l in lancs" :key="l.uid">
          <div class="custos-item">
            <b>{{ nomeLanc(l) }}</b>
            <span>{{ rotCat(l.categoria) }} · {{ rotSit(l.situacao) }} · {{ nomeDia(l) }}<template v-if="validos(l).length && validos(l).length < pessoas.length"> · {{ validos(l).length }} {{ validos(l).length === 1 ? 'pessoa' : 'pessoas' }}</template></span>
            <span v-if="l.obs" class="custos-obs">{{ l.obs }}</span>
          </div>
          <span class="custos-item-val">{{ fmtMoeda(liquido(l), l.moeda) }}<small v-if="l.desconto"> ({{ fmtMoeda(l.valor, l.moeda) }} − {{ fmtMoeda(l.desconto, l.moeda) }})</small></span>
          <button type="button" :aria-label="`Editar ${nomeLanc(l)}`" title="Editar" :disabled="editando !== null" @click="abrirForm(l, $event)"><Pencil class="ic" aria-hidden="true" /></button>
          <button type="button" class="perigo" :aria-label="`Tirar ${nomeLanc(l)}`" title="Tirar" @click="tirar(l)"><Trash2 class="ic" aria-hidden="true" /></button>
        </li>
        <li v-for="l in daReserva" :key="l.uid" class="custos-da-reserva">
          <div class="custos-item">
            <b>{{ l.descricao }}</b>
            <span>{{ rotCat(l.categoria) }} · {{ rotSit(l.situacao) }} · {{ nomeDia(l) }} · pela reserva</span>
          </div>
          <span class="custos-item-val">{{ fmtMoeda(l.valor, l.moeda) }}</span>
          <button type="button" :aria-label="`Abrir reserva de ${l.descricao.replace(/^Reserva: /, '')}`" title="Abrir a reserva" @click="ui.reserva = { stopUid: l.parada }"><Ticket class="ic" aria-hidden="true" /></button>
        </li>
      </ul>
      <p v-else class="ind-vazio">Nenhum lançamento: hospedagem, transporte, alimentação, ingressos comprados…</p>

      <section class="ind-secao">
        <h4>Por categoria</h4>
        <table class="ind-tabela custos-categoria" v-if="t.porCategoria.length">
          <tbody><tr v-for="c in t.porCategoria" :key="c.k"><td>{{ c.rotulo }}<span v-if="c.estimado" class="custos-est"> (estimado)</span></td><td class="ind-min">{{ valor(c) }}</td></tr></tbody>
        </table>
        <p v-else class="ind-vazio">Nada ainda.</p>
      </section>
      <section class="ind-secao">
        <h4>Por dia</h4>
        <table class="ind-tabela custos-dia" v-if="t.porDia.length">
          <tbody><tr v-for="d in t.porDia" :key="d.uid || 'viagem'"><td>{{ d.rotulo }}</td><td class="ind-min">{{ valor(d) }}</td></tr></tbody>
        </table>
        <p v-else class="ind-vazio">Nada ainda.</p>
      </section>
      <section class="ind-secao">
        <h4>Por pessoa</h4>
        <table class="ind-tabela custos-pessoa" v-if="t.porPessoa">
          <tbody><tr v-for="p in t.porPessoa" :key="p.uid"><td>{{ p.rotulo }}</td><td class="ind-min">{{ valor(p) }}</td></tr></tbody>
        </table>
        <p v-else class="ind-vazio">Configure o grupo para dividir por pessoa.</p>
        <p v-if="t.porPessoa" class="ind-nota">Lançamento dividido em partes iguais entre os participantes; ingresso estimado pelo preço da faixa de cada pessoa.</p>
      </section>
      <section class="ind-secao">
        <h4>Por destino</h4>
        <table class="ind-tabela custos-destino">
          <tbody><tr v-for="d in t.porDestino" :key="d.k"><td>{{ d.rotulo }}</td><td class="ind-min">{{ valor(d) }}</td></tr></tbody>
        </table>
      </section>
    </div>
  </div>
</template>

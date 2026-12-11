<script setup>
import { computed, ref, reactive } from 'vue'
import { X, Plus, Pencil, Trash2 } from 'lucide-vue-next'
import { CATEGORIAS, SITUACOES, MOEDAS, novoLancamento, liquido } from '../lib/lancamentos.js'
import { fmtUSD, fmtBRL, normalizarCambio } from '../lib/custos.js'
import { plan, ui, byId, custos, totaisCustos, estadoDetalhes } from '../store.js'
import { ehAtividade } from '../lib/atividades.js'

// Tela "Custos da viagem": lançamentos da família (hospedagem, transporte, ingressos comprados…) e os
// totais por situação, categoria, dia, pessoa e destino, com a estimativa automática dos ingressos.
// Real sem câmbio fica à parte; valores com estimativa incompleta aparecem como "pelo menos" (≥).
const fechar = () => { ui.custos = false; cancelar() }
const lancs = computed(() => plan.lancamentos || [])
const pessoas = computed(() => plan.grupo?.pessoas || [])
const t = computed(() => totaisCustos.value)
const rotCat = k => CATEGORIAS.find(c => c.k === k)?.rotulo || k
const rotSit = k => SITUACOES.find(s => s.k === k)?.rotulo || k
const fmtMoeda = (v, moeda) => (moeda === 'BRL' ? fmtBRL(v) : fmtUSD(v))
const dataBR = iso => iso.split('-').reverse().join('/')

// estimativa incompleta (sem grupo, local sem preço, parcial, detalhes indisponíveis): "pelo menos"
const incompleto = computed(() => custos.value.semGrupo || custos.value.semPreco > 0 || custos.value.parcial)
const valor = (x, marcar = false) => `${marcar && incompleto.value ? '≥ ' : ''}${fmtUSD(x.usd)}${x.brlSemCambio ? ` + ${fmtBRL(x.brlSemCambio)} sem câmbio` : ''}`
const cambio = computed(() => normalizarCambio(plan.cambio))
const temReal = computed(() => lancs.value.some(l => l.moeda === 'BRL'))
const notaEstimativa = computed(() => {
  if (estadoDetalhes.value === 'carregando') return 'Ingressos: carregando os detalhes turísticos.'
  if (estadoDetalhes.value === 'indisponivel') return 'Ingressos: detalhes turísticos indisponíveis agora.'
  if (custos.value.semGrupo) return 'Ingressos: configure o grupo para estimar.'
  const partes = []
  if (custos.value.semPreco) partes.push(`${custos.value.semPreco} ${custos.value.semPreco === 1 ? 'local' : 'locais'} sem preço (não estimados)`)
  if (custos.value.parcial) partes.push('alguma pessoa sem preço em algum local')
  return partes.length ? `Ingressos: ${partes.join('; ')}.` : ''
})
const nomeDia = uid => plan.days.find(d => d.uid === uid)?.date || 'Viagem inteira'
function nomeParada(s) {
  if (ehAtividade(s)) return s.atividade?.titulo || 'Atividade'
  return byId[s.id]?.name || s.id
}
const nomeLanc = l => l.descricao || rotCat(l.categoria)

// ---------- formulário (novo ou editar) ----------
const editando = ref(null) // uid do lançamento em edição; 'novo' para um novo
const rascunho = reactive({})
const erro = ref('')
const paradasDoDia = computed(() => plan.days.find(d => d.uid === rascunho.dia)?.stops || [])

function abrirForm(l) {
  const base = l ? JSON.parse(JSON.stringify(l)) : novoLancamento()
  Object.keys(rascunho).forEach(k => delete rascunho[k])
  Object.assign(rascunho, { dia: '', parada: '', desconto: '', obs: '', ...base })
  // participantes: todos marcados por padrão (lista vazia no dado = todos)
  rascunho.participantes = base.participantes?.length ? [...base.participantes] : pessoas.value.map(p => p.uid)
  editando.value = l ? l.uid : 'novo'
  erro.value = ''
}
function cancelar() { editando.value = null; erro.value = '' }
const numero = v => (v === '' || v === null || v === undefined ? NaN : Number(v))

function salvar() {
  const descricao = String(rascunho.descricao || '').trim()
  const v = numero(rascunho.valor)
  const desc = rascunho.desconto === '' || rascunho.desconto === null ? 0 : numero(rascunho.desconto)
  if (!descricao) return (erro.value = 'Informe a descrição (até 80 caracteres).')
  if (!Number.isFinite(v) || v < 0 || v > 1e6) return (erro.value = 'O valor vai de 0 a 1.000.000.')
  if (!Number.isFinite(desc) || desc < 0 || desc > v) return (erro.value = 'O desconto vai de 0 até o valor.')
  if (pessoas.value.length && !rascunho.participantes.length) return (erro.value = 'Escolha ao menos uma pessoa.')
  const l = { uid: rascunho.uid, categoria: rascunho.categoria, descricao: descricao.slice(0, 80), valor: Math.round(v * 100) / 100, moeda: rascunho.moeda, situacao: rascunho.situacao }
  if (rascunho.dia) { l.dia = rascunho.dia; if (paradasDoDia.value.some(s => s.uid === rascunho.parada)) l.parada = rascunho.parada }
  // todos marcados = "de todos" (não grava a lista: a pessoa que entrar no grupo depois também conta)
  if (pessoas.value.length && rascunho.participantes.length < pessoas.value.length) l.participantes = [...rascunho.participantes]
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
  if (i >= 0) plan.lancamentos.splice(i, 1)
  if (!plan.lancamentos.length) delete plan.lancamentos
  if (editando.value === l.uid) cancelar()
}
function trocarDia() { if (!paradasDoDia.value.some(s => s.uid === rascunho.parada)) rascunho.parada = '' }
</script>

<template>
  <div class="modal" v-if="ui.custos" @click.self="fechar">
    <div class="box custos-viagem" role="dialog" aria-label="Custos da viagem">
      <div class="phhead">
        <h3>Custos da viagem</h3>
        <button class="x" type="button" aria-label="Fechar" @click="fechar"><X class="ic" /></button>
      </div>

      <section class="custos-total" aria-label="Total">
        <span class="custos-rot">Total</span>
        <b class="custos-val">{{ valor(t, true) }}</b>
        <span class="custos-sit">Pago {{ fmtUSD(t.porSituacao.pago) }} · A pagar {{ fmtUSD(t.porSituacao.confirmado + t.porSituacao.pendente) }} · Estimado {{ fmtUSD(t.porSituacao.estimado) }}</span>
        <span v-if="cambio && temReal" class="custos-nota">Real convertido pelo câmbio de {{ dataBR(cambio.data) }} ({{ fmtBRL(cambio.brlPorUsd) }} por US$).</span>
        <span v-if="notaEstimativa" class="custos-nota">{{ notaEstimativa }}</span>
      </section>

      <div class="custos-acoes">
        <button type="button" aria-label="Adicionar lançamento" :disabled="editando !== null" @click="abrirForm(null)"><Plus class="ic" aria-hidden="true" />lançamento</button>
      </div>

      <form v-if="editando !== null" class="custos-form" @submit.prevent="salvar" novalidate>
        <label>Categoria
          <select v-model="rascunho.categoria" aria-label="Categoria"><option v-for="c in CATEGORIAS" :key="c.k" :value="c.k">{{ c.rotulo }}</option></select>
        </label>
        <label class="largo">Descrição <input v-model="rascunho.descricao" maxlength="80" aria-label="Descrição" placeholder="ex.: hotel, metrô, jantar"></label>
        <label>Valor <input v-model="rascunho.valor" type="number" min="0" max="1000000" step="0.01" inputmode="decimal" aria-label="Valor"></label>
        <label>Moeda
          <select v-model="rascunho.moeda" aria-label="Moeda"><option v-for="m in MOEDAS" :key="m" :value="m">{{ m === 'USD' ? 'US$' : 'R$' }}</option></select>
        </label>
        <label>Situação
          <select v-model="rascunho.situacao" aria-label="Situação"><option v-for="s in SITUACOES" :key="s.k" :value="s.k">{{ s.rotulo }}</option></select>
        </label>
        <label>Desconto <input v-model="rascunho.desconto" type="number" min="0" step="0.01" inputmode="decimal" aria-label="Desconto"></label>
        <label>Dia
          <select v-model="rascunho.dia" aria-label="Dia" @change="trocarDia">
            <option value="">Viagem inteira</option>
            <option v-for="(d, i) in plan.days" :key="d.uid" :value="d.uid">{{ d.date || `Dia ${i + 1}` }}</option>
          </select>
        </label>
        <label v-if="rascunho.dia && paradasDoDia.length" class="largo">Parada (opcional)
          <select v-model="rascunho.parada" aria-label="Parada">
            <option value="">—</option>
            <option v-for="s in paradasDoDia" :key="s.uid" :value="s.uid">{{ nomeParada(s) }}</option>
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

      <ul v-if="lancs.length" class="custos-lista">
        <li v-for="l in lancs" :key="l.uid">
          <div class="custos-item">
            <b>{{ nomeLanc(l) }}</b>
            <span>{{ rotCat(l.categoria) }} · {{ rotSit(l.situacao) }} · {{ nomeDia(l.dia) }}<template v-if="l.participantes"> · {{ l.participantes.length }} {{ l.participantes.length === 1 ? 'pessoa' : 'pessoas' }}</template></span>
            <span v-if="l.obs" class="custos-obs">{{ l.obs }}</span>
          </div>
          <span class="custos-item-val">{{ fmtMoeda(liquido(l), l.moeda) }}<small v-if="l.desconto"> ({{ fmtMoeda(l.valor, l.moeda) }} − {{ fmtMoeda(l.desconto, l.moeda) }})</small></span>
          <button type="button" :aria-label="`Editar ${nomeLanc(l)}`" title="Editar" :disabled="editando !== null" @click="abrirForm(l)"><Pencil class="ic" aria-hidden="true" /></button>
          <button type="button" class="perigo" :aria-label="`Tirar ${nomeLanc(l)}`" title="Tirar" @click="tirar(l)"><Trash2 class="ic" aria-hidden="true" /></button>
        </li>
      </ul>
      <p v-else class="ind-vazio">Nenhum lançamento: hospedagem, transporte, alimentação, ingressos comprados…</p>

      <section class="ind-secao">
        <h4>Por categoria</h4>
        <table class="ind-tabela custos-categoria" v-if="t.porCategoria.length">
          <tbody><tr v-for="c in t.porCategoria" :key="c.k"><td>{{ c.rotulo }}<span v-if="c.estimado" class="custos-est"> (estimado)</span></td><td class="ind-min">{{ valor(c, c.k === 'ingressos') }}</td></tr></tbody>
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
          <tbody><tr v-for="d in t.porDestino" :key="d.k"><td>{{ d.rotulo }}</td><td class="ind-min">{{ valor(d, true) }}</td></tr></tbody>
        </table>
      </section>
    </div>
  </div>
</template>

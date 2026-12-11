<script setup>
import { computed, reactive, ref, watch, nextTick } from 'vue'
import { useJanela } from '../lib/useJanela.js'
import { X, Lock, Trash2 } from 'lucide-vue-next'
import { STATUS_RESERVA, NECESSIDADES, normalizarReserva, linkSeguro, pareceSegredo, MSG_SEGREDO, reservaDaParada } from '../lib/reservas.js'
import { lerDinheiro, escreverDinheiro } from '../lib/dinheiro.js'
import { fmtUSD, fmtBRL } from '../lib/custos.js'
import { MOEDAS } from '../lib/lancamentos.js'
import { nomeDaParada } from '../lib/atividades.js'
import { dataISODoDia } from '../lib/datas.js'
import { plan, ui, byId, localizarParada, definirReserva, necessidadeDosDetalhes, ingressosDaParada, notify } from '../store.js'

// Formulário "Reserva" de uma parada. Não é um cofre: o aviso fica sempre visível e o que parece
// cartão, CPF ou senha é recusado. O horário de uma reserva ativa vira o horário fixo da parada.
const pos = computed(() => localizarParada(ui.reserva?.stopUid))
const dia = computed(() => pos.value && plan.days[pos.value.dayIdx])
const stop = computed(() => pos.value && dia.value.stops[pos.value.stopIdx])
const nome = computed(() => (stop.value ? nomeDaParada(stop.value, byId) : ''))
// a reserva deste local; a de outro local (plano B em uso) fica guardada e seria substituída ao salvar
const reserva = computed(() => reservaDaParada(stop.value))
const guardada = computed(() => (stop.value?.reserva && !reserva.value ? byId[stop.value.reserva.local]?.name || 'outro local' : ''))
const pessoas = computed(() => plan.grupo?.pessoas || [])
const rascunho = reactive({})
const erro = ref('')
const statusEl = ref(null)
const caixa = ref(null)
let rascunhoAberto = '' // o formulário como abriu: fechar sem mudar nada não pergunta

function carregar() {
  const s = stop.value
  if (!s) return
  const r = reservaDaParada(s)
  const validos = (r?.participantes || []).filter(u => pessoas.value.some(p => p.uid === u))
  Object.keys(rascunho).forEach(k => delete rascunho[k])
  Object.assign(rascunho, {
    status: r?.status || 'pendente',
    necessidade: r?.necessidade || necessidadeDosDetalhes(s) || '',
    data: r?.data || dataISODoDia(dia.value.date) || '',
    horario: r?.horario || '', // (não copia um horário fixo manual: ele sairia junto ao cancelar a reserva)
    valor: escreverDinheiro(r?.valor), moeda: r?.moeda || 'USD',
    participantes: validos.length ? validos : pessoas.value.map(p => p.uid),
    link: r?.link || '', prazoCancelamento: r?.prazoCancelamento || '', obs: r?.obs || '',
  })
  rascunhoAberto = JSON.stringify(rascunho)
  erro.value = ''
}
watch(() => ui.reserva?.stopUid, async uid => {
  if (!uid) return
  carregar()
  await nextTick()
  statusEl.value?.focus()
}, { immediate: true })
// a parada sumiu (tirada, Desfazer de outra ação): fecha
watch(stop, s => { if (!s && ui.reserva) fecharJa() })

// o foco volta ao botão que abriu (useJanela); Esc, fundo ou X com o formulário alterado perguntam antes
function fecharJa() { ui.reserva = null }
function fechar() {
  if (JSON.stringify(rascunho) !== rascunhoAberto && !confirm('Descartar as mudanças da reserva?')) return
  fecharJa()
}
useJanela(caixa, { aberta: () => stop.value, fechar, foco: () => statusEl.value })
const previa = computed(() => { const v = lerDinheiro(rascunho.valor); return String(rascunho.valor || '').trim() && Number.isFinite(v) ? (rascunho.moeda === 'BRL' ? fmtBRL(v) : fmtUSD(v)) : '' })
// ingresso também lançado à mão em Custos para o mesmo local neste dia: os dois somam
const lancadoAMao = computed(() => pos.value && ingressosDaParada(pos.value.dayIdx, pos.value.stopIdx).some(l => l.origem !== 'reserva'))

function salvar() {
  const v = String(rascunho.valor || '').trim() === '' ? undefined : lerDinheiro(rascunho.valor)
  const link = String(rascunho.link || '').trim()
  const quem = rascunho.participantes.filter(u => pessoas.value.some(p => p.uid === u))
  if (v !== undefined && (!Number.isFinite(v) || v > 1e6)) return (erro.value = 'O valor vai de 0 a 1.000.000 (ex.: 1.250,90).')
  if (link && !linkSeguro(link)) return (erro.value = 'O link precisa começar com https:// (até 500 caracteres).')
  for (const [campo, texto] of [['Observações', rascunho.obs], ['Link', link]]) {
    const s = pareceSegredo(texto)
    if (s) return (erro.value = `${MSG_SEGREDO[s]} em ${campo}: não guarde aqui (os dados não são criptografados).`)
  }
  if (pessoas.value.length && !quem.length) return (erro.value = 'Escolha ao menos uma pessoa.')
  const nova = normalizarReserva({
    status: rascunho.status, necessidade: rascunho.necessidade || undefined, data: rascunho.data, horario: rascunho.horario,
    valor: v === undefined ? undefined : Math.round(v * 100) / 100, moeda: rascunho.moeda,
    participantes: pessoas.value.length && quem.length < pessoas.value.length ? quem : undefined,
    link, prazoCancelamento: rascunho.prazoCancelamento, obs: rascunho.obs,
  }, new Set(pessoas.value.map(p => p.uid)))
  definirReserva(ui.reserva.stopUid, nova)
  fecharJa()
}
function tirar() {
  const uid = ui.reserva.stopUid
  const antiga = JSON.parse(JSON.stringify(reserva.value))
  definirReserva(uid, null)
  fecharJa()
  notify('Reserva tirada', { rotulo: 'Desfazer', fn: () => definirReserva(uid, antiga) })
}
</script>

<template>
  <div class="modal" v-if="stop" @click.self="fechar">
    <div ref="caixa" class="box reserva-parada" role="dialog" aria-modal="true" :aria-label="`Reserva de ${nome}`">
      <div class="phhead">
        <h3>Reserva · {{ nome }}</h3>
        <button class="x" type="button" aria-label="Fechar" @click="fechar"><X class="ic" /></button>
      </div>
      <p class="grupo-aviso"><Lock class="ic" aria-hidden="true" />Não guarde cartão, documentos ou senhas: os dados ficam neste aparelho e no plano exportado, sem criptografia.</p>
      <form class="custos-form reserva-form" novalidate @submit.prevent="salvar">
        <label>Status
          <select ref="statusEl" v-model="rascunho.status" aria-label="Status"><option v-for="s in STATUS_RESERVA" :key="s.k" :value="s.k">{{ s.rotulo }}</option></select>
        </label>
        <label>Necessidade
          <select v-model="rascunho.necessidade" aria-label="Necessidade"><option value="">—</option><option v-for="n in NECESSIDADES" :key="n.k" :value="n.k">{{ n.rotulo }}</option></select>
        </label>
        <label>Data <input v-model="rascunho.data" type="date" aria-label="Data"></label>
        <label>Horário <input v-model="rascunho.horario" type="time" aria-label="Horário"></label>
        <label>Valor <input v-model="rascunho.valor" type="text" inputmode="decimal" autocomplete="off" placeholder="total, ex.: 1.250,90" aria-label="Valor" aria-describedby="reserva-previa">
          <span id="reserva-previa" class="custos-previa">{{ previa ? `= ${previa}` : '' }}</span></label>
        <label>Moeda
          <select v-model="rascunho.moeda" aria-label="Moeda"><option v-for="m in MOEDAS" :key="m" :value="m">{{ m === 'USD' ? 'US$' : 'R$' }}</option></select>
        </label>
        <label>Prazo de cancelamento <input v-model="rascunho.prazoCancelamento" type="date" aria-label="Prazo de cancelamento"></label>
        <label class="largo">Link <input v-model="rascunho.link" type="url" inputmode="url" autocomplete="off" placeholder="https://…" aria-label="Link"></label>
        <fieldset v-if="pessoas.length" class="custos-quem">
          <legend>Participantes</legend>
          <label v-for="(p, i) in pessoas" :key="p.uid"><input type="checkbox" :value="p.uid" v-model="rascunho.participantes"> Pessoa {{ i + 1 }}</label>
        </fieldset>
        <label class="largo">Observações <input v-model="rascunho.obs" maxlength="200" aria-label="Observações" placeholder="ex.: mesa para 4, entrada pelo lado"></label>
        <p class="custos-nota largo-nota">Reserva ativa com horário vira o horário fixo da parada; o valor entra nos custos (no lugar da estimativa do ingresso).</p>
        <p v-if="guardada" class="custos-nota largo-nota">Esta parada guarda a reserva de {{ guardada }} (plano B em uso). Salvar aqui substitui aquela reserva.</p>
        <p v-if="lancadoAMao && previa" class="custos-nota largo-nota">Já há ingresso lançado à mão em Custos para este local neste dia: os dois valores somam.</p>
        <p v-if="erro" class="custos-erro" role="alert">{{ erro }}</p>
        <div class="custos-form-acoes">
          <button type="submit" class="primary">Salvar</button>
          <button type="button" @click="fechar">Cancelar</button>
          <button v-if="reserva" type="button" class="perigo reserva-tirar" @click="tirar"><Trash2 class="ic" aria-hidden="true" />Tirar reserva</button>
        </div>
      </form>
    </div>
  </div>
</template>

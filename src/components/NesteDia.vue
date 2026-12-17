<script setup>
import { computed, ref, watch, nextTick } from 'vue'
import { Trash2, Check, Undo2, X, Ticket, ExternalLink, ArrowLeftRight } from 'lucide-vue-next'
import { hhmm } from '../lib/calculos.js'
import { MODES } from '../lib/constantes.js'
import { ehAtividade, fixoValido, temPosicao } from '../lib/atividades.js'
import { PRIORIDADES } from '../lib/prioridade.js'
import PlanoB from './PlanoB.vue'
import CorrigirHorario from './CorrigirHorario.vue'
import { reservaAtiva, resumoReserva, reservaDaParada } from '../lib/reservas.js'
import { textoIngresso, detalheIngresso } from '../lib/custosTexto.js'
import { cambioIncomum } from '../lib/custos.js'
import { fmtKm } from '../lib/calculos.js'
import { plan, stats, ui, moveStop, localizarParada, tirarParada, marcaDe, ehHojeNaViagem, ajustarDuracao, voltarAoPrevisto, voltarParada, marcarFeito, desfazerFeito, progressoDe, custoParada, estadoDetalhes, ingressosDaParada, necessidadeDosDetalhes } from '../store.js'

// Seção "Neste dia" da ficha (e do painel da atividade): horário, horário fixo, prioridade no dia,
// duração, como chegar, nota, mover e tirar
const props = defineProps({ stopUid: { type: String, required: true } })
const pos = computed(() => localizarParada(props.stopUid))
const stop = computed(() => pos.value && plan.days[pos.value.dayIdx].stops[pos.value.stopIdx])
const st = computed(() => pos.value && stats.value[pos.value.dayIdx])
const trecho = computed(() => st.value?.legs[pos.value.stopIdx])
const prog = computed(() => pos.value && progressoDe(pos.value.dayIdx)) // só no dia de hoje
const horario = computed(() => {
  if (!prog.value) return st.value.times[pos.value.stopIdx]
  const pp = prog.value.paradas[pos.value.stopIdx]
  return pp.pulada ? 'pulada' : hhmm(pp.ini) + '–' + hhmm(pp.fim)
})
// no dia de hoje durante a viagem, a duração muda só no aparelho (decisão do dono), sobre a do plano
const hojeNaViagem = computed(() => Boolean(prog.value) && ehHojeNaViagem(pos.value.dayIdx))
const marca = computed(() => marcaDe(props.stopUid))
const durMostrada = computed(() => (hojeNaViagem.value && prog.value ? prog.value.paradas[pos.value.stopIdx].dur : stop.value.dur))
const atividade = computed(() => Boolean(stop.value) && ehAtividade(stop.value))
// ingresso estimado (detalhes × perfil do grupo); atividades não têm
const ingresso = computed(() => (pos.value && !atividade.value ? custoParada(pos.value.dayIdx, pos.value.stopIdx) : null))
const ingressoTexto = computed(() => (ingresso.value ? textoIngresso(ingresso.value, plan.cambio, estadoDetalhes.value, ingressosDaParada(pos.value.dayIdx, pos.value.stopIdx)) : ''))
// valor em dólar na linha: oferece o câmbio ali mesmo (#41)
const emDolar = computed(() => ingressoTexto.value.includes('US$'))
// espera/atraso pelo horário fixo (ajustados no modo Agora)
const esperaAtraso = computed(() => {
  const k = pos.value.stopIdx
  const { espera, atraso } = prog.value ? prog.value.paradas[k] : { espera: st.value.esperas[k], atraso: st.value.atrasos[k] }
  return espera > 0 ? `espera ${espera} min` : atraso > 0 ? `atraso ${atraso} min` : ''
})
// prioridade: tocar na marcada desmarca (parada não classificada)
function marcarPrioridade(k) {
  if (stop.value.prioridade === k) delete stop.value.prioridade
  else stop.value.prioridade = k
}
// reserva: o horário de uma reserva ativa manda no horário fixo (o campo fica travado)
// (só a reserva deste local: com o plano B em uso, a do local original fica guardada sem efeito)
const reserva = computed(() => reservaDaParada(stop.value))
const fixoPelaReserva = computed(() => Boolean(reservaAtiva(reserva.value) && reserva.value.horario))
const DICA_RESERVA = { obrigatoria: 'exige reserva (detalhes turísticos)', recomendada: 'reserva recomendada (detalhes turísticos)' }
const textoReserva = computed(() => reserva.value ? resumoReserva(reserva.value) : DICA_RESERVA[necessidadeDosDetalhes(stop.value)] || 'nenhuma')
// horário fixo: vazio tira; só guarda HH:MM válido
function definirFixo(v, incompleto = false) {
  if (incompleto) return // hora apagada pela metade: o horário fica até a nova estar completa (o botão não pisca)
  if (!v) delete stop.value.fixo
  else if (fixoValido(v)) stop.value.fixo = v
}

const durInput = ref(null)
const corrigindo = ref(false)
function somar(delta) {
  if (hojeNaViagem.value) ajustarDuracao(props.stopUid, delta)
  else stop.value.dur = Math.max(0, (Number(stop.value.dur) || 0) + delta)
}
// número digitado: no dia de hoje vira ajuste sobre a do plano; nos outros, muda o plano
function digitarDur(e) {
  const v = Number(e.target.value)
  if (!Number.isFinite(v)) return
  if (hojeNaViagem.value) ajustarDuracao(props.stopUid, v - durMostrada.value)
  else stop.value.dur = Math.max(0, v)
}
function mover(e) { const to = Number(e.target.value); e.target.value = ''; moveStop(pos.value.dayIdx, pos.value.stopIdx, to) }
function tirar() { tirarParada(pos.value.dayIdx, pos.value.stopIdx) }

watch(() => [props.stopUid, ui.ficha?.foco], () => {
  if (ui.ficha?.foco === 'duracao') nextTick(() => durInput.value?.focus())
}, { immediate: true })
</script>

<template>
  <section v-if="stop" class="neste-dia">
    <div class="sec">Neste dia · {{ plan.days[pos.dayIdx].date }}</div>
    <div class="row"><span>Horário</span><span class="v">{{ horario }}<small v-if="esperaAtraso" :class="{ 'fixo-atraso': esperaAtraso.startsWith('atraso') }">{{ esperaAtraso }}</small></span></div>
    <div v-if="prog && marca?.pulada" class="row">
      <span>Pulada</span>
      <button type="button" @click="voltarParada(stopUid)"><Undo2 class="ic" aria-hidden="true" />Voltar ao dia</button>
    </div>
    <div v-else-if="prog" class="row">
      <!-- auto: dada como feita ao marcar uma parada seguinte (a hora é a dessa marcação, não a saída real) -->
      <span v-if="marca?.auto">Dada como feita às {{ marca.fim }} (ao marcar uma parada seguinte)</span>
      <span v-else>{{ marca?.inicio || marca?.fim ? [marca.inicio && 'Chegou às ' + marca.inicio, marca.fim && 'Saiu às ' + marca.fim].filter(Boolean).join(' · ') : 'Ainda não' }}</span>
      <button v-if="!marca?.fim" type="button" @click="marcarFeito(stopUid)"><Check class="ic" aria-hidden="true" />Feito</button>
      <button v-else type="button" @click="desfazerFeito(stopUid)"><Undo2 class="ic" aria-hidden="true" />Desfazer</button>
      <button v-if="marca?.inicio || marca?.fim" type="button" @click="corrigindo = true">Corrigir horário</button>
      <CorrigirHorario v-if="corrigindo" :stop-uid="stopUid" @fechar="corrigindo = false" />
    </div>
    <div class="row">
      <span>Duração</span>
      <span class="v stepper">
        <button type="button" aria-label="−15 min" @click="somar(-15)">−</button>
        <input ref="durInput" type="number" min="0" step="15" :value="durMostrada" aria-label="Duração (min)" @change="digitarDur">
        <button type="button" aria-label="+15 min" @click="somar(15)">+</button>
      </span>
    </div>
    <div v-if="hojeNaViagem && marca?.ajuste" class="row dur-previsto">
      <small>(previsto {{ stop.dur || 0 }} min) · só neste aparelho</small>
      <button type="button" @click="voltarAoPrevisto(stopUid)">voltar ao previsto</button>
    </div>
    <div class="row">
      <span>Horário fixo</span>
      <span class="v">
        <input type="time" class="fixo" :value="stop.fixo || ''" aria-label="Horário fixo" :disabled="fixoPelaReserva" :aria-describedby="fixoPelaReserva ? 'fixo-pela-reserva' : undefined" @change="definirFixo($event.target.value, $event.target.validity.badInput)">
        <small v-if="fixoPelaReserva" id="fixo-pela-reserva">pela reserva</small>
        <button v-if="stop.fixo && !fixoPelaReserva" type="button" class="tirar-fixo" aria-label="Tirar horário fixo" title="Tirar horário fixo" @click="definirFixo('')"><X class="ic" /></button>
      </span>
    </div>
    <!-- "no dia": não confundir com a marca "Prioridade" (⭐) do catálogo, que é do local -->
    <div class="row prio-linha">
      <span id="prio-rotulo">Prioridade no dia</span>
      <span class="prio-botoes" role="group" aria-labelledby="prio-rotulo">
        <button v-for="p in PRIORIDADES" :key="p.k" type="button" class="prio-btn" :class="'prio-' + p.k"
          :aria-pressed="stop.prioridade === p.k" @click="marcarPrioridade(p.k)">{{ p.rotulo }}</button>
      </span>
    </div>
    <!-- local ou atividade num endereço: o modo do trecho pode ser escolhido -->
    <div v-if="!atividade || temPosicao(stop)" class="row">
      <span>Chegar</span>
      <span class="v">
        <select v-model="stop.mode" aria-label="Como chegar a esta parada">
          <option value="auto">automático ({{ MODES.find(m => m.k === trecho.mode)?.label }})</option>
          <option v-for="m in MODES" :key="m.k" :value="m.k">{{ m.label }}</option>
        </select>
        <small>{{ fmtKm(trecho.km) }} · ~{{ trecho.min }} min</small>
      </span>
    </div>
    <!-- atividade "no hotel": o trecho até o hotel é automático; "aqui" não tem trecho -->
    <div v-else-if="trecho.mode" class="row">
      <span>Chegar</span>
      <span class="v">{{ MODES.find(m => m.k === trecho.mode)?.label }} <small>{{ fmtKm(trecho.km) }} · ~{{ trecho.min }} min</small></span>
    </div>
    <div class="row reserva">
      <span>Reserva</span>
      <span class="v">
        <span>{{ textoReserva }}<a v-if="reserva?.link" class="reserva-link" :href="reserva.link" target="_blank" rel="noopener noreferrer" aria-label="Abrir o link da reserva"><ExternalLink class="ic" aria-hidden="true" /></a></span>
        <button type="button" class="reserva-abrir" :aria-label="reserva ? 'Editar reserva' : 'Registrar reserva'" @click="ui.reserva = { stopUid }"><Ticket class="ic" aria-hidden="true" />{{ reserva ? 'Editar' : 'Registrar' }}</button>
      </span>
    </div>
    <div v-if="ingresso" class="row ingresso">
      <span>Ingresso</span>
      <span class="v">
        <span>{{ ingressoTexto }}</span>
        <button v-if="emDolar" type="button" class="cambio-abrir" :aria-label="plan.cambio ? 'Editar câmbio' : 'Informar câmbio'" @click="ui.custos = 'cambio'"><ArrowLeftRight class="ic" aria-hidden="true" />Câmbio</button>
      </span>
    </div>
    <p v-if="emDolar && cambioIncomum(plan.cambio)" class="cambio-aviso">Câmbio fora do comum: confira a vírgula.</p>
    <p v-if="detalheIngresso(ingresso)" class="ingresso-detalhe">{{ detalheIngresso(ingresso) }}</p>
    <PlanoB v-if="!atividade" :stop-uid="stopUid" />
    <input class="nota" v-model="stop.note" placeholder="Nota (reserva, ingresso, horário…)" aria-label="Nota">
    <div class="neste-acoes">
      <select v-if="plan.days.length > 1" value="" aria-label="Mover para outro dia" @change="mover">
        <option value="" disabled>Mover para outro dia…</option>
        <template v-for="(d, j) in plan.days" :key="d.uid">
          <option v-if="j !== pos.dayIdx" :value="j">{{ d.date }} {{ d.title }}</option>
        </template>
      </select>
      <button type="button" class="perigo" @click="tirar"><Trash2 class="ic" aria-hidden="true" />Tirar do dia</button>
    </div>
  </section>
</template>

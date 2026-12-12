<script setup>
import { computed, ref } from 'vue'
import { Navigation, Check, MapPinned, SkipForward, Clock, Compass } from 'lucide-vue-next'
import { ICONE_MODO } from '../lib/icones.js'
import { fmtKm, hhmm } from '../lib/calculos.js'
import { comoChegarUrl } from '../lib/links.js'
import { reservaDaParada, resumoReserva } from '../lib/reservas.js'
import { byId, items, plan, stats, detalhesLocais, abrirFicha, marcarChegada, marcarFeito, pularParada, ajustarDuracao } from '../store.js'
import { HOTEL } from '../lib/constantes.js'
import { MOTIVOS } from '../lib/planoB.js'
import { pertoDaqui, origemPertoDaqui } from '../lib/pertoDaqui.js'
import { nomeDaParada, destinoDaParada, ehAtividade } from '../lib/atividades.js'
import CorrigirHorario from './CorrigirHorario.vue'

// Cartão do modo Agora (#14): onde o grupo está ("Agora" numa parada ou "A caminho de" uma), previsto ×
// real, contexto da parada e as ações do andamento (só no aparelho). "(pelo horário)": nada marcado
// ainda, a posição vem do relógio.
const props = defineProps({ day: { type: Object, required: true }, index: { type: Number, required: true }, progresso: { type: Object, required: true } })
const p = computed(() => props.progresso)
const st = computed(() => stats.value[props.index])
const fim = computed(() => p.value.estado === 'fim')
const agora = computed(() => p.value.estado === 'agora')
const alvo = computed(() => props.day.stops[p.value.alvo] ?? null)
const pa = computed(() => p.value.paradas[p.value.alvo] ?? null)
// a seguinte: "Próxima" (estando numa parada) ou "Depois" (a caminho)
const iSeguinte = computed(() => (fim.value ? null : agora.value ? p.value.proxima : proximaDepois(p.value.alvo)))
function proximaDepois(i) {
  for (let j = i + 1; j < props.day.stops.length; j++) if (!p.value.paradas[j].pulada && !p.value.paradas[j].feita) return j
  return null
}
const seguinte = computed(() => (iSeguinte.value !== null ? props.day.stops[iSeguinte.value] : null))
// "Como chegar": para onde o grupo vai (a parada do "a caminho", ou a próxima estando numa parada);
// atividade "aqui" (ou "no hotel" já no hotel) não tem trecho nem link
const iDestino = computed(() => (fim.value ? null : agora.value ? iSeguinte.value : p.value.alvo))
// trecho do dia efetivo (depois de um pulo, o trecho real parte da parada anterior de verdade)
const trecho = i => (i !== null ? p.value.paradas[i].leg : null)
// sem mais paradas: volta ao hotel (com a hora prevista) e "Como chegar" até ele
const volta = computed(() => (p.value.voltaAjustada !== null && props.day.back ? hhmm(p.value.voltaAjustada) : ''))
const ultimaParada = computed(() => fim.value || (agora.value && iSeguinte.value === null))
const destino = computed(() => {
  if (ultimaParada.value) return volta.value ? HOTEL : null
  const i = iDestino.value
  return i !== null && trecho(i)?.mode ? destinoDaParada(props.day.stops[i], byId) : null
})

const desvio = computed(() => (p.value.atrasoMin >= 5 ? `atrasado ${p.value.atrasoMin} min` : p.value.adiantadoMin >= 5 ? `adiantado ${p.value.adiantadoMin} min` : ''))
const linhaTempo = computed(() => {
  const x = pa.value
  if (!x) return ''
  if (agora.value) {
    const quando = x.inicioReal !== null ? `chegou ${hhmm(x.inicioReal)} (prev. ${hhmm(x.iniPrevisto)})` : `previsto ${hhmm(x.ini)}–${hhmm(x.fim)}`
    return p.value.faltamMin > 0 ? `${quando} · faltam ${p.value.faltamMin} min` : quando
  }
  return x.ini !== null ? `chegada ~${hhmm(x.ini)}${Math.abs(x.ini - x.iniPrevisto) >= 5 ? ` (prev. ${hhmm(x.iniPrevisto)})` : ''}` : ''
})
// contexto só com o que existe: endereço (da atividade ou dos detalhes turísticos) · reserva · fixo
const contexto = computed(() => {
  const s = alvo.value
  if (!s) return ''
  const endereco = ehAtividade(s) ? s.atividade.endereco : detalhesLocais.value?.[s.id]?.endereco?.valor
  const reserva = reservaDaParada(s)
  return [typeof endereco === 'string' && endereco, reserva && resumoReserva(reserva), reserva?.obs, s.fixo && `fixo ${s.fixo}`].filter(Boolean).join(' · ')
})
// a parada da janela fica fixa enquanto ela está aberta (o relógio pode mudar o alvo)
const corrigindo = ref(null)

// "Perto daqui": a partir de onde o grupo está (a parada "Agora"; a caminho: a última feita; sem nenhuma,
// o hotel — atividade sem posição: a anterior com posição); plano B da parada para onde o grupo vai
const perto = ref(false)
const listaPerto = computed(() => {
  if (!perto.value) return null
  const origem = origemPertoDaqui(props.day, p.value, byId)
  return pertoDaqui({ origem, day: props.day, paraIdx: iDestino.value, items, byId, curadoria: plan.curadoria })
})
const rotuloMotivo = k => MOTIVOS.find(m => m.k === k)?.rotulo.toLowerCase() || k
</script>

<template>
  <div v-if="fim" class="cartao-agora">
    <div class="ca-linha ca-topo"><span class="ca-rotulo">Fim</span><b>Última parada do dia</b></div>
    <div v-if="volta" class="ca-meta"><Clock class="ic" aria-hidden="true" />volta ao hotel ~{{ volta }}</div>
    <div v-if="destino" class="ca-acoes">
      <a class="btn primary" :href="comoChegarUrl(destino, st.backLeg.mode)" target="_blank" rel="noopener"><Navigation class="ic" aria-hidden="true" />Como chegar</a>
    </div>
  </div>
  <div v-else class="cartao-agora">
    <div class="ca-linha ca-topo">
      <span class="ca-rotulo">{{ agora ? 'Agora' : 'A caminho de' }}<small v-if="p.pelaHora"> (pelo horário)</small></span>
      <b>{{ nomeDaParada(alvo, byId) }}</b>
      <span v-if="desvio" class="ca-atraso">{{ desvio }}</span>
    </div>
    <div v-if="linhaTempo" class="ca-meta ca-tempo"><Clock class="ic" aria-hidden="true" />{{ linhaTempo }}</div>
    <div v-if="contexto" class="ca-meta ca-contexto">{{ contexto }}</div>
    <details v-if="alvo.note" class="ca-nota"><summary>Observação</summary>{{ alvo.note }}</details>
    <div class="ca-acoes">
      <button v-if="!agora || pa.inicioReal === null" type="button" @click="marcarChegada(alvo.uid)"><MapPinned class="ic" aria-hidden="true" />Cheguei</button>
      <button v-if="agora" type="button" @click="marcarFeito(alvo.uid)"><Check class="ic" aria-hidden="true" />Feito</button>
      <button type="button" @click="pularParada(alvo.uid)"><SkipForward class="ic" aria-hidden="true" />Pular</button>
    </div>
    <div v-if="agora" class="ca-acoes ca-ajustes">
      <button type="button" aria-label="15 min a menos" title="15 min a menos" @click="ajustarDuracao(alvo.uid, -15)">−15</button>
      <button type="button" aria-label="15 min a mais" title="15 min a mais" @click="ajustarDuracao(alvo.uid, 15)">+15</button>
      <button type="button" @click="corrigindo = alvo.uid">Corrigir</button>
    </div>
    <div v-if="seguinte" class="ca-linha ca-seguinte">
      <span class="ca-rotulo">{{ agora ? 'Próxima' : 'Depois' }}</span>
      <b>{{ nomeDaParada(seguinte, byId) }}</b>
      <span class="ca-meta">~{{ hhmm(p.paradas[iSeguinte].ini) }}<template v-if="trecho(iSeguinte)?.mode"> · <component :is="ICONE_MODO[trecho(iSeguinte).mode]" class="ic" aria-hidden="true" /> {{ fmtKm(trecho(iSeguinte).km) }}</template></span>
    </div>
    <div v-else-if="agora" class="ca-linha"><span class="ca-meta">Última parada do dia<template v-if="volta"> · volta ao hotel ~{{ volta }}</template></span></div>
    <div class="ca-acoes">
      <a v-if="destino" class="btn primary" :href="comoChegarUrl(destino, ultimaParada ? st.backLeg.mode : trecho(iDestino).mode)" target="_blank" rel="noopener"><Navigation class="ic" aria-hidden="true" />Como chegar</a>
      <button type="button" :aria-expanded="perto" @click="perto = !perto"><Compass class="ic" aria-hidden="true" />Perto daqui</button>
    </div>
    <div v-if="listaPerto" class="ca-perto">
      <template v-if="listaPerto.planoB.length">
        <div class="ca-rotulo">Plano B</div>
        <button v-for="x in listaPerto.planoB" :key="x.motivo" type="button" class="ca-perto-item" @click="abrirFicha(x.id)"><b>{{ byId[x.id].name }}</b><small>{{ rotuloMotivo(x.motivo) }}</small></button>
      </template>
      <div class="ca-rotulo">Perto daqui</div>
      <button v-for="l in listaPerto.locais" :key="l.id" type="button" class="ca-perto-item ca-perto-local" @click="abrirFicha(l.id)"><b>{{ byId[l.id].name }}</b><small>{{ fmtKm(l.km) }}</small></button>
    </div>
    <CorrigirHorario v-if="corrigindo" :stop-uid="corrigindo" @fechar="corrigindo = null" />
  </div>
</template>

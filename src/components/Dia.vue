<script setup>
import { computed, nextTick } from 'vue'
import draggable from 'vuedraggable'
import { BedDouble, Clock, Footprints, Trash2, Check, Lock, Plus, Copy, CloudRain, Armchair, BarChart3, ChevronRight, TriangleAlert, StickyNote } from 'lucide-vue-next'
import Marcas from './Marcas.vue'
import SeloAlertas from './SeloAlertas.vue'
import CartaoAgora from './CartaoAgora.vue'
import { ICONE_MODO, ICONE_ATIVIDADE } from '../lib/icones.js'
import { ehAtividade, nomeDaParada, numerosDoDia } from '../lib/atividades.js'
import { fmtKm, fmtMin, hhmm } from '../lib/calculos.js'
import { dataISODoDia, rotuloData } from '../lib/datas.js'
import { primeiraLinha } from '../lib/layoutPc.js'
import { plan, byId, stats, ui, color, abrirFicha, setActive, removeDay, tirarParada, opcoesFolga, definirFolga, duplicarDia, abrirDiaPc, alertasDoDia, notify } from '../store.js'
import { isMobile } from '../lib/useMobile.js'
// atividade de um evento ainda em previsão (ou cancelado): marcada na linha (a previsão nunca parece fato)
const statusEvento = s => (s.evento && (plan.eventos || []).find(e => e.uid === s.evento)?.status) || ''

// Um dia como linha do tempo: hotel → paradas (com o trecho entre elas) → volta ao hotel.
// compacto: esconde os editores do cabeçalho (celular). progresso: modo Agora (Task 9).
const props = defineProps({
  day: { type: Object, required: true },
  index: { type: Number, required: true },
  compacto: Boolean,
  semCabecalho: Boolean, // a folha do celular já mostra o cabeçalho do dia
  progresso: { type: Object, default: null },
})
const st = computed(() => stats.value[props.index])
const c = computed(() => color(props.index))
const NIVEL = { '': 'esf-leve', warn: 'esf-mod', bad: 'esf-pes' }
// modo Agora: horários ajustados e situação de cada parada
const p = computed(() => props.progresso)
const ini = k => (p.value ? p.value.paradas[k].ini : st.value.inicios[k])
const desvio = k => p.value && Math.abs(p.value.paradas[k].ini - p.value.paradas[k].iniPrevisto) >= 5
const fimDia = computed(() => (p.value && p.value.voltaAjustada !== null ? hhmm(p.value.voltaAjustada) : st.value.end))
// números só para os locais (batem com os pinos); espera/atraso do horário fixo (ajustados no modo Agora)
const numeros = computed(() => numerosDoDia(props.day.stops))
const espera = k => (p.value ? p.value.paradas[k].espera : st.value.esperas[k])
const atrasoFixo = k => (p.value ? p.value.paradas[k].atraso : st.value.atrasos[k])
// PC (#40): só o dia aberto mostra tudo; os outros viram uma linha (paradas, início→fim, esforço, alertas)
const recolhido = computed(() => !props.compacto && !isMobile.value && ui.active !== props.index)
const nAlertas = computed(() => (recolhido.value ? alertasDoDia(props.index).length : 0))
const nParadas = computed(() => props.day.stops.length)
// "Ajustes do dia" fechado: a primeira linha da observação aparece no resumo, para não sumir
const previaNota = computed(() => (ui.ajustesDia ? '' : primeiraLinha(props.day.note)))
// pelo horário, no trecho até o destino ("a caminho"), a parada depois dele é a "próxima" (como com marcas)
const depoisDoDestino = computed(() => {
  const pr = p.value
  if (!pr || pr.atual !== null || pr.proxima === null) return null
  const k = pr.paradas.findIndex((x, i) => i > pr.proxima && !x.pulada && !x.feita)
  return k < 0 ? null : k
})
// soltar na linha recolhida (um local da lista ou uma parada do dia aberto): vai para o fim deste dia,
// sem trocar o dia aberto. A linha recebe o soltar numa lista própria que fica sempre vazia (model-value
// fixo): o vuedraggable entrega a lista nova em update:model-value e o item vai direto para o dia.
const NADA = Object.freeze([])
function receber(lista) {
  const s = lista[0]
  if (!s) return
  const destino = props.day
  const origem = ui.origemArraste // { diaUid, k } de uma parada; null para um local vindo da lista
  destino.stops.push(s)
  // Desfazer: soltar por engano numa linha não deixa a parada perdida no fim de outro dia
  notify(`${nomeDaParada(s, byId)} levado para o fim de ${destino.date}`, { rotulo: 'Desfazer', fn: () => {
    const k = destino.stops.findIndex(x => x.uid === s.uid)
    if (k >= 0) destino.stops.splice(k, 1)
    const dia = origem && plan.days.find(d => d.uid === origem.diaUid)
    if (dia) dia.stops.splice(Math.min(origem.k, dia.stops.length), 0, s)
  } })
}
// teclado: a linha some ao abrir o dia; o foco vai para o dia aberto (e não se perde no <body>)
function abrirLinha(e) {
  abrirDiaPc(props.index)
  if (e.detail === 0) nextTick(() => document.querySelector('.days .day.on')?.focus({ preventScroll: true }))
}
// dia recolhido com observação: uma pista na linha, com a primeira linha da observação no título
const notaLinha = computed(() => (recolhido.value ? primeiraLinha(props.day.note) : ''))
const comeco = e => { ui.arrastando = true; ui.origemArraste = { diaUid: props.day.uid, k: e.oldIndex } }

// No celular, com "Todos" empilhados, não troca para a visão de um dia só ao soltar
function trocarData(iso) { const r = rotuloData(iso); if (r) props.day.date = r }
function onChange() { if (!(isMobile.value && ui.active === 'all')) setActive(props.index) }
</script>

<template>
  <div class="day" :class="{ on: ui.active === index, recolhido }" :style="{ '--dc': c }" :tabindex="!compacto && !isMobile && ui.active === index ? -1 : undefined">
    <draggable v-if="recolhido" class="dia-alvo" :class="{ aceita: ui.arrastando }" :model-value="NADA" item-key="uid" group="plan"
      :sort="false" draggable=".nenhum" ghost-class="ghost" :force-fallback="true" :fallback-on-body="true" @update:model-value="receber">
      <template #header>
    <button type="button" class="dia-linha" :aria-label="'Abrir ' + day.date + (day.title ? ' · ' + day.title : '')" :aria-describedby="'dl-res-' + day.uid" @click="abrirLinha">
      <ChevronRight class="ic seta" aria-hidden="true" />
      <i class="dot" :style="{ background: c }"></i>
      <b>{{ day.date }}</b>
      <span class="dl-tema">{{ day.title }}</span>
      <span :id="'dl-res-' + day.uid" class="dl-resumo">
        <span>{{ nParadas }} {{ nParadas === 1 ? 'parada' : 'paradas' }}</span>
        <span v-if="nParadas">{{ day.start }}<template v-if="fimDia"> → {{ fimDia }}</template></span>
        <span v-if="st.level.label" class="esf" :class="NIVEL[st.level.cls]">{{ st.level.label }}</span>
        <span v-if="nAlertas" class="dl-alertas"><TriangleAlert class="ic" aria-hidden="true" />{{ nAlertas }}</span>
        <span v-if="notaLinha" class="dl-nota" role="img" :title="notaLinha" :aria-label="'Observação: ' + notaLinha"><StickyNote class="ic" aria-hidden="true" /></span>
      </span>
      <span class="dl-solte">solte para levar a {{ day.date }}</span>
    </button>
      </template>
      <template #item><span></span></template>
    </draggable>
    <template v-else>
    <div v-if="!semCabecalho" class="dh" @click="setActive(index)">
      <div class="r1">
        <i class="dot" :style="{ background: c }"></i>
        <b>{{ day.date }}</b>
        <input v-if="!compacto" class="title" v-model="day.title" :title="day.title" placeholder="Tema do dia" aria-label="Tema do dia" @click.stop>
        <span v-else class="title-txt">{{ day.title }}</span>
        <button v-if="!compacto" type="button" class="x dup" aria-label="Duplicar dia" title="Duplicar dia (cenário alternativo)" @click.stop="duplicarDia(index)"><Copy class="ic" /></button>
        <button v-if="!compacto" type="button" class="x" aria-label="Remover dia" title="Remover dia" @click.stop="removeDay(index)"><Trash2 class="ic" /></button>
      </div>
      <div class="stats">
        <span><Clock class="ic" aria-hidden="true" />{{ day.start }}<template v-if="fimDia"> → {{ fimDia }}</template></span>
        <span><Footprints class="ic" aria-hidden="true" />{{ fmtKm(st.walkKm) }}</span>
        <span>{{ fmtMin(st.totalMin) }}</span>
        <span v-if="st.level.label" class="esf" :class="NIVEL[st.level.cls]">{{ st.level.label }}</span>
        <SeloAlertas v-if="!compacto" :dia="index" />
        <!-- no celular ("Todos", compacto) o painel abre pelo topo da folha e pelo menu -->
        <button v-if="!compacto" type="button" class="ind-abrir" aria-label="Indicadores do dia" title="Indicadores do dia" @click.stop="ui.indicadoresDia = index"><BarChart3 class="ic" /></button>
      </div>
      <!-- PC (#40): data, saída, volta, folga e observação recolhidos; aberto vale para todos os dias até fechar -->
      <details v-if="!compacto" class="ajustes" :open="ui.ajustesDia" @toggle="ui.ajustesDia = $event.target.open" @click.stop>
        <summary><ChevronRight class="ic seta" aria-hidden="true" />Ajustes do dia<span v-if="previaNota" class="aj-previa"> · {{ previaNota }}</span></summary>
        <div class="ctl">
          <label>data <input type="date" class="data-ajuste" :value="dataISODoDia(day.date)" aria-label="Data do dia" @change="trocarData($event.target.value)"></label>
          <label>saída <input type="time" v-model="day.start" aria-label="Saída do hotel"></label>
          <label><input type="checkbox" v-model="day.back"> volta ao hotel</label>
          <label>folga <select :value="day.folga || 0" aria-label="Folga entre atividades (min)" title="Folga somada a cada troca de lugar" @change="definirFolga(day, $event.target.value)">
            <option v-for="m in opcoesFolga(day.folga)" :key="m" :value="m">{{ m }}</option>
          </select> min</label>
        </div>
        <textarea v-model="day.note" placeholder="Observações do dia (refeições, reservas, plano B…)" aria-label="Observações do dia" rows="2"></textarea>
      </details>
    </div>

    <div class="stops tl">
      <CartaoAgora v-if="p && (p.estado === 'agora' || p.estado === 'a-caminho' || (p.estado === 'fim' && p.voltaAjustada !== null))" :day="day" :index="index" :progresso="p" />
      <div class="tl-hotel"><span class="tl-ic"><BedDouble class="ic" aria-hidden="true" /></span>Hotel New Yorker · {{ day.start }}</div>
      <!-- toque: segurar ~0,2 s para arrastar (o mouse arrasta na hora) -->
      <draggable class="droplist" :list="day.stops" item-key="uid" group="plan" ghost-class="ghost"
        :force-fallback="true" :fallback-on-body="true" :delay="200" :delay-on-touch-only="true" :touch-start-threshold="5"
        filter="input,textarea,select,button" :prevent-on-filter="false"
        @change="onChange" @start="comeco" @end="ui.arrastando = false">
        <template #item="{ element, index: k }">
          <div class="tl-item">
            <div v-if="st.legs[k].mode" class="leg" :class="{ long: st.legs[k].mode === 'walk' && st.legs[k].km > 1 }">
              <component :is="ICONE_MODO[st.legs[k].mode]" class="ic" aria-hidden="true" />{{ fmtKm(st.legs[k].km) }} · {{ st.legs[k].min }} min<template v-if="st.legs[k].folga"> + folga {{ st.legs[k].folga }} min</template>
            </div>
            <div class="stop" :class="{ sel: ui.ficha?.stopUid === element.uid, agora: p?.atual === k, proxima: p?.proxima === k, feita: p?.paradas[k].feita, pulada: p?.paradas[k].pulada }" @click="abrirFicha(element.id ?? null, element.uid)">
              <div class="num" :class="{ 'num-atividade': ehAtividade(element) }" :style="{ borderColor: c, color: c }">
                <Check v-if="p?.paradas[k].feita" class="ic" aria-label="Feito" />
                <component :is="ICONE_ATIVIDADE[element.atividade.tipo]" v-else-if="ehAtividade(element)" class="ic" aria-hidden="true" />
                <template v-else>{{ numeros[k] }}</template>
              </div>
              <div class="body">
                <div class="t">
                  {{ nomeDaParada(element, byId) }}
                  <span v-if="element.atividade?.onde === 'hotel'" class="selo selo-hotel">no hotel</span>
                  <span v-if="statusEvento(element) === 'previsao'" class="selo selo-previsao" title="Evento com datas previstas (edições anteriores)">previsão</span>
                  <span v-else-if="statusEvento(element) === 'cancelado'" class="selo selo-cancelado">evento cancelado</span>
                  <CloudRain v-if="element.planoB?.chuva" class="ic pb-icone" role="img" aria-label="tem plano B para chuva" />
                  <Armchair v-if="element.planoB?.cansaco" class="ic pb-icone" role="img" aria-label="tem plano B para cansaço" />
                  <span v-if="element.prioridade" class="selo selo-prio" :class="'prio-' + element.prioridade">{{ element.prioridade }}</span>
                  <span v-if="p?.paradas[k].pulada" class="selo selo-pulada">pulada</span>
                  <span v-else-if="p?.atual === k" class="selo selo-agora">{{ p.estado === 'a-caminho' ? 'a caminho' : 'agora' }}</span>
                  <!-- no trecho até ela (nenhuma parada em andamento), o destino é "a caminho", como no cartão -->
                  <span v-else-if="p?.proxima === k" class="selo selo-proxima">{{ p.atual === null ? 'a caminho' : 'próxima' }}</span>
                  <span v-else-if="depoisDoDestino === k" class="selo selo-proxima">próxima</span>
                </div>
                <div class="m">
                  <span v-if="ini(k) !== null">{{ hhmm(ini(k)) }}<s v-if="desvio(k)" class="previsto">{{ hhmm(p.paradas[k].iniPrevisto) }}</s><Lock v-if="element.fixo" class="ic ic-fixo" role="img" :aria-label="'horário fixo ' + element.fixo" /></span>
                  <span v-if="espera(k) > 0" class="chip-espera">espera {{ espera(k) }} min</span>
                  <span v-if="atrasoFixo(k) > 0" class="fixo-atraso">atraso {{ atrasoFixo(k) }} min</span>
                  <span v-if="p?.atual === k && p.atrasoMin >= 5" class="atraso">atrasado {{ p.atrasoMin }} min</span>·
                  <button type="button" class="dur-link" :aria-label="(element.dur || 0) + ' min'" @click.stop="abrirFicha(element.id ?? null, element.uid, 'duracao')">{{ element.dur || 0 }} min</button>
                  <Marcas v-if="!ehAtividade(element)" :flags="byId[element.id]?.flags" />
                </div>
                <div v-if="element.note" class="nota-txt">{{ element.note }}</div>
              </div>
              <button type="button" class="tirar" aria-label="Tirar do dia" title="Tirar do dia" @click.stop="tirarParada(index, k)"><Trash2 class="ic" /></button>
            </div>
          </div>
        </template>
      </draggable>
      <div v-if="day.back && day.stops.length && st.backLeg.mode" class="leg volta">
        <BedDouble class="ic" aria-hidden="true" />volta ao hotel · {{ fmtKm(st.backLeg.km) }} · {{ st.backLeg.min }} min<template v-if="st.backLeg.folga"> + folga {{ st.backLeg.folga }} min</template>
      </div>
      <button type="button" class="mais-atividade" aria-label="Adicionar atividade" @click="ui.atividadePara = index"><Plus class="ic" aria-hidden="true" />atividade</button>
    </div>
    </template>
  </div>
</template>
